import crypto from 'node:crypto';
import { getRazorpayConfig, setServiceHealth } from '../config/secrets.ts';
import { logEvent } from '../lib/logger.ts';

/**
 * STRICT PAYMENT SEPARATION:
 * - SaaS Subscription Payments ("saas_subscription"): Billed to societies for HousingPilot platform usage.
 * - Society Resident Payments ("society_resident_payment"): Collected on behalf of a specific society
 *   via that society's own merchant / Razorpay Route connected account configuration. Never mixed with SaaS revenue.
 */
export type PaymentChannelDomain = 'saas_subscription' | 'society_resident_payment';

export interface SaasSubscriptionPlan {
  id: string;
  code: 'basic' | 'professional' | 'enterprise' | 'enterprise_plus';
  name: string;
  baseMonthlyInr: number;
  perOccupiedFlatInr: number;
  isCustomPricing: boolean;
  aiMonthlyLimit: number;
  smsMonthlyLimit: number;
  whatsappMonthlyLimit: number;
  trialDays: number;
  gracePeriodDays: number;
  gstPercent: number;
  updatedAt: string;
}

export interface SocietyMerchantAccountConfig {
  societyId: string;
  accountMode: 'razorpay_route_linked' | 'society_own_merchant';
  linkedAccountId?: string;
  merchantDisplayName: string;
  settlementBankMasked?: string;
  kycStatus: 'Not Configured' | 'Pending Verification' | 'Verified';
  updatedAt: string;
}

export interface PaymentAuditRecord {
  id: string;
  timestamp: string;
  domain: PaymentChannelDomain;
  societyId: string;
  orderId: string;
  paymentId?: string;
  refundId?: string;
  amountInr: number;
  currency: string;
  mode: 'test' | 'live';
  status: 'order_created' | 'verified_paid' | 'failed' | 'refunded' | 'webhook_processed';
  referenceId: string; // planCode or invoiceNumber
  linkedAccountId?: string;
  note?: string;
}

const DEFAULT_SAAS_PLANS: SaasSubscriptionPlan[] = [
  {
    id: 'plan_basic',
    code: 'basic',
    name: 'Basic',
    baseMonthlyInr: 299,
    perOccupiedFlatInr: 3,
    isCustomPricing: false,
    aiMonthlyLimit: 50,
    smsMonthlyLimit: 500,
    whatsappMonthlyLimit: 1000,
    trialDays: 14,
    gracePeriodDays: 7,
    gstPercent: 18,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'plan_professional',
    code: 'professional',
    name: 'Professional',
    baseMonthlyInr: 499,
    perOccupiedFlatInr: 4,
    isCustomPricing: false,
    aiMonthlyLimit: 250,
    smsMonthlyLimit: 2500,
    whatsappMonthlyLimit: 5000,
    trialDays: 14,
    gracePeriodDays: 7,
    gstPercent: 18,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'plan_enterprise',
    code: 'enterprise',
    name: 'Enterprise',
    baseMonthlyInr: 999,
    perOccupiedFlatInr: 5,
    isCustomPricing: false,
    aiMonthlyLimit: 1000,
    smsMonthlyLimit: 10000,
    whatsappMonthlyLimit: 25000,
    trialDays: 30,
    gracePeriodDays: 14,
    gstPercent: 18,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'plan_enterprise_plus',
    code: 'enterprise_plus',
    name: 'Enterprise Plus',
    baseMonthlyInr: 0,
    perOccupiedFlatInr: 0,
    isCustomPricing: true,
    aiMonthlyLimit: 10000,
    smsMonthlyLimit: 100000,
    whatsappMonthlyLimit: 250000,
    trialDays: 30,
    gracePeriodDays: 30,
    gstPercent: 18,
    updatedAt: new Date().toISOString(),
  },
];

type FetchLike = typeof fetch;
let fetchImpl: FetchLike = globalThis.fetch.bind(globalThis);

let saasPlans: SaasSubscriptionPlan[] = DEFAULT_SAAS_PLANS.map((p) => ({ ...p }));
const societyMerchantAccounts = new Map<string, SocietyMerchantAccountConfig>();
const paymentAuditLogs: PaymentAuditRecord[] = [];
const processedWebhookEvents = new Set<string>();
const createdOrders = new Map<string, PaymentAuditRecord>();

export function setRazorpayFetchForTests(fn: FetchLike | null): void {
  fetchImpl = fn ?? globalThis.fetch.bind(globalThis);
}

export function resetRazorpayStateForTests(): void {
  saasPlans = DEFAULT_SAAS_PLANS.map((p) => ({ ...p }));
  societyMerchantAccounts.clear();
  paymentAuditLogs.length = 0;
  processedWebhookEvents.clear();
  createdOrders.clear();
}

export function getSaasSubscriptionPlans(): SaasSubscriptionPlan[] {
  return saasPlans.map((p) => ({ ...p }));
}

export function updateSaasSubscriptionPlan(
  code: SaasSubscriptionPlan['code'],
  patch: Partial<Omit<SaasSubscriptionPlan, 'id' | 'code'>>
): SaasSubscriptionPlan | null {
  const idx = saasPlans.findIndex((p) => p.code === code);
  if (idx === -1) return null;
  saasPlans[idx] = {
    ...saasPlans[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  return { ...saasPlans[idx] };
}

export function calculateSaasSubscriptionQuote(params: {
  planCode: SaasSubscriptionPlan['code'];
  occupiedFlats: number;
  discountPercent?: number;
  customAmountInr?: number;
}) {
  const plan = saasPlans.find((p) => p.code === params.planCode);
  if (!plan) {
    throw new Error(`Unknown subscription plan: ${params.planCode}`);
  }
  const flats = Math.max(0, Math.floor(params.occupiedFlats));
  const rawSubtotal = plan.isCustomPricing
    ? Math.max(0, Number(params.customAmountInr ?? 0))
    : plan.baseMonthlyInr + flats * plan.perOccupiedFlatInr;
  const discountPct = Math.min(50, Math.max(0, Number(params.discountPercent ?? 0)));
  const discountAmount = Math.round((rawSubtotal * discountPct) / 100);
  const taxableAmount = Math.max(0, rawSubtotal - discountAmount);
  const gstAmount = Math.round((taxableAmount * plan.gstPercent) / 100);
  const totalPayableInr = taxableAmount + gstAmount;

  return {
    plan,
    occupiedFlats: flats,
    rawSubtotal,
    discountPercent: discountPct,
    discountAmount,
    taxableAmount,
    gstPercent: plan.gstPercent,
    gstAmount,
    totalPayableInr,
  };
}

export function setSocietyMerchantAccount(config: Omit<SocietyMerchantAccountConfig, 'updatedAt'>): SocietyMerchantAccountConfig {
  const saved: SocietyMerchantAccountConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  societyMerchantAccounts.set(config.societyId, saved);
  return saved;
}

export function getSocietyMerchantAccount(societyId: string): SocietyMerchantAccountConfig | null {
  return societyMerchantAccounts.get(societyId) ?? null;
}

export function getPaymentAuditLogs(domain?: PaymentChannelDomain, societyId?: string): PaymentAuditRecord[] {
  return paymentAuditLogs
    .filter((r) => (!domain || r.domain === domain) && (!societyId || r.societyId === societyId))
    .slice(0, 100);
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function createRazorpayOrder(params: {
  domain: PaymentChannelDomain;
  societyId: string;
  amountInr: number;
  referenceId: string;
  notes?: Record<string, string>;
}): Promise<{
  ok: boolean;
  status: number;
  order?: {
    id: string;
    amountPaise: number;
    amountInr: number;
    currency: string;
    keyId: string;
    mode: 'test' | 'live';
    domain: PaymentChannelDomain;
    linkedAccountId?: string;
  };
  error?: string;
}> {
  const cfg = getRazorpayConfig();
  if (!cfg.enabled) {
    return { ok: false, status: 503, error: 'Razorpay integration is currently disabled.' };
  }
  if (!cfg.configured) {
    setServiceHealth('razorpay', {
      status: cfg.partiallyConfigured ? 'Configuration incomplete' : 'Not configured',
      lastError: `Missing Razorpay keys: ${cfg.missingFields.join(', ')}`,
    });
    return {
      ok: false,
      status: 503,
      error: `Razorpay is not configured. Missing: ${cfg.missingFields.join(', ')}.`,
    };
  }

  // Test/Live mode guardrail: reject mismatched key prefixes
  if (cfg.mode === 'test' && cfg.keyId.startsWith('rzp_live_')) {
    return {
      ok: false,
      status: 400,
      error: 'Guardrail blocked order: RAZORPAY_MODE is "test" but a live key (rzp_live_*) is configured.',
    };
  }
  if (cfg.mode === 'live' && cfg.keyId.startsWith('rzp_test_')) {
    return {
      ok: false,
      status: 400,
      error: 'Guardrail blocked order: RAZORPAY_MODE is "live" but a test key (rzp_test_*) is configured.',
    };
  }

  if (!Number.isFinite(params.amountInr) || params.amountInr <= 0) {
    return { ok: false, status: 400, error: 'Order amount must be a positive INR value.' };
  }

  // Enforce strict separation: Society resident payments MUST have a configured society merchant account
  let linkedAccountId: string | undefined;
  if (params.domain === 'society_resident_payment') {
    const merchant = societyMerchantAccounts.get(params.societyId);
    if (!merchant || merchant.kycStatus !== 'Verified') {
      return {
        ok: false,
        status: 422,
        error:
          'Society resident payment account is not verified. Configure a separate society merchant / Razorpay Route linked account so resident dues are never mixed with HousingPilot SaaS revenue.',
      };
    }
    linkedAccountId = merchant.linkedAccountId;
  }

  const amountPaise = Math.round(params.amountInr * 100);
  const authHeader = `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`;
  const orderBody: Record<string, unknown> = {
    amount: amountPaise,
    currency: 'INR',
    receipt: `${params.domain === 'saas_subscription' ? 'SAAS' : 'SOC'}_${params.referenceId}`.slice(0, 40),
    notes: {
      domain: params.domain,
      societyId: params.societyId,
      referenceId: params.referenceId,
      ...(params.notes ?? {}),
    },
  };

  if (params.domain === 'society_resident_payment' && linkedAccountId) {
    orderBody.transfers = [
      {
        account: linkedAccountId,
        amount: amountPaise,
        currency: 'INR',
        notes: { societyId: params.societyId, invoiceRef: params.referenceId },
      },
    ];
  }

  try {
    const response = await fetchImpl('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(orderBody),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const errObj = (data.error ?? {}) as Record<string, unknown>;
      const error = String(errObj.description || errObj.reason || `Razorpay order creation failed (HTTP ${response.status})`);
      setServiceHealth('razorpay', { status: 'Error', lastError: error });
      return { ok: false, status: response.status, error };
    }

    const orderId = String(data.id || '');
    const record: PaymentAuditRecord = {
      id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      domain: params.domain,
      societyId: params.societyId,
      orderId,
      amountInr: params.amountInr,
      currency: 'INR',
      mode: cfg.mode,
      status: 'order_created',
      referenceId: params.referenceId,
      linkedAccountId,
    };
    createdOrders.set(orderId, record);
    paymentAuditLogs.unshift(record);
    setServiceHealth('razorpay', { status: 'Connected', lastError: null, details: { mode: cfg.mode } });

    return {
      ok: true,
      status: 200,
      order: {
        id: orderId,
        amountPaise,
        amountInr: params.amountInr,
        currency: 'INR',
        keyId: cfg.keyId, // Public Key ID only — NEVER keySecret!
        mode: cfg.mode,
        domain: params.domain,
        linkedAccountId,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network error calling Razorpay API.';
    setServiceHealth('razorpay', { status: 'Error', lastError: message });
    return { ok: false, status: 502, error: message };
  }
}

export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  societyId: string;
  domain: PaymentChannelDomain;
}): { verified: boolean; error?: string; record?: PaymentAuditRecord } {
  const cfg = getRazorpayConfig();
  if (!cfg.keySecret) {
    return { verified: false, error: 'RAZORPAY_KEY_SECRET is not configured on the server.' };
  }
  const expected = crypto
    .createHmac('sha256', cfg.keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');

  if (!timingSafeHexEqual(params.signature.trim(), expected)) {
    logEvent('WARNING', 'razorpayService', 'Rejected invalid Razorpay payment signature', {
      orderId: params.orderId,
      societyId: params.societyId,
    });
    return { verified: false, error: 'Payment signature verification failed. Payment is NOT marked paid.' };
  }

  const existing = createdOrders.get(params.orderId);
  const record: PaymentAuditRecord = {
    id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    domain: existing?.domain ?? params.domain,
    societyId: existing?.societyId ?? params.societyId,
    orderId: params.orderId,
    paymentId: params.paymentId,
    amountInr: existing?.amountInr ?? 0,
    currency: 'INR',
    mode: cfg.mode,
    status: 'verified_paid',
    referenceId: existing?.referenceId ?? params.orderId,
    linkedAccountId: existing?.linkedAccountId,
  };
  paymentAuditLogs.unshift(record);
  return { verified: true, record };
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer, signatureHeader?: string): boolean {
  const cfg = getRazorpayConfig();
  if (!cfg.webhookSecret || !signatureHeader) return false;
  const expected = crypto.createHmac('sha256', cfg.webhookSecret).update(rawBody).digest('hex');
  return timingSafeHexEqual(signatureHeader.trim(), expected);
}

export function processRazorpayWebhookEvent(params: {
  eventId: string;
  event: string;
  payload: Record<string, unknown>;
}): { ok: boolean; duplicate: boolean; status: string } {
  if (processedWebhookEvents.has(params.eventId)) {
    return { ok: true, duplicate: true, status: 'duplicate_ignored' };
  }
  processedWebhookEvents.add(params.eventId);

  const paymentEntity = ((params.payload.payment as Record<string, unknown> | undefined)?.entity ?? {}) as Record<string, unknown>;
  const notes = (paymentEntity.notes ?? {}) as Record<string, unknown>;
  const domain = (notes.domain === 'society_resident_payment' ? 'society_resident_payment' : 'saas_subscription') as PaymentChannelDomain;
  const societyId = String(notes.societyId || 'platform');
  const orderId = String(paymentEntity.order_id || '');
  const paymentId = String(paymentEntity.id || '');
  const amountInr = Number(paymentEntity.amount || 0) / 100;

  let auditStatus: PaymentAuditRecord['status'] = 'webhook_processed';
  if (params.event === 'payment.captured' || params.event === 'order.paid') {
    auditStatus = 'verified_paid';
  } else if (params.event === 'payment.failed') {
    auditStatus = 'failed';
  } else if (params.event.startsWith('refund.')) {
    auditStatus = 'refunded';
  }

  paymentAuditLogs.unshift({
    id: `wh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    domain,
    societyId,
    orderId,
    paymentId,
    amountInr,
    currency: 'INR',
    mode: getRazorpayConfig().mode,
    status: auditStatus,
    referenceId: String(notes.referenceId || params.event),
    note: `Webhook ${params.event} (${params.eventId})`,
  });

  logEvent('INFO', 'razorpayService', 'Processed Razorpay webhook event', {
    eventId: params.eventId,
    event: params.event,
    domain,
    societyId,
  });

  return { ok: true, duplicate: false, status: auditStatus };
}

export async function initiateRazorpayRefund(params: {
  paymentId: string;
  amountInr?: number;
  societyId: string;
  domain: PaymentChannelDomain;
  reason?: string;
}): Promise<{ ok: boolean; status: number; refundId?: string; error?: string }> {
  const cfg = getRazorpayConfig();
  if (!cfg.configured) {
    return { ok: false, status: 503, error: 'Razorpay credentials are not configured.' };
  }

  const authHeader = `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`;
  const body: Record<string, unknown> = {
    notes: { societyId: params.societyId, domain: params.domain, reason: params.reason || 'Admin refund' },
  };
  if (params.amountInr && params.amountInr > 0) {
    body.amount = Math.round(params.amountInr * 100);
  }

  try {
    const response = await fetchImpl(`https://api.razorpay.com/v1/payments/${encodeURIComponent(params.paymentId)}/refund`, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const errObj = (data.error ?? {}) as Record<string, unknown>;
      return {
        ok: false,
        status: response.status,
        error: String(errObj.description || `Razorpay refund failed (HTTP ${response.status})`),
      };
    }

    const refundId = String(data.id || `rfnd_${Date.now()}`);
    paymentAuditLogs.unshift({
      id: `rf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      domain: params.domain,
      societyId: params.societyId,
      orderId: String(data.order_id || ''),
      paymentId: params.paymentId,
      refundId,
      amountInr: Number(data.amount || 0) / 100,
      currency: 'INR',
      mode: cfg.mode,
      status: 'refunded',
      referenceId: params.paymentId,
      note: params.reason,
    });

    return { ok: true, status: 200, refundId };
  } catch (error) {
    return {
      ok: false,
      status: 502,
      error: error instanceof Error ? error.message : 'Network error initiating Razorpay refund.',
    };
  }
}

export async function testRazorpayConnection(): Promise<{
  connected: boolean;
  status: 'Connected' | 'Not configured' | 'Configuration incomplete' | 'Error' | 'Disabled';
  mode?: 'test' | 'live';
  error?: string;
}> {
  const cfg = getRazorpayConfig();
  if (!cfg.enabled) {
    setServiceHealth('razorpay', { status: 'Disabled', lastError: null });
    return { connected: false, status: 'Disabled' };
  }
  if (!cfg.configured) {
    const status = cfg.partiallyConfigured ? 'Configuration incomplete' : 'Not configured';
    const error = `Missing required Razorpay settings: ${cfg.missingFields.join(', ')}`;
    setServiceHealth('razorpay', { status, lastError: error });
    return { connected: false, status, error };
  }

  try {
    const authHeader = `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`;
    const response = await fetchImpl('https://api.razorpay.com/v1/orders?count=1', {
      method: 'GET',
      headers: { Authorization: authHeader },
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      const errObj = (data.error ?? {}) as Record<string, unknown>;
      const error = String(errObj.description || `Razorpay authentication failed (HTTP ${response.status})`);
      setServiceHealth('razorpay', { status: 'Error', lastError: error });
      return { connected: false, status: 'Error', mode: cfg.mode, error };
    }
    setServiceHealth('razorpay', { status: 'Connected', lastError: null, details: { mode: cfg.mode } });
    return { connected: true, status: 'Connected', mode: cfg.mode };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to reach Razorpay API.';
    setServiceHealth('razorpay', { status: 'Error', lastError: message });
    return { connected: false, status: 'Error', mode: cfg.mode, error: message };
  }
}
