import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../server/app.ts';
import { setTokenVerifierForTests } from '../server/middleware/auth.ts';
import { resetStorageAuditLogsForTests } from '../server/services/storageService.ts';

describe('Firebase Cloud Storage Validation, Confinement & Access Auditing', () => {
  const app = createExpressApp();

  beforeEach(() => {
    resetStorageAuditLogsForTests();
    setTokenVerifierForTests(async () => ({
      uid: 'uid-admin-1',
      email: 'admin@societya.in',
      email_verified: true,
      role: 'Society Admin',
    }));
  });

  it('authorizes valid PDF document uploads under isolated society paths', async () => {
    const res = await request(app)
      .post('/api/storage/validate-upload')
      .set('Authorization', 'Bearer ok')
      .send({
        societyId: 'soc_alpha',
        category: 'amc-contracts',
        entityId: 'amc_01',
        fileName: 'Otis_Lift_AMC_2026.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024 * 500,
      });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.storagePath).toMatch(/^societies\/soc_alpha\/amc-contracts\/amc_01\/\d+_Otis_Lift_AMC_2026\.pdf$/);
  });

  it('rejects disallowed executable MIME types with 415', async () => {
    const res = await request(app)
      .post('/api/storage/validate-upload')
      .set('Authorization', 'Bearer ok')
      .send({
        societyId: 'soc_alpha',
        category: 'society-docs',
        entityId: 'doc_1',
        fileName: 'payload.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 1024,
      });
    expect(res.status).toBe(415);
  });

  it('rejects oversized image uploads (>5MB) with 413', async () => {
    const res = await request(app)
      .post('/api/storage/validate-upload')
      .set('Authorization', 'Bearer ok')
      .send({
        societyId: 'soc_alpha',
        category: 'asset-images',
        entityId: 'ast_1',
        fileName: 'dg_set.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 6 * 1024 * 1024,
      });
    expect(res.status).toBe(413);
  });

  it('blocks path traversal filenames and cross-tenant download audits', async () => {
    const traversal = await request(app)
      .post('/api/storage/validate-upload')
      .set('Authorization', 'Bearer ok')
      .send({
        societyId: 'soc_alpha',
        category: 'society-docs',
        entityId: 'doc_1',
        fileName: '../../soc_beta/secret.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
      });
    expect(traversal.status).toBe(400);

    const crossTenantDownload = await request(app)
      .post('/api/storage/audit-access')
      .set('Authorization', 'Bearer ok')
      .send({
        societyId: 'soc_alpha',
        category: 'society-docs',
        storagePath: 'societies/soc_beta/society-docs/doc_1/file.pdf',
        fileName: 'file.pdf',
      });
    expect(crossTenantDownload.status).toBe(403);
  });
});
