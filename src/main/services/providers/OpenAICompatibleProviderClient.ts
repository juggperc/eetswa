import type { ChatMessage, ModelRequest, ModelResponse } from '@shared/agent/types';
import type { ProviderClient, ProviderHealthResult } from './ProviderClient';

type OpenAIChoice = {
  message?: {
    content?: unknown;
  };
};

type OpenAIChatResponse = {
  id?: string;
  model?: string;
  choices?: OpenAIChoice[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
};

type OpenAIModelsResponse = {
  data?: Array<{
    id: string;
  }>;
};

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/$/, '');
}

function extractContent(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (item && typeof item === 'object') {
          const block = item as { type?: unknown; text?: unknown };
          if (block.type === 'text' && typeof block.text === 'string') {
            return block.text;
          }
        }

        return '';
      })
      .filter(Boolean)
      .join('\n');
  }

  return '';
}

function toOpenAIMessage(message: ChatMessage): { role: ChatMessage['role']; content: string } {
  return {
    role: message.role,
    content: message.content
  };
}

export class OpenAICompatibleProviderClient implements ProviderClient {
  readonly providerId = 'openaiCompatible';

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string
  ) {}

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    const key = this.apiKey.trim();
    if (key) {
      headers.Authorization = `Bearer ${key}`;
    }

    return headers;
  }

  async chat(request: ModelRequest): Promise<ModelResponse> {
    const response = await fetch(`${normalizeBaseUrl(this.baseUrl)}/chat/completions`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify({
        model: request.agent.model,
        messages: request.messages.map(toOpenAIMessage),
        max_tokens: request.maxTokens ?? request.agent.maxTokens ?? 3200,
        temperature: request.temperature ?? request.agent.temperature ?? 0.1,
        stream: false
      })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenAI-compatible request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as OpenAIChatResponse;
    const firstChoice = payload.choices?.[0];

    return {
      id: payload.id ?? `openai_compatible_${Date.now()}`,
      model: payload.model ?? request.agent.model,
      content: extractContent(firstChoice?.message?.content),
      usage: {
        promptTokens: payload.usage?.prompt_tokens,
        completionTokens: payload.usage?.completion_tokens,
        totalTokens: payload.usage?.total_tokens
      }
    };
  }

  async listModels(): Promise<string[]> {
    const response = await fetch(`${normalizeBaseUrl(this.baseUrl)}/models`, {
      headers: this.buildHeaders()
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Failed to list OpenAI-compatible models (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as OpenAIModelsResponse;
    return (payload.data ?? []).map((model) => model.id);
  }

  async healthCheck(testModel: string): Promise<ProviderHealthResult> {
    const start = Date.now();

    try {
      await this.chat({
        agent: {
          id: 'healthcheck',
          role: 'orchestrator',
          name: 'Health Check',
          model: testModel,
          strengths: [],
          temperature: 0
        },
        messages: [
          {
            role: 'system',
            content: 'Respond with OK.'
          },
          {
            role: 'user',
            content: 'healthcheck'
          }
        ],
        temperature: 0,
        maxTokens: 16
      });

      return {
        ok: true,
        message: 'OpenAI-compatible provider is reachable.',
        model: testModel,
        latencyMs: Date.now() - start
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : 'OpenAI-compatible health check failed.'
      };
    }
  }
}
