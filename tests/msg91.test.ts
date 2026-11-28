import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../server/app.ts';
import { resetRuntimeOverridesForTests, updateMsg91Config } from '../server/config/secrets.ts';
import { setTokenVerifierForTests } from '../server/middleware/auth.ts';
import {
  getMsg91Logs,
  resetMsg91StateForTests,
  setMsg91FetchForTests,
} from '../server/services/msg91Service.ts';

describe('MSG91 SMS & OTP Integration (DLT, Retries, Idempotency & Webhooks)', () => {
  const app = createExpressApp();

  beforeEach(() => {
    resetRuntimeOverridesForTests();
    resetMsg91StateForTests();
    setMsg91FetchForTests(null);
    setTokenVerifierForTests(async () => ({
      uid: 'uid-owner',
      email: 'tridipraj@gmail.com',
      email_verified: true,
    }));
  });

  afterEach(() => {
    setMsg91FetchForTests(null);
    resetRuntimeOverridesForTests();
  });

  it('refuses to send SMS when MSG91 credentials or DLT template are missing (503)', async () => {
    const res = await request(app)
      .post('/api/sms/send')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_1',
        mobile: '9876543210',
        variables: { var1: 'Guest' },
      });
    expect(res.status).toBe(503);
    expect(res.body.error).toContain('not fully configured');
  });

  it('sends via official MSG91 Flow API, prevents duplicates, and handles delivery webhooks', async () => {
    updateMsg91Config({
      authKey: 'test_msg91_auth_key',
      senderId: 'SOCPLT',
      templateId: 'dlt_tpl_001',
    });

    let callCount = 0;
    setMsg91FetchForTests(async (url, init) => {
      callCount += 1;
      expect(String(url)).toContain('/flow/');
      expect((init?.headers as Record<string, string>).authkey).toBe('test_msg91_auth_key');
      return new Response(JSON.stringify({ type: 'success', request_id: 'req_msg91_123' }), { status: 200 });
    });

    const first = await request(app)
      .post('/api/sms/send')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_1',
        mobile: '9876543210',
        variables: { visitor: 'Arjun' },
        idempotencyKey: 'sms_idem_1',
      });
    expect(first.status).toBe(200);
    expect(first.body.requestId).toBe('req_msg91_123');
    expect(callCount).toBe(1);

    // Duplicate send with same idempotencyKey must NOT call upstream again
    const dup = await request(app)
      .post('/api/sms/send')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_1',
        mobile: '9876543210',
        variables: { visitor: 'Arjun' },
        idempotencyKey: 'sms_idem_1',
      });
    expect(dup.status).toBe(200);
    expect(dup.body.duplicate).toBe(true);
    expect(callCount).toBe(1);

    // Delivery callback updates log status to delivered
    const cb = await request(app)
      .post('/api/webhooks/msg91')
      .send({ requestId: 'req_msg91_123', status: 'delivered' });
    expect(cb.status).toBe(200);
    expect(getMsg91Logs('soc_1').some((l) => l.status === 'delivered')).toBe(true);
  });

  it('retries on transient 5xx failure and surfaces real provider failure', async () => {
    updateMsg91Config({
      authKey: 'test_msg91_auth_key',
      senderId: 'SOCPLT',
      templateId: 'dlt_tpl_001',
    });

    let attempts = 0;
    setMsg91FetchForTests(async () => {
      attempts += 1;
      return new Response(JSON.stringify({ type: 'error', message: 'Gateway timeout' }), { status: 503 });
    });

    const res = await request(app)
      .post('/api/sms/send')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_1',
        mobile: '9876543210',
        variables: { var1: 'Alert' },
        idempotencyKey: 'sms_fail_1',
      });
    expect(res.status).toBe(503);
    expect(attempts).toBe(3);
  });
});
