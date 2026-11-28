# Meta WhatsApp Business Platform Cloud API Setup

## 1. Overview

HousingPilot integrates directly with the official Meta Graph API (`server/services/whatsappService.ts`) for template-based society notifications, inbound opt-out handling (`STOP` / `START`), and delivery/read status tracking.

## 2. Required Server Environment Variables

| Variable | Required | Description |
|---|---|---|
| `WHATSAPP_ACCESS_TOKEN` | Yes | Permanent Meta System User Access Token with `whatsapp_business_messaging` & `whatsapp_business_management` |
| `WHATSAPP_PHONE_NUMBER_ID` | Yes | WhatsApp Cloud API Phone Number ID |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | Yes | WhatsApp Business Account (WABA) ID |
| `WHATSAPP_APP_SECRET` | Yes | Meta App Secret for HMAC-SHA256 `X-Hub-Signature-256` verification |
| `WHATSAPP_VERIFY_TOKEN` | Yes | Arbitrary secret string matched during GET webhook challenge verification |
| `META_GRAPH_API_VERSION` | Optional | Defaults to `v21.0` |

## 3. Webhook Configuration in Meta Developer Console

- **Callback URL**: `https://<your-cloud-run-domain>/api/webhooks/whatsapp`
- **Verify Token**: Must match `WHATSAPP_VERIFY_TOKEN`
- **Subscribed Fields**: `messages`
- **Security**: `POST /api/webhooks/whatsapp` verifies `X-Hub-Signature-256` against the raw request body using `crypto.timingSafeEqual`. Unsigned or invalid requests return HTTP 401.

## 4. Required Society Templates (15)

Submit and approve the following Utility templates in Meta WhatsApp Manager before enabling live sends:

1. `visitor_arrival_alert`
2. `visitor_pre_approved`
3. `maintenance_bill_generated`
4. `payment_reminder`
5. `payment_receipt_confirmed`
6. `complaint_logged`
7. `complaint_status_updated`
8. `complaint_resolved`
9. `emergency_security_alert`
10. `amc_expiry_warning`
11. `pm_schedule_reminder`
12. `meeting_invitation`
13. `announcement_broadcast`
14. `facility_booking_confirmed`
15. `account_invitation`

## 5. Opt-Out & Deduplication

- Inbound `STOP` / `UNSUBSCRIBE` webhook messages automatically add the phone number to the opt-out registry, blocking subsequent WhatsApp sends (`HTTP 422`) and allowing the Central Notification Engine to fall back appropriately.
- Duplicate webhook events (`wamid:status`) and duplicate `idempotencyKey` sends are safely ignored.
