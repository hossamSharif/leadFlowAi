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
        FOREIGN KEY (job_id) REFERENCES jobs(id)
      );

      CREATE INDEX IF NOT EXISTS idx_leads_job_id ON leads(job_id);
      CREATE INDEX IF NOT EXISTS idx_leads_name ON leads(name);
    `);
  }
  return db;
}
