import { callClaudeWithSchema } from './claude';
import type { Lead } from '@/types';

export interface CleanChange {
  leadId: string;
  action: 'keep' | 'update' | 'flag' | 'remove';
  changes: Record<string, unknown>;
  reason: string;
}

export interface CleanBatchResult {
  changes: CleanChange[];
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}

interface CleanResponseItem {
  leadId: string;
  action: 'keep' | 'update' | 'flag' | 'remove';
  changes: {
    phone_formatted?: string;
    email_valid?: boolean;
    is_duplicate?: boolean;
    priority?: 'high' | 'standard' | 'low';
  };
  reason: string;
}

interface CleanResponse {
  results: CleanResponseItem[];
}

const CLEAN_SCHEMA = {
  type: 'object',
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          leadId: { type: 'string' },
          action: { type: 'string', enum: ['keep', 'update', 'flag', 'remove'] },
          changes: {
            type: 'object',
            properties: {
              phone_formatted: { type: 'string' },
              email_valid: { type: 'boolean' },
              is_duplicate: { type: 'boolean' },
              priority: { type: 'string', enum: ['high', 'standard', 'low'] },
            },
            additionalProperties: false,
          },
          reason: { type: 'string' },
        },
        required: ['leadId', 'action', 'changes', 'reason'],
        additionalProperties: false,
      },
    },
  },
  required: ['results'],
  additionalProperties: false,
};

const SYSTEM_PROMPT = `You are a lead data cleaning assistant. You analyze business leads and perform data cleaning operations.

For each lead, determine the appropriate action:
- "keep": Lead is already clean, no changes needed
- "update": Lead needs field corrections (phone formatting, priority adjustment, etc.)
- "flag": Lead has potential issues that need human review
- "remove": Lead is a duplicate, spam, or clearly invalid

When cleaning:
- Format phone numbers to international format (e.g., +1 234 567 8900)
- Detect duplicates by comparing names and addresses
- Assess lead quality and assign priority (high/standard/low) based on rating, review count, and completeness
- Flag leads with missing critical data (no phone, no address)
- Validate email formats if present

Always provide a reason for each action.`;

export async function cleanLeadBatch(leads: Lead[], userPrompt: string): Promise<CleanBatchResult> {
  const leadsData = leads.map((lead) => ({
    id: lead.id,
    name: lead.name,
    address: lead.address,
    phone: lead.phone,
    email: lead.email,
    website: lead.website,
    rating: lead.rating,
    reviewCount: lead.review_count,
    category: lead.category,
  }));

  const prompt = `User instruction: ${userPrompt}

Here are the leads to clean:
${JSON.stringify(leadsData, null, 2)}

Analyze each lead and return the cleaning results.`;

  const response = await callClaudeWithSchema<CleanResponse>({
    model: 'claude-sonnet-4-6',
    system: SYSTEM_PROMPT,
    prompt,
    schema: CLEAN_SCHEMA,
    maxTokens: 8192,
  });

  return {
    changes: response.data.results.map((r) => ({
      leadId: r.leadId,
      action: r.action,
      changes: r.changes as Record<string, unknown>,
      reason: r.reason,
    })),
    usage: response.usage,
  };
}
