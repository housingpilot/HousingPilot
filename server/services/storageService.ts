import path from 'node:path';
import { logEvent } from '../lib/logger.ts';

export const ALLOWED_STORAGE_CATEGORIES = [
  'society-docs',
  'resident-docs',
  'tenant-agreements',
  'vendor-docs',
  'amc-contracts',
  'asset-images',
  'complaint-attachments',
  'visitor-images',
  'invoices',
  'payment-receipts',
  'notices',
] as const;

export type StorageCategory = (typeof ALLOWED_STORAGE_CATEGORIES)[number];

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
]);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export interface StorageAccessAuditEntry {
  id: string;
  timestamp: string;
  societyId: string;
  actorUid: string;
  actorEmail: string;
  action: 'upload_authorized' | 'download_authorized' | 'delete_authorized' | 'validation_rejected';
  category: string;
  storagePath: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  reason?: string;
}

const storageAuditLogs: StorageAccessAuditEntry[] = [];

export function resetStorageAuditLogsForTests(): void {
  storageAuditLogs.length = 0;
}

export function getStorageAuditLogs(societyId?: string): StorageAccessAuditEntry[] {
  return societyId
    ? storageAuditLogs.filter((l) => l.societyId === societyId).slice(0, 100)
    : storageAuditLogs.slice(0, 100);
}

export function sanitizeStorageFileName(fileName: string): string {
  const base = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120);
}

export function validateStorageUpload(params: {
  societyId: string;
  category: string;
  entityId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  actorUid: string;
  actorEmail: string;
}): { ok: boolean; status: number; storagePath?: string; safeFileName?: string; error?: string } {
  const societyId = params.societyId.trim();
  const entityId = params.entityId.trim();

  if (!/^[a-zA-Z0-9._-]{1,128}$/.test(societyId) || !/^[a-zA-Z0-9._-]{1,128}$/.test(entityId)) {
    return { ok: false, status: 400, error: 'Invalid societyId or entityId format.' };
  }

  if (!ALLOWED_STORAGE_CATEGORIES.includes(params.category as StorageCategory)) {
    return { ok: false, status: 400, error: `Unsupported storage document category: ${params.category}` };
  }

  if (params.fileName.includes('..') || params.fileName.includes('/') || params.fileName.includes('\\')) {
    storageAuditLogs.unshift({
      id: `st_${Date.now()}`,
      timestamp: new Date().toISOString(),
      societyId,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'validation_rejected',
      category: params.category,
      storagePath: 'rejected',
      fileName: params.fileName.slice(0, 120),
      mimeType: params.mimeType,
      sizeBytes: params.sizeBytes,
      reason: 'Path traversal characters detected',
    });
    return { ok: false, status: 400, error: 'Invalid filename: path traversal characters are forbidden.' };
  }

  const isImageOnlyCategory = params.category === 'asset-images' || params.category === 'visitor-images';
  const allowedMimes = isImageOnlyCategory ? IMAGE_MIMES : DOCUMENT_MIMES;
  const maxBytes = isImageOnlyCategory ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES;

  if (!allowedMimes.has(params.mimeType)) {
    return {
      ok: false,
      status: 415,
      error: `File type "${params.mimeType}" is not allowed for category "${params.category}".`,
    };
  }

  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes <= 0 || params.sizeBytes > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: `File size exceeds limit (${Math.round(maxBytes / (1024 * 1024))} MB max for ${params.category}).`,
    };
  }

  const safeFileName = `${Date.now()}_${sanitizeStorageFileName(params.fileName)}`;
  const storagePath = `societies/${societyId}/${params.category}/${entityId}/${safeFileName}`;

  storageAuditLogs.unshift({
    id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    societyId,
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
    action: 'upload_authorized',
    category: params.category,
    storagePath,
    fileName: safeFileName,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
  });

  logEvent('INFO', 'storageService', 'Authorized private storage upload path', {
    societyId,
    category: params.category,
    actorUid: params.actorUid,
  });

  return { ok: true, status: 200, storagePath, safeFileName };
}

export function recordStorageAccessAudit(params: {
  societyId: string;
  actorUid: string;
  actorEmail: string;
  action: 'download_authorized' | 'delete_authorized';
  category: string;
  storagePath: string;
  fileName: string;
}): { ok: boolean; error?: string } {
  const expectedPrefix = `societies/${params.societyId}/`;
  if (!params.storagePath.startsWith(expectedPrefix) || params.storagePath.includes('..')) {
    return { ok: false, error: 'Cross-tenant or malformed storage path denied.' };
  }

  storageAuditLogs.unshift({
    id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    societyId: params.societyId,
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
    action: params.action,
    category: params.category,
    storagePath: params.storagePath,
    fileName: params.fileName,
  });
  return { ok: true };
}
