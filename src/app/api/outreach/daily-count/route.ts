import { NextResponse } from 'next/server';
import { getDailySendCount, resetDailySendCount } from '@/lib/db';

export async function GET() {
  const count = getDailySendCount();
  const today = new Date().toISOString().split('T')[0];
  return NextResponse.json({ count, limit: 50, date: today });
}

export async function POST(req: Request) {
  try {
    const { action } = await req.json();
    if (action === 'reset') {
      resetDailySendCount();
      return NextResponse.json({ success: true, count: 0 });
    }
    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 });
  }
}
