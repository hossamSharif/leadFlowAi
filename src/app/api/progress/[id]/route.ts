import { NextRequest, NextResponse } from 'next/server';
import { getDB } from '@/lib/db';

// GET /api/progress/[id] — Poll scraping progress
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDB();
    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as any;

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    return NextResponse.json({
      progress: job.status === 'completed' ? 100 : (job.progress || 0),
      total: job.total_results || 0,
      status: job.progress_status || job.status,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
