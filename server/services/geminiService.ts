import { GoogleGenAI } from '@google/genai';
import { getGeminiSecret, setServiceHealth } from '../config/secrets.ts';
import { logEvent } from '../lib/logger.ts';

export const GEMINI_MODEL = 'gemini-4-hydrogen';

export interface AiUsageLogEntry {
  id: string;
  timestamp: string;
  societyId: string;
  societyName: string;
  userUid: string;
  userEmail: string;
  userRole: string;
  workflow: string;
  model: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  status: 'success' | 'error' | 'rate_limited' | 'forbidden';
  errorMessage?: string;
}

export interface GeminiAssistInput {
  societyId: string;
  societyName: string;
  userUid: string;
  userEmail: string;
  userRole: string;
  workflow: string;
  prompt: string;
  planTier?: string;
  contextSnapshot: Record<string, unknown>;
}

const PLAN_AI_LIMITS: Record<string, number> = {
  Basic: 50,
  Standard: 50,
  Professional: 250,
  Growth: 250,
  Enterprise: 1000,
  'Enterprise Plus': 10000,
};

const FINANCIAL_RESTRICTED_ROLES = new Set([
  'Resident / Flat Owner',
  'Tenant',
  'Security Guard',
  'Security Supervisor',
  'Vendor',
]);

const FINANCIAL_KEYWORDS = /\b(bank balance|ledger|expense register|vendor payout|sinking fund|society account|financial statement|budget|other flat.*dues|defaulter list)\b/i;

const usageLogs: AiUsageLogEntry[] = [];

type GeminiCallerFn = (params: {
  model: string;
  systemInstruction: string;
  contents: string;
}) => Promise<{ text: string; promptTokens: number; outputTokens: number }>;

let customCaller: GeminiCallerFn | null = null;

export function setGeminiCallerForTests(fn: GeminiCallerFn | null): void {
  customCaller = fn;
}

export function resetGeminiLogsForTests(): void {
  usageLogs.length = 0;
}

export function getAiMonthlyLimitForPlan(planTier?: string): number {
  return PLAN_AI_LIMITS[planTier || 'Basic'] ?? 50;
}

export function getSocietyMonthlyUsageCount(societyId: string): number {
  const monthPrefix = new Date().toISOString().slice(0, 7);
  return usageLogs.filter(
    (log) => log.societyId === societyId && log.status === 'success' && log.timestamp.startsWith(monthPrefix)
  ).length;
}

export function getAiUsageSummary(filterSocietyId?: string) {
  const filtered = filterSocietyId ? usageLogs.filter((l) => l.societyId === filterSocietyId) : usageLogs;
  const totalRequests = filtered.length;
  const successfulRequests = filtered.filter((l) => l.status === 'success').length;
  const failedRequests = filtered.filter((l) => l.status !== 'success').length;
  const totalTokens = filtered.reduce((sum, l) => sum + l.totalTokens, 0);

  const bySocietyMap = new Map<string, { societyId: string; societyName: string; requests: number; tokens: number }>();
  for (const l of filtered) {
    const existing = bySocietyMap.get(l.societyId) ?? {
      societyId: l.societyId,
      societyName: l.societyName,
      requests: 0,
      tokens: 0,
    };
    existing.requests += 1;
    existing.tokens += l.totalTokens;
    bySocietyMap.set(l.societyId, existing);
  }

  return {
    model: GEMINI_MODEL,
    totalRequests,
    successfulRequests,
    failedRequests,
    totalTokens,
    bySociety: Array.from(bySocietyMap.values()),
    recentLogs: filtered.slice(0, 50),
  };
}

function sanitizeContextForRole(role: string, context: Record<string, unknown>): Record<string, unknown> {
  const safe = { ...context };
  if (FINANCIAL_RESTRICTED_ROLES.has(role)) {
    delete safe.transactions;
    delete safe.budgets;
    delete safe.societyIncome;
    delete safe.societyExpense;
    delete safe.allInvoices;
    delete safe.residentPii;
  }
  return safe;
}

async function invokeGemini(params: {
  model: string;
  systemInstruction: string;
  contents: string;
}): Promise<{ text: string; promptTokens: number; outputTokens: number }> {
  if (customCaller) {
    return customCaller(params);
  }

  const { apiKey, configured } = getGeminiSecret();
  if (!configured) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const response = await ai.models.generateContent({
    model: params.model,
    contents: params.contents,
    config: {
      systemInstruction: params.systemInstruction,
      temperature: 0.3,
    },
  });

  const text = response.text?.trim() || '';
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  const usage = response.usageMetadata;
  return {
    text,
    promptTokens: usage?.promptTokenCount ?? 0,
    outputTokens: usage?.candidatesTokenCount ?? 0,
  };
}

export async function runSocietyAiAssist(input: GeminiAssistInput): Promise<{
  ok: boolean;
  status: number;
  text?: string;
  model?: string;
  usage?: { promptTokens: number; outputTokens: number; totalTokens: number; monthlyUsed: number; monthlyLimit: number };
  error?: string;
}> {
  const startedAt = Date.now();
  const logId = `ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // 1. RBAC Enforcement: Block restricted roles from requesting private society finances
  if (
    FINANCIAL_RESTRICTED_ROLES.has(input.userRole) &&
    (input.workflow === 'expenses' || FINANCIAL_KEYWORDS.test(input.prompt))
  ) {
    usageLogs.unshift({
      id: logId,
      timestamp: new Date().toISOString(),
      societyId: input.societyId,
      societyName: input.societyName,
      userUid: input.userUid,
      userEmail: input.userEmail,
      userRole: input.userRole,
      workflow: input.workflow,
      model: GEMINI_MODEL,
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      latencyMs: Date.now() - startedAt,
      status: 'forbidden',
      errorMessage: 'Role is not permitted to access private society financial records.',
    });
    return {
      ok: false,
      status: 403,
      error: `Access denied: Role "${input.userRole}" cannot query private society financial ledgers or other residents' dues.`,
    };
  }

  // 2. Plan Quota Enforcement
  const monthlyLimit = getAiMonthlyLimitForPlan(input.planTier);
  const monthlyUsed = getSocietyMonthlyUsageCount(input.societyId);
  if (monthlyUsed >= monthlyLimit) {
    usageLogs.unshift({
      id: logId,
      timestamp: new Date().toISOString(),
      societyId: input.societyId,
      societyName: input.societyName,
      userUid: input.userUid,
      userEmail: input.userEmail,
      userRole: input.userRole,
      workflow: input.workflow,
      model: GEMINI_MODEL,
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      latencyMs: Date.now() - startedAt,
      status: 'rate_limited',
      errorMessage: `Monthly AI limit (${monthlyLimit}) reached for plan ${input.planTier || 'Basic'}.`,
    });
    return {
      ok: false,
      status: 429,
      error: `Monthly AI usage limit (${monthlyLimit} requests) reached for this society's subscription plan.`,
    };
  }

  // 3. Tenant & Role Context Sanitization
  const safeContext = sanitizeContextForRole(input.userRole, input.contextSnapshot);
  const systemInstruction = [
    `You are the HousingPilot AI Operations Assistant for residential society "${input.societyName}" (Tenant ID: ${input.societyId}).`,
    `Caller Role: ${input.userRole}.`,
    'STRICT SECURITY & GOVERNANCE RULES:',
    '1. Answer ONLY using data for this specific society provided in the JSON context. Never speculate about or reference any other society.',
    '2. You CANNOT approve financial transactions, disburse payouts, waive fees, or mutate records autonomously. Always frame actions as recommendations for human committee/admin approval.',
    '3. If the operational dataset is empty (blank database), explicitly state that no records exist yet and outline the exact setup steps the society admin should take.',
    '4. Use crisp, professional Indian residential society management terminology (INR ₹, AMC, AGM, RWA/Managing Committee, STP, DG Set).',
  ].join('\n');

  const contents = [
    `Workflow: ${input.workflow}`,
    `User Request: ${input.prompt}`,
    `Scoped Society Data Snapshot (JSON):`,
    JSON.stringify(safeContext, null, 2).slice(0, 12000),
  ].join('\n\n');

  try {
    const result = await invokeGemini({
      model: GEMINI_MODEL,
      systemInstruction,
      contents,
    });

    const totalTokens = result.promptTokens + result.outputTokens;
    usageLogs.unshift({
      id: logId,
      timestamp: new Date().toISOString(),
      societyId: input.societyId,
      societyName: input.societyName,
      userUid: input.userUid,
      userEmail: input.userEmail,
      userRole: input.userRole,
      workflow: input.workflow,
      model: GEMINI_MODEL,
      promptTokens: result.promptTokens,
      outputTokens: result.outputTokens,
      totalTokens,
      latencyMs: Date.now() - startedAt,
      status: 'success',
    });

    setServiceHealth('gemini-api', { status: 'Connected', lastError: null });

    return {
      ok: true,
      status: 200,
      text: result.text,
      model: GEMINI_MODEL,
      usage: {
        promptTokens: result.promptTokens,
        outputTokens: result.outputTokens,
        totalTokens,
        monthlyUsed: monthlyUsed + 1,
        monthlyLimit,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gemini API call failed.';
    usageLogs.unshift({
      id: logId,
      timestamp: new Date().toISOString(),
      societyId: input.societyId,
      societyName: input.societyName,
      userUid: input.userUid,
      userEmail: input.userEmail,
      userRole: input.userRole,
      workflow: input.workflow,
      model: GEMINI_MODEL,
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      latencyMs: Date.now() - startedAt,
      status: 'error',
      errorMessage: message,
    });
    setServiceHealth('gemini-api', {
      status: getGeminiSecret().configured ? 'Error' : 'Not configured',
      lastError: message,
    });
    logEvent('ERROR', 'geminiService', 'Gemini assist request failed', {
      societyId: input.societyId,
      error: message,
    });
    return {
      ok: false,
      status: getGeminiSecret().configured ? 502 : 503,
      error: message,
    };
  }
}

export async function testGeminiConnection(): Promise<{
  connected: boolean;
  status: 'Connected' | 'Not configured' | 'Error';
  model: string;
  latencyMs: number;
  error?: string;
}> {
  const startedAt = Date.now();
  const { configured } = getGeminiSecret();
  if (!configured && !customCaller) {
    setServiceHealth('gemini-api', {
      status: 'Not configured',
      lastError: 'GEMINI_API_KEY environment variable is missing.',
    });
    return {
      connected: false,
      status: 'Not configured',
      model: GEMINI_MODEL,
      latencyMs: Date.now() - startedAt,
      error: 'GEMINI_API_KEY is not configured in server environment secrets.',
    };
  }

  try {
    const res = await invokeGemini({
      model: GEMINI_MODEL,
      systemInstruction: 'Reply with exactly the word OK.',
      contents: 'Health check ping.',
    });
    setServiceHealth('gemini-api', { status: 'Connected', lastError: null, details: { model: GEMINI_MODEL } });
    return {
      connected: Boolean(res.text),
      status: 'Connected',
      model: GEMINI_MODEL,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gemini connectivity test failed.';
    setServiceHealth('gemini-api', { status: 'Error', lastError: message });
    return {
      connected: false,
      status: 'Error',
      model: GEMINI_MODEL,
      latencyMs: Date.now() - startedAt,
      error: message,
    };
  }
}
