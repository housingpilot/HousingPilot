# Razorpay Payment Gateway Setup (SaaS & Society Settlements)

## 1. Strict Financial Domain Separation

HousingPilot enforces a hard architectural boundary (`server/services/razorpayService.ts`) between two payment domains:

### A. HousingPilot SaaS Subscriptions (`domain: "saas_subscription"`)
- Revenue collected by **HousingPilot** from onboarded residential societies.
- Default Super-Admin-editable plans:
  - **Basic**: ₹299/month + ₹3 per occupied flat/month
  - **Professional**: ₹499/month + ₹4 per occupied flat/month
  - **Enterprise**: ₹999/month + ₹5 per occupied flat/month
  - **Enterprise Plus**: Custom pricing
- Includes configurable trial days, grace periods, GST %, discounts, upgrades/downgrades, and monthly AI/SMS/WhatsApp usage limits.

### B. Society Resident Payments (`domain: "society_resident_payment"`)
- Maintenance invoices and approved society charges paid by flat owners/tenants.
- **NEVER mixed with HousingPilot SaaS revenue**.
- Server blocks resident Razorpay order creation (`HTTP 422`) unless the society has a **Verified** merchant or Razorpay Route Linked Account configured under **Settings → Society Payment Account** (`PUT /api/payments/society-account/:societyId`).

## 2. Required Server Environment Variables

| Variable | Required | Description |
|---|---|---|
| `RAZORPAY_KEY_ID` | Yes | Razorpay Key ID (`rzp_test_*` for Test Mode, `rzp_live_*` for Live Mode) |
| `RAZORPAY_KEY_SECRET` | Yes | Razorpay Key Secret (server-only, used for Orders API & payment signature HMAC) |
| `RAZORPAY_WEBHOOK_SECRET` | Yes | Razorpay Webhook Secret (server-only, used for raw-body `X-Razorpay-Signature`) |
| `RAZORPAY_MODE` | Yes | `test` or `live` — guardrail blocks mismatched key prefixes |

## 3. Payment Verification & Webhooks

- Frontend success callbacks are **never trusted** on their own.
- `POST /api/payments/verify` computes `HMAC-SHA256(orderId + "|" + paymentId, RAZORPAY_KEY_SECRET)` using `crypto.timingSafeEqual`. Invalid signatures are rejected (`HTTP 400`) and invoices are NOT marked paid.
- Configure Razorpay Dashboard webhook URL to `https://<your-cloud-run-domain>/api/webhooks/razorpay` for events: `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`.
- Duplicate webhook deliveries are deduplicated by `X-Razorpay-Event-Id` / `event_id`.
- Refunds are initiated server-side via `POST /api/payments/refund` with audit trail recording.
