import type { AppSettings } from '@shared/settings/types';
import type { ProviderClient } from './ProviderClient';
import { AntigravityProviderClient } from './AntigravityProviderClient';
import { OpenAICompatibleProviderClient } from './OpenAICompatibleProviderClient';
import { OpenRouterProviderClient } from './OpenRouterProviderClient';

export function createProviderClient(settings: AppSettings, envOpenRouterApiKey?: string): ProviderClient {
  if (settings.activeProvider === 'antigravity') {
    return new AntigravityProviderClient(settings.antigravity.baseUrl, settings.antigravity.apiKey);
  }

  if (settings.activeProvider === 'openaiCompatible') {
    return new OpenAICompatibleProviderClient(
      settings.openaiCompatible.baseUrl,
      settings.openaiCompatible.apiKey
    );
  }

  const key = settings.openrouter.apiKey.trim() || envOpenRouterApiKey?.trim() || '';

  return new OpenRouterProviderClient(
    key,
    settings.openrouter.appName,
    settings.openrouter.appUrl,
    settings.openrouter.baseUrl
  );
}
