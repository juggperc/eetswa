import { motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WindowCommand } from '@shared/ipc/contracts';
import type { ProviderId } from '@shared/settings/types';
import { ActivityCard } from './components/ActivityCard';
import { InspectorPanel } from './components/InspectorPanel';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SideRail } from './components/SideRail';
import { useOrchestratorStore } from './store/orchestratorStore';

function toStealthContent(content: string, stealthMode: boolean): string {
  if (!stealthMode || !content.includes('```')) {
    return content;
  }

  return content.replace(/```[\s\S]*?```/g, '[Code hidden. Open details or inspector to view full output.]');
}

const PROVIDER_LABELS: Record<ProviderId, string> = {
  openrouter: 'OpenRouter',
  antigravity: 'Antigravity',
  openaiCompatible: 'OpenAI Compatible'
};

const AUTO_SCROLL_THRESHOLD = 40;

export function App() {
  const [activityDetailsOpen, setActivityDetailsOpen] = useState(false);
  const [stickToBottom, setStickToBottom] = useState(true);

  const conversationRef = useRef<HTMLElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const {
    input,
    messages,
    isRunning,
    activity,
    lastDecision,
    lastRawOutput,
    stages,
    warnings,
    inspectorOpen,
    isSettingsOpen,
    initialized,
    loadingBootstrap,
    settings,
    skills,
    mcpTools,
    connection,
    providerModels,
    providerModelsLoading,
    antigravityProxy,
    setInput,
    setInspectorOpen,
    setSettingsOpen,
    bootstrap,
    clearConversation,
    refreshTooling,
    saveSettings,
    resetSettings,
    testProvider,
    refreshProviderModels,
    refreshAntigravityStatus,
    startAntigravityProxy,
    stopAntigravityProxy,
    openAntigravityDashboard,
    sendPrompt
  } = useOrchestratorStore();

  const threadPreviews = useMemo(() => {
    return messages
      .filter((message) => message.role === 'user')
      .slice(-12)
      .reverse()
      .map((message) => ({
        id: message.id,
        label: message.content.length > 54 ? `${message.content.slice(0, 54)}...` : message.content,
        timeLabel: new Date(message.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit'
        })
      }));
  }, [messages]);

  const providerTone =
    settings.activeProvider === 'antigravity'
      ? 'provider-antigravity'
      : settings.activeProvider === 'openaiCompatible'
        ? 'provider-openai-compatible'
        : 'provider-openrouter';
  const isAntigravityActive = settings.activeProvider === 'antigravity';
  const antigravityStateLabel = antigravityProxy
    ? antigravityProxy.running
      ? antigravityProxy.healthy
        ? 'Proxy healthy'
        : 'Proxy unhealthy'
      : 'Proxy stopped'
    : 'Proxy status unknown';

  const canSend = input.trim().length > 0 && !isRunning;

  const scrollConversationToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const conversation = conversationRef.current;
    if (!conversation) {
      return;
    }

    conversation.scrollTo({
      top: conversation.scrollHeight,
      behavior
    });
  }, []);

  const handleConversationScroll = useCallback(() => {
    const conversation = conversationRef.current;
    if (!conversation) {
      return;
    }

    const distanceFromBottom = conversation.scrollHeight - conversation.scrollTop - conversation.clientHeight;
    setStickToBottom(distanceFromBottom < AUTO_SCROLL_THRESHOLD);
  }, []);

  const focusComposer = useCallback(() => {
    composerRef.current?.focus();
  }, []);

  const sendCurrentPrompt = useCallback(async () => {
    if (!canSend) {
      return;
    }

    await sendPrompt();
    requestAnimationFrame(() => {
      focusComposer();
    });
  }, [canSend, focusComposer, sendPrompt]);

  useEffect(() => {
    if (!initialized) {
      void bootstrap();
    }
  }, [bootstrap, initialized]);

  useEffect(() => {
    if (!initialized || loadingBootstrap) {
      return;
    }

    focusComposer();
  }, [focusComposer, initialized, loadingBootstrap]);

  useEffect(() => {
    const inputElement = composerRef.current;
    if (!inputElement) {
      return;
    }

    inputElement.style.height = 'auto';
    inputElement.style.height = `${Math.min(inputElement.scrollHeight, 220)}px`;
  }, [input]);

  useEffect(() => {
    if (!stickToBottom) {
      return;
    }

    scrollConversationToBottom(messages.length > 4 ? 'smooth' : 'auto');
  }, [messages, scrollConversationToBottom, stickToBottom]);

  useEffect(() => {
    const unsubscribe = window.eetswa.onWindowCommand((command: WindowCommand) => {
      switch (command) {
        case 'new-thread':
          clearConversation();
          focusComposer();
          break;
        case 'open-settings':
          setSettingsOpen(true);
          break;
        case 'toggle-settings':
          setSettingsOpen(!isSettingsOpen);
          break;
        case 'open-inspector':
          setInspectorOpen(true);
          break;
        case 'toggle-inspector':
          setInspectorOpen(!inspectorOpen);
          break;
        case 'focus-composer':
          focusComposer();
          break;
        case 'send-prompt':
          void sendCurrentPrompt();
          break;
        case 'refresh-tooling':
          void refreshTooling();
          break;
        case 'refresh-provider-models':
          void refreshProviderModels();
          break;
        case 'test-provider':
          void testProvider();
          break;
        case 'refresh-antigravity':
          void refreshAntigravityStatus();
          break;
        case 'start-antigravity':
          void startAntigravityProxy();
          break;
        case 'stop-antigravity':
          void stopAntigravityProxy();
          break;
        case 'open-antigravity-dashboard':
          void openAntigravityDashboard();
          break;
        default:
          break;
      }
    });

    return () => {
      unsubscribe();
    };
  }, [
    clearConversation,
    focusComposer,
    inspectorOpen,
    isSettingsOpen,
    openAntigravityDashboard,
    refreshAntigravityStatus,
    refreshProviderModels,
    refreshTooling,
    sendCurrentPrompt,
    setInspectorOpen,
    setSettingsOpen,
    startAntigravityProxy,
    stopAntigravityProxy,
    testProvider
  ]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isMod = event.metaKey || event.ctrlKey;
      if (isMod && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        clearConversation();
        focusComposer();
        return;
      }

      if (isMod && event.key === ',') {
        event.preventDefault();
        setSettingsOpen(true);
        return;
      }

      if (isMod && event.key.toLowerCase() === 'i') {
        event.preventDefault();
        setInspectorOpen(true);
        return;
      }

      if (isMod && event.key === 'Enter') {
        event.preventDefault();
        void sendCurrentPrompt();
        return;
      }

      if (event.key === 'Escape') {
        if (isSettingsOpen) {
          event.preventDefault();
          setSettingsOpen(false);
          return;
        }

        if (inspectorOpen) {
          event.preventDefault();
          setInspectorOpen(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    clearConversation,
    focusComposer,
    inspectorOpen,
    isSettingsOpen,
    sendCurrentPrompt,
    setInspectorOpen,
    setSettingsOpen
  ]);

  return (
    <div className="shell-root">
      <div className="shell-bg" />

      <header className="window-chrome" aria-hidden="true">
        <p className="window-chrome-caption">Agent Manager</p>
      </header>

      <div className="shell-layout">
        <motion.div
          className="shell-rail-wrap"
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2 }}
        >
          <SideRail
            threads={threadPreviews}
            activeProvider={settings.activeProvider}
            skillsCount={skills.length}
            mcpToolCount={mcpTools.length}
            isRunning={isRunning}
            onNewThread={() => {
              clearConversation();
              focusComposer();
            }}
            onOpenInspector={() => setInspectorOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </motion.div>

        <motion.main
          className="workspace-card"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.04 }}
        >
          <header className="workspace-toolbar">
            <div className="toolbar-title-group">
              <div className="chat-logo" aria-hidden="true">
                e
              </div>
              <div className="toolbar-title-copy">
                <p className="workspace-thread-label">Session</p>
                <p className="workspace-subtitle">Route work across specialist models and monitor execution state.</p>
              </div>
            </div>

            <div className="toolbar-actions">
              <span className={`provider-badge ${providerTone}`}>{PROVIDER_LABELS[settings.activeProvider]}</span>
              {isAntigravityActive ? (
                <span
                  className={`ghost-chip ${
                    antigravityProxy?.healthy
                      ? 'proxy-chip-healthy'
                      : antigravityProxy?.running
                        ? 'proxy-chip-unhealthy'
                        : 'proxy-chip-stopped'
                  }`}
                >
                  {antigravityStateLabel}
                </span>
              ) : null}
              <span className="ghost-chip" role="status" aria-live="polite">
                {providerModelsLoading ? 'Models loading...' : `${providerModels.length} models`}
              </span>
              {isAntigravityActive ? (
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => {
                    if (antigravityProxy?.running) {
                      void stopAntigravityProxy();
                    } else {
                      void startAntigravityProxy();
                    }
                  }}
                >
                  {antigravityProxy?.running ? 'Stop Proxy' : 'Start Proxy'}
                </button>
              ) : null}
              <button
                type="button"
                className="ghost-button"
                onClick={() => setInspectorOpen(true)}
                title="Open Inspector (⌘I)"
              >
                Inspector
              </button>
              <button
                type="button"
                className="ghost-button"
                onClick={() => setSettingsOpen(true)}
                title="Open Settings (⌘,)"
              >
                Settings
              </button>
            </div>
          </header>

          <div className="workspace-stream">
            {isAntigravityActive && !antigravityProxy?.healthy ? (
              <section className="provider-alert">
                <div>
                  <p className="provider-alert-title">Antigravity needs attention</p>
                  <p className="provider-alert-copy">
                    {antigravityStateLabel}. Ensure proxy is running and Base URL matches your configured port.
                  </p>
                </div>
                <div className="provider-alert-actions">
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => {
                      if (antigravityProxy?.running) {
                        void refreshAntigravityStatus();
                      } else {
                        void startAntigravityProxy();
                      }
                    }}
                  >
                    {antigravityProxy?.running ? 'Refresh Status' : 'Start Proxy'}
                  </button>
                  <button type="button" className="ghost-button" onClick={() => setSettingsOpen(true)}>
                    Configure
                  </button>
                </div>
              </section>
            ) : null}

            <ActivityCard
              title={activity.title}
              detail={activity.detail}
              status={activity.status}
              decision={lastDecision}
              stages={stages}
              warnings={warnings}
              rawOutput={lastRawOutput}
              detailsOpen={activityDetailsOpen}
              onToggleDetails={() => setActivityDetailsOpen((value) => !value)}
              onOpenInspector={() => setInspectorOpen(true)}
            />

            <section
              ref={conversationRef}
              className="conversation-window"
              onScroll={handleConversationScroll}
              aria-live="polite"
              aria-label="Conversation"
            >
              {loadingBootstrap ? (
                <div className="empty-hero">
                  <span className="empty-logo">eetswa</span>
                  <p className="empty-copy">Loading workspace state...</p>
                </div>
              ) : null}

              {!loadingBootstrap && messages.length === 0 ? (
                <div className="empty-hero">
                  <span className="empty-logo">eetswa</span>
                  <p className="empty-copy">Start with a concrete task and the manager will route it automatically.</p>
                </div>
              ) : null}

              {messages.map((message) => (
                <motion.article
                  key={message.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className={message.role === 'assistant' ? 'message-card message-assistant' : 'message-card message-user'}
                >
                  <div className="message-meta">
                    <span>{message.role === 'assistant' ? 'manager' : 'you'}</span>
                    <span>
                      {new Date(message.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <p className="message-text">
                    {message.role === 'assistant'
                      ? toStealthContent(message.content, settings.stealthMode)
                      : message.content}
                  </p>
                </motion.article>
              ))}
            </section>

            {!stickToBottom && messages.length > 1 ? (
              <button
                type="button"
                className="jump-latest-button"
                onClick={() => {
                  scrollConversationToBottom();
                  setStickToBottom(true);
                }}
              >
                Jump to latest
              </button>
            ) : null}
          </div>

          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              void sendCurrentPrompt();
            }}
          >
            <textarea
              ref={composerRef}
              className="composer-input"
              placeholder="Describe what to build, debug, or optimize..."
              value={input}
              disabled={isRunning}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                  event.preventDefault();
                  void sendCurrentPrompt();
                }
              }}
            />
            <div className="composer-meta">
              <span>
                {isRunning ? 'running' : connection.status}
                {connection.latencyMs ? ` • ${connection.latencyMs}ms` : ''}
              </span>
              <div className="composer-actions">
                <span className="composer-hint">Cmd+Enter</span>
                <button type="submit" className="primary-button composer-send" disabled={!canSend}>
                  {isRunning ? 'Running...' : 'Dispatch'}
                </button>
              </div>
            </div>
          </form>
        </motion.main>
      </div>

      <InspectorPanel
        isOpen={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        decision={lastDecision}
        stages={stages}
        warnings={warnings}
        skills={skills}
        mcpTools={mcpTools}
        providerModels={providerModels}
        providerModelsLoading={providerModelsLoading}
        antigravityProxy={antigravityProxy}
        onRefreshTooling={refreshTooling}
        onRefreshModels={refreshProviderModels}
        onRefreshAntigravity={refreshAntigravityStatus}
      />

      <SettingsDrawer
        isOpen={isSettingsOpen}
        settings={settings}
        connection={connection}
        antigravityProxy={antigravityProxy}
        providerModels={providerModels}
        providerModelsLoading={providerModelsLoading}
        onClose={() => setSettingsOpen(false)}
        onSave={saveSettings}
        onReset={resetSettings}
        onTestProvider={testProvider}
        onRefreshModels={refreshProviderModels}
        onStartAntigravity={startAntigravityProxy}
        onStopAntigravity={stopAntigravityProxy}
        onOpenAntigravityDashboard={openAntigravityDashboard}
      />
    </div>
  );
}
