import { ApifyClient } from 'apify-client';

const client = new ApifyClient({
  token: process.env.APIFY_API_TOKEN,
});

const ACTOR_ID = 'compass/crawler-google-places';

export interface ApifyRunInput {
  searchStringsArray: string[];
  locationQuery: string;
  maxCrawledPlacesPerSearch: number;
}

export interface ApifyRunResult {
  runId: string;
  datasetId: string;
}

export async function startScrapeRun(
  query: string,
  location: string,
  maxLeads: number
): Promise<ApifyRunResult> {
  const input: ApifyRunInput = {
    searchStringsArray: [query],
    locationQuery: location,
    maxCrawledPlacesPerSearch: maxLeads,
  };

  const run = await client.actor(ACTOR_ID).start(input);

  return {
    runId: run.id,
    datasetId: run.defaultDatasetId,
  };
}

export type ApifyRunStatus = 'READY' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'ABORTING' | 'ABORTED' | 'TIMED-OUT';

export async function getRunStatus(runId: string): Promise<{
  status: ApifyRunStatus;
  datasetId: string;
}> {
  const run = await client.run(runId).get();
  if (!run) {
    throw new Error(`Apify run ${runId} not found`);
  }
  return {
    status: run.status as ApifyRunStatus,
    datasetId: run.defaultDatasetId,
  };
}

export async function fetchDatasetItems(datasetId: string): Promise<Record<string, unknown>[]> {
  const { items } = await client.dataset(datasetId).listItems();
  return items;
}
