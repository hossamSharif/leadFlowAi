import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'leads.db');

let db: Database.Database;

export function getDB(): Database.Database {
  if (!db) {
    // Ensure data directory exists
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }

    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('busy_timeout = 5000');

    // Create tables
    db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        query TEXT NOT NULL,
        location TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        total_results INTEGER DEFAULT 0,
        progress INTEGER DEFAULT 0,
        progress_status TEXT DEFAULT '',
        max_leads INTEGER DEFAULT 50,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME
      );

      CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        job_id TEXT NOT NULL,
        name TEXT,
        address TEXT,
        phone TEXT,
        website TEXT,
        email TEXT,
        rating REAL,
        review_count INTEGER,
        category TEXT,
        latitude REAL,
        longitude REAL,
        google_maps_url TEXT,
        place_id TEXT,
        opening_hours TEXT,
        scraped_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        outreach_status TEXT DEFAULT 'pending',
        has_whatsapp BOOLEAN DEFAULT NULL,
        message_sent_at DATETIME DEFAULT NULL,
        FOREIGN KEY (job_id) REFERENCES jobs(id)
      );

      CREATE INDEX IF NOT EXISTS idx_leads_job_id ON leads(job_id);
      CREATE INDEX IF NOT EXISTS idx_leads_name ON leads(name);

      CREATE TABLE IF NOT EXISTS daily_send_counts (
        date TEXT PRIMARY KEY,
        count INTEGER DEFAULT 0
      );
    `);

    // Safe migrations for existing databases
    const alterations = [
      "ALTER TABLE jobs ADD COLUMN max_leads INTEGER DEFAULT 50",
      "ALTER TABLE leads ADD COLUMN outreach_status TEXT DEFAULT 'pending'",
      "ALTER TABLE leads ADD COLUMN has_whatsapp BOOLEAN DEFAULT NULL",
      "ALTER TABLE leads ADD COLUMN message_sent_at DATETIME DEFAULT NULL",
    ];
    for (const sql of alterations) {
      try { db.exec(sql); } catch { /* column already exists */ }
    }
  }
  return db;
}

export function getDailySendCount(): number {
  const d = getDB();
  const today = new Date().toISOString().split('T')[0];
  const row = d.prepare('SELECT count FROM daily_send_counts WHERE date = ?').get(today) as { count: number } | undefined;
  return row?.count ?? 0;
}

export function incrementDailySendCount(): number {
  const d = getDB();
  const today = new Date().toISOString().split('T')[0];
  d.prepare(
    'INSERT INTO daily_send_counts (date, count) VALUES (?, 1) ON CONFLICT(date) DO UPDATE SET count = count + 1'
  ).run(today);
  const row = d.prepare('SELECT count FROM daily_send_counts WHERE date = ?').get(today) as { count: number };
  return row.count;
}

export function resetDailySendCount(): void {
  const d = getDB();
  const today = new Date().toISOString().split('T')[0];
  d.prepare('INSERT INTO daily_send_counts (date, count) VALUES (?, 0) ON CONFLICT(date) DO UPDATE SET count = 0').run(today);
}
