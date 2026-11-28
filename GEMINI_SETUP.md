# Gemini API Setup (AI Society Assistant)

## 1. Architecture & Security Guarantees

- Uses the official `@google/genai` SDK exclusively on the Express backend (`server/services/geminiService.ts`).
- Model: `gemini-4-hydrogen` with `User-Agent: 'aistudio-build'`.
- `GEMINI_API_KEY` is read strictly from `process.env.GEMINI_API_KEY` (injected via AI Studio Secrets in dev or Google Cloud Secret Manager in Cloud Run).
- **Never** exposed to the browser, never stored in Firestore, and never editable via frontend UI forms.
- **No Fake Fallback**: If `GEMINI_API_KEY` is absent or the upstream API rejects a request, HousingPilot returns an honest error rather than simulated AI text.

## 2. RBAC & Multi-Tenant Safeguards

1. Every request to `POST /api/ai/assist` requires a verified Firebase ID token.
2. Context snapshots are scoped exclusively to the caller's active `societyId`.
3. Restricted roles (`Resident / Flat Owner`, `Tenant`, `Security Guard`, `Security Supervisor`, `Vendor`) are blocked server-side (`HTTP 403`) from querying private society financial ledgers, budgets, or other flats' dues, and financial keys are stripped from context before invoking Gemini.
4. System instructions forbid autonomous financial approvals or ledger mutations.

## 3. Subscription Usage Quotas & Super Admin Dashboard

Monthly AI request limits per society subscription tier:

- **Basic**: 50 requests/month
- **Professional**: 250 requests/month
- **Enterprise**: 1,000 requests/month
- **Enterprise Plus**: 10,000 requests/month

Platform Super Admins can monitor token usage, success/error rates, and per-society breakdowns in **Platform Integrations → AI Usage Dashboard** (`GET /api/ai/usage`).

## 4. Verification

1. Set `GEMINI_API_KEY` in AI Studio Secrets or Cloud Run Secret Manager.
2. Open **Platform Integrations → Gemini API → Test Connection** (`POST /api/integrations/gemini-api/test`).
