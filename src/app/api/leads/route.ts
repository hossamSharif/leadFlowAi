import { NextRequest, NextResponse } from 'next/server';
import { getDB } from '@/lib/db';

// GET /api/leads — List leads for a job with optional filtering
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get('job_id');
    const status = searchParams.get('status');
    const search = searchParams.get('search');

    if (!jobId) {
      return NextResponse.json({ error: 'job_id is required' }, { status: 400 });
    }

    const db = getDB();

    let sql = 'SELECT * FROM leads WHERE job_id = ?';
    const params: unknown[] = [jobId];

    if (status) {
      sql += ' AND outreach_status = ?';
      params.push(status);
    }

    if (search) {
      sql += ' AND (name LIKE ? OR address LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term);
    }

    // Sort by outreach status priority: pending first, then sent, skipped, nowa
    sql += ` ORDER BY CASE outreach_status
      WHEN 'pending' THEN 1
      WHEN 'sent' THEN 2
      WHEN 'skipped' THEN 3
      WHEN 'nowa' THEN 4
      ELSE 5
    END, name ASC`;

    const leads = db.prepare(sql).all(...params);

    return NextResponse.json({ leads, total: leads.length });
  } catch (error) {
    console.error('Leads API error:', error);
    return NextResponse.json({ error: 'Failed to fetch leads' }, { status: 500 });
  }
}
