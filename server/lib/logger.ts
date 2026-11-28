/**
 * Structured JSON Logger for Google Cloud Run & Local Dev.
 * Automatically redacts secret/credential fields before serialization.
 */

export type LogSeverity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';

const REDACTED_KEYS = new Set([
  'password',
  'secret',
  'apikey',
  'api_key',
  'authkey',
  'auth_key',
  'token',
  'accesstoken',
  'access_token',
  'authorization',
  'keysecret',
  'key_secret',
  'webhooksecret',
  'webhook_secret',
  'appsecret',
  'app_secret',
  'bootstrapsecret',
  'private_key',
]);

function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('Bearer ') && value.length > 20) {
      return 'Bearer [REDACTED]';
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitize(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const normalized = k.toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (REDACTED_KEYS.has(normalized) || normalized.includes('secret') || normalized.includes('token') || normalized.includes('authkey')) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitize(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function logEvent(
  severity: LogSeverity,
  component: string,
  message: string,
  meta?: Record<string, unknown>
): void {
  const payload = {
    severity,
    timestamp: new Date().toISOString(),
    service: 'housingpilot-api',
    component,
    message,
    ...(meta ? { meta: sanitize(meta) } : {}),
  };

  if (severity === 'ERROR') {
    console.error(JSON.stringify(payload));
  } else if (severity === 'WARNING') {
    console.warn(JSON.stringify(payload));
  } else {
    console.log(JSON.stringify(payload));
  }
}
