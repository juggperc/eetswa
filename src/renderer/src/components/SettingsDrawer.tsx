import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import type { ModelCatalog } from '@shared/agent/types';
import type { AntigravityProxyStatus } from '@shared/ipc/contracts';
import type { AppSettings, ProviderId } from '@shared/settings/types';

type ModelRole = keyof ModelCatalog;

type ConnectionState = {
  status: 'idle' | 'checking' | 'healthy' | 'failed';
  message?: string;
  model?: string;
  latencyMs?: number;
};

type Props = {
  isOpen: boolean;
  settings: AppSettings;
  connection: ConnectionState;
  antigravityProxy: AntigravityProxyStatus | null;
  providerModels: string[];
  providerModelsLoading: boolean;
  onClose: () => void;
  onSave: (patch: AppSettings) => Promise<void>;
  onReset: () => Promise<void>;
  onTestProvider: () => Promise<void>;
  onRefreshModels: () => Promise<void>;
  onStartAntigravity: () => Promise<void>;
  onStopAntigravity: () => Promise<void>;
  onOpenAntigravityDashboard: () => Promise<void>;
};

const PROVIDER_COPY: Record<ProviderId, { title: string; subtitle: string }> = {
  openrouter: {
    title: 'OpenRouter',
    subtitle: 'Hosted multi-model routing'
  },
  antigravity: {
    title: 'Antigravity Proxy',
    subtitle: 'Local Anthropic-compatible bridge'
  },
  openaiCompatible: {
    title: 'OpenAI Compatible',
    subtitle: 'OpenAI cloud or local-compatible runtimes'
  }
};

const ROLE_COPY: Record<ModelRole, { label: string; description: string }> = {
  manager: {
    label: 'Manager',
    description: 'Fast orchestration and routing.'
  },
  architect: {
    label: 'Architect',
    description: 'System-level design and planning.'
  },
  builder: {
    label: 'Builder',
    description: 'Implementation and code edits.'
  },
  reasoner: {
    label: 'Reasoner',
    description: 'Critique, review, and deep reasoning.'
  }
};

type RoleCandidates = Record<ModelRole, string[]>;

const RECOMMENDED_MODEL_CANDIDATES: Record<ProviderId, RoleCandidates> = {
  openrouter: {
    manager: ['anthropic/claude-haiku-4.5', 'anthropic/claude-sonnet-4.6', 'openai/gpt-5-mini'],
    architect: ['anthropic/claude-opus-4.6', 'openai/gpt-5.2-pro', 'openai/gpt-5-pro'],
    builder: ['openai/gpt-5.2-codex', 'openai/gpt-5-codex', 'openai/gpt-5.1-codex'],
    reasoner: ['google/gemini-2.5-pro', 'google/gemini-3-pro-preview', 'perplexity/sonar-reasoning-pro']
  },
  antigravity: {
    manager: ['claude-sonnet-4-6-thinking', 'claude-sonnet-4-6'],
    architect: ['claude-opus-4-6-thinking', 'claude-opus-4-6'],
    builder: ['claude-sonnet-4-6-thinking', 'claude-sonnet-4-6'],
    reasoner: ['gemini-3-pro-high[1m]', 'gemini-2.5-pro', 'claude-opus-4-6-thinking']
  },
  openaiCompatible: {
    manager: ['gpt-5-mini', 'gpt-4.1-mini', 'gpt-5'],
    architect: ['gpt-5', 'gpt-5.2', 'gpt-5-pro'],
    builder: ['gpt-5-codex', 'gpt-5.2-codex', 'gpt-5.1-codex'],
    reasoner: ['o3', 'o3-mini', 'gpt-5']
  }
};

const OLLAMA_LOCAL_CANDIDATES: RoleCandidates = {
  manager: ['qwen3:8b', 'llama3.1:8b-instruct'],
  architect: ['qwen3:32b', 'llama3.1:70b-instruct'],
  builder: ['qwen2.5-coder:14b', 'deepseek-coder-v2:16b'],
  reasoner: ['deepseek-r1:8b', 'qwq:32b']
};

function normalizeModelId(value: string): string {
  return value.trim().toLowerCase();
}

function pickPreferredModel(
  candidates: string[],
  available: Set<string> | null,
  fallback: string
): string {
  if (available && available.size > 0) {
    const availableCandidate = candidates.find((candidate) => available.has(normalizeModelId(candidate)));
    if (availableCandidate) {
      return availableCandidate;
    }
  }

  return candidates[0] ?? fallback;
}

function buildCatalogFromCandidates(
  current: ModelCatalog,
  candidates: RoleCandidates,
  available: Set<string> | null
): ModelCatalog {
  return {
    manager: pickPreferredModel(candidates.manager, available, current.manager),
    architect: pickPreferredModel(candidates.architect, available, current.architect),
    builder: pickPreferredModel(candidates.builder, available, current.builder),
    reasoner: pickPreferredModel(candidates.reasoner, available, current.reasoner)
  };
}

function repairCatalogWithAvailableModels(
  current: ModelCatalog,
  candidates: RoleCandidates,
  available: Set<string>
): ModelCatalog {
  const nextCatalog: ModelCatalog = { ...current };

  (Object.keys(current) as ModelRole[]).forEach((role) => {
    if (available.has(normalizeModelId(current[role]))) {
      return;
    }

    const replacement = candidates[role].find((candidate) => available.has(normalizeModelId(candidate)));
    if (replacement) {
      nextCatalog[role] = replacement;
    }
  });

  return nextCatalog;
}

function maskApiKey(value: string): string {
  if (!value) return 'Not set';
  if (value.length < 8) return 'Configured';
  return `${value.slice(0, 4)}...${value.slice(-3)}`;
}

export function SettingsDrawer({
  isOpen,
  settings,
  connection,
  antigravityProxy,
  providerModels,
  providerModelsLoading,
  onClose,
  onSave,
  onReset,
  onTestProvider,
  onRefreshModels,
  onStartAntigravity,
  onStopAntigravity,
  onOpenAntigravityDashboard
}: Props) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
    }
  }, [isOpen, settings]);

  const activeModelCatalog = useMemo(() => draft.modelCatalogs[draft.activeProvider], [draft]);
  const isViewingSavedProvider = draft.activeProvider === settings.activeProvider;
  const availableProviderModels = useMemo(
    () => new Set(providerModels.map((model) => normalizeModelId(model))),
    [providerModels]
  );
  const activeProviderCandidates = RECOMMENDED_MODEL_CANDIDATES[draft.activeProvider];
  const availabilityIsKnown = isViewingSavedProvider && !providerModelsLoading && providerModels.length > 0;

  async function handleSave(): Promise<void> {
    setIsSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setIsSaving(false);
    }
  }

  function setActiveProvider(provider: ProviderId): void {
    setDraft((state) => ({
      ...state,
      activeProvider: provider
    }));
  }

  function updateActiveModel(role: keyof ModelCatalog, value: string): void {
    setDraft((state) => ({
      ...state,
      modelCatalogs: {
        ...state.modelCatalogs,
        [state.activeProvider]: {
          ...state.modelCatalogs[state.activeProvider],
          [role]: value
        }
      }
    }));
  }

  function applyRecommendedCatalogForProvider(provider: ProviderId): void {
    setDraft((state) => {
      const availability = provider === settings.activeProvider ? availableProviderModels : null;
      const nextCatalog = buildCatalogFromCandidates(
        state.modelCatalogs[provider],
        RECOMMENDED_MODEL_CANDIDATES[provider],
        availability
      );

      return {
        ...state,
        activeProvider: provider,
        modelCatalogs: {
          ...state.modelCatalogs,
          [provider]: nextCatalog
        }
      };
    });
  }

  function repairUnavailableModelsForActiveProvider(): void {
    if (!availabilityIsKnown) {
      return;
    }

    setDraft((state) => ({
      ...state,
      modelCatalogs: {
        ...state.modelCatalogs,
        [state.activeProvider]: repairCatalogWithAvailableModels(
          state.modelCatalogs[state.activeProvider],
          RECOMMENDED_MODEL_CANDIDATES[state.activeProvider],
          availableProviderModels
        )
      }
    }));
  }

  function applyOpenAIPreset(): void {
    setDraft((state) => {
      const availability = settings.activeProvider === 'openaiCompatible' ? availableProviderModels : null;
      return {
        ...state,
        activeProvider: 'openaiCompatible',
        openaiCompatible: {
          ...state.openaiCompatible,
          baseUrl: 'https://api.openai.com/v1'
        },
        modelCatalogs: {
          ...state.modelCatalogs,
          openaiCompatible: buildCatalogFromCandidates(
            state.modelCatalogs.openaiCompatible,
            RECOMMENDED_MODEL_CANDIDATES.openaiCompatible,
            availability
          )
        }
      };
    });
  }

  function applyOllamaPreset(): void {
    setDraft((state) => {
      const availability = settings.activeProvider === 'openaiCompatible' ? availableProviderModels : null;
      return {
        ...state,
        activeProvider: 'openaiCompatible',
        openaiCompatible: {
          ...state.openaiCompatible,
          baseUrl: 'http://127.0.0.1:11434/v1',
          apiKey: ''
        },
        modelCatalogs: {
          ...state.modelCatalogs,
          openaiCompatible: buildCatalogFromCandidates(
            state.modelCatalogs.openaiCompatible,
            OLLAMA_LOCAL_CANDIDATES,
            availability
          )
        }
      };
    });
  }

  function applyAntigravityPreset(): void {
    setDraft((state) => {
      const availability = settings.activeProvider === 'antigravity' ? availableProviderModels : null;
      return {
        ...state,
        activeProvider: 'antigravity',
        antigravity: {
          ...state.antigravity,
          baseUrl: `http://127.0.0.1:${state.antigravity.port}`
        },
        modelCatalogs: {
          ...state.modelCatalogs,
          antigravity: buildCatalogFromCandidates(
            state.modelCatalogs.antigravity,
            RECOMMENDED_MODEL_CANDIDATES.antigravity,
            availability
          )
        }
      };
    });
  }

  function getModelAvailabilityBadge(modelId: string): {
    label: string;
    className: string;
  } {
    if (!isViewingSavedProvider) {
      return {
        label: 'Save to validate',
        className: 'model-badge model-badge-muted'
      };
    }

    if (providerModelsLoading) {
      return {
        label: 'Checking...',
        className: 'model-badge model-badge-muted'
      };
    }

    if (providerModels.length === 0) {
      return {
        label: 'Unknown',
        className: 'model-badge model-badge-muted'
      };
    }

    return availableProviderModels.has(normalizeModelId(modelId))
      ? {
          label: 'Available',
          className: 'model-badge model-badge-available'
        }
      : {
          label: 'Unavailable',
          className: 'model-badge model-badge-missing'
        };
  }

  const activeProviderConfigSection =
    draft.activeProvider === 'openrouter' ? (
      <section className="settings-section">
        <h4>OpenRouter Configuration</h4>
        <p className="settings-note">Key: {maskApiKey(draft.openrouter.apiKey)}</p>
        <label className="settings-label">
          API Key
          <input
            type="password"
            className="settings-input"
            value={draft.openrouter.apiKey}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                openrouter: {
                  ...state.openrouter,
                  apiKey: event.target.value
                }
              }))
            }
            placeholder="sk-or-v1-..."
          />
        </label>
        <label className="settings-label">
          Base URL
          <input
            type="text"
            className="settings-input"
            value={draft.openrouter.baseUrl}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                openrouter: {
                  ...state.openrouter,
                  baseUrl: event.target.value
                }
              }))
            }
          />
        </label>
        <div className="mini-grid mini-grid-even">
          <label className="settings-label">
            App Name
            <input
              type="text"
              className="settings-input"
              value={draft.openrouter.appName}
              onChange={(event) =>
                setDraft((state) => ({
                  ...state,
                  openrouter: {
                    ...state.openrouter,
                    appName: event.target.value
                  }
                }))
              }
            />
          </label>
          <label className="settings-label">
            App URL
            <input
              type="text"
              className="settings-input"
              value={draft.openrouter.appUrl}
              onChange={(event) =>
                setDraft((state) => ({
                  ...state,
                  openrouter: {
                    ...state.openrouter,
                    appUrl: event.target.value
                  }
                }))
              }
            />
          </label>
        </div>
      </section>
    ) : null;

  const openaiCompatibleConfigSection =
    draft.activeProvider === 'openaiCompatible' ? (
      <section className="settings-section">
        <h4>OpenAI-Compatible Configuration</h4>
        <p className="settings-note">Use this for OpenAI cloud, Ollama, LM Studio, or any compatible endpoint.</p>
        <p className="settings-note">Key: {maskApiKey(draft.openaiCompatible.apiKey)}</p>
        <label className="settings-label">
          Base URL
          <input
            type="text"
            className="settings-input"
            value={draft.openaiCompatible.baseUrl}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                openaiCompatible: {
                  ...state.openaiCompatible,
                  baseUrl: event.target.value
                }
              }))
            }
            placeholder="https://api.openai.com/v1 or http://127.0.0.1:11434/v1"
          />
        </label>
        <label className="settings-label">
          API Key
          <input
            type="password"
            className="settings-input"
            value={draft.openaiCompatible.apiKey}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                openaiCompatible: {
                  ...state.openaiCompatible,
                  apiKey: event.target.value
                }
              }))
            }
            placeholder="optional for local providers"
          />
        </label>
      </section>
    ) : null;

  const antigravityConfigSection =
    draft.activeProvider === 'antigravity' ? (
      <section className="settings-section">
        <h4>Antigravity Proxy Configuration</h4>
        <p className="risk-warning">
          High risk: the upstream project warns of potential Google account bans / TOS violations.
        </p>
        <label className="settings-switch">
          <input
            type="checkbox"
            checked={draft.antigravity.riskAcknowledged}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                antigravity: {
                  ...state.antigravity,
                  riskAcknowledged: event.target.checked
                }
              }))
            }
          />
          <span>I acknowledge Antigravity risk warnings.</span>
        </label>

        <div className="mini-grid">
          <label className="settings-label">
            Base URL
            <input
              type="text"
              className="settings-input"
              value={draft.antigravity.baseUrl}
              onChange={(event) =>
                setDraft((state) => ({
                  ...state,
                  antigravity: {
                    ...state.antigravity,
                    baseUrl: event.target.value
                  }
                }))
              }
            />
          </label>
          <label className="settings-label">
            Port
            <input
              type="number"
              className="settings-input"
              min={1}
              max={65535}
              value={draft.antigravity.port}
              onChange={(event) => {
                const nextPort = Number(event.target.value);
                if (!Number.isFinite(nextPort)) {
                  return;
                }

                setDraft((state) => ({
                  ...state,
                  antigravity: {
                    ...state.antigravity,
                    port: nextPort
                  }
                }));
              }}
            />
          </label>
        </div>

        <label className="settings-label">
          Proxy Command
          <input
            type="text"
            className="settings-input"
            value={draft.antigravity.proxyCommand}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                antigravity: {
                  ...state.antigravity,
                  proxyCommand: event.target.value
                }
              }))
            }
          />
        </label>

        <label className="settings-label">
          Proxy Args
          <input
            type="text"
            className="settings-input"
            value={draft.antigravity.proxyArgs}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                antigravity: {
                  ...state.antigravity,
                  proxyArgs: event.target.value
                }
              }))
            }
            placeholder="-y antigravity-claude-proxy@latest start"
          />
        </label>

        <label className="settings-label">
          Optional API Key
          <input
            type="password"
            className="settings-input"
            value={draft.antigravity.apiKey}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                antigravity: {
                  ...state.antigravity,
                  apiKey: event.target.value
                }
              }))
            }
            placeholder="optional"
          />
        </label>

        <label className="settings-switch">
          <input
            type="checkbox"
            checked={draft.antigravity.autoStartProxy}
            onChange={(event) =>
              setDraft((state) => ({
                ...state,
                antigravity: {
                  ...state.antigravity,
                  autoStartProxy: event.target.checked
                }
              }))
            }
          />
          <span>Auto-start proxy when Antigravity is active</span>
        </label>

        <div className="horizontal-actions">
          <button type="button" className="ghost-button" onClick={() => void onStartAntigravity()}>
            Start Proxy
          </button>
          <button type="button" className="ghost-button" onClick={() => void onStopAntigravity()}>
            Stop
          </button>
          <button
            type="button"
            className="ghost-button"
            onClick={() => {
              void onOpenAntigravityDashboard();
            }}
          >
            Open Dashboard
          </button>
        </div>

        {antigravityProxy ? (
          <p className="settings-note">
            {antigravityProxy.running ? 'Running' : 'Stopped'} • {antigravityProxy.healthy ? 'Healthy' : 'Unhealthy'}
            {antigravityProxy.pid ? ` • pid ${antigravityProxy.pid}` : ''}
          </p>
        ) : null}

        {antigravityProxy && antigravityProxy.recentLogs.length > 0 ? (
          <pre className="runtime-log">{antigravityProxy.recentLogs.slice(-10).join('\n')}</pre>
        ) : null}
      </section>
    ) : null;

  return (
    <AnimatePresence>
      {isOpen ? (
        <>
          <motion.button
            type="button"
            className="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: 520, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 520, opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="settings-drawer"
          >
            <div className="drawer-head">
              <h3>Settings</h3>
              <button type="button" className="ghost-button" onClick={onClose}>
                Close
              </button>
            </div>

            <div className="drawer-scroll settings-scroll">
              <section className="settings-section">
                <h4>Provider & Presets</h4>
                <div className="provider-switcher provider-switcher-3col">
                  {(['openrouter', 'openaiCompatible', 'antigravity'] as ProviderId[]).map((providerId) => (
                    <button
                      key={providerId}
                      type="button"
                      className={
                        draft.activeProvider === providerId ? 'provider-card provider-card-active' : 'provider-card'
                      }
                      onClick={() => setActiveProvider(providerId)}
                    >
                      <strong>{PROVIDER_COPY[providerId].title}</strong>
                      <span>{PROVIDER_COPY[providerId].subtitle}</span>
                    </button>
                  ))}
                </div>

                <p className="settings-note">
                  Active provider: <strong>{PROVIDER_COPY[draft.activeProvider].title}</strong>
                </p>

                <div className="horizontal-actions">
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => applyRecommendedCatalogForProvider('openrouter')}
                  >
                    OpenRouter recommended
                  </button>
                  <button type="button" className="ghost-button" onClick={applyOpenAIPreset}>
                    OpenAI cloud
                  </button>
                  <button type="button" className="ghost-button" onClick={applyOllamaPreset}>
                    Ollama local
                  </button>
                  <button type="button" className="ghost-button" onClick={applyAntigravityPreset}>
                    Antigravity bridge
                  </button>
                </div>

                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => {
                    void onTestProvider();
                  }}
                  disabled={connection.status === 'checking'}
                >
                  {connection.status === 'checking' ? 'Testing...' : 'Test Active Provider'}
                </button>
                {connection.message ? (
                  <p className="settings-note">
                    {connection.message}
                    {connection.model ? ` • ${connection.model}` : ''}
                    {connection.latencyMs ? ` • ${connection.latencyMs}ms` : ''}
                  </p>
                ) : null}
              </section>

              {activeProviderConfigSection}
              {openaiCompatibleConfigSection}
              {antigravityConfigSection}

              <section className="settings-section">
                <h4>Model Routing</h4>
                <p className="settings-note">
                  Configure role-to-model routing for <strong>{PROVIDER_COPY[draft.activeProvider].title}</strong>.
                </p>
                {!isViewingSavedProvider ? (
                  <p className="settings-note">
                    Availability badges are for saved provider <strong>{PROVIDER_COPY[settings.activeProvider].title}</strong>.
                    Save first to validate this provider.
                  </p>
                ) : null}
                <div className="horizontal-actions">
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => applyRecommendedCatalogForProvider(draft.activeProvider)}
                  >
                    Apply Recommended
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={repairUnavailableModelsForActiveProvider}
                    disabled={!availabilityIsKnown}
                  >
                    Repair Unavailable
                  </button>
                  <button type="button" className="ghost-button" onClick={() => void onRefreshModels()}>
                    {providerModelsLoading ? 'Loading...' : 'Refresh Models'}
                  </button>
                </div>
                <div className="model-role-grid">
                  {(Object.keys(ROLE_COPY) as ModelRole[]).map((role) => {
                    const availabilityBadge = getModelAvailabilityBadge(activeModelCatalog[role]);
                    const suggestions = activeProviderCandidates[role];
                    const listId = `settings-model-list-${draft.activeProvider}-${role}`;

                    return (
                      <article key={role} className="model-role-card">
                        <div className="model-role-head">
                          <strong>{ROLE_COPY[role].label}</strong>
                          <span className={availabilityBadge.className}>{availabilityBadge.label}</span>
                        </div>
                        <p className="settings-note model-role-copy">{ROLE_COPY[role].description}</p>
                        <label className="settings-label">
                          Model ID
                          <input
                            type="text"
                            className="settings-input"
                            list={listId}
                            value={activeModelCatalog[role]}
                            onChange={(event) => updateActiveModel(role, event.target.value)}
                          />
                        </label>
                        <datalist id={listId}>
                          {providerModels.slice(0, 120).map((model) => (
                            <option key={model} value={model} />
                          ))}
                        </datalist>
                        <div className="model-suggestion-row">
                          {suggestions.slice(0, 3).map((model) => (
                            <button
                              key={model}
                              type="button"
                              className="token-chip token-chip-button"
                              onClick={() => updateActiveModel(role, model)}
                            >
                              {model}
                            </button>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="token-grid">
                  {providerModels.slice(0, 18).map((model) => (
                    <span key={model} className="token-chip">
                      {model}
                    </span>
                  ))}
                </div>
                {!providerModelsLoading && providerModels.length === 0 ? (
                  <p className="settings-note">No models loaded from the active provider yet.</p>
                ) : null}
              </section>

              <section className="settings-section">
                <h4>Execution</h4>
                <label className="settings-label">
                  Default Max Tokens
                  <input
                    type="number"
                    className="settings-input"
                    value={draft.defaultMaxTokens}
                    min={128}
                    max={8192}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (!Number.isFinite(next)) {
                        return;
                      }

                      setDraft((state) => ({
                        ...state,
                        defaultMaxTokens: next
                      }));
                    }}
                  />
                </label>

                <label className="settings-switch">
                  <input
                    type="checkbox"
                    checked={draft.enableSupportingAgents}
                    onChange={(event) =>
                      setDraft((state) => ({
                        ...state,
                        enableSupportingAgents: event.target.checked
                      }))
                    }
                  />
                  <span>Enable supporting passes</span>
                </label>

                <label className="settings-switch">
                  <input
                    type="checkbox"
                    checked={draft.enableReasonerReview}
                    onChange={(event) =>
                      setDraft((state) => ({
                        ...state,
                        enableReasonerReview: event.target.checked
                      }))
                    }
                  />
                  <span>Enable reasoner review</span>
                </label>

                <label className="settings-switch">
                  <input
                    type="checkbox"
                    checked={draft.stealthMode}
                    onChange={(event) =>
                      setDraft((state) => ({
                        ...state,
                        stealthMode: event.target.checked
                      }))
                    }
                  />
                  <span>Stealth mode (hide fenced code in chat)</span>
                </label>
              </section>
            </div>

            <div className="drawer-footer">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  void handleSave();
                }}
                disabled={isSaving}
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                className="ghost-button"
                onClick={() => {
                  void onReset();
                }}
              >
                Reset
              </button>
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
