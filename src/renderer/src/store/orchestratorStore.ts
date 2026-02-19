import { create } from 'zustand';
import type { RouteDecision, TaskExecutionStage } from '@shared/agent/types';
import type {
  AntigravityProxyStatus,
  McpToolDescriptor,
  ProviderModelsResult,
  SkillDescriptor
} from '@shared/ipc/contracts';
import type {
  AppSettings,
  AppSettingsPatch,
  ProviderId
} from '@shared/settings/types';
import { DEFAULT_APP_SETTINGS } from '@shared/settings/types';
import type { ActivityState } from '../types';

type MessageBlock = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
};

type ConnectionState = {
  status: 'idle' | 'checking' | 'healthy' | 'failed';
  message?: string;
  model?: string;
  latencyMs?: number;
};

type OrchestratorState = {
  input: string;
  messages: MessageBlock[];
  isRunning: boolean;
  lastDecision: RouteDecision | null;
  lastRawOutput: string | null;
  stages: TaskExecutionStage[];
  warnings: string[];
  activity: ActivityState;
  inspectorOpen: boolean;
  isSettingsOpen: boolean;
  initialized: boolean;
  loadingBootstrap: boolean;
  settings: AppSettings;
  skills: SkillDescriptor[];
  mcpTools: McpToolDescriptor[];
  connection: ConnectionState;
  providerModels: string[];
  providerModelsLoading: boolean;
  antigravityProxy: AntigravityProxyStatus | null;
  setInput: (value: string) => void;
  setSettingsOpen: (isOpen: boolean) => void;
  setInspectorOpen: (isOpen: boolean) => void;
  bootstrap: () => Promise<void>;
  refreshTooling: () => Promise<void>;
  saveSettings: (patch: AppSettingsPatch) => Promise<void>;
  resetSettings: () => Promise<void>;
  setActiveProvider: (provider: ProviderId) => Promise<void>;
  testProvider: () => Promise<void>;
  refreshProviderModels: () => Promise<void>;
  refreshAntigravityStatus: () => Promise<void>;
  startAntigravityProxy: () => Promise<void>;
  stopAntigravityProxy: () => Promise<void>;
  openAntigravityDashboard: () => Promise<void>;
  clearConversation: () => void;
  sendPrompt: () => Promise<void>;
};

function normalizeErrorMessage(raw: string): string {
  return raw
    .replace(/^Error invoking remote method '[^']+':\s*/i, '')
    .replace(/^Error:\s*/i, '')
    .trim();
}

function createMessage(role: MessageBlock['role'], content: string): MessageBlock {
  return {
    id: `msg_${role}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    role,
    content,
    createdAt: new Date().toISOString()
  };
}

async function fetchProviderModels(): Promise<ProviderModelsResult> {
  return window.eetswa.listProviderModels();
}

export const useOrchestratorStore = create<OrchestratorState>((set, get) => ({
  input: '',
  messages: [],
  isRunning: false,
  lastDecision: null,
  lastRawOutput: null,
  stages: [],
  warnings: [],
  inspectorOpen: false,
  isSettingsOpen: false,
  initialized: false,
  loadingBootstrap: false,
  settings: DEFAULT_APP_SETTINGS,
  skills: [],
  mcpTools: [],
  providerModels: [],
  providerModelsLoading: false,
  antigravityProxy: null,
  connection: {
    status: 'idle'
  },
  activity: {
    status: 'idle',
    title: 'Manager Agent is standing by.'
  },

  setInput: (value: string) => set({ input: value }),

  setSettingsOpen: (isOpen: boolean) => set({ isSettingsOpen: isOpen }),

  setInspectorOpen: (isOpen: boolean) => set({ inspectorOpen: isOpen }),

  bootstrap: async () => {
    if (get().loadingBootstrap) {
      return;
    }

    set({ loadingBootstrap: true });

    try {
      const [settingsEnvelope, skills, mcpTools] = await Promise.all([
        window.eetswa.getSettings(),
        window.eetswa.listSkills(),
        window.eetswa.listMcpTools()
      ]);

      set({
        settings: settingsEnvelope.settings,
        skills,
        mcpTools,
        initialized: true,
        loadingBootstrap: false
      });

      await Promise.all([get().refreshProviderModels(), get().refreshAntigravityStatus()]);
    } catch (error) {
      set({
        loadingBootstrap: false,
        activity: {
          status: 'error',
          title: 'Failed to initialize app state.',
          detail: error instanceof Error ? error.message : 'Unknown bootstrap error.'
        }
      });
    }
  },

  refreshTooling: async () => {
    const [skills, mcpTools] = await Promise.all([window.eetswa.listSkills(), window.eetswa.listMcpTools()]);
    set({ skills, mcpTools });
  },

  saveSettings: async (patch: AppSettingsPatch) => {
    const result = await window.eetswa.updateSettings({ patch });
    set({ settings: result.settings });
    await Promise.all([get().refreshProviderModels(), get().refreshAntigravityStatus()]);
  },

  resetSettings: async () => {
    const result = await window.eetswa.resetSettings();
    set({ settings: result.settings });
    await Promise.all([get().refreshProviderModels(), get().refreshAntigravityStatus()]);
  },

  setActiveProvider: async (provider: ProviderId) => {
    await get().saveSettings({ activeProvider: provider });
  },

  testProvider: async () => {
    set({
      connection: {
        status: 'checking',
        message: 'Running provider health check...'
      }
    });

    try {
      const result = await window.eetswa.testProvider();

      set({
        connection: {
          status: result.ok ? 'healthy' : 'failed',
          message: result.message,
          latencyMs: result.latencyMs,
          model: result.model
        }
      });
    } catch (error) {
      set({
        connection: {
          status: 'failed',
          message: error instanceof Error ? error.message : 'Health check failed unexpectedly.'
        }
      });
    }
  },

  refreshProviderModels: async () => {
    set({ providerModelsLoading: true });

    try {
      const result = await fetchProviderModels();
      set({
        providerModels: result.models,
        providerModelsLoading: false
      });
    } catch (error) {
      set({
        providerModelsLoading: false,
        providerModels: []
      });
    }
  },

  refreshAntigravityStatus: async () => {
    try {
      const status = await window.eetswa.getAntigravityProxyStatus();
      set({ antigravityProxy: status });
    } catch {
      set({ antigravityProxy: null });
    }
  },

  startAntigravityProxy: async () => {
    const status = await window.eetswa.startAntigravityProxy();
    set({ antigravityProxy: status });
  },

  stopAntigravityProxy: async () => {
    const status = await window.eetswa.stopAntigravityProxy();
    set({ antigravityProxy: status });
  },

  openAntigravityDashboard: async () => {
    await window.eetswa.openAntigravityDashboard();
  },

  clearConversation: () => {
    if (get().isRunning) {
      return;
    }

    set({
      messages: [],
      lastDecision: null,
      lastRawOutput: null,
      stages: [],
      warnings: [],
      input: '',
      activity: {
        status: 'idle',
        title: 'Manager Agent is standing by.'
      }
    });
  },

  sendPrompt: async () => {
    if (get().isRunning) {
      return;
    }

    const prompt = get().input.trim();
    if (!prompt) {
      return;
    }

    const userMessage = createMessage('user', prompt);

    set((state) => ({
      input: '',
      isRunning: true,
      messages: [...state.messages, userMessage],
      activity: {
        status: 'routing',
        title: 'Manager Agent is routing your request...'
      },
      warnings: []
    }));

    try {
      const decision = await window.eetswa.routeTask({
        prompt,
        context: {
          hasCodebaseContext: true
        }
      });

      set({
        lastDecision: decision,
        lastRawOutput: null,
        stages: [],
        activity: {
          status: 'running',
          title: `${decision.primaryAgent.name} is active...`,
          detail: decision.rationale
        }
      });

      const result = await window.eetswa.runTask({ prompt });
      const assistantMessage = createMessage('assistant', result.output);

      set((state) => ({
        isRunning: false,
        messages: [...state.messages, assistantMessage],
        lastDecision: result.decision,
        lastRawOutput: result.output,
        stages: result.stages,
        warnings: result.warnings,
        activity: {
          status: result.warnings.length > 0 ? 'running' : 'idle',
          title:
            result.warnings.length > 0
              ? `${result.decision.primaryAgent.name} finished with warnings.`
              : `${result.decision.primaryAgent.name} finished.`,
          detail: result.decision.rationale
        }
      }));
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : 'Task failed unexpectedly.';
      const message = normalizeErrorMessage(rawMessage);
      const assistantMessage = createMessage(
        'assistant',
        `Execution failed.\n\n${message}\n\nReview settings or inspector details and try again.`
      );

      set((state) => ({
        isRunning: false,
        messages: [...state.messages, assistantMessage],
        activity: {
          status: 'error',
          title: 'Execution failed.',
          detail: message
        }
      }));
    }
  }
}));
