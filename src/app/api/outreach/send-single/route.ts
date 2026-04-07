import { NextResponse } from 'next/server';
import { getDB, incrementDailySendCount, getDailySendCount } from '@/lib/db';
import { getSender } from '@/lib/sender';
import fs from 'fs';
import path from 'path';

export async function POST(req: Request) {
  try {
    const { leadId, message, mode, imageId } = await req.json();
    if (!leadId || !message) {
      return NextResponse.json({ success: false, error: 'Missing leadId or message' }, { status: 400 });
    }

    const dailyCount = getDailySendCount();
    if (dailyCount >= 50) {
      return NextResponse.json({ success: false, error: 'Daily limit reached (50)' }, { status: 429 });
    }

    const db = getDB();
    const lead = db.prepare('SELECT id, name, phone FROM leads WHERE id = ?').get(leadId) as
      | { id: number; name: string; phone: string }
      | undefined;

    if (!lead || !lead.phone) {
      return NextResponse.json({ success: false, error: 'Lead not found or no phone' }, { status: 404 });
    }

    const personalizedMsg = message
      .replace(/\{name\}/g, lead.name || '')
      .replace(/\{business\}/g, lead.name || '');

    let imageBuffer: Buffer | undefined;
    if (imageId && mode === 'auto') {
      const imagesDir = path.join(process.cwd(), 'data', 'outreach-images');
      const files = fs.existsSync(imagesDir) ? fs.readdirSync(imagesDir) : [];
      const match = files.find((f) => f.startsWith(imageId));
      if (match) {
        imageBuffer = fs.readFileSync(path.join(imagesDir, match));
      }
    }

    const sender = getSender(mode || 'manual');
    const result = await sender.sendMessage(lead.phone, personalizedMsg, imageBuffer);

    if (result.success) {
      incrementDailySendCount();
      db.prepare(
        "UPDATE leads SET outreach_status = 'sent', message_sent_at = ? WHERE id = ?"
      ).run(new Date().toISOString(), lead.id);
    }

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 });
  }
}
