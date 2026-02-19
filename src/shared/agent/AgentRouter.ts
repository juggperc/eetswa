import { buildAgentSet, type AgentSet } from './agents';
import type {
  RouteDecision,
  Router,
  RouterContext,
  Task,
  TaskIntent
} from './types';

const INTENT_KEYWORDS: Record<TaskIntent, string[]> = {
  plan: [
    'plan',
    'architecture',
    'design',
    'roadmap',
    'scaffold',
    'structure',
    'strategy',
    'migrate'
  ],
  build: [
    'build',
    'implement',
    'create',
    'write',
    'component',
    'api',
    'handler',
    'ship',
    'feature'
  ],
  debug: [
    'debug',
    'fix',
    'bug',
    'error',
    'broken',
    'trace',
    'root cause',
    'failing'
  ],
  review: [
    'review',
    'critique',
    'sanity check',
    'audit',
    'verify',
    'qa',
    'inspect'
  ],
  optimize: [
    'optimize',
    'performance',
    'complexity',
    'faster',
    'efficient',
    'refine',
    'improve loop',
    'query tuning'
  ],
  docs: ['readme', 'documentation', 'docs', 'explain', 'guide', 'onboarding'],
  unknown: []
};

function containsAny(haystack: string, needles: string[]): boolean {
  return needles.some((needle) => haystack.includes(needle));
}

function detectIntent(prompt: string): TaskIntent {
  const normalized = prompt.toLowerCase();

  const scored = (Object.keys(INTENT_KEYWORDS) as TaskIntent[])
    .filter((intent) => intent !== 'unknown')
    .map((intent) => {
      const score = INTENT_KEYWORDS[intent].reduce(
        (acc, keyword) => acc + (normalized.includes(keyword) ? 1 : 0),
        0
      );
      return { intent, score };
    })
    .sort((a, b) => b.score - a.score);

  if (!scored.length || scored[0].score === 0) {
    return 'unknown';
  }

  return scored[0].intent;
}

function createTask(prompt: string, context?: RouterContext): Task {
  const normalized = prompt.toLowerCase();
  const intent = detectIntent(prompt);

  const requiresProjectWideContext =
    containsAny(normalized, ['architecture', 'system', 'entire project', 'refactor', 'migration']) ||
    Boolean(context?.hasCodebaseContext);

  const needsCodeGeneration =
    intent === 'build' ||
    containsAny(normalized, ['write code', 'typescript', 'component', 'handler', 'test']);

  const needsReasoningReview =
    intent === 'review' || intent === 'optimize' || containsAny(normalized, ['sanity', 'analyze']);

  return {
    id: `task_${Date.now()}`,
    prompt,
    intent,
    createdAt: new Date().toISOString(),
    requiresProjectWideContext,
    needsCodeGeneration,
    needsReasoningReview,
    references: context?.activeFiles
  };
}

function routeByIntent(task: Task, agents: AgentSet): RouteDecision {
  switch (task.intent) {
    case 'plan':
    case 'docs':
      return {
        task,
        primaryAgent: agents.architect,
        supportingAgents: task.needsCodeGeneration ? [agents.builder] : [],
        rationale: 'Planning and documentation work are routed to the Architect for project-scale coherence.'
      };

    case 'build':
      return {
        task,
        primaryAgent: agents.builder,
        supportingAgents: task.needsReasoningReview ? [agents.reasoner] : [],
        rationale: 'Implementation tasks are routed to the Builder for rapid, typed code execution.'
      };

    case 'debug':
      return {
        task,
        primaryAgent: task.requiresProjectWideContext ? agents.architect : agents.builder,
        supportingAgents: [agents.reasoner],
        rationale:
          'Debugging is routed to Architect for system-level failures, with Reasoner attached for sanity checks.'
      };

    case 'review':
    case 'optimize':
      return {
        task,
        primaryAgent: agents.reasoner,
        supportingAgents: [agents.builder],
        rationale:
          'Review and optimization workloads are routed to the Reasoner first, then Builder for patch execution.'
      };

    case 'unknown':
    default:
      return {
        task,
        primaryAgent: agents.architect,
        supportingAgents: [agents.builder],
        rationale:
          'Ambiguous prompts default to Architect-first decomposition, then Builder for concrete code tasks.'
      };
  }
}

export class AgentRouter implements Router {
  constructor(private readonly agents: AgentSet = buildAgentSet()) {}

  analyze(prompt: string, context?: RouterContext): Task {
    return createTask(prompt, context);
  }

  route(task: Task): RouteDecision {
    return routeByIntent(task, this.agents);
  }

  routePrompt(prompt: string, context?: RouterContext): RouteDecision {
    const task = this.analyze(prompt, context);
    return this.route(task);
  }
}
