import crypto from 'node:crypto';
import { getWhatsAppConfig, setServiceHealth } from '../config/secrets.ts';
import { logEvent } from '../lib/logger.ts';

export interface WhatsAppTemplateDefinition {
  name: string;
  category: 'UTILITY' | 'AUTHENTICATION' | 'MARKETING';
  language: string;
  useCase: string;
  approvalStatus: 'UNKNOWN' | 'APPROVED' | 'PENDING' | 'REJECTED';
}

export const SOCIETY_WHATSAPP_TEMPLATES: WhatsAppTemplateDefinition[] = [
  { name: 'visitor_arrival_alert', category: 'UTILITY', language: 'en', useCase: 'Notify resident when visitor checks in at gate', approvalStatus: 'UNKNOWN' },
  { name: 'visitor_pre_approved', category: 'UTILITY', language: 'en', useCase: 'Confirm pre-approved gate pass code to guest/resident', approvalStatus: 'UNKNOWN' },
  { name: 'maintenance_bill_generated', category: 'UTILITY', language: 'en', useCase: 'Notify flat owner of newly generated monthly invoice', approvalStatus: 'UNKNOWN' },
  { name: 'payment_reminder', category: 'UTILITY', language: 'en', useCase: 'Remind resident before/after maintenance due date', approvalStatus: 'UNKNOWN' },
  { name: 'payment_receipt_confirmed', category: 'UTILITY', language: 'en', useCase: 'Send verified Razorpay payment receipt confirmation', approvalStatus: 'UNKNOWN' },
  { name: 'complaint_logged', category: 'UTILITY', language: 'en', useCase: 'Acknowledge helpdesk complaint ticket creation', approvalStatus: 'UNKNOWN' },
  { name: 'complaint_status_updated', category: 'UTILITY', language: 'en', useCase: 'Inform resident when ticket is assigned or in progress', approvalStatus: 'UNKNOWN' },
  { name: 'complaint_resolved', category: 'UTILITY', language: 'en', useCase: 'Notify resident of complaint resolution & remarks', approvalStatus: 'UNKNOWN' },
  { name: 'emergency_security_alert', category: 'UTILITY', language: 'en', useCase: 'Broadcast urgent security or utility incident notice', approvalStatus: 'UNKNOWN' },
  { name: 'amc_expiry_warning', category: 'UTILITY', language: 'en', useCase: 'Alert facility manager of expiring vendor AMC', approvalStatus: 'UNKNOWN' },
  { name: 'pm_schedule_reminder', category: 'UTILITY', language: 'en', useCase: 'Remind vendor/staff of upcoming preventive maintenance', approvalStatus: 'UNKNOWN' },
  { name: 'meeting_invitation', category: 'UTILITY', language: 'en', useCase: 'Send AGM or Managing Committee meeting agenda', approvalStatus: 'UNKNOWN' },
  { name: 'announcement_broadcast', category: 'UTILITY', language: 'en', useCase: 'Deliver official society circular notices', approvalStatus: 'UNKNOWN' },
  { name: 'facility_booking_confirmed', category: 'UTILITY', language: 'en', useCase: 'Confirm clubhouse/hall booking approval', approvalStatus: 'UNKNOWN' },
  { name: 'account_invitation', category: 'UTILITY', language: 'en', useCase: 'Deliver HousingPilot onboarding invitation link', approvalStatus: 'UNKNOWN' },
];

export interface WhatsAppLogEntry {
  id: string;
  timestamp: string;
  societyId: string;
  recipient: string;
  templateName: string;
  wamid?: string;
  idempotencyKey: string;
  status: 'sent' | 'delivered' | 'read' | 'failed' | 'duplicate_skipped' | 'opted_out';
  error?: string;
}

type FetchLike = typeof fetch;
let fetchImpl: FetchLike = globalThis.fetch.bind(globalThis);

const waLogs: WhatsAppLogEntry[] = [];
const processedEventIds = new Set<string>();
const processedIdempotencyKeys = new Map<string, WhatsAppLogEntry>();
const optedOutPhones = new Set<string>();
const templateStatusOverrides = new Map<string, 'APPROVED' | 'PENDING' | 'REJECTED'>();

export function setWhatsAppFetchForTests(fn: FetchLike | null): void {
  fetchImpl = fn ?? globalThis.fetch.bind(globalThis);
}

export function resetWhatsAppStateForTests(): void {
  waLogs.length = 0;
  processedEventIds.clear();
  processedIdempotencyKeys.clear();
  optedOutPhones.clear();
  templateStatusOverrides.clear();
}

export function setWhatsAppOptOut(phone: string, optedOut: boolean): void {
  const normalized = phone.replace(/\D/g, '');
  if (optedOut) {
    optedOutPhones.add(normalized);
  } else {
    optedOutPhones.delete(normalized);
  }
}

export function isWhatsAppOptedOut(phone: string): boolean {
  return optedOutPhones.has(phone.replace(/\D/g, ''));
}

export function getWhatsAppTemplates(): WhatsAppTemplateDefinition[] {
  return SOCIETY_WHATSAPP_TEMPLATES.map((t) => ({
    ...t,
    approvalStatus: templateStatusOverrides.get(t.name) ?? t.approvalStatus,
  }));
}

export function getWhatsAppLogs(societyId?: string): WhatsAppLogEntry[] {
  return societyId ? waLogs.filter((l) => l.societyId === societyId).slice(0, 50) : waLogs.slice(0, 50);
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyWhatsAppWebhookChallenge(query: {
  mode?: string;
  verifyToken?: string;
  challenge?: string;
}): { ok: boolean; status: number; challenge?: string; error?: string } {
  const cfg = getWhatsAppConfig();
  if (!cfg.verifyToken) {
    return { ok: false, status: 503, error: 'WHATSAPP_VERIFY_TOKEN is not configured.' };
  }
  if (query.mode === 'subscribe' && query.verifyToken && query.challenge) {
    if (timingSafeEqualStr(query.verifyToken, cfg.verifyToken)) {
      return { ok: true, status: 200, challenge: query.challenge };
    }
  }
  return { ok: false, status: 403, error: 'Webhook verification token mismatch.' };
}

export function verifyWhatsAppWebhookSignature(rawBody: Buffer, signatureHeader?: string): boolean {
  const cfg = getWhatsAppConfig();
  if (!cfg.appSecret || !signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const providedHex = signatureHeader.slice(7).trim();
  const expectedHex = crypto.createHmac('sha256', cfg.appSecret).update(rawBody).digest('hex');
  return timingSafeEqualStr(providedHex, expectedHex);
}

export function processWhatsAppWebhookPayload(payload: Record<string, unknown>): {
  processed: number;
  duplicatesSkipped: number;
} {
  let processed = 0;
  let duplicatesSkipped = 0;

  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  for (const entry of entries as Array<Record<string, unknown>>) {
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    for (const change of changes as Array<Record<string, unknown>>) {
      const value = (change.value ?? {}) as Record<string, unknown>;

      // Handle delivery/read/failed statuses
      const statuses = Array.isArray(value.statuses) ? value.statuses : [];
      for (const st of statuses as Array<Record<string, unknown>>) {
        const wamid = String(st.id || '');
        const status = String(st.status || '');
        const eventKey = `${wamid}:${status}`;
        if (!wamid) continue;
        if (processedEventIds.has(eventKey)) {
          duplicatesSkipped += 1;
          continue;
        }
        processedEventIds.add(eventKey);
        processed += 1;

        const existing = waLogs.find((l) => l.wamid === wamid);
        if (existing && (status === 'sent' || status === 'delivered' || status === 'read' || status === 'failed')) {
          existing.status = status;
        }
      }

      // Handle inbound opt-out ("STOP") messages
      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const msg of messages as Array<Record<string, unknown>>) {
        const msgId = String(msg.id || '');
        if (msgId && processedEventIds.has(`in:${msgId}`)) {
          duplicatesSkipped += 1;
          continue;
        }
        if (msgId) processedEventIds.add(`in:${msgId}`);
        processed += 1;

        const from = String(msg.from || '');
        const body = String(((msg.text as Record<string, unknown> | undefined)?.body) || '').trim().toUpperCase();
        if (from && (body === 'STOP' || body === 'UNSUBSCRIBE')) {
          setWhatsAppOptOut(from, true);
          logEvent('INFO', 'whatsappService', 'Recorded WhatsApp user opt-out', { from: `${from.slice(0, 4)}****` });
        } else if (from && (body === 'START' || body === 'SUBSCRIBE')) {
          setWhatsAppOptOut(from, false);
        }
      }
    }
  }

  return { processed, duplicatesSkipped };
}

export async function sendWhatsAppTemplateMessage(params: {
  societyId: string;
  to: string;
  templateName: string;
  languageCode?: string;
  bodyParameters?: string[];
  idempotencyKey?: string;
}): Promise<{
  ok: boolean;
  status: number;
  wamid?: string;
  duplicate?: boolean;
  error?: string;
}> {
  const cfg = getWhatsAppConfig();
  if (!cfg.enabled) {
    return { ok: false, status: 503, error: 'WhatsApp Business Cloud API integration is disabled.' };
  }
  if (!cfg.configured) {
    setServiceHealth('whatsapp-cloud', {
      status: cfg.partiallyConfigured ? 'Configuration incomplete' : 'Not configured',
      lastError: `Missing WhatsApp settings: ${cfg.missingFields.join(', ')}`,
    });
    return {
      ok: false,
      status: 503,
      error: `WhatsApp Cloud API is not configured. Missing: ${cfg.missingFields.join(', ')}.`,
    };
  }

  const normalizedPhone = params.to.replace(/\D/g, '');
  if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
    return { ok: false, status: 400, error: 'Invalid WhatsApp recipient phone number.' };
  }

  if (isWhatsAppOptedOut(normalizedPhone)) {
    waLogs.unshift({
      id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      societyId: params.societyId,
      recipient: normalizedPhone.replace(/(\d{2})\d+(\d{4})/, '$1******$2'),
      templateName: params.templateName,
      idempotencyKey: params.idempotencyKey || 'opt_out',
      status: 'opted_out',
      error: 'Recipient has opted out of WhatsApp notifications.',
    });
    return { ok: false, status: 422, error: 'Recipient has opted out of WhatsApp notifications.' };
  }

  const idemKey = params.idempotencyKey || `${params.societyId}:${normalizedPhone}:${params.templateName}:${(params.bodyParameters || []).join('|')}`;
  if (processedIdempotencyKeys.has(idemKey)) {
    const prev = processedIdempotencyKeys.get(idemKey)!;
    waLogs.unshift({
      ...prev,
      id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      status: 'duplicate_skipped',
    });
    return { ok: true, status: 200, wamid: prev.wamid, duplicate: true };
  }

  const endpoint = `https://graph.facebook.com/${cfg.graphApiVersion}/${cfg.phoneNumberId}/messages`;
  const components =
    params.bodyParameters && params.bodyParameters.length > 0
      ? [
          {
            type: 'body',
            parameters: params.bodyParameters.map((text) => ({ type: 'text', text })),
          },
        ]
      : [];

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizedPhone,
        type: 'template',
        template: {
          name: params.templateName,
          language: { code: params.languageCode || 'en' },
          ...(components.length > 0 ? { components } : {}),
        },
      }),
    });

    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const errObj = (body.error ?? {}) as Record<string, unknown>;
      const errorMsg = String(errObj.message || `Meta Graph API returned HTTP ${response.status}`);
      waLogs.unshift({
        id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        societyId: params.societyId,
        recipient: normalizedPhone.replace(/(\d{2})\d+(\d{4})/, '$1******$2'),
        templateName: params.templateName,
        idempotencyKey: idemKey,
        status: 'failed',
        error: errorMsg,
      });
      setServiceHealth('whatsapp-cloud', { status: 'Error', lastError: errorMsg });
      return { ok: false, status: response.status, error: errorMsg };
    }

    const messages = Array.isArray(body.messages) ? (body.messages as Array<Record<string, unknown>>) : [];
    const wamid = String(messages[0]?.id || `wamid_${Date.now()}`);
    const entry: WhatsAppLogEntry = {
      id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      societyId: params.societyId,
      recipient: normalizedPhone.replace(/(\d{2})\d+(\d{4})/, '$1******$2'),
      templateName: params.templateName,
      wamid,
      idempotencyKey: idemKey,
      status: 'sent',
    };
    waLogs.unshift(entry);
    processedIdempotencyKeys.set(idemKey, entry);
    setServiceHealth('whatsapp-cloud', { status: 'Connected', lastError: null });
    return { ok: true, status: 200, wamid };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network error calling Meta Graph API.';
    setServiceHealth('whatsapp-cloud', { status: 'Error', lastError: message });
    return { ok: false, status: 502, error: message };
  }
}

export async function testWhatsAppConnection(): Promise<{
  connected: boolean;
  status: 'Connected' | 'Not configured' | 'Configuration incomplete' | 'Error' | 'Disabled';
  verifiedName?: string;
  approvedTemplatesCount?: number;
  error?: string;
}> {
  const cfg = getWhatsAppConfig();
  if (!cfg.enabled) {
    setServiceHealth('whatsapp-cloud', { status: 'Disabled', lastError: null });
    return { connected: false, status: 'Disabled' };
  }
  if (!cfg.configured) {
    const status = cfg.partiallyConfigured ? 'Configuration incomplete' : 'Not configured';
    const error = `Missing required WhatsApp settings: ${cfg.missingFields.join(', ')}`;
    setServiceHealth('whatsapp-cloud', { status, lastError: error });
    return { connected: false, status, error };
  }

  try {
    const phoneUrl = `https://graph.facebook.com/${cfg.graphApiVersion}/${cfg.phoneNumberId}?fields=verified_name,display_phone_number,quality_rating`;
    const response = await fetchImpl(phoneUrl, {
      headers: { Authorization: `Bearer ${cfg.accessToken}` },
    });
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const errObj = (body.error ?? {}) as Record<string, unknown>;
      const error = String(errObj.message || `Meta Graph API returned HTTP ${response.status}`);
      setServiceHealth('whatsapp-cloud', { status: 'Error', lastError: error });
      return { connected: false, status: 'Error', error };
    }

    // Also inspect WABA message templates approval status
    let approvedTemplatesCount = 0;
    try {
      const tplUrl = `https://graph.facebook.com/${cfg.graphApiVersion}/${cfg.businessAccountId}/message_templates?fields=name,status&limit=50`;
      const tplRes = await fetchImpl(tplUrl, {
        headers: { Authorization: `Bearer ${cfg.accessToken}` },
      });
      if (tplRes.ok) {
        const tplBody = (await tplRes.json()) as { data?: Array<{ name: string; status: string }> };
        for (const t of tplBody.data ?? []) {
          if (t.status === 'APPROVED' || t.status === 'PENDING' || t.status === 'REJECTED') {
            templateStatusOverrides.set(t.name, t.status);
          }
          if (t.status === 'APPROVED') approvedTemplatesCount += 1;
        }
      }
    } catch {
      // Non-fatal; phone number check already passed
    }

    const verifiedName = String(body.verified_name || body.display_phone_number || cfg.phoneNumberId);
    setServiceHealth('whatsapp-cloud', {
      status: 'Connected',
      lastError: null,
      details: { verifiedName, approvedTemplatesCount },
    });
    return { connected: true, status: 'Connected', verifiedName, approvedTemplatesCount };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to reach Meta Graph API.';
    setServiceHealth('whatsapp-cloud', { status: 'Error', lastError: message });
    return { connected: false, status: 'Error', error: message };
  }
}
