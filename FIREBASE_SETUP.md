# Firebase Authentication, Cloud Firestore & Cloud Storage Setup

## 1. Provisioned Firebase Project Details

HousingPilot is connected to the provisioned Firebase project recorded in `firebase-applet-config.json`:

- **Project ID**: `inspiring-sandbox-vzbz0`
- **Auth Domain**: `inspiring-sandbox-vzbz0.firebaseapp.com`
- **Firestore Database ID**: `ai-studio-societypilot-724b5985-49c2-4730-b9ab-9743e4322953`
- **Storage Bucket**: `inspiring-sandbox-vzbz0.firebasestorage.app`

> Always initialize Firestore with `getFirestore(app, firebaseConfig.firestoreDatabaseId)`.

## 2. Firebase Authentication Providers

- **Google Sign-In**: Pre-enabled and ready immediately.
- **Email/Password & Password Reset**: Supported in `AuthGate.tsx`. Enable **Email/Password** in Firebase Console → Authentication → Sign-in method to use email accounts.
- **Phone OTP**: Supported in `AuthGate.tsx` via invisible reCAPTCHA. Enable **Phone** in Firebase Console (requires Blaze plan for production SMS delivery).

### One-Time Platform Super Admin Bootstrap

1. On initial login into a blank database, `/platformConfig/bootstrap` does not exist.
2. Only the owner email (`tridipraj@gmail.com`) or a verified account providing `BOOTSTRAP_SECRET` can invoke `/api/bootstrap/claim` and write `/platform_admins/{uid}` + `/platformConfig/bootstrap`.
3. Once written, `firestore.rules` permanently denies updates/deletes to `/platformConfig/bootstrap`, and public sign-ups can never self-assign `PLATFORM_SUPER_ADMIN` or `Society Admin`.

## 3. Cloud Firestore Multi-Tenant Schema & Rules

- **Schema Blueprint**: `firebase-blueprint.json`
- **Composite Indexes**: `firestore.indexes.json`
- **Hardened Security Rules**: `firestore.rules` (ESLint audited via `@firebase/eslint-plugin-security-rules` and deployed via `DeployRules`).
- **Tenant Isolation**: Every society lives under `/societies/{societyId}` with subcollections (`members`, `invitations`, `blocks`, `flats`, `residents`, `residentPii`, `complaints`, `vendors`, `workOrders`, `assets`, `amcs`, `preventiveMaintenances`, `guards`, `incidents`, `handovers`, `patrolCheckpoints`, `visitors`, `invoices`, `transactions`, `budgets`, `bookings`, `announcements`, `meetings`, `activities`, `documents`, `paymentAccounts`, `auditLogs`).
- **Blank Operational Database**: Zero societies, flats, residents, vendors, complaints, visitors, assets, or transactions are seeded.

### Deploying Indexes & Storage Rules via Firebase CLI

```bash
firebase login
firebase use inspiring-sandbox-vzbz0
firebase deploy --only firestore:indexes,storage
```

## 4. Firebase Cloud Storage (`storage.rules`)

- Private by default (`allow read, write: if false;` on root).
- Enforced path format: `societies/{societyId}/{category}/{entityId}/{fileName}`.
- Server validation via `POST /api/storage/validate-upload` enforces MIME allowlists, size limits (5 MB for images, 10 MB for documents), and path traversal prevention before uploading.
- Downloads log audit entries via `POST /api/storage/audit-access`.
