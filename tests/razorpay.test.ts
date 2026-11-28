import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../server/app.ts';
import { resetRuntimeOverridesForTests, updateRazorpayConfig } from '../server/config/secrets.ts';
import { setTokenVerifierForTests } from '../server/middleware/auth.ts';
import {
  resetRazorpayStateForTests,
  setRazorpayFetchForTests,
} from '../server/services/razorpayService.ts';

describe('Razorpay Billing (SaaS vs Society Separation, HMAC Verification, Webhooks & Refunds)', () => {
  const app = createExpressApp();

  beforeEach(() => {
    resetRuntimeOverridesForTests();
    resetRazorpayStateForTests();
    setRazorpayFetchForTests(null);
    updateRazorpayConfig({
      keyId: 'rzp_test_1234567890',
      keySecret: 'rzp_test_secret_abc',
      webhookSecret: 'rzp_wh_secret_xyz',
      mode: 'test',
    });
    setTokenVerifierForTests(async () => ({
      uid: 'uid-owner',
      email: 'tridipraj@gmail.com',
      email_verified: true,
    }));
  });

  afterEach(() => {
    setRazorpayFetchForTests(null);
    resetRuntimeOverridesForTests();
  });

  it('computes HousingPilot SaaS subscription quotes for Basic/Pro/Enterprise plans and allows Super Admin edits', async () => {
    // Default Basic: ₹299 + ₹3 * 100 flats = ₹599 + 18% GST (₹108) = ₹707
    const quote = await request(app)
      .post('/api/billing/saas/quote')
      .set('Authorization', 'Bearer owner')
      .send({ planCode: 'basic', occupiedFlats: 100, discountPercent: 0 });
    expect(quote.status).toBe(200);
    expect(quote.body.rawSubtotal).toBe(599);
    expect(quote.body.gstAmount).toBe(108);
    expect(quote.body.totalPayableInr).toBe(707);

    // Super Admin edits Professional plan pricing
    const updated = await request(app)
      .put('/api/billing/plans/professional')
      .set('Authorization', 'Bearer owner')
      .send({ baseMonthlyInr: 549, perOccupiedFlatInr: 4 });
    expect(updated.status).toBe(200);
    expect(updated.body.plan.baseMonthlyInr).toBe(549);
  });

  it('enforces strict separation: blocks society resident payments without a verified society merchant account (422)', async () => {
    const blocked = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', 'Bearer owner')
      .send({
        domain: 'society_resident_payment',
        societyId: 'soc_alpha',
        amountInr: 4500,
        referenceId: 'INV-NOV-A101',
      });
    expect(blocked.status).toBe(422);
    expect(blocked.body.error).toContain('never mixed');
  });

  it('enforces test/live mode guardrail against mismatched Razorpay key prefixes', async () => {
    updateRazorpayConfig({ keyId: 'rzp_live_mismatch', mode: 'test' });
    const res = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', 'Bearer owner')
      .send({
        domain: 'saas_subscription',
        societyId: 'soc_alpha',
        amountInr: 707,
        referenceId: 'SAAS_BASIC_NOV',
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Guardrail');
  });

  it('creates server order, verifies HMAC payment signature, rejects forged signature, processes webhooks & refunds', async () => {
    // Configure verified society linked merchant account
    await request(app)
      .put('/api/payments/society-account/soc_alpha')
      .set('Authorization', 'Bearer owner')
      .send({
        accountMode: 'razorpay_route_linked',
        linkedAccountId: 'acc_SocietyAlpha01',
        merchantDisplayName: 'Society Alpha Co-op Housing',
        kycStatus: 'Verified',
      });

    setRazorpayFetchForTests(async (url) => {
      if (String(url).endsWith('/orders')) {
        return new Response(JSON.stringify({ id: 'order_Test001', amount: 450000, currency: 'INR' }), { status: 200 });
      }
      if (String(url).includes('/refund')) {
        return new Response(JSON.stringify({ id: 'rfnd_Test001', order_id: 'order_Test001', amount: 450000 }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });

    const orderRes = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', 'Bearer owner')
      .send({
        domain: 'society_resident_payment',
        societyId: 'soc_alpha',
        amountInr: 4500,
        referenceId: 'INV-NOV-A101',
      });
    expect(orderRes.status).toBe(200);
    expect(orderRes.body.order.id).toBe('order_Test001');
    expect(orderRes.body.order.linkedAccountId).toBe('acc_SocietyAlpha01');

    // Forged signature must fail (400)
    const badVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', 'Bearer owner')
      .send({
        orderId: 'order_Test001',
        paymentId: 'pay_Test999',
        signature: 'forged_signature',
        societyId: 'soc_alpha',
        domain: 'society_resident_payment',
      });
    expect(badVerify.status).toBe(400);
    expect(badVerify.body.verified).toBe(false);

    // Valid HMAC-SHA256 signature succeeds
    const validSignature = crypto
      .createHmac('sha256', 'rzp_test_secret_abc')
      .update('order_Test001|pay_Test999')
      .digest('hex');

    const okVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', 'Bearer owner')
      .send({
        orderId: 'order_Test001',
        paymentId: 'pay_Test999',
        signature: validSignature,
        societyId: 'soc_alpha',
        domain: 'society_resident_payment',
      });
    expect(okVerify.status).toBe(200);
    expect(okVerify.body.verified).toBe(true);

    // Webhook verification + idempotency
    const whBody = JSON.stringify({
      event_id: 'evt_rzp_001',
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_Test999',
            order_id: 'order_Test001',
            amount: 450000,
            notes: { domain: 'society_resident_payment', societyId: 'soc_alpha', referenceId: 'INV-NOV-A101' },
          },
        },
      },
    });
    const whSig = crypto.createHmac('sha256', 'rzp_wh_secret_xyz').update(whBody).digest('hex');

    const whBad = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', 'invalid_sig')
      .send(whBody);
    expect(whBad.status).toBe(401);

    const whOk = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', whSig)
      .send(whBody);
    expect(whOk.status).toBe(200);
    expect(whOk.body.duplicate).toBe(false);

    const whDup = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', whSig)
      .send(whBody);
    expect(whDup.status).toBe(200);
    expect(whDup.body.duplicate).toBe(true);

    // Refund workflow
    const refund = await request(app)
      .post('/api/payments/refund')
      .set('Authorization', 'Bearer owner')
      .send({
        paymentId: 'pay_Test999',
        amountInr: 4500,
        societyId: 'soc_alpha',
        domain: 'society_resident_payment',
        reason: 'Duplicate flat payment',
      });
    expect(refund.status).toBe(200);
    expect(refund.body.refundId).toBe('rfnd_Test001');
  });
});
