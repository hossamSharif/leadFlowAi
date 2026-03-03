# 🗺️ Google Maps Lead Scraper — Local Edition

Extract business leads from Google Maps directly to Excel.  
**100% free. Runs locally. No API keys needed.**

---

## ⚡ Quick Start (3 commands)

```bash
# 1. Install dependencies
npm install

# 2. Install Chromium browser + create folders
npm run setup

# 3. Start the app
npm run dev
```

Then open **http://localhost:3000** in your browser.

---

## 🔧 Requirements

- **Node.js 18+** → Download from https://nodejs.org
- **npm** (comes with Node.js)
- ~500MB disk space (for Chromium download)

---

## 📖 How to Use

1. Open `http://localhost:3000`
2. Enter a business type (e.g. "Restaurants")
3. Enter a location (e.g. "Riyadh, Saudi Arabia")
4. Click **Start Scraping**
5. Wait 3-7 minutes for results
6. Click **Download Excel** to get your .xlsx file

### What Gets Extracted

| Field | Example |
|-------|---------|
| Business Name | Al Baik Restaurant |
| Category | Fast Food |
| Phone | +966 12 345 6789 |
| Website | albaik.com |
| Rating | 4.5 |
| Review Count | 12,840 |
| Address | King Fahd Rd, Riyadh |
| Google Maps URL | Full link |
| Coordinates | Lat/Long |

---

## 📁 Project Structure

```
google-maps-scraper/
├── src/
│   ├── app/
│   │   ├── page.tsx              ← Dashboard UI
│   │   ├── layout.tsx            ← Root layout
│   │   ├── globals.css           ← Styles
│   │   └── api/
│   │       ├── scrape/route.ts   ← Start scraping
│   │       ├── jobs/route.ts     ← List jobs
│   │       ├── jobs/[id]/        ← Job details
│   │       ├── progress/[id]/    ← Live progress
│   │       └── export/[id]/      ← Download Excel
│   └── lib/
│       ├── scraper.ts            ← Playwright engine
│       ├── db.ts                 ← SQLite database
│       ├── excel.ts              ← Excel generator
│       └── types.ts              ← TypeScript types
├── data/                         ← SQLite DB (auto-created)
├── exports/                      ← Excel files
└── package.json
```

---

## 🛡️ Tips to Avoid Getting Blocked

1. **Don't run more than 10-15 searches per day**
2. **Wait between searches** (at least a few minutes)
3. **Use varied queries** — don't repeat the same search
4. **If blocked:** Wait 2-4 hours, or switch WiFi/VPN

---

## 🚀 Upgrade to SaaS Later

When ready to launch publicly:

| Local (Now) | SaaS (Later) |
|-------------|-------------|
| SQLite | → PostgreSQL (Supabase) |
| No auth | → NextAuth / Firebase Auth |
| localhost | → Vercel + VPS |
| Free | → Stripe payments |

Same scraper code works in both modes.

---

## 📝 License

For personal/educational use. Respect Google's Terms of Service.
