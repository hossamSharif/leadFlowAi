import { NextResponse } from 'next/server';
import { getSendProgress } from '@/lib/bulk-sender';

export async function GET(
  _req: Request,
  { params }: { params: { jobId: string } }
) {
  const progress = getSendProgress(params.jobId);
  if (!progress) {
    return NextResponse.json({
      status: 'idle',
      total: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      currentLeadName: '',
      eta: '',
    });
  }
  return NextResponse.json(progress);
}
