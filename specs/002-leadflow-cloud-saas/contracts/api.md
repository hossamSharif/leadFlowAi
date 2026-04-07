# API Contracts: LeadFlow AI Cloud SaaS Platform

**Branch**: `002-leadflow-cloud-saas` | **Date**: 2026-04-05

All endpoints require authentication unless marked PUBLIC. All responses use `NextResponse.json()`. Error shape: `{ error: string, code?: string }`.

---

## Auth Header

All authenticated requests use Supabase session cookies (managed by `@supabase/ssr`). No explicit `Authorization` header needed — the server client reads cookies automatically.

---

## Scraping

### POST `/api/scrape`

Start a new scrape job.

**Request**:
```json
{
  "query": "Coffee Shops",
  "location": "London, UK",
  "maxLeads": 50
}
```

**Validation**: `query` required string, `location` required string, `maxLeads` integer 5–500 (default 50).

**Response 200**:
```json
{
  "jobId": "uuid",
  "status": "pending"
}
```

**Response 403** (plan limit):
```json
{
  "error": "Monthly lead limit reached (50/50)",
  "code": "PLAN_LIMIT_EXCEEDED",
  "used": 50,
  "limit": 50,
  "upgrade": true
}
```

### GET `/api/scrape/[jobId]`

Get job status and leads.

**Response 200**:
```json
{
  "job": {
    "id": "uuid",
    "query": "Coffee Shops",
    "location": "London, UK",
    "status": "completed",
    "totalResults": 47,
    "progress": 100,
    "progressStatus": "Completed",
    "createdAt": "2026-04-05T10:00:00Z",
    "completedAt": "2026-04-05T10:03:00Z"
  },
  "leads": [
    {
      "id": "uuid",
      "name": "Bean & Brew",
      "address": "123 High St, London",
      "phone": "+44 20 1234 5678",
      "email": null,
      "website": "https://beanandbrew.co.uk",
      "rating": 4.6,
      "reviewCount": 342,
      "category": "Coffee shop",
      "cleanStatus": "raw",
      "priority": "standard",
      "hasWhatsapp": null,
      "waOutreachStatus": "pending",
      "emailOutreachStatus": "pending",
      "researchCompletedAt": null,
      "messageCraftedAt": null
    }
  ]
}
```

### GET `/api/scrape/jobs`

List user's scrape jobs, paginated.

**Query params**: `page` (default 1), `limit` (default 20, max 100).

**Response 200**:
```json
{
  "jobs": [...],
  "total": 15,
  "page": 1,
  "limit": 20
}
```

### GET `/api/scrape/export/[jobId]`

Download leads as Excel file.

**Response 200**: Binary `.xlsx` file with `Content-Disposition: attachment; filename="leads-{query}-{date}.xlsx"`.

---

## AI Operations

### POST `/api/ai/clean`

Start AI cleaning for a scrape job.

**Request**:
```json
{
  "scrapeJobId": "uuid",
  "prompt": "Remove duplicates and fix phone formats to international"
}
```

**Response 200**:
```json
{
  "operationId": "uuid",
  "status": "processing",
  "leadsCount": 47
}
```

### GET `/api/ai/clean/[operationId]`

Poll cleaning progress.

**Response 200**:
```json
{
  "status": "completed",
  "progress": 100,
  "results": {
    "removed": 3,
    "fixed": 12,
    "flagged": 5,
    "unchanged": 27,
    "total": 47
  },
  "changes": [
    {
      "leadId": "uuid",
      "action": "fix",
      "changes": { "phone_formatted": "+44 20 1234 5678" },
      "reason": "Reformatted to international format"
    }
  ]
}
```

### POST `/api/ai/research`

Research a single lead.

**Request**:
```json
{
  "leadId": "uuid"
}
```

**Response 200**:
```json
{
  "leadId": "uuid",
  "research": {
    "summary": "Bean & Brew is a specialty coffee shop...",
    "strengths": ["Strong reviews", "Prime location"],
    "painPoints": ["Outdated website", "No online ordering"],
    "decisionMaker": "Owner: James Smith",
    "qualityScore": 8
  }
}
```

### POST `/api/ai/craft`

Craft message for a single lead.

**Request**:
```json
{
  "leadId": "uuid",
  "prompt": "Offer web design services",
  "channel": "both"
}
```

**Response 200**:
```json
{
  "leadId": "uuid",
  "waMessage": "Hi James, I noticed Bean & Brew...",
  "emailSubject": "Website Upgrade for Bean & Brew",
  "emailBody": "<p>Dear James,...</p>"
}
```

### POST `/api/ai/craft-bulk`

Bulk craft messages for all leads in a job.

**Request**:
```json
{
  "scrapeJobId": "uuid",
  "prompt": "Offer web design services",
  "channel": "whatsapp",
  "previewOnly": true
}
```

**Response 200 (preview)**:
```json
{
  "previews": [
    { "leadId": "uuid", "leadName": "Bean & Brew", "waMessage": "Hi James..." },
    { "leadId": "uuid", "leadName": "The Grind", "waMessage": "Hello Sarah..." },
    { "leadId": "uuid", "leadName": "Cafe Nero", "waMessage": "Hi there..." }
  ]
}
```

**Response 200 (full run)**:
```json
{
  "operationId": "uuid",
  "status": "processing",
  "leadsCount": 47
}
```

### GET `/api/ai/craft-bulk/[operationId]`

Poll bulk crafting progress.

**Response 200**:
```json
{
  "status": "processing",
  "progress": 60,
  "completed": 28,
  "total": 47
}
```

---

## WhatsApp

### POST `/api/whatsapp/connect`

Initiate WhatsApp connection.

**Response 200**:
```json
{
  "sessionId": "uuid",
  "status": "qr_ready",
  "qrCode": "data:image/png;base64,..."
}
```

### GET `/api/whatsapp/status`

**Response 200**:
```json
{
  "status": "connected",
  "phoneNumber": "+44 7700 900000",
  "dailySendCount": 12,
  "dailyLimit": 50
}
```

### GET `/api/whatsapp/qr`

Get latest QR code for scanning.

**Response 200**:
```json
{
  "qrCode": "data:image/png;base64,...",
  "expiresIn": 30
}
```

### POST `/api/whatsapp/disconnect`

**Response 200**: `{ "status": "disconnected" }`

### POST `/api/whatsapp/verify`

Verify which leads have WhatsApp.

**Request**:
```json
{
  "scrapeJobId": "uuid"
}
```

**Response 200**:
```json
{
  "operationId": "uuid",
  "status": "processing",
  "totalPhones": 142
}
```

### POST `/api/whatsapp/send`

Send single WhatsApp message.

**Request**:
```json
{
  "leadId": "uuid"
}
```

**Response 200**: `{ "status": "sent", "leadId": "uuid" }`

### POST `/api/whatsapp/bulk-send`

Start bulk WhatsApp send.

**Request**:
```json
{
  "scrapeJobId": "uuid"
}
```

**Response 200**: `{ "operationId": "uuid", "status": "sending", "totalPending": 89 }`

### POST `/api/whatsapp/bulk-send/pause`

**Response 200**: `{ "status": "paused" }`

### POST `/api/whatsapp/bulk-send/stop`

**Response 200**: `{ "status": "stopped" }`

### GET `/api/whatsapp/send-progress/[operationId]`

**Response 200**:
```json
{
  "status": "sending",
  "sent": 23,
  "failed": 1,
  "skipped": 2,
  "total": 89,
  "currentLeadName": "The Grind Coffee",
  "eta": "12 minutes remaining"
}
```

---

## Email

### POST `/api/email/accounts`

Add email sending account.

**Request**:
```json
{
  "name": "My Business Email",
  "fromEmail": "hello@mybusiness.com",
  "apiKey": "re_abc123..."
}
```

**Response 200**: `{ "id": "uuid", "name": "My Business Email", "verified": true }`

### GET `/api/email/accounts`

**Response 200**: `{ "accounts": [{ "id": "uuid", "name": "...", "fromEmail": "...", "verified": true }] }`

### DELETE `/api/email/accounts/[id]`

**Response 200**: `{ "deleted": true }`

### POST `/api/email/campaigns`

Create email campaign.

**Request**:
```json
{
  "name": "Spring Outreach",
  "scrapeJobId": "uuid",
  "emailAccountId": "uuid",
  "subject": "Quick question about {name}",
  "body": "<p>Hi, I noticed {name}...</p>",
  "sendSpeed": 60,
  "dailyLimit": 50
}
```

**Response 200**: `{ "id": "uuid", "status": "draft" }`

### GET `/api/email/campaigns`

**Response 200**: `{ "campaigns": [...] }`

### GET `/api/email/campaigns/[id]`

**Response 200**:
```json
{
  "campaign": {
    "id": "uuid",
    "name": "Spring Outreach",
    "status": "sending",
    "sentCount": 23,
    "deliveredCount": 21,
    "openedCount": 8,
    "repliedCount": 2,
    "bouncedCount": 1,
    "totalRecipients": 47
  }
}
```

### POST `/api/email/campaigns/[id]/start`

**Response 200**: `{ "status": "sending" }`

### POST `/api/email/campaigns/[id]/pause`

**Response 200**: `{ "status": "paused" }`

### POST `/api/email/campaigns/[id]/stop`

**Response 200**: `{ "status": "completed" }`

### GET `/api/email/campaigns/[id]/progress`

**Response 200**: `{ "status": "sending", "sent": 23, "total": 47, "eta": "8 minutes" }`

---

## Webhooks (PUBLIC — no auth, signature verification)

### POST `/api/webhooks/stripe`

Stripe subscription events. Verifies `stripe-signature` header.

### POST `/api/webhooks/resend`

Resend email delivery events. Verifies `svix-signature` header.

### POST `/api/webhooks/apify`

Apify job completion callback. Verifies via shared secret in query param.

---

## Billing

### POST `/api/billing/checkout`

Create Stripe checkout session.

**Request**: `{ "priceId": "price_abc123" }`
**Response 200**: `{ "url": "https://checkout.stripe.com/..." }`

### POST `/api/billing/portal`

Create Stripe customer portal session.

**Response 200**: `{ "url": "https://billing.stripe.com/..." }`

### GET `/api/billing/usage`

Get current usage vs plan limits.

**Response 200**:
```json
{
  "plan": "starter",
  "usage": {
    "leads": { "used": 123, "limit": 500 },
    "aiCredits": { "used": 45, "limit": 100 },
    "waMessages": { "used": 89, "limit": 200 },
    "emailSends": { "used": 200, "limit": 500 }
  },
  "cycleResetAt": "2026-05-01T00:00:00Z",
  "connectedAccounts": {
    "whatsapp": { "count": 1, "limit": 1 },
    "email": { "count": 0, "limit": 1 }
  }
}
```
