import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { checkAiCreditLimit } from '@/lib/billing/guards';
import { inngest } from '@/lib/inngest/client';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { scrapeJobId, prompt } = body;

    if (!scrapeJobId || typeof scrapeJobId !== 'string') {
      return NextResponse.json({ error: 'scrapeJobId is required' }, { status: 400 });
    }

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'prompt is required' }, { status: 400 });
    }

    // Check AI credit limit
    const guard = await checkAiCreditLimit(user.id);
    if (!guard.allowed) {
      return guard.response!;
    }

    // Verify job belongs to user
    const { data: job } = await supabase
      .from('scrape_jobs')
      .select('id, status')
      .eq('id', scrapeJobId)
      .eq('user_id', user.id)
      .single();

    if (!job) {
      return NextResponse.json({ error: 'Scrape job not found' }, { status: 404 });
    }

    // Count leads for this job
    const { count } = await supabase
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('scrape_job_id', scrapeJobId)
      .eq('user_id', user.id)
      .neq('clean_status', 'removed');

    // Create AI operation record
    const { data: operation, error: opError } = await supabase
      .from('ai_operations')
      .insert({
        user_id: user.id,
        operation_type: 'clean',
        model: 'claude-sonnet-4-6',
        scrape_job_id: scrapeJobId,
      })
      .select('id')
      .single();

    if (opError || !operation) {
      return NextResponse.json({ error: 'Failed to create operation' }, { status: 500 });
    }

    // Trigger Inngest cleaning function
    await inngest.send({
      name: 'ai/clean',
      data: {
        operationId: operation.id,
        userId: user.id,
        scrapeJobId,
        prompt,
      },
    });

    return NextResponse.json({
      operationId: operation.id,
      status: 'processing',
      leadsCount: count || 0,
    });
  } catch (error) {
    console.error('AI clean API error:', error);
    return NextResponse.json({ error: 'Failed to start cleaning' }, { status: 500 });
  }
}
