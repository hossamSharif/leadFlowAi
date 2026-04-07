# API Contract: Outreach Statistics

## GET /api/outreach/stats

Retrieve aggregated outreach statistics for a job.

### Query Parameters

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `job_id` | string | Yes | Job UUID |

### Response 200

```json
{
  "total": 50,
  "sent": 15,
  "pending": 25,
  "skipped": 7,
  "nowa": 3
}
```

**Calculation**: `total = sent + pending + skipped + nowa`

The counts are derived from:
```sql
SELECT outreach_status, COUNT(*) as count
FROM leads
WHERE job_id = ?
GROUP BY outreach_status
```

Missing statuses default to 0.

### Error 400

```json
{ "error": "job_id is required" }
```

### Error 500

```json
{ "error": "Failed to fetch outreach stats" }
```
