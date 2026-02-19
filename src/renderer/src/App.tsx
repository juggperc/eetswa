import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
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

export function App() {
  const [activityDetailsOpen, setActivityDetailsOpen] = useState(false);

  const {
    input,
    messages,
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

  useEffect(() => {
    if (!initialized) {
      void bootstrap();
    }
  }, [bootstrap, initialized]);

  const canSend = input.trim().length > 0;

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

  return (
    <div className="shell-root">
      <div className="shell-bg" />

      <div className="shell-layout">
        <motion.div initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
          <SideRail
            threads={threadPreviews}
            activeProvider={settings.activeProvider}
            skillsCount={skills.length}
            mcpToolCount={mcpTools.length}
            onNewThread={clearConversation}
            onOpenInspector={() => setInspectorOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </motion.div>

        <motion.main
          className="workspace-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.05 }}
        >
          <header className="workspace-toolbar">
            <div className="toolbar-title-group">
              <p className="workspace-thread-label">Meta-Agent Thread</p>
              <h1 className="workspace-title">Let&apos;s build eetswa</h1>
              <p className="workspace-subtitle">Manager routes your request to the best specialist model automatically.</p>
            </div>

            <div className="toolbar-actions">
              <span className={`provider-badge ${providerTone}`}>{PROVIDER_LABELS[settings.activeProvider]}</span>
              <span className="ghost-chip">
                {providerModelsLoading ? 'Models loading...' : `${providerModels.length} models`}
              </span>
              <button type="button" className="ghost-button" onClick={() => setInspectorOpen(true)}>
                Inspector
              </button>
              <button type="button" className="ghost-button" onClick={() => setSettingsOpen(true)}>
                Settings
              </button>
            </div>
          </header>

          <div className="workspace-stream">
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

            <section className="conversation-window">
              {loadingBootstrap ? <div className="empty-hero">Loading workspace state...</div> : null}

              {!loadingBootstrap && messages.length === 0 ? (
                <div className="empty-hero">
                  Ask for planning, implementation, debugging, or optimization. Routing is automatic.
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
                    <span>{message.role}</span>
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
          </div>

          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              void sendPrompt();
            }}
          >
            <textarea
              className="composer-input"
              placeholder="Describe what to build, debug, or optimize..."
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                  event.preventDefault();
                  void sendPrompt();
                }
              }}
            />
            <div className="composer-meta">
              <span>
                {connection.status}
                {connection.latencyMs ? ` • ${connection.latencyMs}ms` : ''}
              </span>
              <button type="submit" className="primary-button composer-send" disabled={!canSend}>
                Dispatch
              </button>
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
