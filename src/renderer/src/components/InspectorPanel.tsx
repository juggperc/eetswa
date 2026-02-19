import { AnimatePresence, motion } from 'framer-motion';
import type { RouteDecision, TaskExecutionStage } from '@shared/agent/types';
import type {
  AntigravityProxyStatus,
  McpToolDescriptor,
  SkillDescriptor
} from '@shared/ipc/contracts';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  decision: RouteDecision | null;
  stages: TaskExecutionStage[];
  warnings: string[];
  skills: SkillDescriptor[];
  mcpTools: McpToolDescriptor[];
  providerModels: string[];
  providerModelsLoading: boolean;
  antigravityProxy: AntigravityProxyStatus | null;
  onRefreshTooling: () => Promise<void>;
  onRefreshModels: () => Promise<void>;
  onRefreshAntigravity: () => Promise<void>;
};

export function InspectorPanel({
  isOpen,
  onClose,
  decision,
  stages,
  warnings,
  skills,
  mcpTools,
  providerModels,
  providerModelsLoading,
  antigravityProxy,
  onRefreshTooling,
  onRefreshModels,
  onRefreshAntigravity
}: Props) {
  return (
    <AnimatePresence>
      {isOpen ? (
        <>
          <motion.button
            className="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="inspector-drawer"
            initial={{ x: 420, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 420, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <div className="drawer-head">
              <h3>Inspector</h3>
              <div className="drawer-actions">
                <button type="button" className="ghost-button" onClick={() => void onRefreshTooling()}>
                  Refresh tools
                </button>
                <button type="button" className="ghost-button" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>

            <div className="drawer-scroll">
              <section className="inspector-section">
                <h4>Route</h4>
                <p>{decision ? `${decision.primaryAgent.name} (${decision.primaryAgent.model})` : 'No route yet'}</p>
                {decision ? <p className="settings-note">{decision.rationale}</p> : null}
              </section>

              <section className="inspector-section">
                <h4>Execution</h4>
                <p>{stages.length} stages completed</p>
                {stages.slice(-4).map((stage) => (
                  <div key={stage.id} className="mini-row">
                    <span>{stage.role}</span>
                    <span>{stage.agent.name}</span>
                    <span>{stage.durationMs}ms</span>
                  </div>
                ))}
              </section>

              <section className="inspector-section">
                <h4>Warnings</h4>
                {warnings.length === 0 ? <p>None</p> : null}
                {warnings.map((warning) => (
                  <p key={warning} className="warning-item">
                    {warning}
                  </p>
                ))}
              </section>

              <section className="inspector-section">
                <div className="inspector-headline">
                  <h4>Provider Models</h4>
                  <button type="button" className="ghost-button" onClick={() => void onRefreshModels()}>
                    {providerModelsLoading ? 'Loading...' : 'Refresh'}
                  </button>
                </div>
                <div className="token-grid">
                  {providerModels.slice(0, 12).map((model) => (
                    <span key={model} className="token-chip">
                      {model}
                    </span>
                  ))}
                  {!providerModelsLoading && providerModels.length === 0 ? <p>No models loaded.</p> : null}
                </div>
              </section>

              <section className="inspector-section">
                <div className="inspector-headline">
                  <h4>Antigravity Proxy</h4>
                  <button type="button" className="ghost-button" onClick={() => void onRefreshAntigravity()}>
                    Refresh
                  </button>
                </div>
                <p>
                  {antigravityProxy
                    ? `${antigravityProxy.running ? 'Running' : 'Stopped'} • ${
                        antigravityProxy.healthy ? 'Healthy' : 'Unhealthy'
                      }`
                    : 'Status unavailable'}
                </p>
                {antigravityProxy?.pid ? <p className="settings-note">pid {antigravityProxy.pid}</p> : null}
                {antigravityProxy?.startedAt ? (
                  <p className="settings-note">started {new Date(antigravityProxy.startedAt).toLocaleTimeString()}</p>
                ) : null}
                {antigravityProxy?.lastError ? <p className="warning-item">{antigravityProxy.lastError}</p> : null}
                {antigravityProxy && antigravityProxy.recentLogs.length > 0 ? (
                  <pre className="runtime-log">{antigravityProxy.recentLogs.slice(-8).join('\n')}</pre>
                ) : null}
              </section>

              <section className="inspector-section">
                <h4>Skills</h4>
                <p>{skills.length} scripts discovered</p>
                <div className="token-grid">
                  {skills.slice(0, 8).map((skill) => (
                    <span key={skill.fileName} className="token-chip">
                      {skill.name}
                    </span>
                  ))}
                </div>
              </section>

              <section className="inspector-section">
                <h4>MCP Tools</h4>
                <p>{mcpTools.length} connected tools</p>
                <div className="tool-list">
                  {mcpTools.slice(0, 12).map((tool) => (
                    <p key={`${tool.serverId}:${tool.name}`}>
                      <strong>{tool.serverId}</strong>/{tool.name}
                    </p>
                  ))}
                </div>
              </section>
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
