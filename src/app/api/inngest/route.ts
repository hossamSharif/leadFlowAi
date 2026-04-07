import { serve } from 'inngest/next';
import { inngest } from '@/lib/inngest/client';

// Import all Inngest functions here as they are created
// import { scrapingFunction, cleaningFunction, ... } from '@/lib/inngest/functions';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    // Functions will be added here as they are implemented
  ],
});
