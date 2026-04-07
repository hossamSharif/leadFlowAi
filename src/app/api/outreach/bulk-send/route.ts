import { NextResponse } from 'next/server';
import { startBulkSend } from '@/lib/bulk-sender';

export async function POST(req: Request) {
  try {
    const { jobId, message, mode, imageId } = await req.json();
    if (!jobId || !message) {
      return NextResponse.json({ success: false, error: 'Missing jobId or message' }, { status: 400 });
    }
    const result = await startBulkSend(jobId, message, mode || 'manual', imageId);
    if (!result.success) {
      return NextResponse.json(result, { status: 409 });
    }
    return NextResponse.json({ success: true, jobId });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 });
  }
}
