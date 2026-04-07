# API Contract: Leads

## GET /api/leads

Retrieve leads for a job with optional filtering.

### Query Parameters

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `job_id` | string | Yes | Job UUID |
| `status` | string | No | Filter by outreach status: `pending`, `sent`, `skipped`, `nowa` |
| `search` | string | No | Search by name or address (partial match) |

### Response 200

```json
{
  "leads": [
    {
      "id": 1,
      "job_id": "uuid",
      "name": "Business Name",
      "address": "123 Street",
      "phone": "+966501234567",
      "website": "https://example.com",
      "email": "info@example.com",
      "rating": 4.5,
      "review_count": 120,
      "category": "Restaurant",
      "latitude": 24.7136,
      "longitude": 46.6753,
      "google_maps_url": "https://maps.google.com/...",
      "place_id": "ChIJ...",
      "opening_hours": "Mon-Fri 9-5",
      "scraped_at": "2026-03-04T10:00:00Z",
      "outreach_status": "pending",
      "has_whatsapp": null,
      "message_sent_at": null
    }
  ],
  "total": 42
}
```

### Sort Order

Results are sorted by outreach status priority:
1. `pending` (first — these need action)
2. `sent`
3. `skipped`
4. `nowa` (last)

### Error 400

```json
{ "error": "job_id is required" }
```

### Error 500

```json
{ "error": "Failed to fetch leads" }
```
