import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../server/app.ts';
import {
  buildSocietyAdminInviteUrl,
  dispatchAdminInvite,
  registerUsernameMapping,
  requestLoginOtp,
  resetAdminAuthStateForTests,
  resolveLoginIdentifier,
  verifyLoginOtp,
  verifyOtpSessionToken,
} from '../server/services/adminAuthService.ts';

describe('Society Admin Portal Invitations & Mandatory 2FA OTP Engine', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetAdminAuthStateForTests();
    delete process.env.RESEND_API_KEY;
    delete process.env.SENDGRID_API_KEY;
    delete process.env.EMAIL_FROM;
    delete process.env.MSG91_AUTH_KEY;
    delete process.env.MSG91_SENDER_ID;
    delete process.env.MSG91_TEMPLATE_ID;
    delete process.env.OTP_SESSION_SECRET;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetAdminAuthStateForTests();
  });

  it('builds dedicated root / Admin & User invite URLs (never /superadmin) and blocks unsafe URL schemes', () => {
    const validUrl = buildSocietyAdminInviteUrl({
      baseUrl: 'https://housingpilot.ai.studio//superadmin?foo=1',
      societyId: 'soc_palm_grove',
      inviteId: 'inv_123',
      email: 'Admin@PalmGrove.IN',
      username: 'Admin_Palm',
    });
    const parsed = new URL(validUrl);
    expect(parsed.origin).toBe('https://housingpilot.ai.studio');
    expect(parsed.pathname).toBe('/');
    expect(parsed.pathname).not.toContain('superadmin');
    expect(parsed.searchParams.get('society')).toBe('soc_palm_grove');
    expect(parsed.searchParams.get('invite')).toBe('inv_123');
    expect(parsed.searchParams.get('email')).toBe('admin@palmgrove.in');
    expect(parsed.searchParams.get('username')).toBe('admin_palm');

    const safeFallback = buildSocietyAdminInviteUrl({
      baseUrl: 'javascript:alert(1)',
      societyId: 'soc_1',
      inviteId: 'inv_1',
      email: 'test@example.com',
    });
    expect(safeFallback).not.toContain('javascript:');
    expect(/^https?:\/\//.test(safeFallback)).toBe(true);
    expect(new URL(safeFallback).pathname).toBe('/');
  });

  it('reports honest not_configured status when email provider secrets are absent and still registers username mapping', async () => {
    const res = await dispatchAdminInvite({
      baseUrl: 'https://app.housingpilot.in',
      societyId: 'soc_emerald',
      societyName: 'Emerald Heights',
      inviteId: 'inv_emerald_1',
      recipientEmail: 'secretary@emerald.in',
      recipientPhone: '9876543210',
      recipientName: 'Rajesh Sharma',
      username: 'emerald_admin',
      role: 'Society Admin',
      invitedByName: 'Platform Owner',
    });

    expect(res.ok).toBe(true);
    expect(res.emailStatus).toBe('not_configured');
    expect(res.smsStatus).toBe('not_configured');
    expect(res.inviteUrl).toContain('https://app.housingpilot.in/?');
    expect(res.inviteUrl).not.toContain('/superadmin');
    expect(res.recipientPhone).toBe('+919876543210');

    const resolved = resolveLoginIdentifier('emerald_admin');
    expect(resolved.resolvedEmail).toBe('secretary@emerald.in');
    expect(resolved.maskedPhone).toContain('3210');
  });

  it('dispatches real HTML-escaped invite email via Resend when RESEND_API_KEY is configured', async () => {
    process.env.RESEND_API_KEY = 're_test_key_12345';
    process.env.EMAIL_FROM = 'invites@housingpilot.in';

    let capturedBody: { html: string; text: string; to: string[]; subject: string } | null = null;
    const fakeFetch: typeof fetch = async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body ?? '{}'));
      return new Response(JSON.stringify({ id: 'email_123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const res = await dispatchAdminInvite({
      baseUrl: 'https://app.housingpilot.in',
      societyId: 'soc_xss',
      societyName: '<script>alert("xss")</script> Residency',
      inviteId: 'inv_xss_1',
      recipientEmail: 'admin@residency.in',
      recipientPhone: '+919811122233',
      recipientName: '<b>Admin</b>',
      username: 'res_admin',
      role: 'Society Admin',
      invitedByName: 'Owner',
      fetchImpl: fakeFetch,
    });

    expect(res.emailStatus).toBe('sent');
    expect(capturedBody).not.toBeNull();
    expect(capturedBody!.to).toEqual(['admin@residency.in']);
    expect(capturedBody!.html).not.toContain('<script>');
    expect(capturedBody!.html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(capturedBody!.html).toContain('https://app.housingpilot.in/?');
    expect(capturedBody!.html).not.toContain('/superadmin');
  });

  it('returns 503 when requesting login OTP with no SMS or Email gateway configured and enforces SMS-only channel', async () => {
    const res = await requestLoginOtp({
      uid: 'uid_admin_1',
      email: 'admin@society.in',
      phone: '+919876543210',
    });

    expect(res.ok).toBe(false);
    expect(res.status).toBe(503);
    expect(res.configured).toBe(false);

    const missingPhoneSms = await requestLoginOtp({
      uid: 'uid_admin_sms_missing',
      email: 'admin@society.in',
      phone: '',
      channel: 'sms',
    });
    expect(missingPhoneSms.ok).toBe(false);
    expect(missingPhoneSms.status).toBe(400);

    // Even if email gateway is configured, SMS-only channel must not silently downgrade to email
    process.env.RESEND_API_KEY = 're_test_only_email_key';
    const smsOnlyNoMsg91 = await requestLoginOtp({
      uid: 'uid_admin_sms_only',
      email: 'admin@society.in',
      phone: '+919876543210',
      channel: 'sms',
    });
    expect(smsOnlyNoMsg91.ok).toBe(false);
    expect(smsOnlyNoMsg91.status).toBe(503);
    expect(smsOnlyNoMsg91.configured).toBe(false);
  });

  it('hashes 6-digit login OTP with scrypt, verifies via timingSafeEqual, issues HMAC session token, blocks replays, and enforces rate limits', async () => {
    process.env.RESEND_API_KEY = 're_test_otp_key_999';
    process.env.EMAIL_FROM = 'security@housingpilot.in';
    process.env.OTP_SESSION_SECRET = 'test_otp_hmac_secret_value_2026';

    let deliveredOtp = '';
    const fakeFetch: typeof fetch = async (_url, init) => {
      const payload = JSON.parse(String(init?.body ?? '{}')) as { text: string };
      const match = payload.text.match(/\b(\d{6})\b/);
      if (match) deliveredOtp = match[1];
      return new Response(JSON.stringify({ id: 'otp_mail_1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const reqRes = await requestLoginOtp({
      uid: 'uid_admin_otp',
      email: 'admin@palmgrove.in',
      phone: '+919876543210',
      fetchImpl: fakeFetch,
    });

    expect(reqRes.ok).toBe(true);
    expect(reqRes.challengeId).toBeTruthy();
    expect(reqRes.channels).toContain('email');
    // Plaintext OTP must NEVER appear in API response
    expect(JSON.stringify(reqRes)).not.toContain(deliveredOtp);
    expect(deliveredOtp).toMatch(/^\d{6}$/);

    // Wrong OTP rejected with 401
    const wrongCode = deliveredOtp === '000000' ? '111111' : '000000';
    const badRes = verifyLoginOtp({
      uid: 'uid_admin_otp',
      challengeId: reqRes.challengeId!,
      code: wrongCode,
    });
    expect(badRes.ok).toBe(false);
    expect(badRes.status).toBe(401);

    // Wrong UID rejected with 400
    const wrongUidRes = verifyLoginOtp({
      uid: 'uid_attacker',
      challengeId: reqRes.challengeId!,
      code: deliveredOtp,
    });
    expect(wrongUidRes.ok).toBe(false);
    expect(wrongUidRes.status).toBe(400);

    // Correct OTP succeeds and returns HMAC-signed token
    const goodRes = verifyLoginOtp({
      uid: 'uid_admin_otp',
      challengeId: reqRes.challengeId!,
      code: deliveredOtp,
    });
    expect(goodRes.ok).toBe(true);
    expect(goodRes.otpSessionToken).toBeTruthy();
    expect(verifyOtpSessionToken(goodRes.otpSessionToken!, 'uid_admin_otp')).toBe(true);
    expect(verifyOtpSessionToken(goodRes.otpSessionToken!, 'uid_other')).toBe(false);
    expect(verifyOtpSessionToken(`${goodRes.otpSessionToken!}tamper`, 'uid_admin_otp')).toBe(false);

    // Replay of same challenge must fail
    const replayRes = verifyLoginOtp({
      uid: 'uid_admin_otp',
      challengeId: reqRes.challengeId!,
      code: deliveredOtp,
    });
    expect(replayRes.ok).toBe(false);

    // Rate limiting: 5 total allowed in window (we already made 1, make 4 more -> 6th must return 429)
    for (let i = 0; i < 4; i += 1) {
      const r = await requestLoginOtp({
        uid: 'uid_admin_otp',
        email: 'admin@palmgrove.in',
        fetchImpl: fakeFetch,
      });
      expect(r.ok).toBe(true);
    }
    const rateLimited = await requestLoginOtp({
      uid: 'uid_admin_otp',
      email: 'admin@palmgrove.in',
      fetchImpl: fakeFetch,
    });
    expect(rateLimited.ok).toBe(false);
    expect(rateLimited.status).toBe(429);
  });

  it('protects Express OTP & invite routes with auth and resolves registered usernames', async () => {
    const app = createExpressApp();

    // Protected endpoints reject missing Bearer token
    const noAuthInvite = await request(app).post('/api/admin-invites/dispatch').send({
      societyId: 'soc_1',
      societyName: 'Test Society',
      inviteId: 'inv_1',
      recipientEmail: 'a@b.com',
      role: 'Society Admin',
    });
    expect(noAuthInvite.status).toBe(401);

    const noAuthOtp = await request(app).post('/api/auth/otp/request').send({ phone: '+919876543210' });
    expect(noAuthOtp.status).toBe(401);

    const noAuthVerify = await request(app)
      .post('/api/auth/otp/verify')
      .send({ challengeId: 'otp_1', code: '123456' });
    expect(noAuthVerify.status).toBe(401);

    // Username resolution endpoint works for registered usernames and 404s for unknown
    registerUsernameMapping({
      username: 'palm_sec',
      email: 'sec@palmgrove.in',
      phone: '+919876543210',
      societyId: 'soc_palm',
      role: 'Society Admin',
    });

    const foundRes = await request(app)
      .post('/api/auth/resolve-identifier')
      .send({ identifier: 'palm_sec' });
    expect(foundRes.status).toBe(200);
    expect(foundRes.body.email).toBe('sec@palmgrove.in');

    const missingRes = await request(app)
      .post('/api/auth/resolve-identifier')
      .send({ identifier: 'unknown_user_xyz' });
    expect(missingRes.status).toBe(404);
  });
});
