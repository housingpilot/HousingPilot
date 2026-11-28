# HousingPilot Integration Test Suite

## 1. Running the Automated Test Suite

```bash
npm test
```

All tests run via **Vitest** and **Supertest** against the real Express server (`server/app.ts`) and service adapters, using deterministic mocked HTTP boundaries for external providers so **zero live payments** and **zero live bulk SMS/WhatsApp messages** are ever triggered during automated tests.

## 2. Test Coverage Matrix

| Test File | Service Covered | Verified Scenarios |
|---|---|---|
| `tests/auth-and-bootstrap.test.ts` | Firebase Auth & Cloud Run Middleware | Missing/invalid Bearer tokens (`401`), non-SuperAdmin blocked from `/api/integrations/*` (`403`), one-time Super Admin bootstrap success, bootstrap replay rejection (`409`), public user blocked from claiming Super Admin (`403`) |
| `tests/firestore-rules-audit.test.ts` | Cloud Firestore Multi-Tenant Rules | Verifies global default deny, `isActiveMember(societyId)` cross-tenant isolation (`Society A` cannot access `Society B`), bootstrap immutability, PII isolation (`residentPii`), financial ledger protection, and ESLint security rules compliance |
| `tests/storage.test.ts` | Firebase Cloud Storage | Allowed MIME & size validation, oversized file rejection (`413`), disallowed executable MIME rejection (`415`), path traversal rejection (`400`), cross-tenant download audit rejection (`403`) |
| `tests/gemini.test.ts` | Gemini API (`gemini-4-hydrogen`) | Missing key failure (`503`), successful mocked Gemini response & usage log tracking, RBAC blocking resident financial queries (`403`), monthly plan quota rate-limiting (`429`), and server refusal to configure `GEMINI_API_KEY` via UI (`400`) |
| `tests/msg91.test.ts` | MSG91 SMS & OTP | Missing credentials rejection (`503`), successful mocked Flow send, idempotency duplicate skip, transient 5xx retry & error handling, delivery callback webhook processing |
| `tests/whatsapp.test.ts` | Meta WhatsApp Cloud API | GET webhook challenge pass/fail (`200`/`403`), POST webhook HMAC-SHA256 valid/invalid (`200`/`401`), template send, duplicate event & idempotency dedup, inbound `STOP` opt-out enforcement (`422`) |
| `tests/razorpay.test.ts` | Razorpay Billing & Settlements | SaaS quote calculator (Basic/Pro/Enterprise + GST + discount), strict blocking of unverified society resident payments (`422`), test/live mode key prefix guardrail (`400`), server order creation, valid & invalid HMAC-SHA256 payment verification, raw-body webhook verification & duplicate event dedup, refund workflow |
| `tests/notification-engine.test.ts` | Central Notification Engine | WhatsApp primary → MSG91 SMS fallback → In-App delivery chain, idempotency deduplication, society channel preference toggles |
