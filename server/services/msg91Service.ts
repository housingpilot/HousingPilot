import { getMsg91Config, setServiceHealth } from '../config/secrets.ts';
import { logEvent } from '../lib/logger.ts';

export interface Msg91LogEntry {
  id: string;
  timestamp: string;
  societyId: string;
  type: 'transactional' | 'otp' | 'test';
  recipient: string;
  templateId: string;
  idempotencyKey: string;
  requestId?: string;
  status: 'sent' | 'delivered' | 'failed' | 'duplicate_skipped';
  attempts: number;
  httpStatus?: number;
  error?: string;
}

export interface Msg91SendParams {
  societyId: string;
  mobile: string; // E.164 digits without '+', e.g. 9198XXXXXXXX
  templateId?: string;
  variables: Record<string, string>;
  idempotencyKey?: string;
  type?: 'transactional' | 'otp' | 'test';
  otp?: string;
}

export type FetchLike = typeof fetch;

let fetchImpl: FetchLike = globalThis.fetch.bind(globalThis);
const smsLogs: Msg91LogEntry[] = [];
const processedIdempotencyKeys = new Map<string, Msg91LogEntry>();

export function setMsg91FetchForTests(fn: FetchLike | null): void {
  fetchImpl = fn ?? globalThis.fetch.bind(globalThis);
}

export function resetMsg91StateForTests(): void {
  smsLogs.length = 0;
  processedIdempotencyKeys.clear();
}

export function getMsg91Logs(societyId?: string): Msg91LogEntry[] {
  return societyId ? smsLogs.filter((l) => l.societyId === societyId).slice(0, 50) : smsLogs.slice(0, 50);
}

function normalizeIndianMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export async function sendMsg91Sms(params: Msg91SendParams): Promise<{
  ok: boolean;
  status: number;
  requestId?: string;
  duplicate?: boolean;
  error?: string;
}> {
  const cfg = getMsg91Config();
  if (!cfg.enabled) {
    return { ok: false, status: 503, error: 'MSG91 SMS integration is currently disabled.' };
  }
  if (!cfg.configured) {
    setServiceHealth('msg91-sms', {
      status: cfg.partiallyConfigured ? 'Configuration incomplete' : 'Not configured',
      lastError: `Missing required MSG91 fields: ${cfg.missingFields.join(', ')}`,
    });
    return {
      ok: false,
      status: 503,
      error: `MSG91 SMS is not fully configured. Missing: ${cfg.missingFields.join(', ')}.`,
    };
  }

  const templateId = params.templateId?.trim() || (params.type === 'otp' ? cfg.otpTemplateId || cfg.templateId : cfg.templateId);
  if (!templateId) {
    return { ok: false, status: 400, error: 'A valid DLT-approved MSG91 Template ID is required.' };
  }

  const mobile = normalizeIndianMobile(params.mobile);
  if (mobile.length < 11 || mobile.length > 15) {
    return { ok: false, status: 400, error: 'Invalid recipient mobile number. Provide a 10-digit Indian or E.164 number.' };
  }

  const idemKey = params.idempotencyKey || `${params.societyId}:${mobile}:${templateId}:${JSON.stringify(params.variables)}`;
  if (processedIdempotencyKeys.has(idemKey)) {
    const existing = processedIdempotencyKeys.get(idemKey)!;
    smsLogs.unshift({
      ...existing,
      id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      status: 'duplicate_skipped',
    });
    return {
      ok: true,
      status: 200,
      requestId: existing.requestId,
      duplicate: true,
    };
  }

  const baseUrl = cfg.baseUrl.replace(/\/+$/, '');
  const isOtp = params.type === 'otp' && Boolean(params.otp);
  const endpoint = isOtp ? `${baseUrl}/otp` : `${baseUrl}/flow/`;
  const payload = isOtp
    ? {
        template_id: templateId,
        mobile,
        otp: params.otp,
      }
    : {
        template_id: templateId,
        short_url: '0',
        recipients: [
          {
            mobiles: mobile,
            ...params.variables,
          },
        ],
      };

  let lastError = 'MSG91 dispatch failed';
  let lastHttpStatus = 502;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          authkey: cfg.authKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      lastHttpStatus = response.status;
      const bodyText = await response.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(bodyText) as Record<string, unknown>;
      } catch {
        parsed = { raw: bodyText };
      }

      const apiType = String(parsed.type ?? '').toLowerCase();
      if (response.ok && apiType !== 'error') {
        const requestId = String(parsed.request_id || parsed.message || `msg91_${Date.now()}`);
        const entry: Msg91LogEntry = {
          id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          societyId: params.societyId,
          type: params.type ?? 'transactional',
          recipient: mobile.replace(/(\d{2})\d+(\d{4})/, '$1******$2'),
          templateId,
          idempotencyKey: idemKey,
          requestId,
          status: 'sent',
          attempts: attempt,
          httpStatus: response.status,
        };
        smsLogs.unshift(entry);
        processedIdempotencyKeys.set(idemKey, entry);
        setServiceHealth('msg91-sms', { status: 'Connected', lastError: null });
        return { ok: true, status: 200, requestId };
      }

      lastError = String(parsed.message || parsed.error || `MSG91 rejected request (HTTP ${response.status})`);
      // Do not retry 4xx client/credential errors
      if (response.status >= 400 && response.status < 500) {
        break;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'Network error calling MSG91 API';
    }
  }

  const failedEntry: Msg91LogEntry = {
    id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    societyId: params.societyId,
    type: params.type ?? 'transactional',
    recipient: mobile.replace(/(\d{2})\d+(\d{4})/, '$1******$2'),
    templateId,
    idempotencyKey: idemKey,
    status: 'failed',
    attempts: maxAttempts,
    httpStatus: lastHttpStatus,
    error: lastError,
  };
  smsLogs.unshift(failedEntry);
  setServiceHealth('msg91-sms', { status: 'Error', lastError });
  logEvent('ERROR', 'msg91Service', 'MSG91 SMS send failed', {
    societyId: params.societyId,
    httpStatus: lastHttpStatus,
    error: lastError,
  });

  return { ok: false, status: lastHttpStatus >= 400 ? lastHttpStatus : 502, error: lastError };
}

export function recordMsg91DeliveryWebhook(payload: Record<string, unknown>): { accepted: boolean; matchedRequestId?: string } {
  const requestId = String(payload.requestId || payload.request_id || '');
  const statusRaw = String(payload.status || payload.desc || '').toLowerCase();
  if (!requestId) return { accepted: false };

  const match = smsLogs.find((l) => l.requestId === requestId);
  if (match) {
    match.status = statusRaw.includes('deliv') || statusRaw === '1' ? 'delivered' : statusRaw.includes('fail') ? 'failed' : match.status;
  }
  logEvent('INFO', 'msg91Service', 'Processed MSG91 delivery report callback', { requestId, status: statusRaw });
  return { accepted: true, matchedRequestId: requestId };
}

export async function testMsg91Connection(): Promise<{
  connected: boolean;
  status: 'Connected' | 'Not configured' | 'Configuration incomplete' | 'Error' | 'Disabled';
  error?: string;
}> {
  const cfg = getMsg91Config();
  if (!cfg.enabled) {
    setServiceHealth('msg91-sms', { status: 'Disabled', lastError: null });
    return { connected: false, status: 'Disabled' };
  }
  if (!cfg.configured) {
    const status = cfg.partiallyConfigured ? 'Configuration incomplete' : 'Not configured';
    const error = `Missing required MSG91 settings: ${cfg.missingFields.join(', ')}`;
    setServiceHealth('msg91-sms', { status, lastError: error });
    return { connected: false, status, error };
  }

  try {
    // Validate MSG91 authkey against official MSG91 balance endpoint without sending any live SMS
    const url = `https://api.msg91.com/api/balance.php?authkey=${encodeURIComponent(cfg.authKey)}&type=4`;
    const response = await fetchImpl(url, { method: 'GET' });
    const text = (await response.text()).trim();
    if (!response.ok || /authentication|invalid|error/i.test(text)) {
      const error = `MSG91 credential check failed: ${text || `HTTP ${response.status}`}`;
      setServiceHealth('msg91-sms', { status: 'Error', lastError: error });
      return { connected: false, status: 'Error', error };
    }
    setServiceHealth('msg91-sms', { status: 'Connected', lastError: null, details: { senderId: cfg.senderId } });
    return { connected: true, status: 'Connected' };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to reach MSG91 API.';
    setServiceHealth('msg91-sms', { status: 'Error', lastError: message });
    return { connected: false, status: 'Error', error: message };
  }
}
