import type { ChatMessage, ModelRequest, ModelResponse } from '@shared/agent/types';
import type { ProviderClient, ProviderHealthResult } from './ProviderClient';

type AntigravityContentBlock = {
  type: string;
  text?: string;
};

type AntigravityResponse = {
  id?: string;
  model?: string;
  content?: AntigravityContentBlock[];
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
};

type AntigravityModelsResponse = {
  data?: Array<{ id: string }>;
};

const REQUEST_TIMEOUT_MS = 15_000;

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/$/, '');
}

function toAnthropicMessages(messages: ChatMessage[]) {
  return messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({
      role: message.role,
      content: message.content
    }));
}

function toAnthropicSystem(messages: ChatMessage[]): string | undefined {
  const systemMessages = messages.filter((message) => message.role === 'system').map((message) => message.content);

  if (!systemMessages.length) {
    return undefined;
  }

  return systemMessages.join('\n\n');
}

function extractContent(payload: AntigravityResponse): string {
  return (payload.content ?? [])
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text ?? '')
    .join('\n');
}

export class AntigravityProviderClient implements ProviderClient {
  readonly providerId = 'antigravity';

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string
  ) {}

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01'
    };

    const key = this.apiKey.trim();
    if (key) {
      headers.Authorization = `Bearer ${key}`;
      headers['x-api-key'] = key;
    }

    return headers;
  }

  private buildConnectionError(operation: string, error: unknown): Error {
    const reason =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'Unknown network error';

    return new Error(
      `Cannot reach Antigravity at ${normalizeBaseUrl(
        this.baseUrl
      )} while ${operation}. Start the proxy and verify Base URL/port. Details: ${reason}`
    );
  }

  private async request(path: string, init?: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      return await fetch(`${normalizeBaseUrl(this.baseUrl)}${path}`, {
        ...init,
        signal: controller.signal
      });
    } catch (error) {
      throw this.buildConnectionError(`requesting ${path}`, error);
    } finally {
      clearTimeout(timeout);
    }
  }

  async chat(request: ModelRequest): Promise<ModelResponse> {
    const response = await this.request('/v1/messages', {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify({
        model: request.agent.model,
        messages: toAnthropicMessages(request.messages),
        system: toAnthropicSystem(request.messages),
        max_tokens: request.maxTokens ?? request.agent.maxTokens ?? 3200,
        temperature: request.temperature ?? request.agent.temperature ?? 0.1,
        stream: false
      })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Antigravity request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as AntigravityResponse;

    const promptTokens = payload.usage?.input_tokens;
    const completionTokens = payload.usage?.output_tokens;

    return {
      id: payload.id ?? `antigravity_${Date.now()}`,
      model: payload.model ?? request.agent.model,
      content: extractContent(payload),
      usage: {
        promptTokens,
        completionTokens,
        totalTokens:
          typeof promptTokens === 'number' && typeof completionTokens === 'number'
            ? promptTokens + completionTokens
            : undefined
      }
    };
  }

  async listModels(): Promise<string[]> {
    const response = await this.request('/v1/models', {
      headers: this.buildHeaders()
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Failed to list Antigravity models (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as AntigravityModelsResponse;
    return (payload.data ?? []).map((model) => model.id);
  }

  async healthCheck(testModel: string): Promise<ProviderHealthResult> {
    const start = Date.now();

    try {
      const response = await this.request('/health', {
        headers: this.buildHeaders()
      });

      if (!response.ok) {
        const body = await response.text();
        return {
          ok: false,
          message: `Antigravity health endpoint failed (${response.status}): ${body}`
        };
      }

      // Optional deeper request if model is provided.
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
        message: 'Antigravity proxy is reachable.',
        model: testModel,
        latencyMs: Date.now() - start
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : 'Antigravity health check failed.'
      };
    }
  }
}
