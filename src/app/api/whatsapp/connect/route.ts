import { NextResponse } from 'next/server';
import { getBaileysSender } from '@/lib/sender';

export async function POST() {
  const sender = getBaileysSender();
  const status = sender.getStatus();

  if (status.connectionState === 'connected') {
    return NextResponse.json({ success: true, ...status });
  }

  try {
    // Fire-and-forget — initConnection sets up event listeners
    // The QR code will arrive asynchronously via connection.update event
    await sender.initConnection();

    // Poll until we get a QR code or connect (up to 15 seconds)
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const current = sender.getStatus();
      if (current.connectionState === 'qr_needed' || current.connectionState === 'connected') {
        return NextResponse.json({ success: true, ...current });
      }
      // If it went back to disconnected, something failed
      if (current.connectionState === 'disconnected') {
        return NextResponse.json(
          { success: false, error: 'Connection failed. Check server logs for details.', ...current },
          { status: 500 }
        );
      }
    }

    // Return whatever state we're in after timeout
    const updated = sender.getStatus();
    return NextResponse.json({ success: true, ...updated });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Connection failed' },
      { status: 500 }
    );
  }
}
