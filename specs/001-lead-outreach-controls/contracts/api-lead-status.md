# API Contract: Lead Status Update

## PATCH /api/leads/[id]/status

Update the outreach status of a single lead.

### URL Parameters

| Param | Type | Description |
|-------|------|-------------|
| `id` | string | Lead ID (integer as string in URL) |

### Request Body

```json
{
  "status": "sent"
}
```

**Valid status values**: `pending`, `sent`, `skipped`, `nowa`

### Side Effects by Status

| Status | Side Effects |
|--------|-------------|
| `sent` | Sets `message_sent_at = CURRENT_TIMESTAMP` |
| `nowa` | Sets `has_whatsapp = 0` |
| `skipped` | No side effects |
| `pending` | Clears `message_sent_at = NULL`, sets `has_whatsapp = NULL` |

### Response 200

Returns the updated lead row:

```json
{
  "lead": {
    "id": 1,
    "job_id": "uuid",
    "name": "Business Name",
    "address": "123 Street",
    "phone": "+966501234567",
    "outreach_status": "sent",
    "has_whatsapp": null,
    "message_sent_at": "2026-03-04T10:00:00Z",
    "...": "other lead fields"
  }
}
```

### Error 400

```json
{ "error": "Invalid status. Must be one of: pending, sent, skipped, nowa" }
```

### Error 404

```json
{ "error": "Lead not found" }
```

### Error 500

```json
{ "error": "Failed to update lead status" }
```
