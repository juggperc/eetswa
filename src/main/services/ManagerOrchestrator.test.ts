import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_SETTINGS } from '@shared/settings/types';
import { ManagerOrchestrator } from './ManagerOrchestrator';

describe('ManagerOrchestrator', () => {
  it('returns a helpful warning when OpenRouter is not configured', async () => {
    const orchestrator = new ManagerOrchestrator(async () => DEFAULT_APP_SETTINGS, undefined);

    const result = await orchestrator.runTask({
      prompt: 'Build a status panel in React.'
    });

    expect(result.output).toContain('OpenRouter is not configured');
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.stages).toHaveLength(0);
  });

  it('routes based on settings model catalog', async () => {
    const orchestrator = new ManagerOrchestrator(
      async () => ({
        ...DEFAULT_APP_SETTINGS,
        modelCatalogs: {
          ...DEFAULT_APP_SETTINGS.modelCatalogs,
          openrouter: {
            ...DEFAULT_APP_SETTINGS.modelCatalogs.openrouter,
            architect: 'custom/architect-route'
          }
        }
      }),
      undefined
    );

    const decision = await orchestrator.routeTask({
      prompt: 'Create architecture docs for this app.'
    });

    expect(decision.primaryAgent.model).toBe('custom/architect-route');
  });

  it('returns provider-aware health result when credentials are missing', async () => {
    const orchestrator = new ManagerOrchestrator(async () => DEFAULT_APP_SETTINGS, undefined);
    const result = await orchestrator.testProvider();

    expect(result.ok).toBe(false);
    expect(result.provider).toBe('openrouter');
  });

  it('returns a blocking message when openai-compatible provider is missing a required key', async () => {
    const orchestrator = new ManagerOrchestrator(
      async () => ({
        ...DEFAULT_APP_SETTINGS,
        activeProvider: 'openaiCompatible',
        openaiCompatible: {
          baseUrl: 'https://api.openai.com/v1',
          apiKey: ''
        }
      }),
      undefined
    );

    const result = await orchestrator.runTask({
      prompt: 'Implement a settings form in React.'
    });

    expect(result.output).toContain('requires an API key');
    expect(result.stages).toHaveLength(0);
  });
});
