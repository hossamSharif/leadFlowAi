import { NextRequest, NextResponse } from 'next/server';
import { getDB } from '@/lib/db';

// GET /api/outreach/stats — Aggregated outreach statistics for a job
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get('job_id');

    if (!jobId) {
      return NextResponse.json({ error: 'job_id is required' }, { status: 400 });
    }

    const db = getDB();

    const rows = db
      .prepare(
        'SELECT outreach_status, COUNT(*) as count FROM leads WHERE job_id = ? GROUP BY outreach_status'
      )
      .all(jobId) as { outreach_status: string; count: number }[];

    const stats: Record<string, number> = { pending: 0, sent: 0, skipped: 0, nowa: 0 };
    let total = 0;

    for (const row of rows) {
      if (row.outreach_status in stats) {
        stats[row.outreach_status] = row.count;
      }
      total += row.count;
    }

    return NextResponse.json({ total, ...stats });
  } catch (error) {
    console.error('Outreach stats error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch outreach stats' },
      { status: 500 }
    );
  }
}
