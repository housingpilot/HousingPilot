import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../server/app.ts';
import { setTokenVerifierForTests } from '../server/middleware/auth.ts';
import {
  resetGeminiLogsForTests,
  setGeminiCallerForTests,
} from '../server/services/geminiService.ts';

describe('Gemini API Server-Side Proxy, RBAC Enforcement & Usage Quotas', () => {
  const app = createExpressApp();
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    resetGeminiLogsForTests();
    setGeminiCallerForTests(null);
    setTokenVerifierForTests(async (token) => {
      if (token === 'super-token') {
        return { uid: 'uid-owner', email: 'tridipraj@gmail.com', email_verified: true, role: 'Platform Super Admin' };
      }
      return { uid: 'uid-resident', email: 'flat101@society.in', email_verified: true, role: 'Resident / Flat Owner' };
    });
  });

  afterEach(() => {
    setGeminiCallerForTests(null);
    process.env.GEMINI_API_KEY = originalKey;
  });

  it('blocks browser UI attempts to configure GEMINI_API_KEY', async () => {
    const res = await request(app)
      .post('/api/integrations/gemini-api/configure')
      .set('Authorization', 'Bearer super-token')
      .send({ apiKey: 'should-be-blocked' });
    expect(res.status).toBe(400);
  });

  it('fails honestly with 503 when GEMINI_API_KEY is missing (no fake AI fallback)', async () => {
    process.env.GEMINI_API_KEY = '';
    const res = await request(app)
      .post('/api/ai/assist')
      .set('Authorization', 'Bearer super-token')
      .send({
        societyId: 'soc_1',
        societyName: 'Palm Grove',
        workflow: 'monthly',
        prompt: 'Summarise operations',
        contextSnapshot: {},
      });
    expect(res.status).toBe(503);
    expect(res.body.error).toContain('GEMINI_API_KEY');
  });

  it('enforces RBAC: blocks residents from querying society financial ledgers (403)', async () => {
    setGeminiCallerForTests(async () => ({ text: 'Should never execute', promptTokens: 10, outputTokens: 10 }));

    const res = await request(app)
      .post('/api/ai/assist')
      .set('Authorization', 'Bearer resident-token')
      .send({
        societyId: 'soc_1',
        societyName: 'Palm Grove',
        userRole: 'Resident / Flat Owner',
        workflow: 'expenses',
        prompt: 'Show the society bank balance and defaulter list',
        contextSnapshot: { transactions: [{ amount: 50000 }] },
      });
    expect(res.status).toBe(403);
    expect(res.body.error).toContain('Access denied');
  });

  it('calls Gemini on server, logs token usage, and exposes Super Admin AI Usage Dashboard', async () => {
    setGeminiCallerForTests(async ({ model, contents }) => {
      expect(model).toBe('gemini-4-hydrogen');
      expect(contents).toContain('Palm Grove');
      return { text: 'Executive Summary: 0 open complaints in blank society.', promptTokens: 120, outputTokens: 45 };
    });

    const res = await request(app)
      .post('/api/ai/assist')
      .set('Authorization', 'Bearer super-token')
      .send({
        societyId: 'soc_1',
        societyName: 'Palm Grove',
        workflow: 'monthly',
        prompt: 'Generate monthly operational summary',
        planTier: 'Basic',
        contextSnapshot: { society: { name: 'Palm Grove' } },
      });

    expect(res.status).toBe(200);
    expect(res.body.model).toBe('gemini-4-hydrogen');
    expect(res.body.usage.totalTokens).toBe(165);

    const usageRes = await request(app)
      .get('/api/ai/usage')
      .set('Authorization', 'Bearer super-token');
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.successfulRequests).toBe(1);
    expect(usageRes.body.totalTokens).toBe(165);
  });
});
