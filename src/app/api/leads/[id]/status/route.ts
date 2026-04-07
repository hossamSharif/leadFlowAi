import { NextRequest, NextResponse } from 'next/server';
import { getDB } from '@/lib/db';

const VALID_STATUSES = ['pending', 'sent', 'skipped', 'nowa'] as const;

// PATCH /api/leads/[id]/status — Update outreach status
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const { status } = await req.json();

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: 'Invalid status. Must be one of: pending, sent, skipped, nowa' },
        { status: 400 }
      );
    }

    const db = getDB();

    // Check lead exists
    const existing = db.prepare('SELECT id FROM leads WHERE id = ?').get(id);
    if (!existing) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    // Apply status with side effects per data-model.md state machine
    switch (status) {
      case 'sent':
        db.prepare(
          'UPDATE leads SET outreach_status = ?, message_sent_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(status, id);
        break;
      case 'nowa':
        db.prepare(
          'UPDATE leads SET outreach_status = ?, has_whatsapp = 0 WHERE id = ?'
        ).run(status, id);
        break;
      case 'skipped':
        db.prepare(
          'UPDATE leads SET outreach_status = ? WHERE id = ?'
        ).run(status, id);
        break;
      case 'pending':
        db.prepare(
          'UPDATE leads SET outreach_status = ?, message_sent_at = NULL, has_whatsapp = NULL WHERE id = ?'
        ).run(status, id);
        break;
    }

    const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);

    return NextResponse.json({ lead });
  } catch (error) {
    console.error('Lead status update error:', error);
    return NextResponse.json(
      { error: 'Failed to update lead status' },
      { status: 500 }
    );
  }
}
