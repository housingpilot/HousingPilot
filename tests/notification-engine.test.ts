import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../server/app.ts';
import { resetRuntimeOverridesForTests, updateMsg91Config } from '../server/config/secrets.ts';
import { setTokenVerifierForTests } from '../server/middleware/auth.ts';
import { resetMsg91StateForTests, setMsg91FetchForTests } from '../server/services/msg91Service.ts';
import { resetNotificationEngineForTests } from '../server/services/notificationEngine.ts';
import { resetWhatsAppStateForTests } from '../server/services/whatsappService.ts';

describe('Central Notification Engine (WhatsApp -> MSG91 SMS Fallback -> In-App)', () => {
  const app = createExpressApp();

  beforeEach(() => {
    resetRuntimeOverridesForTests();
    resetNotificationEngineForTests();
    resetMsg91StateForTests();
    resetWhatsAppStateForTests();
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

  it('falls back from unconfigured WhatsApp to MSG91 SMS and records In-App notification', async () => {
    updateMsg91Config({
      authKey: 'msg91_fallback_key',
      senderId: 'SOCPLT',
      templateId: 'dlt_visitor_01',
    });

    setMsg91FetchForTests(async () => {
      return new Response(JSON.stringify({ type: 'success', request_id: 'sms_fb_777' }), { status: 200 });
    });

    const res = await request(app)
      .post('/api/notifications/dispatch')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_alpha',
        eventType: 'visitor_arrival',
        recipientPhone: '919876543210',
        templateName: 'visitor_arrival_alert',
        variables: { visitorName: 'Suresh', flatNumber: 'B-402' },
        title: 'Visitor Suresh at Main Gate',
        body: 'Pass GP-123456 awaiting resident approval.',
        idempotencyKey: 'ntf_visitor_1',
      });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.log.finalChannel).toBe('sms');
    expect(res.body.log.attemptedChannels[0]).toMatchObject({ channel: 'whatsapp', status: 'failed' });
    expect(res.body.log.attemptedChannels[1]).toMatchObject({ channel: 'sms', status: 'delivered' });
    expect(res.body.log.attemptedChannels[2]).toMatchObject({ channel: 'in_app', status: 'delivered' });

    // Idempotent replay skips duplicate dispatch
    const replay = await request(app)
      .post('/api/notifications/dispatch')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_alpha',
        eventType: 'visitor_arrival',
        recipientPhone: '919876543210',
        templateName: 'visitor_arrival_alert',
        variables: { visitorName: 'Suresh', flatNumber: 'B-402' },
        title: 'Visitor Suresh at Main Gate',
        body: 'Pass GP-123456 awaiting resident approval.',
        idempotencyKey: 'ntf_visitor_1',
      });
    expect(replay.body.duplicate).toBe(true);
  });

  it('delivers In-App notification when both WhatsApp and SMS are unconfigured', async () => {
    const res = await request(app)
      .post('/api/notifications/dispatch')
      .set('Authorization', 'Bearer owner')
      .send({
        societyId: 'soc_beta',
        eventType: 'announcement',
        recipientPhone: '919876543210',
        templateName: 'announcement_broadcast',
        variables: { title: 'Water Tank Cleaning' },
        title: 'Water Tank Cleaning Notice',
        body: 'Overhead tank cleaning tomorrow 10 AM - 12 PM.',
        idempotencyKey: 'ntf_ann_1',
      });

    expect(res.status).toBe(200);
    expect(res.body.log.finalChannel).toBe('in_app');
  });
});
