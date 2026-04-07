import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ operationId: string }> }
) {
  try {
    const { operationId } = await params;
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get the operation
    const { data: operation } = await supabase
      .from('ai_operations')
      .select('*')
      .eq('id', operationId)
      .eq('user_id', user.id)
      .single();

    if (!operation) {
      return NextResponse.json({ error: 'Operation not found' }, { status: 404 });
    }

    // If operation has leads_processed > 0, it's completed
    const isCompleted = operation.leads_processed > 0;

    if (!isCompleted) {
      return NextResponse.json({
        status: 'processing',
        progress: 0,
        results: null,
        changes: [],
      });
    }

    // Get leads with their clean changes for this job
    const { data: leads } = await supabase
      .from('leads')
      .select('id, name, clean_status, clean_changes, priority, phone_formatted, email_valid, is_duplicate')
      .eq('scrape_job_id', operation.scrape_job_id!)
      .eq('user_id', user.id);

    const allLeads = leads || [];
    const removed = allLeads.filter((l) => l.clean_status === 'removed').length;
    const flagged = allLeads.filter((l) => l.clean_status === 'flagged').length;
    const cleaned = allLeads.filter((l) => l.clean_status === 'cleaned').length;
    const raw = allLeads.filter((l) => l.clean_status === 'raw').length;

    const changes = allLeads
      .filter((l) => l.clean_changes)
      .map((l) => ({
        leadId: l.id,
        leadName: l.name,
        action: l.clean_status === 'removed' ? 'remove' : l.clean_status === 'flagged' ? 'flag' : 'fix',
        changes: l.clean_changes,
        reason: (l.clean_changes as Record<string, unknown>)?.reason || '',
      }));

    return NextResponse.json({
      status: 'completed',
      progress: 100,
      results: {
        removed,
        fixed: cleaned,
        flagged,
        unchanged: raw,
        total: allLeads.length,
      },
      changes,
    });
  } catch (error) {
    console.error('Get clean operation error:', error);
    return NextResponse.json({ error: 'Failed to get operation status' }, { status: 500 });
  }
}
