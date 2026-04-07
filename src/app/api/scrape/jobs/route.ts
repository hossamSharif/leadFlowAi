import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20')));
    const offset = (page - 1) * limit;

    const { data: jobs, error: jobsError, count } = await supabase
      .from('scrape_jobs')
      .select('*', { count: 'exact' })
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (jobsError) {
      return NextResponse.json({ error: 'Failed to fetch jobs' }, { status: 500 });
    }

    return NextResponse.json({
      jobs: (jobs || []).map((job) => ({
        id: job.id,
        query: job.query,
        location: job.location,
        status: job.status,
        totalResults: job.total_results,
        maxLeads: job.max_leads,
        progress: job.progress,
        progressStatus: job.progress_status,
        createdAt: job.created_at,
        completedAt: job.completed_at,
      })),
      total: count || 0,
      page,
      limit,
    });
  } catch (error) {
    console.error('List jobs error:', error);
    return NextResponse.json({ error: 'Failed to list jobs' }, { status: 500 });
  }
}
