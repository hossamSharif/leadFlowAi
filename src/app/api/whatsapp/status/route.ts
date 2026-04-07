import { NextResponse } from 'next/server';
import { getBaileysSender } from '@/lib/sender';

export async function GET() {
  const status = getBaileysSender().getStatus();
  return NextResponse.json({
    connectionState: status.connectionState,
    qrCode: status.qrCode,
    connected: status.connected,
  });
}
