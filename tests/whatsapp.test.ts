import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../server/app.ts';
import { resetRuntimeOverridesForTests, updateWhatsAppConfig } from '../server/config/secrets.ts';
import { setTokenVerifierForTests } from '../server/middleware/auth.ts';
import {
  resetWhatsAppStateForTests,
  setWhatsAppFetchForTests,
} from '../server/services/whatsappService.ts';

describe('Meta WhatsApp Business Platform Cloud API (Webhooks, Templates, Dedup & Opt-Out)', () => {
  const app = createExpressApp();

  beforeEach(() => {
    resetRuntimeOverridesForTests();
    resetWhatsAppStateForTests();
    setWhatsAppFetchForTests(null);
    updateWhatsAppConfig({
      accessToken: 'EAA_TEST_TOKEN',
      phoneNumberId: '100200300400',
      businessAccountId: '900800700600',
      appSecret: 'meta_app_secret_123',
      verifyToken: 'my_verify_token_xyz',
      graphApiVersion: 'v21.0',
    });
    setTokenVerifierForTests(async () => ({
      uid: 'uid-owner',
      email: 'tridipraj@gmail.com',
      email_verified: true,
    }));
  });

  afterEach(() => {
    setWhatsAppFetchForTests(null);
    resetRuntimeOverridesForTests();
  });

  it('verifies GET webhook challenge when verify_token matches and rejects mismatch', async () => {
    const ok = await request(app)
      .get('/api/webhooks/whatsapp')
      .query({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'my_verify_token_xyz',
        'hub.challenge': 'CHALLENGE_98765',
      });
    expect(ok.status).toBe(200);
    expect(ok.text).toBe('CHALLENGE_98765');

    const bad = await request(app)
      .get('/api/webhooks/whatsapp')
      .query({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'wrong_token',
        'hub.challenge': 'CHALLENGE_98765',
      });
    expect(bad.status).toBe(403);
  });

  it('enforces HMAC-SHA256 X-Hub-Signature-256 on POST webhooks, deduplicates events, and honors STOP opt-out', async () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [{ id: 'wamid.123', status: 'delivered' }],
                messages: [{ id: 'msg.optout.1', from: '919988776655', text: { body: 'STOP' } }],
              },
            },
          ],
        },
      ],
    };
    const raw = JSON.stringify(payload);
    const validSig = `sha256=${crypto.createHmac('sha256', 'meta_app_secret_123').update(raw).digest('hex')}`;

    // Invalid signature rejected with 401
    const invalid = await request(app)
      .post('/api/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', 'sha256=deadbeef')
      .send(raw);
    expect(invalid.status).toBe(401);

    // Valid signature accepted
    const valid = await request(app)
      .post('/api/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', validSig)
      .send(raw);
    expect(valid.status).toBe(200);
    expect(valid.body.processed).toBe(2);

    // Duplicate delivery skips already processed events
    const dup = await request(app)
      .post('/api/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', validSig)
      .send(raw);
    expect(dup.status).toBe(200);
    expect(dup.body.duplicatesSkipped).toBe(2);

    // Subsequent WhatsApp send to opted-out user is blocked with 422
    const blocked = await request(app)
      .post('/api/whatsapp/send')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_1',
        to: '919988776655',
        templateName: 'visitor_arrival_alert',
        bodyParameters: ['Guest'],
      });
    expect(blocked.status).toBe(422);
    expect(blocked.body.error).toContain('opted out');
  });

  it('sends approved template messages via Meta Graph API and exposes all 15 society templates', async () => {
    const tpls = await request(app)
      .get('/api/whatsapp/templates')
      .set('Authorization', 'Bearer owner');
    expect(tpls.status).toBe(200);
    expect(tpls.body.templates).toHaveLength(15);

    setWhatsAppFetchForTests(async (url) => {
      expect(String(url)).toContain('graph.facebook.com/v21.0/100200300400/messages');
      return new Response(JSON.stringify({ messages: [{ id: 'wamid.sent.999' }] }), { status: 200 });
    });

    const res = await request(app)
      .post('/api/whatsapp/send')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_1',
        to: '919811223344',
        templateName: 'visitor_arrival_alert',
        bodyParameters: ['Ravi', 'A-101'],
        idempotencyKey: 'wa_idem_1',
      });
    expect(res.status).toBe(200);
    expect(res.body.wamid).toBe('wamid.sent.999');
  });
});
