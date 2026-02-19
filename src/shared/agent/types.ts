export type AgentRole = 'orchestrator' | 'architect' | 'builder' | 'reasoner';

export type TaskIntent =
  | 'plan'
  | 'build'
  | 'debug'
  | 'review'
  | 'optimize'
  | 'docs'
  | 'unknown';

export interface ModelCatalog {
  manager: string;
  architect: string;
  builder: string;
  reasoner: string;
}

export interface Agent {
  id: string;
  role: AgentRole;
  name: string;
  model: string;
  strengths: string[];
  maxTokens?: number;
  temperature?: number;
}

export interface Task {
  id: string;
  prompt: string;
  intent: TaskIntent;
  createdAt: string;
  requiresProjectWideContext: boolean;
  needsCodeGeneration: boolean;
  needsReasoningReview: boolean;
  references?: string[];
}

export interface RouterContext {
  hasCodebaseContext?: boolean;
  activeFiles?: string[];
  previousIntent?: TaskIntent;
}

export interface RouteDecision {
  task: Task;
  primaryAgent: Agent;
  supportingAgents: Agent[];
  rationale: string;
}

export interface Router {
  analyze(prompt: string, context?: RouterContext): Task;
  route(task: Task, context?: RouterContext): RouteDecision;
  routePrompt(prompt: string, context?: RouterContext): RouteDecision;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ModelRequest {
  agent: Agent;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

export interface ModelResponse {
  id: string;
  model: string;
  content: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

export interface StreamChunk {
  id?: string;
  model?: string;
  delta?: string;
  done?: boolean;
}

export interface TaskExecutionStage {
  id: string;
  role: 'primary' | 'supporting';
  agent: Agent;
  input: string;
  output: string;
  durationMs: number;
}
