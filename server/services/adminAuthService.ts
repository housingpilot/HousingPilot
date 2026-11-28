/**
 * Server-Side Society Admin Invitation Email/SMS Dispatcher & Mandatory 2FA OTP Engine
 *
 * SECURITY INVARIANTS:
 * - OTP codes are generated with crypto.randomInt, salted, and stored ONLY as scrypt hashes.
 * - OTP verification uses crypto.timingSafeEqual, 5-minute TTL, and max 5 attempts.
 * - Rate-limited per authenticated Firebase UID (max 5 OTP dispatches per 10 minutes).
 * - Verified OTP sessions issue HMAC-SHA256 tokens signed with process.env.OTP_SESSION_SECRET
 *   (falling back to an ephemeral in-memory 256-bit key) held strictly in browser React memory.
 * - Email HTML templates escape every interpolated user field to prevent HTML injection.
 * - Never simulates successful email/SMS delivery when provider secrets are absent.
 */

import crypto from 'node:crypto';
import { logEvent } from '../lib/logger.ts';
import { getMsg91Config } from '../config/secrets.ts';
import { sendMsg91Sms } from './msg91Service.ts';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const OTP_RATE_LIMIT_MAX = 5;
const OTP_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// Ephemeral fallback signing key when OTP_SESSION_SECRET is not set in env
const EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = (process.env.OTP_SESSION_SECRET || '').trim();
  return envSecret.length >= 16 ? envSecret : EPHEMERAL_SIGNING_KEY;
}

function cleanEnv(val?: string): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed || trimmed.startsWith('MY_')) return '';
  return trimmed;
}

export function getEmailProviderConfig() {
  const resendApiKey = cleanEnv(process.env.RESEND_API_KEY);
  const sendgridApiKey = cleanEnv(process.env.SENDGRID_API_KEY);
  const fromEmail = cleanEnv(process.env.EMAIL_FROM) || 'noreply@housingpilot.in';
  const provider: 'resend' | 'sendgrid' | 'none' = resendApiKey
    ? 'resend'
    : sendgridApiKey
      ? 'sendgrid'
      : 'none';
  return {
    provider,
    resendApiKey,
    sendgridApiKey,
    fromEmail,
    configured: provider !== 'none',
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeIndianPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return `+${digits}`;
  return '';
}

export function maskPhone(phone: string): string {
  const normalized = normalizeIndianPhone(phone);
  if (normalized.length < 6) return '***';
  return `${normalized.slice(0, 3)} ••••••${normalized.slice(-4)}`;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.toLowerCase().split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}•••@${domain}`;
}

export const CANONICAL_APP_ORIGIN = 'https://housingpilot.ai.studio';

export function normalizeSafeBaseUrl(candidateUrl?: string): string {
  const candidates = [cleanEnv(candidateUrl), cleanEnv(process.env.APP_URL), CANONICAL_APP_ORIGIN];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return `${parsed.origin}`;
      }
    } catch {
      // Ignore malformed candidate
    }
  }
  return CANONICAL_APP_ORIGIN;
}

export function buildSocietyAdminInviteUrl(params: {
  baseUrl?: string;
  societyId: string;
  inviteId: string;
  email: string;
  username?: string;
}): string {
  const origin = normalizeSafeBaseUrl(params.baseUrl);
  // Dedicated Admin & User URL is root "/" (never /superadmin)
  const url = new URL('/', origin);
  url.searchParams.set('society', params.societyId);
  url.searchParams.set('invite', params.inviteId);
  url.searchParams.set('email', params.email.trim().toLowerCase());
  if (params.username?.trim()) {
    url.searchParams.set('username', params.username.trim().toLowerCase());
  }
  return url.toString();
}

// ============================================================================
// USERNAME -> EMAIL DIRECTORY (for Username + Password login convenience)
// ============================================================================
interface UsernameRecord {
  username: string;
  email: string;
  phone: string;
  societyId: string;
  role: string;
  updatedAt: number;
}

const usernameDirectory = new Map<string, UsernameRecord>();

export function registerUsernameMapping(input: {
  username?: string;
  email: string;
  phone?: string;
  societyId: string;
  role: string;
}): void {
  const normalizedUsername = (input.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const normalizedEmail = input.email.trim().toLowerCase();
  if (!normalizedUsername || !normalizedEmail) return;
  usernameDirectory.set(normalizedUsername, {
    username: normalizedUsername,
    email: normalizedEmail,
    phone: normalizeIndianPhone(input.phone || ''),
    societyId: input.societyId,
    role: input.role,
    updatedAt: Date.now(),
  });
}

export function resolveLoginIdentifier(identifier: string): {
  resolvedEmail: string | null;
  maskedPhone?: string;
} {
  const trimmed = identifier.trim().toLowerCase();
  if (!trimmed) return { resolvedEmail: null };
  if (trimmed.includes('@')) {
    return { resolvedEmail: trimmed };
  }
  const match = usernameDirectory.get(trimmed);
  if (!match) return { resolvedEmail: null };
  return {
    resolvedEmail: match.email,
    maskedPhone: match.phone ? maskPhone(match.phone) : undefined,
  };
}

// ============================================================================
// TRANSACTIONAL EMAIL DELIVERY (RESEND / SENDGRID)
// ============================================================================
async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  fetchImpl?: typeof fetch;
}): Promise<{ status: 'sent' | 'not_configured' | 'failed'; message: string }> {
  const cfg = getEmailProviderConfig();
  if (!cfg.configured) {
    return {
      status: 'not_configured',
      message:
        'Transactional email provider is not configured on the server. Set RESEND_API_KEY (or SENDGRID_API_KEY) and EMAIL_FROM in Secrets to send automated emails.',
    };
  }

  const doFetch = params.fetchImpl ?? fetch;

  try {
    if (cfg.provider === 'resend') {
      const response = await doFetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.fromEmail,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        logEvent('ERROR', 'adminAuthService', 'Resend email delivery failed', {
          httpStatus: response.status,
          error: errBody.slice(0, 200),
        });
        return {
          status: 'failed',
          message: `Resend rejected email delivery (HTTP ${response.status}). Check EMAIL_FROM domain verification and RESEND_API_KEY.`,
        };
      }
      return { status: 'sent', message: `Email delivered via Resend to ${params.to}.` };
    }

    // SendGrid v3 Mail Send API
    const response = await doFetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.sendgridApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: params.to }] }],
        from: { email: cfg.fromEmail },
        subject: params.subject,
        content: [
          { type: 'text/plain', value: params.text },
          { type: 'text/html', value: params.html },
        ],
      }),
    });
    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      logEvent('ERROR', 'adminAuthService', 'SendGrid email delivery failed', {
        httpStatus: response.status,
        error: errBody.slice(0, 200),
      });
      return {
        status: 'failed',
        message: `SendGrid rejected email delivery (HTTP ${response.status}). Check EMAIL_FROM sender verification and SENDGRID_API_KEY.`,
      };
    }
    return { status: 'sent', message: `Email delivered via SendGrid to ${params.to}.` };
  } catch (error) {
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : 'Network error sending email.',
    };
  }
}

export async function dispatchAdminInvite(params: {
  baseUrl?: string;
  societyId: string;
  societyName: string;
  inviteId: string;
  recipientEmail: string;
  recipientPhone: string;
  recipientName?: string;
  username?: string;
  role: string;
  invitedByName: string;
  fetchImpl?: typeof fetch;
}) {
  const email = params.recipientEmail.trim().toLowerCase();
  const phone = normalizeIndianPhone(params.recipientPhone);
  const username = (params.username || email.split('@')[0] || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');

  const inviteUrl = buildSocietyAdminInviteUrl({
    baseUrl: params.baseUrl,
    societyId: params.societyId,
    inviteId: params.inviteId,
    email,
    username,
  });

  // Register username mapping for convenient Username + Password login
  registerUsernameMapping({
    username,
    email,
    phone,
    societyId: params.societyId,
    role: params.role,
  });

  const safeSociety = escapeHtml(params.societyName);
  const safeName = escapeHtml(params.recipientName || username || email);
  const safeRole = escapeHtml(params.role);
  const safeEmail = escapeHtml(email);
  const safeUsername = escapeHtml(username);
  const safePhone = escapeHtml(phone || 'Not provided');
  const safeUrl = escapeHtml(inviteUrl);
  const safeInviter = escapeHtml(params.invitedByName);

  const subject = `HousingPilot Invitation: Your ${params.role} Portal for ${params.societyName}`;
  const text = [
    `Hello ${params.recipientName || username || email},`,
    ``,
    `You have been registered as ${params.role} for ${params.societyName} by ${params.invitedByName}.`,
    ``,
    `Open your dedicated Society Admin Portal URL (strictly scoped to ${params.societyName}):`,
    inviteUrl,
    ``,
    `Login Credentials Required:`,
    `- Username: ${username}`,
    `- Email: ${email}`,
    `- Registered Mobile (for OTP): ${phone || 'Not provided'}`,
    `- Password: Set your own password on first visit, then complete 6-digit OTP verification.`,
    ``,
    `Note: Your portal gives you full control over ${params.societyName} only.`,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #F8F7F4; color: #091628;">
      <div style="background: #091628; color: #FFFFFF; padding: 24px; border-radius: 14px 14px 0 0;">
        <div style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #E2A93B; font-weight: 700;">HousingPilot · Society Admin Portal</div>
        <h1 style="margin: 8px 0 0; font-size: 22px; line-height: 1.3;">Welcome to ${safeSociety}</h1>
      </div>
      <div style="background: #FFFFFF; padding: 24px; border: 1px solid #E7E5E4; border-top: none; border-radius: 0 0 14px 14px;">
        <p style="margin-top: 0; font-size: 14px; line-height: 1.6;">Hello <strong>${safeName}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.6;">
          ${safeInviter} has registered you as <strong>${safeRole}</strong> for <strong>${safeSociety}</strong>.
          Your workspace is strictly isolated to your society so you can manage residents, admins, billing, and gate operations independently.
        </p>
        <div style="background: #F8F7F4; border: 1px solid #E7E5E4; border-radius: 10px; padding: 14px 16px; margin: 18px 0; font-size: 13px; line-height: 1.7;">
          <div><strong>Username:</strong> <code>${safeUsername}</code></div>
          <div><strong>Email:</strong> <code>${safeEmail}</code></div>
          <div><strong>Registered Mobile (OTP):</strong> <code>${safePhone}</code></div>
        </div>
        <div style="margin: 24px 0; text-align: center;">
          <a href="${safeUrl}" style="display: inline-block; background: #0D9488; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 24px; border-radius: 8px;">
            Open Society Admin Portal
          </a>
        </div>
        <p style="font-size: 12px; color: #475569; line-height: 1.6;">
          You will be asked to set your password and verify a 6-digit OTP sent to your registered mobile/email before entering the Society Admin dashboard.
        </p>
        <p style="font-size: 11px; color: #64748B; word-break: break-all;">
          Direct Link: ${safeUrl}
        </p>
      </div>
    </div>
  `;

  const emailResult = await sendTransactionalEmail({
    to: email,
    subject,
    html,
    text,
    fetchImpl: params.fetchImpl,
  });

  // Also attempt SMS notification via MSG91 if configured and phone provided
  let smsStatus: 'sent' | 'not_configured' | 'failed' = 'not_configured';
  let smsMessage = 'MSG91 SMS gateway is not configured on the server.';
  const msg91 = getMsg91Config();
  if (phone && msg91.configured) {
    const smsRes = await sendMsg91Sms({
      societyId: params.societyId,
      mobile: phone,
      variables: {
        society: params.societyName,
        role: params.role,
        url: inviteUrl,
      },
      type: 'transactional',
      idempotencyKey: `invite_sms:${params.inviteId}`,
    });
    if (smsRes.ok) {
      smsStatus = 'sent';
      smsMessage = `SMS invite dispatched to ${maskPhone(phone)} via MSG91.`;
    } else {
      smsStatus = 'failed';
      smsMessage = smsRes.error || 'MSG91 rejected the invite SMS.';
    }
  } else if (!phone) {
    smsMessage = 'No mobile number supplied for SMS delivery.';
  }

  logEvent('INFO', 'adminAuthService', 'Dispatched society admin invitation', {
    societyId: params.societyId,
    inviteId: params.inviteId,
    role: params.role,
    emailStatus: emailResult.status,
    smsStatus,
  });

  return {
    ok: true,
    inviteUrl,
    emailStatus: emailResult.status,
    emailMessage: emailResult.message,
    smsStatus,
    smsMessage,
    recipientEmail: email,
    recipientPhone: phone,
    societyName: params.societyName,
    role: params.role,
    username,
  };
}

// ============================================================================
// CRYPTOGRAPHICALLY HARDENED 2FA LOGIN OTP ENGINE
// ============================================================================
interface OtpChallengeRecord {
  challengeId: string;
  uid: string;
  email: string;
  phone: string;
  salt: string;
  codeHashHex: string;
  attempts: number;
  expiresAt: number;
  consumed: boolean;
}

const otpChallenges = new Map<string, OtpChallengeRecord>();
const otpRateTracker = new Map<string, number[]>();

function hashOtpCode(code: string, salt: string): string {
  return crypto.scryptSync(code, salt, 32).toString('hex');
}

function checkOtpRateLimit(uid: string): boolean {
  const now = Date.now();
  const history = (otpRateTracker.get(uid) ?? []).filter((ts) => now - ts < OTP_RATE_LIMIT_WINDOW_MS);
  if (history.length >= OTP_RATE_LIMIT_MAX) {
    otpRateTracker.set(uid, history);
    return false;
  }
  history.push(now);
  otpRateTracker.set(uid, history);
  return true;
}

export async function requestLoginOtp(params: {
  uid: string;
  email: string;
  phone?: string;
  societyId?: string;
  channel?: 'sms' | 'any';
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  status: number;
  challengeId?: string;
  channels?: Array<'sms' | 'email'>;
  maskedDestination?: string;
  expiresInSeconds?: number;
  configured?: boolean;
  error?: string;
}> {
  if (!checkOtpRateLimit(params.uid)) {
    return {
      ok: false,
      status: 429,
      error: 'Too many OTP requests. Please wait 10 minutes before requesting another code.',
    };
  }

  const channelMode = params.channel ?? 'any';
  const normalizedEmail = params.email.trim().toLowerCase();
  const normalizedPhone = normalizeIndianPhone(params.phone || '');
  const msg91 = getMsg91Config();
  const emailCfg = getEmailProviderConfig();

  if (channelMode === 'sms') {
    if (!normalizedPhone) {
      return {
        ok: false,
        status: 400,
        configured: msg91.configured,
        error: 'A valid registered mobile number (with country code, e.g. +919876543210) is required to send SMS OTP.',
      };
    }
    if (!msg91.configured) {
      return {
        ok: false,
        status: 503,
        configured: false,
        error:
          'MSG91 SMS OTP gateway is not configured yet on the server (MSG91_AUTH_KEY / MSG91_SENDER_ID / MSG91_TEMPLATE_ID). Configure MSG91 SMS in Secrets or verify using Firebase Phone SMS OTP below.',
      };
    }
  } else if (!msg91.configured && !emailCfg.configured) {
    return {
      ok: false,
      status: 503,
      configured: false,
      error:
        'No server SMS or Email OTP gateway is configured yet (MSG91_AUTH_KEY or RESEND_API_KEY / SENDGRID_API_KEY). Configure an OTP gateway in Secrets or verify using Firebase Phone SMS OTP below.',
    };
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHashHex = hashOtpCode(otpCode, salt);
  const challengeId = `otp_${crypto.randomBytes(12).toString('hex')}`;

  const deliveredChannels: Array<'sms' | 'email'> = [];
  const deliveryErrors: string[] = [];

  if (normalizedPhone && msg91.configured) {
    const smsRes = await sendMsg91Sms({
      societyId: params.societyId || 'auth',
      mobile: normalizedPhone,
      variables: { otp: otpCode, code: otpCode },
      type: 'otp',
      otp: otpCode,
      idempotencyKey: `login_otp:${challengeId}`,
    });
    if (smsRes.ok) {
      deliveredChannels.push('sms');
    } else {
      deliveryErrors.push(`SMS: ${smsRes.error || 'failed'}`);
    }
  }

  if (channelMode !== 'sms' && normalizedEmail && emailCfg.configured) {
    const emailRes = await sendTransactionalEmail({
      to: normalizedEmail,
      subject: 'Your HousingPilot Admin Login OTP (Valid 5 Minutes)',
      text: `Your HousingPilot 6-digit login verification OTP is: ${otpCode}. This code expires in 5 minutes. Do not share it with anyone.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #F8F7F4; color: #091628;">
          <div style="background: #FFFFFF; border: 1px solid #E7E5E4; border-radius: 12px; padding: 24px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #0D9488; font-weight: 700;">HousingPilot Security Verification</div>
            <h2 style="margin: 8px 0 12px; font-size: 18px;">Your One-Time Login Code</h2>
            <div style="font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.25em; background: #091628; color: #FFFFFF; text-align: center; padding: 16px; border-radius: 10px; margin: 16px 0;">
              ${otpCode}
            </div>
            <p style="font-size: 13px; color: #475569; margin: 0;">This code expires in <strong>5 minutes</strong>. If you did not attempt to sign in to HousingPilot, ignore this message.</p>
          </div>
        </div>
      `,
      fetchImpl: params.fetchImpl,
    });
    if (emailRes.status === 'sent') {
      deliveredChannels.push('email');
    } else {
      deliveryErrors.push(`Email: ${emailRes.message}`);
    }
  }

  if (deliveredChannels.length === 0) {
    return {
      ok: false,
      status: 502,
      configured: true,
      error: `OTP delivery failed (${deliveryErrors.join(' | ') || 'no valid phone/email destination'}).`,
    };
  }

  otpChallenges.set(challengeId, {
    challengeId,
    uid: params.uid,
    email: normalizedEmail,
    phone: normalizedPhone,
    salt,
    codeHashHex,
    attempts: 0,
    expiresAt: Date.now() + OTP_TTL_MS,
    consumed: false,
  });

  const destinations: string[] = [];
  if (deliveredChannels.includes('sms') && normalizedPhone) destinations.push(maskPhone(normalizedPhone));
  if (deliveredChannels.includes('email') && normalizedEmail) destinations.push(maskEmail(normalizedEmail));

  logEvent('INFO', 'adminAuthService', 'Issued 2FA login OTP challenge', {
    uid: params.uid,
    channels: deliveredChannels,
  });

  return {
    ok: true,
    status: 200,
    challengeId,
    channels: deliveredChannels,
    maskedDestination: destinations.join(' & '),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    configured: true,
  };
}

export function signOtpSessionToken(payload: { uid: string; email: string; phone?: string }): string {
  const body = {
    uid: payload.uid,
    email: payload.email.toLowerCase(),
    phone: payload.phone || '',
    iat: Date.now(),
    exp: Date.now() + OTP_SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOtpSessionToken(token: string, expectedUid: string): boolean {
  if (!token || !token.includes('.')) return false;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      uid: string;
      exp: number;
    };
    return parsed.uid === expectedUid && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function verifyLoginOtp(params: {
  uid: string;
  challengeId: string;
  code: string;
}): {
  ok: boolean;
  status: number;
  otpSessionToken?: string;
  error?: string;
} {
  const record = otpChallenges.get(params.challengeId);
  if (!record || record.uid !== params.uid) {
    return { ok: false, status: 400, error: 'Invalid or expired OTP session. Request a new code.' };
  }
  if (record.consumed) {
    return { ok: false, status: 400, error: 'This OTP code has already been used. Request a new code.' };
  }
  if (Date.now() > record.expiresAt) {
    otpChallenges.delete(params.challengeId);
    return { ok: false, status: 400, error: 'OTP expired (5-minute limit). Request a fresh code.' };
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    otpChallenges.delete(params.challengeId);
    return { ok: false, status: 429, error: 'Maximum OTP attempts exceeded. Request a new code.' };
  }

  record.attempts += 1;
  const cleanCode = params.code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, status: 400, error: 'Enter the 6-digit numeric OTP code.' };
  }

  const candidateHash = hashOtpCode(cleanCode, record.salt);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(record.codeHashHex, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - record.attempts);
    return {
      ok: false,
      status: 401,
      error: `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    };
  }

  record.consumed = true;
  otpChallenges.delete(params.challengeId);

  const otpSessionToken = signOtpSessionToken({
    uid: record.uid,
    email: record.email,
    phone: record.phone,
  });

  logEvent('INFO', 'adminAuthService', '2FA login OTP verified successfully', {
    uid: record.uid,
  });

  return {
    ok: true,
    status: 200,
    otpSessionToken,
  };
}

export function resetAdminAuthStateForTests(): void {
  otpChallenges.clear();
  otpRateTracker.clear();
  usernameDirectory.clear();
}
