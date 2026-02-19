import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import type { ModelCatalog } from '@shared/agent/types';
import type { AntigravityProxyStatus } from '@shared/ipc/contracts';
import type { AppSettings, ProviderId } from '@shared/settings/types';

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
    subtitle: 'OpenAI cloud or local compatible servers'
  }
};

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

  function applyOpenAIPreset(): void {
    setDraft((state) => ({
      ...state,
      activeProvider: 'openaiCompatible',
      openaiCompatible: {
        ...state.openaiCompatible,
        baseUrl: 'https://api.openai.com/v1'
      }
    }));
  }

  function applyOllamaPreset(): void {
    setDraft((state) => ({
      ...state,
      activeProvider: 'openaiCompatible',
      openaiCompatible: {
        ...state.openaiCompatible,
        baseUrl: 'http://127.0.0.1:11434/v1',
        apiKey: ''
      }
    }));
  }

  function applyAntigravityPreset(): void {
    setDraft((state) => ({
      ...state,
      activeProvider: 'antigravity',
      antigravity: {
        ...state.antigravity,
        baseUrl: `http://127.0.0.1:${state.antigravity.port}`
      }
    }));
  }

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
                <h4>Provider</h4>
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
                  <button type="button" className="ghost-button" onClick={applyOpenAIPreset}>
                    OpenAI preset
                  </button>
                  <button type="button" className="ghost-button" onClick={applyOllamaPreset}>
                    Ollama preset
                  </button>
                  <button type="button" className="ghost-button" onClick={applyAntigravityPreset}>
                    Antigravity preset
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

              <section className="settings-section">
                <h4>OpenRouter</h4>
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
              </section>

              <section className="settings-section">
                <h4>OpenAI-Compatible</h4>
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

              <section className="settings-section">
                <h4>Antigravity Proxy</h4>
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
                    {antigravityProxy.running ? 'Running' : 'Stopped'} •{' '}
                    {antigravityProxy.healthy ? 'Healthy' : 'Unhealthy'}
                    {antigravityProxy.pid ? ` • pid ${antigravityProxy.pid}` : ''}
                  </p>
                ) : null}

                {antigravityProxy && antigravityProxy.recentLogs.length > 0 ? (
                  <pre className="runtime-log">{antigravityProxy.recentLogs.slice(-10).join('\n')}</pre>
                ) : null}
              </section>

              <section className="settings-section">
                <div className="inspector-headline">
                  <h4>Active Provider Models</h4>
                  <button type="button" className="ghost-button" onClick={() => void onRefreshModels()}>
                    {providerModelsLoading ? 'Loading...' : 'Refresh'}
                  </button>
                </div>
                <div className="token-grid">
                  {providerModels.slice(0, 14).map((model) => (
                    <span key={model} className="token-chip">
                      {model}
                    </span>
                  ))}
                  {!providerModelsLoading && providerModels.length === 0 ? <p>No models loaded.</p> : null}
                </div>
              </section>

              <section className="settings-section">
                <h4>Model Routing</h4>
                <label className="settings-label">
                  Manager
                  <input
                    type="text"
                    className="settings-input"
                    value={activeModelCatalog.manager}
                    onChange={(event) => updateActiveModel('manager', event.target.value)}
                  />
                </label>
                <label className="settings-label">
                  Architect
                  <input
                    type="text"
                    className="settings-input"
                    value={activeModelCatalog.architect}
                    onChange={(event) => updateActiveModel('architect', event.target.value)}
                  />
                </label>
                <label className="settings-label">
                  Builder
                  <input
                    type="text"
                    className="settings-input"
                    value={activeModelCatalog.builder}
                    onChange={(event) => updateActiveModel('builder', event.target.value)}
                  />
                </label>
                <label className="settings-label">
                  Reasoner
                  <input
                    type="text"
                    className="settings-input"
                    value={activeModelCatalog.reasoner}
                    onChange={(event) => updateActiveModel('reasoner', event.target.value)}
                  />
                </label>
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
