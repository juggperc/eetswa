import { AgentRouter } from '@shared/agent/AgentRouter';
import { buildAgentSet } from '@shared/agent/agents';
import type { Agent, ChatMessage, TaskExecutionStage } from '@shared/agent/types';
import type {
  ProviderHealthCheckResult,
  RunTaskRequest,
  RunTaskResult
} from '@shared/ipc/contracts';
import type { AppSettings } from '@shared/settings/types';
import { createProviderClient } from './providers/createProviderClient';

const MANAGER_SYSTEM_PROMPT = [
  'You are eetswa Manager Agent.',
  'Return concise, execution-focused output.',
  'Use markdown for code blocks only when needed.',
  'If a user request needs a custom script and no tool exists, propose creating a skill.'
].join(' ');

const NETWORK_PRECHECK_TIMEOUT_MS = 4_500;

type SettingsProvider = () => Promise<AppSettings>;

export class ManagerOrchestrator {
  constructor(
    private readonly getSettings: SettingsProvider,
    private readonly envOpenRouterApiKey: string | undefined
  ) {}

  private getActiveModelCatalog(settings: AppSettings) {
    return settings.modelCatalogs[settings.activeProvider];
  }

  private buildRouter(settings: AppSettings): AgentRouter {
    return new AgentRouter(buildAgentSet(this.getActiveModelCatalog(settings)));
  }

  private hasOpenRouterKey(settings: AppSettings): boolean {
    return Boolean(settings.openrouter.apiKey.trim() || this.envOpenRouterApiKey?.trim());
  }

  private hasOpenAICompatibleKey(settings: AppSettings): boolean {
    return Boolean(settings.openaiCompatible.apiKey.trim());
  }

  private openAICompatibleRequiresKey(settings: AppSettings): boolean {
    return settings.openaiCompatible.baseUrl.toLowerCase().includes('api.openai.com');
  }

  private getBlockingConfigurationMessage(settings: AppSettings): string | null {
    if (settings.activeProvider === 'openrouter' && !this.hasOpenRouterKey(settings)) {
      return 'OpenRouter is not configured. Add an API key in Settings or set OPENROUTER_API_KEY to execute tasks.';
    }

    if (
      settings.activeProvider === 'openaiCompatible' &&
      this.openAICompatibleRequiresKey(settings) &&
      !this.hasOpenAICompatibleKey(settings)
    ) {
      return 'OpenAI-compatible provider requires an API key for api.openai.com. Add one in Settings or change Base URL to a local compatible endpoint.';
    }

    return null;
  }

  private providerPreflightWarnings(settings: AppSettings): string[] {
    if (settings.activeProvider === 'openrouter' && !this.hasOpenRouterKey(settings)) {
      return ['OpenRouter API key is missing. Add one in Settings or OPENROUTER_API_KEY env var.'];
    }

    if (
      settings.activeProvider === 'openaiCompatible' &&
      this.openAICompatibleRequiresKey(settings) &&
      !this.hasOpenAICompatibleKey(settings)
    ) {
      return ['OpenAI-compatible provider API key is missing for api.openai.com.'];
    }

    if (settings.activeProvider === 'antigravity' && !settings.antigravity.riskAcknowledged) {
      return [
        'Antigravity provider risk is not acknowledged. Enable acknowledgement in Settings before production use.'
      ];
    }

    return [];
  }

  private async isAntigravityReachable(settings: AppSettings): Promise<boolean> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), NETWORK_PRECHECK_TIMEOUT_MS);

    try {
      const response = await fetch(`${settings.antigravity.baseUrl.replace(/\/$/, '')}/health`, {
        signal: controller.signal
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  private formatExecutionError(settings: AppSettings, error: unknown): string {
    const message = error instanceof Error ? error.message : 'Task failed unexpectedly.';

    if (settings.activeProvider === 'antigravity') {
      if (/fetch failed|cannot reach antigravity|econnrefused|enotfound|aborted/i.test(message)) {
        return [
          `Antigravity is unreachable at ${settings.antigravity.baseUrl}.`,
          'Start the proxy, verify Base URL/port in Settings, then run "Test Active Provider".',
          '',
          `Details: ${message}`
        ].join('\n');
      }

      return [`Antigravity request failed.`, '', message].join('\n');
    }

    return message;
  }

  async routeTask(request: RunTaskRequest) {
    const settings = await this.getSettings();
    const router = this.buildRouter(settings);
    return router.routePrompt(request.prompt, request.context);
  }

  private async runStage(
    settings: AppSettings,
    agent: Agent,
    role: TaskExecutionStage['role'],
    input: string
  ): Promise<{ stage: TaskExecutionStage; output: string }> {
    const provider = createProviderClient(settings, this.envOpenRouterApiKey);
    const startedAt = Date.now();

    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `${MANAGER_SYSTEM_PROMPT} Active specialist: ${agent.name} (${agent.model}).`
      },
      {
        role: 'user',
        content: input
      }
    ];

    const response = await provider.chat({
      agent,
      messages,
      maxTokens: settings.defaultMaxTokens
    });

    const output = response.content;
    const stage: TaskExecutionStage = {
      id: `stage_${role}_${agent.id}_${Date.now()}`,
      role,
      agent,
      input,
      output,
      durationMs: Date.now() - startedAt
    };

    return { stage, output };
  }

  private buildSupportingPrompt(originalPrompt: string, primaryOutput: string, supportAgent: Agent): string {
    if (supportAgent.role === 'reasoner') {
      return [
        'Review the following draft for technical risks, logic gaps, and missed optimizations.',
        'Then provide a revised, more reliable answer.',
        '',
        `Original user request:\n${originalPrompt}`,
        '',
        `Draft to review:\n${primaryOutput}`
      ].join('\n');
    }

    if (supportAgent.role === 'builder') {
      return [
        'Turn the following reviewed draft into an implementation-focused final response.',
        'Keep it concrete and ship-ready.',
        '',
        `Original user request:\n${originalPrompt}`,
        '',
        `Reviewed draft:\n${primaryOutput}`
      ].join('\n');
    }

    return [
      'Refine the following draft response for correctness and execution quality.',
      '',
      `Original user request:\n${originalPrompt}`,
      '',
      `Draft:\n${primaryOutput}`
    ].join('\n');
  }

  async runTask(request: RunTaskRequest): Promise<RunTaskResult> {
    const settings = await this.getSettings();
    const decision = await this.routeTask(request);
    const warnings = this.providerPreflightWarnings(settings);
    const stages: TaskExecutionStage[] = [];

    const blockingMessage = this.getBlockingConfigurationMessage(settings);
    if (blockingMessage) {
      return {
        decision,
        output: blockingMessage,
        stages,
        warnings
      };
    }

    if (settings.activeProvider === 'antigravity') {
      const reachable = await this.isAntigravityReachable(settings);
      if (!reachable) {
        return {
          decision,
          output: [
            `Antigravity is unreachable at ${settings.antigravity.baseUrl}.`,
            'Start the proxy in Settings and run "Test Active Provider" before dispatching.'
          ].join('\n'),
          stages,
          warnings: [
            ...warnings,
            'Antigravity proxy health check failed before task execution.'
          ]
        };
      }
    }

    let primary: { stage: TaskExecutionStage; output: string };

    try {
      primary = await this.runStage(settings, decision.primaryAgent, 'primary', request.prompt);
    } catch (error) {
      throw new Error(this.formatExecutionError(settings, error));
    }

    stages.push(primary.stage);

    let currentOutput = primary.output;

    if (settings.enableSupportingAgents && decision.supportingAgents.length > 0) {
      for (const supportAgent of decision.supportingAgents) {
        if (supportAgent.role === 'reasoner' && !settings.enableReasonerReview) {
          warnings.push('Reasoner review is disabled in Settings; skipped supporting review pass.');
          continue;
        }

        try {
          const supportPrompt = this.buildSupportingPrompt(request.prompt, currentOutput, supportAgent);
          const supporting = await this.runStage(settings, supportAgent, 'supporting', supportPrompt);

          stages.push(supporting.stage);
          currentOutput = supporting.output;
        } catch (error) {
          warnings.push(
            `Supporting pass failed for ${supportAgent.name}: ${
              error instanceof Error ? error.message : 'Unknown error'
            }`
          );
        }
      }
    }

    return {
      decision,
      output: currentOutput,
      stages,
      warnings
    };
  }

  async testProvider(): Promise<ProviderHealthCheckResult> {
    const settings = await this.getSettings();
    const blockingMessage = this.getBlockingConfigurationMessage(settings);
    if (blockingMessage) {
      return {
        ok: false,
        provider: settings.activeProvider,
        message: blockingMessage
      };
    }

    const provider = createProviderClient(settings, this.envOpenRouterApiKey);
    const model = this.getActiveModelCatalog(settings).manager;
    const health = await provider.healthCheck(model);

    return {
      ok: health.ok,
      provider: settings.activeProvider,
      message: health.message,
      model: health.model,
      latencyMs: health.latencyMs
    };
  }

  async listProviderModels(): Promise<string[]> {
    const settings = await this.getSettings();

    if (this.getBlockingConfigurationMessage(settings)) {
      return [];
    }

    const provider = createProviderClient(settings, this.envOpenRouterApiKey);
    return provider.listModels();
  }
}
