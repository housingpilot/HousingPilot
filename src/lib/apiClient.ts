import { auth, ref, uploadBytes, getDownloadURL } from './firebase';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return { 'Content-Type': 'application/json' };
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function apiRequest<T = unknown>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown } = {}
): Promise<T> {
  const headers = await getAuthHeaders();
  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const errMsg = typeof data.error === 'string' ? data.error : `Request failed (HTTP ${response.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function uploadPrivateSocietyDocument(params: {
  societyId: string;
  category:
    | 'society-docs'
    | 'resident-docs'
    | 'tenant-agreements'
    | 'vendor-docs'
    | 'amc-contracts'
    | 'asset-images'
    | 'complaint-attachments'
    | 'visitor-images'
    | 'invoices'
    | 'payment-receipts'
    | 'notices';
  entityId: string;
  file: File;
  visibility?: 'society_members' | 'uploader_only';
}): Promise<{ storagePath: string; fileName: string; sizeBytes: number; mimeType: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required to upload private documents.');
  }

  // 1. Validate MIME type, file size, and confined path on server
  const validation = await apiRequest<{ ok: boolean; storagePath: string; safeFileName: string }>(
    '/api/storage/validate-upload',
    {
      method: 'POST',
      body: {
        societyId: params.societyId,
        category: params.category,
        entityId: params.entityId,
        fileName: params.file.name,
        mimeType: params.file.type || 'application/octet-stream',
        sizeBytes: params.file.size,
      },
    }
  );

  // 2. Upload to private Firebase Cloud Storage bucket with society-scoped custom metadata
  const { storage } = await import('./firebase');
  const fileRef = ref(storage, validation.storagePath);
  await uploadBytes(fileRef, params.file, {
    contentType: params.file.type,
    customMetadata: {
      societyId: params.societyId,
      uploadedByUid: user.uid,
      visibility: params.visibility ?? 'society_members',
      originalName: params.file.name.slice(0, 120),
    },
  });

  return {
    storagePath: validation.storagePath,
    fileName: validation.safeFileName,
    sizeBytes: params.file.size,
    mimeType: params.file.type,
  };
}

export async function getAuthorizedDocumentLink(params: {
  societyId: string;
  category: string;
  storagePath: string;
  fileName: string;
}): Promise<string> {
  await apiRequest('/api/storage/audit-access', {
    method: 'POST',
    body: {
      societyId: params.societyId,
      action: 'download_authorized',
      category: params.category,
      storagePath: params.storagePath,
      fileName: params.fileName,
    },
  });
  const { storage } = await import('./firebase');
  const fileRef = ref(storage, params.storagePath);
  return getDownloadURL(fileRef);
}
