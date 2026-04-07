import { NextResponse } from 'next/server';
import { getDB } from '@/lib/db';

const VALID_STATUSES = ['sent', 'skipped', 'nowa'];

export async function POST(req: Request) {
  try {
    const { jobId, status } = await req.json();
    if (!jobId) {
      return NextResponse.json({ success: false, error: 'Missing jobId' }, { status: 400 });
    }

    const db = getDB();
    let result;

    if (status && VALID_STATUSES.includes(status)) {
      // Reset only leads with the specified status
      const extraReset = status === 'nowa' ? ', has_whatsapp = NULL' : '';
      result = db
        .prepare(`UPDATE leads SET outreach_status = 'pending', message_sent_at = NULL${extraReset} WHERE job_id = ? AND outreach_status = ?`)
        .run(jobId, status);
    } else {
      // Reset all non-pending leads (existing behavior)
      result = db
        .prepare("UPDATE leads SET outreach_status = 'pending', message_sent_at = NULL WHERE job_id = ?")
        .run(jobId);
    }

    return NextResponse.json({ success: true, reset: result.changes });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 });
  }
}
