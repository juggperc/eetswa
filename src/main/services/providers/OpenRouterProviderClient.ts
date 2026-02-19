import type { ModelRequest, ModelResponse } from '@shared/agent/types';
import { OpenRouterClient } from '@shared/openrouter/OpenRouterClient';
import type { ProviderClient, ProviderHealthResult } from './ProviderClient';

type OpenRouterModelsResponse = {
  data?: Array<{
    id: string;
  }>;
};

export class OpenRouterProviderClient implements ProviderClient {
  readonly providerId = 'openrouter';
  private readonly client: OpenRouterClient;

  constructor(
    private readonly apiKey: string,
    private readonly appName: string,
    private readonly appUrl: string,
    private readonly baseUrl: string
  ) {
    this.client = new OpenRouterClient(apiKey, appName, baseUrl, appUrl);
  }

  chat(request: ModelRequest): Promise<ModelResponse> {
    return this.client.chat(request);
  }

  async listModels(): Promise<string[]> {
    if (!this.apiKey.trim()) {
      return [];
    }

    const response = await fetch(`${this.baseUrl}/models`, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'HTTP-Referer': this.appUrl,
        'X-Title': this.appName
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Failed to list OpenRouter models (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as OpenRouterModelsResponse;
    return (payload.data ?? []).map((model) => model.id);
  }

  async healthCheck(testModel: string): Promise<ProviderHealthResult> {
    if (!this.apiKey.trim()) {
      return {
        ok: false,
        message: 'OpenRouter API key is missing.'
      };
    }

    const start = Date.now();

    try {
      await this.client.chat({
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
        maxTokens: 16,
        temperature: 0
      });

      return {
        ok: true,
        message: 'OpenRouter is reachable.',
        model: testModel,
        latencyMs: Date.now() - start
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : 'OpenRouter health check failed.'
      };
    }
  }
}
