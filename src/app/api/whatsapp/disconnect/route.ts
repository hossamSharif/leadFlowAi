import { NextResponse } from 'next/server';
import { getBaileysSender } from '@/lib/sender';

export async function POST() {
  try {
    await getBaileysSender().disconnect();
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Disconnect failed' },
      { status: 500 }
    );
  }
}
