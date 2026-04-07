import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { checkLeadLimit } from '@/lib/billing/guards';
import { inngest } from '@/lib/inngest/client';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { query, location, maxLeads: rawMaxLeads } = body;

    if (!query || typeof query !== 'string' || !location || typeof location !== 'string') {
      return NextResponse.json({ error: 'Both query and location are required' }, { status: 400 });
    }

    let maxLeads = 50;
    if (rawMaxLeads !== undefined) {
      maxLeads = Math.max(5, Math.min(500, Math.round(Number(rawMaxLeads) || 50)));
    }

    // Check plan limit
    const guard = await checkLeadLimit(user.id, maxLeads);
    if (!guard.allowed) {
      return guard.response!;
    }

    // Create scrape job
    const { data: job, error: insertError } = await supabase
      .from('scrape_jobs')
      .insert({
        user_id: user.id,
        query,
        location,
        max_leads: maxLeads,
        status: 'pending',
      })
      .select('id')
      .single();

    if (insertError || !job) {
      return NextResponse.json({ error: 'Failed to create scrape job' }, { status: 500 });
    }

    // Trigger Inngest scraping function
    await inngest.send({
      name: 'scrape/start',
      data: {
        jobId: job.id,
        userId: user.id,
        query,
        location,
        maxLeads,
      },
    });

    return NextResponse.json({ jobId: job.id, status: 'pending' });
  } catch (error) {
    console.error('Scrape API error:', error);
    return NextResponse.json({ error: 'Failed to start scraping' }, { status: 500 });
  }
}
