import type { ModelRequest, ModelResponse, StreamChunk } from '@shared/agent/types';

const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1';

type OpenRouterMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type ChatCompletionsResponse = {
  id: string;
  model: string;
  choices: Array<{
    message: { content?: string };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
};

export class OpenRouterClient {
  constructor(
    private readonly apiKey: string,
    private readonly appName = 'eetswa',
    private readonly baseUrl = DEFAULT_BASE_URL,
    private readonly appUrl = 'https://eetswa.local'
  ) {}

  async chat(request: ModelRequest): Promise<ModelResponse> {
    if (!this.apiKey) {
      throw new Error('OPENROUTER_API_KEY is missing.');
    }

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': this.appUrl,
        'X-Title': this.appName
      },
      body: JSON.stringify({
        model: request.agent.model,
        messages: request.messages as OpenRouterMessage[],
        temperature: request.temperature ?? request.agent.temperature ?? 0.15,
        max_tokens: request.maxTokens ?? request.agent.maxTokens ?? 3200,
        stream: false
      })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenRouter request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as ChatCompletionsResponse;

    return {
      id: payload.id,
      model: payload.model,
      content: payload.choices?.[0]?.message?.content ?? '',
      usage: {
        promptTokens: payload.usage?.prompt_tokens,
        completionTokens: payload.usage?.completion_tokens,
        totalTokens: payload.usage?.total_tokens
      }
    };
  }

  async *streamChat(request: ModelRequest): AsyncGenerator<StreamChunk> {
    if (!this.apiKey) {
      throw new Error('OPENROUTER_API_KEY is missing.');
    }

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': this.appUrl,
        'X-Title': this.appName
      },
      body: JSON.stringify({
        model: request.agent.model,
        messages: request.messages as OpenRouterMessage[],
        temperature: request.temperature ?? request.agent.temperature ?? 0.15,
        max_tokens: request.maxTokens ?? request.agent.maxTokens ?? 3200,
        stream: true
      })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenRouter stream failed (${response.status}): ${body}`);
    }

    if (!response.body) {
      throw new Error('OpenRouter stream body is empty.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';

      for (const event of events) {
        const lines = event
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line.startsWith('data:'));

        for (const line of lines) {
          const data = line.replace(/^data:\s*/, '');
          if (data === '[DONE]') {
            yield { done: true };
            continue;
          }

          try {
            const parsed = JSON.parse(data) as {
              id?: string;
              model?: string;
              choices?: Array<{
                delta?: { content?: string };
              }>;
            };

            const delta = parsed.choices?.[0]?.delta?.content;
            yield {
              id: parsed.id,
              model: parsed.model,
              delta,
              done: false
            };
          } catch {
            yield { delta: '', done: false };
          }
        }
      }
    }

    if (buffer.trim().length > 0 && buffer.includes('[DONE]')) {
      yield { done: true };
    }
  }
}
