import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  assertValidFirestoreId,
  ROOT_COLLECTIONS,
  SCHEMA_LIMITS,
  SOCIETY_SUBCOLLECTIONS,
} from '../src/lib/firestoreCollections.ts';

describe('Cloud Firestore & Cloud Storage Security Rules and Multi-Tenant Isolation', () => {
  const root = process.cwd();
  const firestoreRules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf-8');
  const storageRules = fs.readFileSync(path.join(root, 'storage.rules'), 'utf-8');
  const blueprint = JSON.parse(fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf-8'));
  const indexes = JSON.parse(fs.readFileSync(path.join(root, 'firestore.indexes.json'), 'utf-8'));
  const contextSrc = fs.readFileSync(path.join(root, 'src/context/SocietyContext.tsx'), 'utf-8');

  it('enforces global default-deny and verified email checks in firestore.rules', () => {
    expect(firestoreRules).toContain("rules_version = '2';");
    expect(firestoreRules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    expect(firestoreRules).toContain('request.auth.token.email_verified == true');
  });

  it('enforces strict cross-tenant isolation (Society A cannot read/write Society B)', () => {
    expect(firestoreRules).toContain('exists(/databases/$(database)/documents/societies/$(societyId)/members/$(request.auth.uid))');
    expect(firestoreRules).toContain('data.societyId == societyId');
    expect(firestoreRules).toContain('function societyExists(societyId)');
    expect(firestoreRules).toContain('match /residentPii/{residentId}');
    expect(firestoreRules).toContain('match /transactions/{txnId}');
    expect(firestoreRules).toContain('allow delete: if false;');
  });

  it('enforces dedicated strict schema validators and immutability for Societies, Users, Blocks, Flats, Residents, and ResidentPii', () => {
    expect(firestoreRules).toContain('function isValidUserProfile(data, uid)');
    expect(firestoreRules).toContain('function isValidSociety(data, societyId)');
    expect(firestoreRules).toContain('function isValidSocietyMember(data, societyId, uid)');
    expect(firestoreRules).toContain('function isValidBlock(data, societyId, blockId)');
    expect(firestoreRules).toContain('function isValidFlat(data, societyId, flatId)');
    expect(firestoreRules).toContain('function isValidResident(data, societyId, residentId)');
    expect(firestoreRules).toContain('function isValidResidentPii(data, societyId, residentId)');

    // Verify Flats and Residents enforce parent society existence and createdAt immutability
    expect(firestoreRules).toContain('isValidFlat(request.resource.data, societyId, flatId)');
    expect(firestoreRules).toContain('isValidResident(request.resource.data, societyId, residentId)');
    expect(firestoreRules).toContain('isValidResidentPii(request.resource.data, societyId, residentId)');
    expect(firestoreRules).toContain('societyExists(societyId)');
    expect(firestoreRules).toContain('request.resource.data.createdAt == resource.data.createdAt');
  });

  it('locks one-time Super Admin bootstrap and blocks public privilege escalation', () => {
    expect(firestoreRules).toContain('!exists(/databases/$(database)/documents/platformConfig/bootstrap)');
    expect(firestoreRules).toContain('allow update, delete: if false;');
    expect(firestoreRules).toContain("request.resource.data.role != 'Platform Super Admin'");
  });

  it('enforces private-by-default Firebase Cloud Storage rules with MIME & size limits', () => {
    expect(storageRules).toContain('allow read, write: if false;');
    expect(storageRules).toContain('5 * 1024 * 1024');
    expect(storageRules).toContain('10 * 1024 * 1024');
    expect(storageRules).toContain('application/pdf');
  });

  it('defines explicit blueprint entities for Societies, Users, Blocks, Flats, Residents, ResidentPii and composite indexes', () => {
    expect(blueprint.entities.Society).toBeDefined();
    expect(blueprint.entities.UserProfile).toBeDefined();
    expect(blueprint.entities.SocietyMember).toBeDefined();
    expect(blueprint.entities.Block).toBeDefined();
    expect(blueprint.entities.Flat).toBeDefined();
    expect(blueprint.entities.Resident).toBeDefined();
    expect(blueprint.entities.ResidentPii).toBeDefined();

    expect(blueprint.firestore['/societies/{societyId}'].schema.$ref).toBe('#/entities/Society');
    expect(blueprint.firestore['/users/{uid}'].schema.$ref).toBe('#/entities/UserProfile');
    expect(blueprint.firestore['/societies/{societyId}/flats/{flatId}'].schema.$ref).toBe('#/entities/Flat');
    expect(blueprint.firestore['/societies/{societyId}/residents/{residentId}'].schema.$ref).toBe('#/entities/Resident');
    expect(blueprint.firestore['/societies/{societyId}/residentPii/{residentId}'].schema.$ref).toBe('#/entities/ResidentPii');

    expect(Object.keys(blueprint.firestore).length).toBeGreaterThanOrEqual(25);
    expect(Array.isArray(indexes.indexes)).toBe(true);
    const groups = new Set(indexes.indexes.map((i: { collectionGroup: string }) => i.collectionGroup));
    expect(groups.has('flats')).toBe(true);
    expect(groups.has('residents')).toBe(true);
    expect(groups.has('members')).toBe(true);
  });

  it('validates typed Firestore collection IDs and rejects path traversal or oversized IDs', () => {
    expect(ROOT_COLLECTIONS.societies).toBe('societies');
    expect(ROOT_COLLECTIONS.users).toBe('users');
    expect(SOCIETY_SUBCOLLECTIONS.flats).toBe('flats');
    expect(SOCIETY_SUBCOLLECTIONS.residents).toBe('residents');
    expect(SCHEMA_LIMITS.idMaxLength).toBe(128);

    expect(assertValidFirestoreId('soc_palm-grove.01', 'societyId')).toBe('soc_palm-grove.01');
    expect(() => assertValidFirestoreId('../soc_other', 'societyId')).toThrow(/Invalid societyId/);
    expect(() => assertValidFirestoreId('a'.repeat(129), 'flatId')).toThrow(/Invalid flatId/);
    expect(() => assertValidFirestoreId('', 'residentId')).toThrow(/Invalid residentId/);
  });

  it('does NOT auto-seed demo operational data in SocietyContext', () => {
    expect(contextSrc).not.toContain('createInitialSeedData');
    expect(contextSrc).not.toContain("from '../data/seedData'");
  });
});
