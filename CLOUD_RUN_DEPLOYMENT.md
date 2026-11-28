# Google Cloud Run Deployment Guide

## 1. Prerequisites

- Google Cloud Project with billing enabled.
- Enabled APIs: Cloud Run (`run.googleapis.com`), Cloud Build (`cloudbuild.googleapis.com`), Artifact Registry (`artifactregistry.googleapis.com`), Secret Manager (`secretmanager.googleapis.com`).
- Dedicated Cloud Run runtime service account with `roles/secretmanager.secretAccessor` (workload identity — no static JSON service account keys).

## 2. Deployment Artifacts Included

- `Dockerfile` — Multi-stage Node 22 build serving compiled Vite frontend (`dist/`) + Express API (`server.ts`) on port `3000`.
- `.dockerignore` — Prevents secrets, test files, and `node_modules` from entering container layers.
- `cloudbuild.yaml` — Automated CI/CD build, push, and Cloud Run deployment with Secret Manager bindings.
- `cloudrun.service.yaml` — Declarative Knative Cloud Run service definition with `/api/health` startup & liveness probes.

## 3. Deploy via Cloud Build

```bash
gcloud artifacts repositories create housingpilot \
  --repository-format=docker \
  --location=asia-south1

gcloud builds submit --config cloudbuild.yaml .
```

## 4. Health Checks & Monitoring

- **Health Endpoint**: `GET /api/health` returns JSON with uptime, environment, Firebase configuration presence, and Gemini key presence (never secret values).
- **Structured Logging**: `server/lib/logger.ts` emits Cloud Logging JSON payloads with `severity`, `component`, `timestamp`, and automatic secret redaction.

## 5. Rollback Procedure

List revisions and route 100% traffic back to the last healthy revision:

```bash
gcloud run revisions list --service housingpilot-web --region asia-south1
gcloud run services update-traffic housingpilot-web \
  --region asia-south1 \
  --to-revisions=PREVIOUS_HEALTHY_REVISION=100
```

## 6. Deployment Checklist

- [ ] All secrets created in Google Cloud Secret Manager (`SECRETS_CONFIGURATION.md`).
- [ ] `firebase deploy --only firestore:rules,firestore:indexes,storage` completed.
- [ ] `GET https://<cloud-run-url>/api/health` returns HTTP 200 `{ "status": "ok" }`.
- [ ] WhatsApp & Razorpay webhook URLs updated to `https://<cloud-run-url>/api/webhooks/whatsapp` and `https://<cloud-run-url>/api/webhooks/razorpay`.
- [ ] One-time Platform Super Admin bootstrap completed and locked.
