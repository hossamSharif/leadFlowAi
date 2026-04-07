import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export type ClaudeModel = 'claude-sonnet-4-6' | 'claude-opus-4-6';

export interface ClaudeResponse<T> {
  data: T;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
  model: string;
}

export async function callClaudeWithSchema<T>(options: {
  model?: ClaudeModel;
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<ClaudeResponse<T>> {
  const {
    model = 'claude-sonnet-4-6',
    system,
    prompt,
    schema,
    maxTokens = 4096,
  } = options;

  const response = await client.messages.create({
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }],
    output_config: {
      format: {
        type: 'json_schema',
        schema,
      },
    },
  });

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  const data = JSON.parse(textBlock.text) as T;

  return {
    data,
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    },
    model,
  };
}

export async function callClaude(options: {
  model?: ClaudeModel;
  system: string;
  prompt: string;
  maxTokens?: number;
}): Promise<ClaudeResponse<string>> {
  const { model = 'claude-sonnet-4-6', system, prompt, maxTokens = 4096 } = options;

  const response = await client.messages.create({
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }],
  });

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  return {
    data: textBlock.text,
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    },
    model,
  };
}
