import type { RouteDecision, TaskExecutionStage } from '@shared/agent/types';
import type { AppSettings, AppSettingsPatch, ProviderId } from '@shared/settings/types';

export const IPC_CHANNELS = {
  routeTask: 'orchestrator:route-task',
  runTask: 'orchestrator:run-task',
  testProvider: 'orchestrator:test-provider',
  listProviderModels: 'orchestrator:list-provider-models',
  getAntigravityProxyStatus: 'antigravity:status',
  startAntigravityProxy: 'antigravity:start',
  stopAntigravityProxy: 'antigravity:stop',
  openAntigravityDashboard: 'antigravity:open-dashboard',
  listSkills: 'skills:list',
  saveSkill: 'skills:save',
  getSettings: 'settings:get',
  updateSettings: 'settings:update',
  resetSettings: 'settings:reset',
  listMcpTools: 'mcp:list-tools',
  callMcpTool: 'mcp:call-tool',
  windowCommand: 'window:command'
} as const;

export type WindowCommand =
  | 'new-thread'
  | 'open-settings'
  | 'toggle-settings'
  | 'open-inspector'
  | 'toggle-inspector'
  | 'focus-composer'
  | 'send-prompt'
  | 'refresh-tooling'
  | 'refresh-provider-models'
  | 'test-provider'
  | 'refresh-antigravity'
  | 'start-antigravity'
  | 'stop-antigravity'
  | 'open-antigravity-dashboard';

export interface RunTaskRequest {
  prompt: string;
  context?: {
    hasCodebaseContext?: boolean;
    activeFiles?: string[];
  };
}

export interface RunTaskResult {
  decision: RouteDecision;
  output: string;
  stages: TaskExecutionStage[];
  warnings: string[];
}

export interface ProviderHealthCheckResult {
  ok: boolean;
  provider: ProviderId;
  message: string;
  model?: string;
  latencyMs?: number;
}

export interface ProviderModelsResult {
  provider: ProviderId;
  models: string[];
}

export interface SkillDescriptor {
  name: string;
  fileName: string;
  absolutePath: string;
}

export interface SaveSkillRequest {
  fileName: string;
  code: string;
}

export interface McpToolCallRequest {
  serverId: string;
  toolName: string;
  args?: Record<string, unknown>;
}

export interface McpToolCallResult {
  content: string;
  raw: unknown;
}

export interface McpToolDescriptor {
  serverId: string;
  name: string;
  description?: string;
}

export interface SettingsEnvelope {
  settings: AppSettings;
}

export interface UpdateSettingsRequest {
  patch: AppSettingsPatch;
}

export interface AntigravityProxyStatus {
  running: boolean;
  healthy: boolean;
  pid?: number;
  baseUrl: string;
  port: number;
  startedAt?: string;
  lastError?: string;
  recentLogs: string[];
}
