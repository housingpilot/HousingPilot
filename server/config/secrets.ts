/**
 * Server-Side Secret & Integration Configuration Registry
 *
 * SECURITY INVARIANTS:
 * - Secrets NEVER leave the server process or appear in API responses.
 * - GEMINI_API_KEY is read strictly from process.env.GEMINI_API_KEY and is NEVER editable via UI.
 * - Third-party provider overrides entered via Super Admin Configure modals are kept strictly
 *   in server process memory (for immediate connection testing) and documented for Secret Manager
 *   persistence on Cloud Run. Never written to Firestore or browser storage.
 */

export type ServiceId =
  | 'firebase-auth'
  | 'cloud-firestore'
  | 'firebase-storage'
  | 'google-cloud-run'
  | 'gemini-api'
  | 'msg91-sms'
  | 'whatsapp-cloud'
  | 'razorpay';

export type IntegrationStatus =
  | 'Not configured'
  | 'Configuration incomplete'
  | 'Connected'
  | 'Error'
  | 'Disabled';

export interface IntegrationRuntimeState {
  status: IntegrationStatus;
  enabled: boolean;
  lastCheckedAt: string | null;
  lastError: string | null;
  details?: Record<string, unknown>;
}

interface ProviderRuntimeOverrides {
  msg91: {
    authKey?: string;
    senderId?: string;
    templateId?: string;
    otpTemplateId?: string;
    dltEntityId?: string;
    baseUrl?: string;
    enabled: boolean;
  };
  whatsapp: {
    accessToken?: string;
    phoneNumberId?: string;
    businessAccountId?: string;
    appSecret?: string;
    verifyToken?: string;
    graphApiVersion?: string;
    enabled: boolean;
  };
  razorpay: {
    keyId?: string;
    keySecret?: string;
    webhookSecret?: string;
    mode?: 'test' | 'live';
    enabled: boolean;
  };
}

const overrides: ProviderRuntimeOverrides = {
  msg91: { enabled: true },
  whatsapp: { enabled: true },
  razorpay: { enabled: true },
};

const healthStates: Record<ServiceId, IntegrationRuntimeState> = {
  'firebase-auth': { status: 'Not configured', enabled: true, lastCheckedAt: null, lastError: null },
  'cloud-firestore': { status: 'Not configured', enabled: true, lastCheckedAt: null, lastError: null },
  'firebase-storage': { status: 'Not configured', enabled: true, lastCheckedAt: null, lastError: null },
  'google-cloud-run': { status: 'Connected', enabled: true, lastCheckedAt: new Date().toISOString(), lastError: null },
  'gemini-api': { status: 'Not configured', enabled: true, lastCheckedAt: null, lastError: null },
  'msg91-sms': { status: 'Not configured', enabled: true, lastCheckedAt: null, lastError: null },
  'whatsapp-cloud': { status: 'Not configured', enabled: true, lastCheckedAt: null, lastError: null },
  razorpay: { status: 'Not configured', enabled: true, lastCheckedAt: null, lastError: null },
};

function clean(val?: string): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed || trimmed.startsWith('MY_')) return '';
  return trimmed;
}

export function getGeminiSecret(): { apiKey: string; configured: boolean } {
  const apiKey = clean(process.env.GEMINI_API_KEY);
  return { apiKey, configured: apiKey.length > 0 };
}

export function getMsg91Config() {
  const authKey = clean(overrides.msg91.authKey || process.env.MSG91_AUTH_KEY);
  const senderId = clean(overrides.msg91.senderId || process.env.MSG91_SENDER_ID);
  const templateId = clean(overrides.msg91.templateId || process.env.MSG91_TEMPLATE_ID);
  const otpTemplateId = clean(overrides.msg91.otpTemplateId || process.env.MSG91_OTP_TEMPLATE_ID);
  const dltEntityId = clean(overrides.msg91.dltEntityId || process.env.MSG91_DLT_ENTITY_ID);
  const baseUrl = clean(overrides.msg91.baseUrl || process.env.MSG91_BASE_URL) || 'https://control.msg91.com/api/v5';
  const enabled = overrides.msg91.enabled;
  const missingFields: string[] = [];
  if (!authKey) missingFields.push('MSG91_AUTH_KEY');
  if (!senderId) missingFields.push('MSG91_SENDER_ID');
  if (!templateId) missingFields.push('MSG91_TEMPLATE_ID');
  return {
    authKey,
    senderId,
    templateId,
    otpTemplateId,
    dltEntityId,
    baseUrl,
    enabled,
    configured: missingFields.length === 0,
    partiallyConfigured: Boolean(authKey || senderId || templateId) && missingFields.length > 0,
    missingFields,
  };
}

export function getWhatsAppConfig() {
  const accessToken = clean(overrides.whatsapp.accessToken || process.env.WHATSAPP_ACCESS_TOKEN);
  const phoneNumberId = clean(overrides.whatsapp.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID);
  const businessAccountId = clean(overrides.whatsapp.businessAccountId || process.env.WHATSAPP_BUSINESS_ACCOUNT_ID);
  const appSecret = clean(overrides.whatsapp.appSecret || process.env.WHATSAPP_APP_SECRET);
  const verifyToken = clean(overrides.whatsapp.verifyToken || process.env.WHATSAPP_VERIFY_TOKEN);
  const graphApiVersion = clean(overrides.whatsapp.graphApiVersion || process.env.META_GRAPH_API_VERSION) || 'v21.0';
  const enabled = overrides.whatsapp.enabled;
  const missingFields: string[] = [];
  if (!accessToken) missingFields.push('WHATSAPP_ACCESS_TOKEN');
  if (!phoneNumberId) missingFields.push('WHATSAPP_PHONE_NUMBER_ID');
  if (!businessAccountId) missingFields.push('WHATSAPP_BUSINESS_ACCOUNT_ID');
  if (!appSecret) missingFields.push('WHATSAPP_APP_SECRET');
  if (!verifyToken) missingFields.push('WHATSAPP_VERIFY_TOKEN');
  return {
    accessToken,
    phoneNumberId,
    businessAccountId,
    appSecret,
    verifyToken,
    graphApiVersion,
    enabled,
    configured: missingFields.length === 0,
    partiallyConfigured:
      Boolean(accessToken || phoneNumberId || businessAccountId || appSecret || verifyToken) &&
      missingFields.length > 0,
    missingFields,
  };
}

export function getRazorpayConfig() {
  const keyId = clean(overrides.razorpay.keyId || process.env.RAZORPAY_KEY_ID);
  const keySecret = clean(overrides.razorpay.keySecret || process.env.RAZORPAY_KEY_SECRET);
  const webhookSecret = clean(overrides.razorpay.webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET);
  const envMode = (overrides.razorpay.mode || process.env.RAZORPAY_MODE || (keyId.startsWith('rzp_live_') ? 'live' : 'test')) as 'test' | 'live';
  const enabled = overrides.razorpay.enabled;
  const missingFields: string[] = [];
  if (!keyId) missingFields.push('RAZORPAY_KEY_ID');
  if (!keySecret) missingFields.push('RAZORPAY_KEY_SECRET');
  if (!webhookSecret) missingFields.push('RAZORPAY_WEBHOOK_SECRET');
  return {
    keyId,
    keySecret,
    webhookSecret,
    mode: envMode,
    enabled,
    configured: missingFields.length === 0,
    partiallyConfigured: Boolean(keyId || keySecret || webhookSecret) && missingFields.length > 0,
    missingFields,
  };
}

export function updateMsg91Config(input: Partial<ProviderRuntimeOverrides['msg91']>): void {
  if (typeof input.enabled === 'boolean') overrides.msg91.enabled = input.enabled;
  if (input.authKey !== undefined && input.authKey.trim()) overrides.msg91.authKey = input.authKey.trim();
  if (input.senderId !== undefined) overrides.msg91.senderId = input.senderId.trim();
  if (input.templateId !== undefined) overrides.msg91.templateId = input.templateId.trim();
  if (input.otpTemplateId !== undefined) overrides.msg91.otpTemplateId = input.otpTemplateId.trim();
  if (input.dltEntityId !== undefined) overrides.msg91.dltEntityId = input.dltEntityId.trim();
  if (input.baseUrl !== undefined && input.baseUrl.trim()) overrides.msg91.baseUrl = input.baseUrl.trim();
}

export function updateWhatsAppConfig(input: Partial<ProviderRuntimeOverrides['whatsapp']>): void {
  if (typeof input.enabled === 'boolean') overrides.whatsapp.enabled = input.enabled;
  if (input.accessToken !== undefined && input.accessToken.trim()) overrides.whatsapp.accessToken = input.accessToken.trim();
  if (input.phoneNumberId !== undefined) overrides.whatsapp.phoneNumberId = input.phoneNumberId.trim();
  if (input.businessAccountId !== undefined) overrides.whatsapp.businessAccountId = input.businessAccountId.trim();
  if (input.appSecret !== undefined && input.appSecret.trim()) overrides.whatsapp.appSecret = input.appSecret.trim();
  if (input.verifyToken !== undefined && input.verifyToken.trim()) overrides.whatsapp.verifyToken = input.verifyToken.trim();
  if (input.graphApiVersion !== undefined && input.graphApiVersion.trim()) overrides.whatsapp.graphApiVersion = input.graphApiVersion.trim();
}

export function updateRazorpayConfig(input: Partial<ProviderRuntimeOverrides['razorpay']>): void {
  if (typeof input.enabled === 'boolean') overrides.razorpay.enabled = input.enabled;
  if (input.keyId !== undefined) overrides.razorpay.keyId = input.keyId.trim();
  if (input.keySecret !== undefined && input.keySecret.trim()) overrides.razorpay.keySecret = input.keySecret.trim();
  if (input.webhookSecret !== undefined && input.webhookSecret.trim()) overrides.razorpay.webhookSecret = input.webhookSecret.trim();
  if (input.mode === 'test' || input.mode === 'live') overrides.razorpay.mode = input.mode;
}

export function resetRuntimeOverridesForTests(): void {
  overrides.msg91 = { enabled: true };
  overrides.whatsapp = { enabled: true };
  overrides.razorpay = { enabled: true };
}

export function setServiceHealth(serviceId: ServiceId, next: Partial<IntegrationRuntimeState>): void {
  healthStates[serviceId] = {
    ...healthStates[serviceId],
    ...next,
    lastCheckedAt: next.lastCheckedAt ?? new Date().toISOString(),
  };
}

export function getServiceHealth(serviceId: ServiceId): IntegrationRuntimeState {
  return { ...healthStates[serviceId] };
}

export function getBootstrapSecret(): string {
  return clean(process.env.BOOTSTRAP_SECRET);
}
