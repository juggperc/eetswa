import type { ModelCatalog } from '@shared/agent/types';
import { DEFAULT_MODEL_CATALOG } from '@shared/agent/agents';

export const PROVIDER_IDS = ['openrouter', 'antigravity', 'openaiCompatible'] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export interface OpenRouterProviderSettings {
  baseUrl: string;
  apiKey: string;
  appName: string;
  appUrl: string;
}

export interface AntigravityProviderSettings {
  baseUrl: string;
  apiKey: string;
  port: number;
  autoStartProxy: boolean;
  proxyCommand: string;
  proxyArgs: string;
  riskAcknowledged: boolean;
}

export interface OpenAICompatibleProviderSettings {
  baseUrl: string;
  apiKey: string;
}

export interface ProviderModelCatalogs {
  openrouter: ModelCatalog;
  antigravity: ModelCatalog;
  openaiCompatible: ModelCatalog;
}

export interface AppSettings {
  activeProvider: ProviderId;
  openrouter: OpenRouterProviderSettings;
  antigravity: AntigravityProviderSettings;
  openaiCompatible: OpenAICompatibleProviderSettings;
  defaultMaxTokens: number;
  enableSupportingAgents: boolean;
  enableReasonerReview: boolean;
  stealthMode: boolean;
  modelCatalogs: ProviderModelCatalogs;
}

export interface AppSettingsPatch {
  activeProvider?: ProviderId;
  openrouter?: Partial<OpenRouterProviderSettings>;
  antigravity?: Partial<AntigravityProviderSettings>;
  openaiCompatible?: Partial<OpenAICompatibleProviderSettings>;
  defaultMaxTokens?: number;
  enableSupportingAgents?: boolean;
  enableReasonerReview?: boolean;
  stealthMode?: boolean;
  modelCatalogs?: {
    openrouter?: Partial<ModelCatalog>;
    antigravity?: Partial<ModelCatalog>;
    openaiCompatible?: Partial<ModelCatalog>;
  };
}

export const DEFAULT_ANTIGRAVITY_MODEL_CATALOG: ModelCatalog = {
  manager: 'claude-sonnet-4-5-thinking',
  architect: 'claude-opus-4-6-thinking',
  builder: 'claude-sonnet-4-5-thinking',
  reasoner: 'gemini-3-pro-high[1m]'
};

export const DEFAULT_OPENAI_COMPATIBLE_MODEL_CATALOG: ModelCatalog = {
  manager: 'gpt-4.1-mini',
  architect: 'gpt-5',
  builder: 'gpt-5-codex',
  reasoner: 'o3-mini'
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  activeProvider: 'openrouter',
  openrouter: {
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    appName: 'eetswa',
    appUrl: 'https://eetswa.local'
  },
  antigravity: {
    baseUrl: 'http://127.0.0.1:8080',
    apiKey: '',
    port: 8080,
    autoStartProxy: false,
    proxyCommand: 'npx',
    proxyArgs: '-y antigravity-claude-proxy@latest start',
    riskAcknowledged: false
  },
  openaiCompatible: {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: ''
  },
  defaultMaxTokens: 3200,
  enableSupportingAgents: true,
  enableReasonerReview: true,
  stealthMode: true,
  modelCatalogs: {
    openrouter: DEFAULT_MODEL_CATALOG,
    antigravity: DEFAULT_ANTIGRAVITY_MODEL_CATALOG,
    openaiCompatible: DEFAULT_OPENAI_COMPATIBLE_MODEL_CATALOG
  }
};

function sanitizeModelCatalog(input: Partial<ModelCatalog> | undefined, fallback: ModelCatalog): ModelCatalog {
  return {
    manager: typeof input?.manager === 'string' && input.manager.trim() ? input.manager.trim() : fallback.manager,
    architect:
      typeof input?.architect === 'string' && input.architect.trim()
        ? input.architect.trim()
        : fallback.architect,
    builder: typeof input?.builder === 'string' && input.builder.trim() ? input.builder.trim() : fallback.builder,
    reasoner:
      typeof input?.reasoner === 'string' && input.reasoner.trim() ? input.reasoner.trim() : fallback.reasoner
  };
}

function sanitizeProviderId(value: unknown): ProviderId {
  if (value === 'openrouter' || value === 'antigravity' || value === 'openaiCompatible') {
    return value;
  }

  return DEFAULT_APP_SETTINGS.activeProvider;
}

function sanitizeOpenRouterSettings(
  input: Partial<OpenRouterProviderSettings> | undefined,
  fallback: OpenRouterProviderSettings
): OpenRouterProviderSettings {
  return {
    baseUrl: typeof input?.baseUrl === 'string' && input.baseUrl.trim() ? input.baseUrl.trim() : fallback.baseUrl,
    apiKey: typeof input?.apiKey === 'string' ? input.apiKey : fallback.apiKey,
    appName: typeof input?.appName === 'string' && input.appName.trim() ? input.appName.trim() : fallback.appName,
    appUrl: typeof input?.appUrl === 'string' && input.appUrl.trim() ? input.appUrl.trim() : fallback.appUrl
  };
}

function sanitizeAntigravitySettings(
  input: Partial<AntigravityProviderSettings> | undefined,
  fallback: AntigravityProviderSettings
): AntigravityProviderSettings {
  const sanitizedPort =
    typeof input?.port === 'number' && Number.isFinite(input.port)
      ? Math.max(1, Math.min(65535, Math.round(input.port)))
      : fallback.port;

  return {
    baseUrl:
      typeof input?.baseUrl === 'string' && input.baseUrl.trim()
        ? input.baseUrl.trim()
        : `http://127.0.0.1:${sanitizedPort}`,
    apiKey: typeof input?.apiKey === 'string' ? input.apiKey : fallback.apiKey,
    port: sanitizedPort,
    autoStartProxy:
      typeof input?.autoStartProxy === 'boolean' ? input.autoStartProxy : fallback.autoStartProxy,
    proxyCommand:
      typeof input?.proxyCommand === 'string' && input.proxyCommand.trim()
        ? input.proxyCommand.trim()
        : fallback.proxyCommand,
    proxyArgs:
      typeof input?.proxyArgs === 'string' && input.proxyArgs.trim()
        ? input.proxyArgs.trim()
        : fallback.proxyArgs,
    riskAcknowledged:
      typeof input?.riskAcknowledged === 'boolean' ? input.riskAcknowledged : fallback.riskAcknowledged
  };
}

function sanitizeOpenAICompatibleSettings(
  input: Partial<OpenAICompatibleProviderSettings> | undefined,
  fallback: OpenAICompatibleProviderSettings
): OpenAICompatibleProviderSettings {
  return {
    baseUrl: typeof input?.baseUrl === 'string' && input.baseUrl.trim() ? input.baseUrl.trim() : fallback.baseUrl,
    apiKey: typeof input?.apiKey === 'string' ? input.apiKey : fallback.apiKey
  };
}

export function mergeSettings(base: AppSettings, patch: AppSettingsPatch): AppSettings {
  return {
    ...base,
    ...patch,
    activeProvider: patch.activeProvider ?? base.activeProvider,
    openrouter: {
      ...base.openrouter,
      ...(patch.openrouter ?? {})
    },
    antigravity: {
      ...base.antigravity,
      ...(patch.antigravity ?? {})
    },
    openaiCompatible: {
      ...base.openaiCompatible,
      ...(patch.openaiCompatible ?? {})
    },
    modelCatalogs: {
      openrouter: {
        ...base.modelCatalogs.openrouter,
        ...(patch.modelCatalogs?.openrouter ?? {})
      },
      antigravity: {
        ...base.modelCatalogs.antigravity,
        ...(patch.modelCatalogs?.antigravity ?? {})
      },
      openaiCompatible: {
        ...base.modelCatalogs.openaiCompatible,
        ...(patch.modelCatalogs?.openaiCompatible ?? {})
      }
    }
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseCatalogPatch(value: unknown): Partial<ModelCatalog> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  return {
    manager: typeof value.manager === 'string' ? value.manager : undefined,
    architect: typeof value.architect === 'string' ? value.architect : undefined,
    builder: typeof value.builder === 'string' ? value.builder : undefined,
    reasoner: typeof value.reasoner === 'string' ? value.reasoner : undefined
  };
}

export function parseSettingsPatchFromUnknown(value: unknown): AppSettingsPatch {
  if (!isRecord(value)) {
    return {};
  }

  const patch: AppSettingsPatch = {};

  if (value.activeProvider === 'openrouter' || value.activeProvider === 'antigravity' || value.activeProvider === 'openaiCompatible') {
    patch.activeProvider = value.activeProvider;
  }

  if (typeof value.defaultMaxTokens === 'number') {
    patch.defaultMaxTokens = value.defaultMaxTokens;
  }

  if (typeof value.enableSupportingAgents === 'boolean') {
    patch.enableSupportingAgents = value.enableSupportingAgents;
  }

  if (typeof value.enableReasonerReview === 'boolean') {
    patch.enableReasonerReview = value.enableReasonerReview;
  }

  if (typeof value.stealthMode === 'boolean') {
    patch.stealthMode = value.stealthMode;
  }

  if (isRecord(value.openrouter)) {
    patch.openrouter = {
      baseUrl: typeof value.openrouter.baseUrl === 'string' ? value.openrouter.baseUrl : undefined,
      apiKey: typeof value.openrouter.apiKey === 'string' ? value.openrouter.apiKey : undefined,
      appName: typeof value.openrouter.appName === 'string' ? value.openrouter.appName : undefined,
      appUrl: typeof value.openrouter.appUrl === 'string' ? value.openrouter.appUrl : undefined
    };
  }

  if (isRecord(value.antigravity)) {
    patch.antigravity = {
      baseUrl: typeof value.antigravity.baseUrl === 'string' ? value.antigravity.baseUrl : undefined,
      apiKey: typeof value.antigravity.apiKey === 'string' ? value.antigravity.apiKey : undefined,
      port: typeof value.antigravity.port === 'number' ? value.antigravity.port : undefined,
      autoStartProxy:
        typeof value.antigravity.autoStartProxy === 'boolean'
          ? value.antigravity.autoStartProxy
          : undefined,
      proxyCommand:
        typeof value.antigravity.proxyCommand === 'string' ? value.antigravity.proxyCommand : undefined,
      proxyArgs: typeof value.antigravity.proxyArgs === 'string' ? value.antigravity.proxyArgs : undefined,
      riskAcknowledged:
        typeof value.antigravity.riskAcknowledged === 'boolean'
          ? value.antigravity.riskAcknowledged
          : undefined
    };
  }

  if (isRecord(value.openaiCompatible)) {
    patch.openaiCompatible = {
      baseUrl: typeof value.openaiCompatible.baseUrl === 'string' ? value.openaiCompatible.baseUrl : undefined,
      apiKey: typeof value.openaiCompatible.apiKey === 'string' ? value.openaiCompatible.apiKey : undefined
    };
  }

  if (isRecord(value.modelCatalogs)) {
    patch.modelCatalogs = {
      openrouter: parseCatalogPatch(value.modelCatalogs.openrouter),
      antigravity: parseCatalogPatch(value.modelCatalogs.antigravity),
      openaiCompatible: parseCatalogPatch(value.modelCatalogs.openaiCompatible)
    };
  }

  // Legacy format compatibility
  if (typeof value.openRouterApiKey === 'string') {
    patch.openrouter = {
      ...(patch.openrouter ?? {}),
      apiKey: value.openRouterApiKey
    };
  }

  if (typeof value.appName === 'string') {
    patch.openrouter = {
      ...(patch.openrouter ?? {}),
      appName: value.appName
    };
  }

  if (typeof value.appUrl === 'string') {
    patch.openrouter = {
      ...(patch.openrouter ?? {}),
      appUrl: value.appUrl
    };
  }

  if (isRecord(value.modelCatalog)) {
    patch.modelCatalogs = {
      ...(patch.modelCatalogs ?? {}),
      openrouter: {
        ...(patch.modelCatalogs?.openrouter ?? {}),
        ...parseCatalogPatch(value.modelCatalog)
      }
    };
  }

  return patch;
}

export function sanitizeSettings(input: AppSettings): AppSettings {
  const openrouter = sanitizeOpenRouterSettings(input.openrouter, DEFAULT_APP_SETTINGS.openrouter);
  const antigravity = sanitizeAntigravitySettings(input.antigravity, DEFAULT_APP_SETTINGS.antigravity);
  const openaiCompatible = sanitizeOpenAICompatibleSettings(
    input.openaiCompatible,
    DEFAULT_APP_SETTINGS.openaiCompatible
  );

  return {
    ...input,
    activeProvider: sanitizeProviderId(input.activeProvider),
    openrouter,
    antigravity,
    openaiCompatible,
    defaultMaxTokens: Number.isFinite(input.defaultMaxTokens)
      ? Math.max(128, Math.min(8192, Math.round(input.defaultMaxTokens)))
      : DEFAULT_APP_SETTINGS.defaultMaxTokens,
    enableSupportingAgents:
      typeof input.enableSupportingAgents === 'boolean'
        ? input.enableSupportingAgents
        : DEFAULT_APP_SETTINGS.enableSupportingAgents,
    enableReasonerReview:
      typeof input.enableReasonerReview === 'boolean'
        ? input.enableReasonerReview
        : DEFAULT_APP_SETTINGS.enableReasonerReview,
    stealthMode:
      typeof input.stealthMode === 'boolean' ? input.stealthMode : DEFAULT_APP_SETTINGS.stealthMode,
    modelCatalogs: {
      openrouter: sanitizeModelCatalog(input.modelCatalogs?.openrouter, DEFAULT_APP_SETTINGS.modelCatalogs.openrouter),
      antigravity: sanitizeModelCatalog(
        input.modelCatalogs?.antigravity,
        DEFAULT_APP_SETTINGS.modelCatalogs.antigravity
      ),
      openaiCompatible: sanitizeModelCatalog(
        input.modelCatalogs?.openaiCompatible,
        DEFAULT_APP_SETTINGS.modelCatalogs.openaiCompatible
      )
    }
  };
}

export function decodeSettingsFromDisk(raw: unknown): AppSettings {
  const patch = parseSettingsPatchFromUnknown(raw);
  return sanitizeSettings(mergeSettings(DEFAULT_APP_SETTINGS, patch));
}
