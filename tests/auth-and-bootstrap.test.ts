import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../server/app.ts';
import {
  resetSuperAdminRegistryForTests,
  setTokenVerifierForTests,
} from '../server/middleware/auth.ts';
import { resetBootstrapStateForTests } from '../server/services/bootstrapService.ts';

describe('Cloud Run Health, Firebase Auth Middleware & One-Time Super Admin Bootstrap', () => {
  const app = createExpressApp();

  beforeEach(() => {
    resetBootstrapStateForTests();
    resetSuperAdminRegistryForTests();
    setTokenVerifierForTests(async (token) => {
      if (token === 'owner-token') {
        return { uid: 'uid-owner', email: 'tridipraj@gmail.com', email_verified: true, name: 'Platform Owner' };
      }
      if (token === 'housingpilot-superadmin-token') {
        return { uid: 'uid-hp-superadmin', email: 'housingpilot@gmail.com', email_verified: true, name: 'HousingPilot Super Admin' };
      }
      if (token === 'public-user-token') {
        return { uid: 'uid-public', email: 'stranger@example.com', email_verified: true, name: 'Public User', role: 'Resident / Flat Owner' };
      }
      if (token === 'unverified-owner-token') {
        return { uid: 'uid-unverified', email: 'tridipraj@gmail.com', email_verified: false };
      }
      if (token === 'google-signin-token') {
        return {
          uid: 'uid-google-user',
          email: 'housingpilot@gmail.com',
          email_verified: true,
          firebase: { sign_in_provider: 'google.com' },
        };
      }
      throw new Error('Invalid token');
    });
  });

  it('serves public Cloud Run health endpoint with runtime metadata and no secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('housingpilot-api');
    expect(res.body.firebaseProjectConfigured).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('AIza');
  });

  it('rejects unauthenticated requests and invalid Bearer tokens with 401', async () => {
    const missing = await request(app).get('/api/integrations/overview');
    expect(missing.status).toBe(401);

    const invalid = await request(app)
      .get('/api/integrations/overview')
      .set('Authorization', 'Bearer bad-token');
    expect(invalid.status).toBe(401);

    const googleBlocked = await request(app)
      .get('/api/integrations/overview')
      .set('Authorization', 'Bearer google-signin-token');
    expect(googleBlocked.status).toBe(403);
    expect(googleBlocked.body.error).toContain('Google sign-in is disabled');
  });

  it('blocks non-SuperAdmin users from Platform Integrations endpoints with 403 and allows housingpilot@gmail.com', async () => {
    const res = await request(app)
      .get('/api/integrations/overview')
      .set('Authorization', 'Bearer public-user-token');
    expect(res.status).toBe(403);

    const allowed = await request(app)
      .get('/api/integrations/overview')
      .set('Authorization', 'Bearer housingpilot-superadmin-token');
    expect(allowed.status).toBe(200);
  });

  it('prevents public accounts from claiming PLATFORM_SUPER_ADMIN bootstrap', async () => {
    const res = await request(app)
      .post('/api/bootstrap/claim')
      .set('Authorization', 'Bearer public-user-token')
      .send({});
    expect(res.status).toBe(403);
  });

  it('rejects unverified email accounts from claiming bootstrap', async () => {
    const res = await request(app)
      .post('/api/bootstrap/claim')
      .set('Authorization', 'Bearer unverified-owner-token')
      .send({});
    expect(res.status).toBe(403);
  });

  it('allows one-time owner bootstrap and permanently disables subsequent claims', async () => {
    const first = await request(app)
      .post('/api/bootstrap/claim')
      .set('Authorization', 'Bearer owner-token')
      .send({});
    expect(first.status).toBe(200);
    expect(first.body.role).toBe('PLATFORM_SUPER_ADMIN');
    expect(first.body.bootstrap.completed).toBe(true);

    // Replay must fail with 409 Conflict
    const replay = await request(app)
      .post('/api/bootstrap/claim')
      .set('Authorization', 'Bearer owner-token')
      .send({});
    expect(replay.status).toBe(409);

    // Super Admin can now access overview of all 8 integration cards
    const overview = await request(app)
      .get('/api/integrations/overview')
      .set('Authorization', 'Bearer owner-token');
    expect(overview.status).toBe(200);
    expect(overview.body.cards).toHaveLength(8);
  });
});
