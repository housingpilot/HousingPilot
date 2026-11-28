# Secrets Configuration & Rotation Policy

## 1. Zero-Leakage Security Boundaries

- **No secrets in source code, git history, Docker images, browser bundles, `localStorage`, or Firestore documents.**
- **No `VITE_*` prefixes** for any private API key or secret.
- Structured server logs (`server/lib/logger.ts`) automatically redact keys containing `secret`, `token`, `authKey`, `password`, or `Bearer`.
- Super Admin **Platform Integrations** UI never returns or pre-fills saved secret values; entering a secret rotates/replaces it in server memory for testing, while permanent production secrets live in Google Cloud Secret Manager.
- `GEMINI_API_KEY` is managed exclusively via AI Studio Secrets / Google Cloud Secret Manager and has **no UI input form**.

## 2. Secret Manager Inventory

| Secret Name | Service | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Gemini API | Server-side `@google/genai` authentication |
| `BOOTSTRAP_SECRET` | Platform Auth | Optional extra secret required for one-time Super Admin bootstrap |
| `MSG91_AUTH_KEY` | MSG91 SMS | Server-side authkey header for Flow & OTP APIs |
| `MSG91_SENDER_ID` | MSG91 SMS | 6-char DLT Sender ID |
| `MSG91_TEMPLATE_ID` | MSG91 SMS | DLT-approved Flow Template ID |
| `MSG91_OTP_TEMPLATE_ID` | MSG91 SMS | DLT-approved OTP Template ID |
| `WHATSAPP_ACCESS_TOKEN` | Meta WhatsApp | System User Graph API Bearer token |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta WhatsApp | Cloud API sender phone ID |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | Meta WhatsApp | WABA ID for template status queries |
| `WHATSAPP_APP_SECRET` | Meta WhatsApp | HMAC-SHA256 webhook signature secret |
| `WHATSAPP_VERIFY_TOKEN` | Meta WhatsApp | GET webhook challenge verification token |
| `RAZORPAY_KEY_ID` | Razorpay | Key ID (`rzp_test_*` or `rzp_live_*`) |
| `RAZORPAY_KEY_SECRET` | Razorpay | Basic auth secret + payment signature HMAC key |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay | Raw-body webhook signature HMAC key |

## 3. Creating & Rotating Secrets in Google Cloud Secret Manager

```bash
# Create a secret
printf '%s' 'YOUR_SECRET_VALUE' | gcloud secrets create RAZORPAY_KEY_SECRET --data-file=-

# Rotate to a new version
printf '%s' 'NEW_SECRET_VALUE' | gcloud secrets versions add RAZORPAY_KEY_SECRET --data-file=-

# Grant Cloud Run runtime service account read access
gcloud secrets add-iam-policy-binding RAZORPAY_KEY_SECRET \
  --member="serviceAccount:HOUSINGPILOT_SA@PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```
