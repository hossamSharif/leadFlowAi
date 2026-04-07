import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: job, error: jobError } = await supabase
      .from('scrape_jobs')
      .select('*')
      .eq('id', jobId)
      .eq('user_id', user.id)
      .single();

    if (jobError || !job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    const { data: leads } = await supabase
      .from('leads')
      .select('*')
      .eq('scrape_job_id', jobId)
      .eq('user_id', user.id)
      .order('rating', { ascending: false, nullsFirst: false });

    return NextResponse.json({
      job: {
        id: job.id,
        query: job.query,
        location: job.location,
        status: job.status,
        totalResults: job.total_results,
        progress: job.progress,
        progressStatus: job.progress_status,
        createdAt: job.created_at,
        completedAt: job.completed_at,
      },
      leads: (leads || []).map((lead) => ({
        id: lead.id,
        name: lead.name,
        address: lead.address,
        phone: lead.phone,
        email: lead.email,
        website: lead.website,
        rating: lead.rating,
        reviewCount: lead.review_count,
        category: lead.category,
        cleanStatus: lead.clean_status,
        priority: lead.priority,
        hasWhatsapp: lead.has_whatsapp,
        waOutreachStatus: lead.wa_outreach_status,
        emailOutreachStatus: lead.email_outreach_status,
        researchCompletedAt: lead.research_completed_at,
        messageCraftedAt: lead.message_crafted_at,
      })),
    });
  } catch (error) {
    console.error('Get job error:', error);
    return NextResponse.json({ error: 'Failed to get job' }, { status: 500 });
  }
}
