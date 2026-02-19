import type { Agent, ModelCatalog } from './types';

export const DEFAULT_MODEL_CATALOG: ModelCatalog = {
  manager: 'anthropic/claude-3.5-haiku',
  architect: 'anthropic/claude-4.6-opus',
  builder: 'openai/gpt-5.3-codex-preview',
  reasoner: 'thudm/glm-5-9b-reasoning'
};

export type AgentSet = {
  orchestrator: Agent;
  architect: Agent;
  builder: Agent;
  reasoner: Agent;
};

export function buildAgentSet(modelCatalog: ModelCatalog = DEFAULT_MODEL_CATALOG): AgentSet {
  const orchestrator: Agent = {
    id: 'manager-haiku',
    role: 'orchestrator',
    name: 'Manager Agent',
    model: modelCatalog.manager,
    strengths: ['Task classification', 'Fast user interaction', 'Low-latency routing'],
    temperature: 0.1
  };

  const architect: Agent = {
    id: 'architect-opus',
    role: 'architect',
    name: 'The Architect',
    model: modelCatalog.architect,
    strengths: [
      'Complex system architecture',
      'Project-wide context retention',
      'Deep refactoring and debugging'
    ],
    temperature: 0.2
  };

  const builder: Agent = {
    id: 'builder-codex',
    role: 'builder',
    name: 'The Builder',
    model: modelCatalog.builder,
    strengths: ['Fast code generation', 'Typed language correctness', 'Unit test implementation'],
    temperature: 0.15
  };

  const reasoner: Agent = {
    id: 'reasoner-glm5',
    role: 'reasoner',
    name: 'The Reasoner',
    model: modelCatalog.reasoner,
    strengths: ['Algorithm optimization', 'Review and critique', 'Low-cost deep reasoning'],
    temperature: 0.1
  };

  return {
    orchestrator,
    architect,
    builder,
    reasoner
  };
}

export function listAgents(modelCatalog: ModelCatalog = DEFAULT_MODEL_CATALOG): Agent[] {
  const set = buildAgentSet(modelCatalog);
  return [set.orchestrator, set.architect, set.builder, set.reasoner];
}
