import { NextResponse } from 'next/server';
import { stopBulkSend } from '@/lib/bulk-sender';

export async function POST() {
  stopBulkSend();
  return NextResponse.json({ success: true });
}
