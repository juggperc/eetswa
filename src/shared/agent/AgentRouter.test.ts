import { describe, expect, it } from 'vitest';
import { AgentRouter } from './AgentRouter';
import { buildAgentSet } from './agents';

describe('AgentRouter', () => {
  it('routes implementation prompts to Builder', () => {
    const router = new AgentRouter();
    const decision = router.routePrompt('Build a TypeScript React component for chat history.');

    expect(decision.primaryAgent.role).toBe('builder');
    expect(decision.primaryAgent.model).toBe('openai/gpt-5.3-codex-preview');
  });

  it('routes optimization prompts to Reasoner with Builder support', () => {
    const router = new AgentRouter();
    const decision = router.routePrompt('Optimize this loop and review algorithm complexity.');

    expect(decision.primaryAgent.role).toBe('reasoner');
    expect(decision.supportingAgents.some((agent) => agent.role === 'builder')).toBe(true);
  });

  it('respects custom model catalogs', () => {
    const router = new AgentRouter(
      buildAgentSet({
        manager: 'custom/manager',
        architect: 'custom/architect',
        builder: 'custom/builder',
        reasoner: 'custom/reasoner'
      })
    );

    const decision = router.routePrompt('Design the architecture and document a migration plan.');

    expect(decision.primaryAgent.model).toBe('custom/architect');
  });
});
