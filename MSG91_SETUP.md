# MSG91 SMS & OTP Gateway Setup (India DLT-Compliant)

## 1. Overview

HousingPilot integrates directly with the official MSG91 v5 API (`server/services/msg91Service.ts`) for:
- Transactional SMS via Flow API (`POST {MSG91_BASE_URL}/flow/`)
- OTP delivery via OTP API (`POST {MSG91_BASE_URL}/otp`)
- Central Notification Engine SMS fallback when WhatsApp delivery fails or recipient opted out
- Delivery report callback ingestion (`POST /api/webhooks/msg91`)

## 2. Required Server Environment Variables

| Variable | Required | Description |
|---|---|---|
| `MSG91_AUTH_KEY` | Yes | MSG91 Auth Key (server-side secret only, never exposed to browser) |
| `MSG91_SENDER_ID` | Yes | 6-character DLT-approved Header / Sender ID (e.g., `SOCPLT`) |
| `MSG91_TEMPLATE_ID` | Yes | Default DLT-approved MSG91 Flow Template ID |
| `MSG91_OTP_TEMPLATE_ID` | Optional | Separate DLT-approved OTP Template ID |
| `MSG91_DLT_ENTITY_ID` | Recommended | TRAI DLT Principal Entity ID |
| `MSG91_BASE_URL` | Optional | Defaults to `https://control.msg91.com/api/v5` |

## 3. India TRAI DLT Prerequisites

1. Register Principal Entity on a TRAI DLT portal (Jio, Airtel, Vilpower, BSNL, or SmartPing).
2. Approve a 6-character transactional Sender ID (Header) and map it inside MSG91.
3. Approve DLT SMS content templates for visitor alerts, payment reminders, OTP, and emergency notices.
4. Create matching Flows in MSG91 Dashboard and copy the Flow `template_id` values.

## 4. Reliability & Guardrails

- **No Silent Mock Sends**: If any required MSG91 credential or DLT Template ID is missing, sends fail honestly with HTTP 503.
- **Retry with Backoff**: Retries up to 3 attempts on transient 5xx/network failures; never retries 4xx credential/DLT errors.
- **Idempotency**: Duplicate requests sharing an `idempotencyKey` are skipped and logged as `duplicate_skipped`.
- **Delivery Webhooks**: Configure MSG91 webhook URL to `https://<your-domain>/api/webhooks/msg91`.

## 5. Testing Connection

Open **Platform Integrations → MSG91 SMS & OTP Gateway → Configure** to enter/rotate credentials, then click **Test Connection** (validates credentials against MSG91 balance API without sending live SMS).
