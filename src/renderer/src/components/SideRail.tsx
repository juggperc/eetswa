import type { ProviderId } from '@shared/settings/types';

type ThreadPreview = {
  id: string;
  label: string;
  timeLabel: string;
};

type Props = {
  threads: ThreadPreview[];
  activeProvider: ProviderId;
  skillsCount: number;
  mcpToolCount: number;
  isRunning: boolean;
  onNewThread: () => void;
  onOpenSettings: () => void;
  onOpenInspector: () => void;
};

const PROVIDER_LABELS: Record<ProviderId, string> = {
  openrouter: 'OpenRouter',
  antigravity: 'Antigravity',
  openaiCompatible: 'OpenAI Compatible'
};

export function SideRail({
  threads,
  activeProvider,
  skillsCount,
  mcpToolCount,
  isRunning,
  onNewThread,
  onOpenSettings,
  onOpenInspector
}: Props) {
  return (
    <aside className="nav-rail">
      <div className="nav-header">
        <p className="nav-brand">Workspace</p>
        <span className="provider-chip">{PROVIDER_LABELS[activeProvider]}</span>
      </div>

      <button type="button" className="nav-primary" onClick={onNewThread} disabled={isRunning} title="New Thread (⌘N)">
        New Thread
      </button>

      <nav className="nav-menu-list" aria-label="Workspace navigation">
        <button type="button" className="nav-link nav-link-active">
          Threads
        </button>
        <button type="button" className="nav-link" onClick={onOpenInspector}>
          Inspector
        </button>
        <button type="button" className="nav-link" onClick={onOpenSettings}>
          Settings
        </button>
      </nav>

      <section className="thread-section">
        <div className="thread-section-header">
          <span>Recent</span>
          <span>{threads.length}</span>
        </div>

        <div className="thread-list">
          {threads.length === 0 ? <p className="thread-empty">No threads yet</p> : null}
          {threads.map((thread) => (
            <article key={thread.id} className="thread-item">
              <p className="thread-label">{thread.label}</p>
              <p className="thread-time">{thread.timeLabel}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="nav-footer-metrics">
        <div className="nav-metric">
          <span>Skills</span>
          <strong>{skillsCount}</strong>
        </div>
        <div className="nav-metric">
          <span>MCP Tools</span>
          <strong>{mcpToolCount}</strong>
        </div>
      </div>

      <button type="button" className="ghost-button nav-settings-button" onClick={onOpenSettings}>
        Open Settings
      </button>
    </aside>
  );
}
