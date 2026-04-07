import { NextResponse } from 'next/server';
import { pauseBulkSend, resumeBulkSend } from '@/lib/bulk-sender';

export async function POST(req: Request) {
  try {
    const { action } = await req.json();
    if (action === 'pause') {
      pauseBulkSend();
    } else if (action === 'resume') {
      resumeBulkSend();
    } else {
      return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 });
  }
}
