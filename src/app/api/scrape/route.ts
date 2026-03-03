import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import { getDB } from '@/lib/db';
import { scrapeGoogleMaps } from '@/lib/scraper';

export const maxDuration = 300; // 5 min timeout

export async function POST(req: NextRequest) {
  try {
    const { query, location } = await req.json();

    if (!query || !location) {
      return NextResponse.json(
        { error: 'Both query and location are required' },
        { status: 400 }
      );
    }

    const db = getDB();
    const jobId = uuid();

    // Create job record
    db.prepare('INSERT INTO jobs (id, query, location, status) VALUES (?, ?, ?, ?)')
      .run(jobId, query, location, 'pending');

    // Start scraping in background (fire-and-forget)
    scrapeGoogleMaps(jobId, query, location).catch((err) => {
      console.error(`[${jobId}] Scraping error:`, err);
    });

    return NextResponse.json({
      jobId,
      status: 'started',
      message: `Scraping "${query}" in "${location}"...`,
    });
  } catch (error) {
    console.error('Scrape API error:', error);
    return NextResponse.json(
      { error: 'Failed to start scraping' },
      { status: 500 }
    );
  }
}
