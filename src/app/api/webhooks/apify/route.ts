import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const secret = searchParams.get('secret');

    if (secret !== process.env.APIFY_WEBHOOK_SECRET) {
      return NextResponse.json({ error: 'Invalid secret' }, { status: 401 });
    }

    const body = await req.json();
    const { eventType, resource } = body;

    if (!resource?.defaultDatasetId) {
      return NextResponse.json({ error: 'Missing resource data' }, { status: 400 });
    }

    const supabase = createServiceClient();

    // Find the scrape job by apify_run_id
    const { data: job } = await supabase
      .from('scrape_jobs')
      .select('id, status')
      .eq('apify_run_id', resource.id)
      .single();

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    // Only update if the job is still in progress
    if (job.status === 'completed' || job.status === 'failed') {
      return NextResponse.json({ ok: true, message: 'Job already finalized' });
    }

    if (eventType === 'ACTOR.RUN.SUCCEEDED') {
      await supabase
        .from('scrape_jobs')
        .update({
          apify_dataset_id: resource.defaultDatasetId,
          progress: 50,
          progress_status: 'Apify run complete, processing results...',
        })
        .eq('id', job.id);
    } else if (eventType === 'ACTOR.RUN.FAILED' || eventType === 'ACTOR.RUN.ABORTED' || eventType === 'ACTOR.RUN.TIMED_OUT') {
      await supabase
        .from('scrape_jobs')
        .update({
          status: 'failed',
          error_message: `Apify run ${eventType}`,
          progress: 0,
          progress_status: 'Failed',
        })
        .eq('id', job.id);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Apify webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
