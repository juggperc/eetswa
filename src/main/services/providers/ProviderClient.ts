import type { ModelRequest, ModelResponse } from '@shared/agent/types';
import type { ProviderId } from '@shared/settings/types';

export interface ProviderHealthResult {
  ok: boolean;
  message: string;
  model?: string;
  latencyMs?: number;
}

export interface ProviderClient {
  readonly providerId: ProviderId;
  chat(request: ModelRequest): Promise<ModelResponse>;
  listModels(): Promise<string[]>;
  healthCheck(testModel: string): Promise<ProviderHealthResult>;
}
