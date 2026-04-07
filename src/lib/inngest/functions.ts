import { inngest } from './client';
import { startScrapeRun, getRunStatus, fetchDatasetItems } from '@/lib/scraping/apify';
import { mapApifyResults } from '@/lib/scraping/field-mapper';
import { createServiceClient } from '@/lib/supabase/service';

// ============================
// Scraping Orchestration (US2)
// ============================

export const scrapingFunction = inngest.createFunction(
  {
    id: 'scrape-google-maps',
    retries: 2,
    triggers: [{ event: 'scrape/start' }],
  },
  async ({ event, step }) => {
    const { jobId, userId, query, location, maxLeads } = event.data as {
      jobId: string;
      userId: string;
      query: string;
      location: string;
      maxLeads: number;
    };

    const supabase = createServiceClient();

    // Step 1: Start Apify run
    const { runId, datasetId } = await step.run('start-apify-run', async () => {
      const result = await startScrapeRun(query, location, maxLeads);

      await supabase
        .from('scrape_jobs')
        .update({
          status: 'scraping',
          apify_run_id: result.runId,
          apify_dataset_id: result.datasetId,
          progress: 10,
          progress_status: 'Scraping started...',
        })
        .eq('id', jobId);

      return result;
    });

    // Step 2: Poll until complete
    await step.run('poll-apify-run', async () => {
      const maxAttempts = 60;
      for (let i = 0; i < maxAttempts; i++) {
        const { status } = await getRunStatus(runId);

        if (status === 'SUCCEEDED') {
          await supabase
            .from('scrape_jobs')
            .update({ progress: 50, progress_status: 'Scrape complete, processing results...' })
            .eq('id', jobId);
          return;
        }

        if (status === 'FAILED' || status === 'ABORTED' || status === 'TIMED-OUT') {
          await supabase
            .from('scrape_jobs')
            .update({
              status: 'failed',
              error_message: `Apify run ${status.toLowerCase()}`,
              progress: 0,
              progress_status: 'Failed',
            })
            .eq('id', jobId);
          throw new Error(`Apify run ${status}`);
        }

        // Update progress
        const progressPct = Math.min(10 + Math.floor((i / maxAttempts) * 40), 49);
        await supabase
          .from('scrape_jobs')
          .update({ progress: progressPct, progress_status: 'Scraping in progress...' })
          .eq('id', jobId);

        // Wait 5 seconds between polls
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }

      throw new Error('Apify run timed out after polling');
    });

    // Step 3: Fetch dataset + map fields + insert leads
    await step.run('process-results', async () => {
      const items = await fetchDatasetItems(datasetId);
      const mappedLeads = mapApifyResults(items);

      if (mappedLeads.length === 0) {
        await supabase
          .from('scrape_jobs')
          .update({
            status: 'completed',
            total_results: 0,
            progress: 100,
            progress_status: 'No results found',
            completed_at: new Date().toISOString(),
          })
          .eq('id', jobId);
        return;
      }

      // Insert leads in batches
      const BATCH_SIZE = 50;
      for (let i = 0; i < mappedLeads.length; i += BATCH_SIZE) {
        const batch = mappedLeads.slice(i, i + BATCH_SIZE).map((lead) => ({
          ...lead,
          user_id: userId,
          scrape_job_id: jobId,
        }));

        const { error } = await supabase.from('leads').insert(batch);
        if (error) {
          console.error('Failed to insert lead batch:', error);
        }

        const progressPct = Math.min(50 + Math.floor(((i + batch.length) / mappedLeads.length) * 50), 99);
        await supabase
          .from('scrape_jobs')
          .update({ progress: progressPct, progress_status: `Processed ${i + batch.length}/${mappedLeads.length} leads...` })
          .eq('id', jobId);
      }

      // Update job status
      await supabase
        .from('scrape_jobs')
        .update({
          status: 'completed',
          total_results: mappedLeads.length,
          progress: 100,
          progress_status: 'Completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', jobId);

      // Increment lead usage counter
      await supabase.rpc('increment_usage', {
        p_user_id: userId,
        p_field: 'leads_used_this_cycle',
        p_amount: mappedLeads.length,
      });
    });

    return { jobId, status: 'completed' };
  }
);

// ============================
// AI Cleaning Orchestration (US3)
// ============================

export const cleaningFunction = inngest.createFunction(
  {
    id: 'ai-clean-leads',
    retries: 1,
    triggers: [{ event: 'ai/clean' }],
  },
  async ({ event, step }) => {
    const { operationId, userId, scrapeJobId, prompt } = event.data as {
      operationId: string;
      userId: string;
      scrapeJobId: string;
      prompt: string;
    };

    const supabase = createServiceClient();

    // Step 1: Fetch leads
    const leads = await step.run('fetch-leads', async () => {
      const { data, error } = await supabase
        .from('leads')
        .select('*')
        .eq('scrape_job_id', scrapeJobId)
        .eq('user_id', userId)
        .neq('clean_status', 'removed');

      if (error) throw new Error(`Failed to fetch leads: ${error.message}`);
      return data || [];
    });

    if (leads.length === 0) {
      await step.run('update-no-leads', async () => {
        await supabase
          .from('ai_operations')
          .update({ leads_processed: 0 })
          .eq('id', operationId);
      });
      return { operationId, status: 'completed', leadsProcessed: 0 };
    }

    // Step 2: Process in batches
    const BATCH_SIZE = 20;
    let totalProcessed = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    for (let i = 0; i < leads.length; i += BATCH_SIZE) {
      const batch = leads.slice(i, i + BATCH_SIZE);
      const batchIndex = Math.floor(i / BATCH_SIZE);

      const result = await step.run(`clean-batch-${batchIndex}`, async () => {
        const { cleanLeadBatch } = await import('@/lib/ai/cleaner');
        return await cleanLeadBatch(batch, prompt);
      });

      // Apply results to leads
      await step.run(`apply-batch-${batchIndex}`, async () => {
        for (const change of result.changes) {
          const updateData: Record<string, unknown> = {
            clean_status: change.action === 'keep' ? 'cleaned' : change.action === 'remove' ? 'removed' : change.action === 'flag' ? 'flagged' : 'cleaned',
            clean_changes: change.changes,
          };

          if (change.changes.priority) updateData.priority = change.changes.priority;
          if (change.changes.phone_formatted) updateData.phone_formatted = change.changes.phone_formatted;
          if (change.changes.email_valid !== undefined) updateData.email_valid = change.changes.email_valid;
          if (change.changes.is_duplicate !== undefined) updateData.is_duplicate = change.changes.is_duplicate;

          await supabase
            .from('leads')
            .update(updateData)
            .eq('id', change.leadId);
        }
      });

      totalProcessed += batch.length;
      totalInputTokens += result.usage.inputTokens;
      totalOutputTokens += result.usage.outputTokens;
    }

    // Step 3: Update AI operation record
    await step.run('finalize-operation', async () => {
      await supabase
        .from('ai_operations')
        .update({
          leads_processed: totalProcessed,
          input_tokens: totalInputTokens,
          output_tokens: totalOutputTokens,
        })
        .eq('id', operationId);

      // Increment AI credits
      await supabase.rpc('increment_usage', {
        p_user_id: userId,
        p_field: 'ai_credits_used_this_cycle',
        p_amount: 1,
      });
    });

    return { operationId, status: 'completed', leadsProcessed: totalProcessed };
  }
);
