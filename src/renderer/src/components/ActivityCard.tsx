import { AnimatePresence, motion } from 'framer-motion';
import type { RouteDecision, TaskExecutionStage } from '@shared/agent/types';

type Props = {
  title: string;
  detail?: string;
  status: 'idle' | 'routing' | 'running' | 'error';
  decision: RouteDecision | null;
  stages: TaskExecutionStage[];
  warnings: string[];
  rawOutput: string | null;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  onOpenInspector: () => void;
};

const STATUS_LABEL: Record<Props['status'], string> = {
  idle: 'Idle',
  routing: 'Routing',
  running: 'Running',
  error: 'Error'
};

export function ActivityCard({
  title,
  detail,
  status,
  decision,
  stages,
  warnings,
  rawOutput,
  detailsOpen,
  onToggleDetails,
  onOpenInspector
}: Props) {
  const totalDuration = stages.reduce((sum, stage) => sum + stage.durationMs, 0);

  return (
    <section className="activity-card">
      <div className="activity-card-top">
        <div>
          <span className={`status-pill status-${status}`}>{STATUS_LABEL[status]}</span>
          <h3 className="activity-title">{title}</h3>
          {detail ? <p className="activity-detail">{detail}</p> : null}
        </div>
        <div className="activity-actions">
          <button type="button" className="ghost-button" onClick={onToggleDetails}>
            {detailsOpen ? 'Hide JSON' : 'View JSON'}
          </button>
          <button type="button" className="ghost-button" onClick={onOpenInspector}>
            Open Inspector
          </button>
        </div>
      </div>

      <div className="activity-meta">
        <span>{decision ? `${decision.primaryAgent.name} • ${decision.primaryAgent.model}` : 'No route yet'}</span>
        <span>{stages.length} stages</span>
        <span>{totalDuration}ms total</span>
        <span>{warnings.length} warnings</span>
      </div>

      {warnings[0] ? <p className="activity-warning-inline">{warnings[0]}</p> : null}

      <AnimatePresence initial={false}>
        {detailsOpen ? (
          <motion.pre
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="activity-json"
          >
            {JSON.stringify(
              {
                decision,
                stages,
                warnings,
                rawOutput
              },
              null,
              2
            )}
          </motion.pre>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
