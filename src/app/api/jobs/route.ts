import { NextRequest, NextResponse } from 'next/server';
import { getDB } from '@/lib/db';

// GET /api/jobs — List all jobs
export async function GET() {
  try {
    const db = getDB();
    const jobs = db
      .prepare('SELECT * FROM jobs ORDER BY created_at DESC LIMIT 100')
      .all();

    return NextResponse.json({ jobs });
  } catch (error) {
    console.error('Jobs API error:', error);
    return NextResponse.json({ error: 'Failed to fetch jobs' }, { status: 500 });
  }
}
