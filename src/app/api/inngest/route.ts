import { serve } from 'inngest/next';
import { inngest } from '@/lib/inngest/client';
import { scrapingFunction, cleaningFunction } from '@/lib/inngest/functions';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    scrapingFunction,
    cleaningFunction,
  ],
});
