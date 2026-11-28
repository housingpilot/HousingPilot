# HousingPilot — Complete Cloud & Third-Party Integration Guide

HousingPilot (*Smarter Communities. Better Managed.*) is architected as a full-stack, multi-tenant residential society SaaS platform with a **strictly blank operational database** and server-side integration adapters.

## Architecture Overview

| Layer | Technology | Purpose |
|---|---|---|
| Frontend SPA | React 19 + TypeScript + Tailwind CSS | 20 operational society modules + Super Admin `PLATFORM INTEGRATIONS` control plane |
| Identity & Auth | Firebase Authentication | Google Sign-In, Email/Password, Password Reset, Email Verification, Phone OTP, one-time Super Admin bootstrap |
| Database | Cloud Firestore (Named DB) | Strictly tenant-isolated collections under `/societies/{societyId}/*`, hardened `firestore.rules`, zero seeded demo records |
| File Vault | Firebase Cloud Storage | Private-by-default society document & image storage with MIME/size validation and access audit logs |
| Backend Runtime | Node.js Express (`server.ts`) on Google Cloud Run | Firebase ID token verification, Gemini AI proxy, MSG91 SMS, Meta WhatsApp Cloud API, Razorpay orders/webhooks, Central Notification Engine |

## Integration Guides

1. **[FIREBASE_SETUP.md](./FIREBASE_SETUP.md)** — Firebase Auth, Cloud Firestore named DB, Security Rules, Indexes, and Cloud Storage.
2. **[CLOUD_RUN_DEPLOYMENT.md](./CLOUD_RUN_DEPLOYMENT.md)** — Container build, Cloud Run deployment, health checks, logging, and rollback.
3. **[GEMINI_SETUP.md](./GEMINI_SETUP.md)** — Server-side `@google/genai` (`gemini-4-hydrogen`), RBAC context filtering, quotas, and usage dashboard.
4. **[MSG91_SETUP.md](./MSG91_SETUP.md)** — India DLT-compliant transactional SMS, OTP, retries, deduplication, and delivery callbacks.
5. **[WHATSAPP_SETUP.md](./WHATSAPP_SETUP.md)** — Meta WhatsApp Business Cloud API, 15 society templates, webhook verification, and opt-out handling.
6. **[RAZORPAY_SETUP.md](./RAZORPAY_SETUP.md)** — Strict separation of HousingPilot SaaS Subscriptions vs. Society Resident Maintenance Payments.
7. **[SECRETS_CONFIGURATION.md](./SECRETS_CONFIGURATION.md)** — Complete Secret Manager inventory, rotation rules, and security boundaries.
8. **[INTEGRATION_TESTS.md](./INTEGRATION_TESTS.md)** — Running and auditing the automated Vitest integration test suite.

## First-Time Operator Onboarding

1. Open HousingPilot and sign in using Google Sign-In with the owner account (`tridipraj@gmail.com`) or a verified account possessing `BOOTSTRAP_SECRET`.
2. Complete the **One-Time Platform Super Admin Bootstrap** modal. This atomically creates `/platform_admins/{uid}` and locks `/platformConfig/bootstrap` permanently.
3. Open **Platform Integrations** in the sidebar to inspect live status across all 8 services and run **Test Connection** for each configured service.
4. Open **Society Management → Onboard New Society** to create your first real residential society tenant.
