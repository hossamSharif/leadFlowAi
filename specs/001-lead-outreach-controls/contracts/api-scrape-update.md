# API Contract: Scrape Route Update

## POST /api/scrape (modified)

Start a new scraping job. Updated to accept `maxLeads` parameter.

### Request Body

```json
{
  "query": "restaurants",
  "location": "Riyadh",
  "maxLeads": 50
}
```

| Field | Type | Required | Default | Validation |
|-------|------|----------|---------|------------|
| `query` | string | Yes | — | Non-empty |
| `location` | string | Yes | — | Non-empty |
| `maxLeads` | number | No | 50 | 5-500 |

### Response 200 (unchanged)

```json
{
  "jobId": "uuid",
  "status": "started",
  "message": "Scraping started for 'restaurants' in 'Riyadh'"
}
```

### Behavior Change

- `maxLeads` is stored in the `jobs` table (`max_leads` column)
- Passed to `scrapeGoogleMaps()` which uses it to:
  1. Stop scrolling when enough cards are loaded
  2. Limit extraction to `maxLeads` cards
  3. Calculate progress percentage based on `maxLeads` denominator

### Error 400 (unchanged)

```json
{ "error": "Query and location are required" }
```
