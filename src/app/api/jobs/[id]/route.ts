import { NextRequest, NextResponse } from 'next/server';
import { getDB } from '@/lib/db';

// GET /api/jobs/[id] — Get job details + leads
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDB();

    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    const leads = db
      .prepare('SELECT * FROM leads WHERE job_id = ? ORDER BY rating DESC')
      .all(id);

    return NextResponse.json({ job, leads });
  } catch (error) {
    console.error('Job detail error:', error);
    return NextResponse.json({ error: 'Failed to fetch job' }, { status: 500 });
  }
}

// DELETE /api/jobs/[id] — Delete a job and its leads
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDB();

    const job = db.prepare('SELECT id FROM jobs WHERE id = ?').get(id);
    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    const deleteTransaction = db.transaction(() => {
      db.prepare('DELETE FROM leads WHERE job_id = ?').run(id);
      db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
    });
    deleteTransaction();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete job error:', error);
    return NextResponse.json({ error: 'Failed to delete job' }, { status: 500 });
  }
}
