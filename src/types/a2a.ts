/**
 * Type definitions for A2A (Agent-to-Agent) Protocol
 * Based on the A2A protocol specification
 */

import { z } from 'zod';

// A2A Agent Card Schema (manifest)
export const AgentCardSchema = z.object({
  name: z.string(),
  description: z.string(),
  url: z.string().url(),
  version: z.string(),
  capabilities: z.object({
    streaming: z.boolean().optional(),
    pushNotifications: z.boolean().optional(),
    stateTransitionCallback: z.boolean().optional(),
  }),
  authentication: z.object({
    schemes: z.array(z.enum(['None', 'Basic', 'Bearer', 'OAuth2'])),
  }),
  defaultInputModes: z.array(z.enum(['text', 'text/plain', 'image', 'image/jpeg', 'image/png'])),
  defaultOutputModes: z.array(z.enum(['text', 'text/plain', 'text/html', 'image', 'image/jpeg', 'image/png'])),
  skills: z.array(z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    tags: z.array(z.string()),
    examples: z.array(z.string()).optional(),
    inputModes: z.array(z.string()).optional(),
    outputModes: z.array(z.string()).optional(),
  })),
});

export type AgentCard = z.infer<typeof AgentCardSchema>;

// A2A Task Schema
export const TaskSchema = z.object({
  id: z.string(),
  sessionId: z.string().optional(),
  status: z.enum(['submitted', 'working', 'input-required', 'completed', 'cancelled', 'failed']),
  history: z.array(z.object({
    role: z.enum(['user', 'agent']),
    parts: z.array(z.any()), // Parts can be TextPart, DataPart, FilePart, etc.
  })).optional(),
  artifacts: z.array(z.any()).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type Task = z.infer<typeof TaskSchema>;

// A2A Message Schema
export const A2AMessageSchema = z.object({
  role: z.enum(['user', 'agent']),
  parts: z.array(z.union([
    z.object({ type: z.literal('text'), text: z.string() }),
    z.object({ type: z.literal('data'), data: z.record(z.unknown()) }),
    z.object({ type: z.literal('file'), file: z.object({ name: z.string(), content: z.string() }) }),
  ])),
});

export type A2AMessage = z.infer<typeof A2AMessageSchema>;

// A2A Task Send Params
export const TaskSendParamsSchema = z.object({
  id: z.string().optional(), // Optional - will be generated if not provided
  sessionId: z.string().optional(),
  message: A2AMessageSchema,
  acceptedOutputModes: z.array(z.string()).optional(),
  pushNotification: z.object({
    url: z.string().url(),
    token: z.string().optional(),
  }).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type TaskSendParams = z.infer<typeof TaskSendParamsSchema>;

// A2A Task Status
export const TaskStatusSchema = z.object({
  state: z.enum(['submitted', 'working', 'input-required', 'completed', 'cancelled', 'failed']),
  message: A2AMessageSchema.optional(),
  timestamp: z.string().datetime(),
});

export type TaskStatus = z.infer<typeof TaskStatusSchema>;

// A2A Client Interface
export interface A2AClient {
  // Agent Card Discovery
  fetchAgentCard(url: string): Promise<AgentCard>;
  
  // Synchronous invocation
  invoke(agentUrl: string, input: unknown, options?: InvokeOptions): Promise<unknown>;
  
  // Streaming invocation (returns async generator)
  stream(agentUrl: string, input: unknown, options?: StreamOptions): AsyncGenerator<StreamEvent, void, unknown>;
  
  // Task-based operations
  sendTask(agentUrl: string, params: TaskSendParams): Promise<Task>;
  getTask(agentUrl: string, taskId: string): Promise<Task>;
  cancelTask(agentUrl: string, taskId: string): Promise<Task>;
  resubscribeTask(agentUrl: string, taskId: string): AsyncGenerator<TaskStatus, void, unknown>;
}

export interface InvokeOptions {
  timeout?: number;
  acceptedOutputModes?: string[];
  metadata?: Record<string, unknown>;
}

export interface StreamOptions {
  acceptedOutputModes?: string[];
  metadata?: Record<string, unknown>;
}

export type StreamEvent =
  | { type: 'status'; status: TaskStatus }
  | { type: 'artifact'; artifact: unknown }
  | { type: 'error'; error: string };

// A2A Server Interface (for handling incoming A2A requests)
export interface A2AServer {
  handleInvoke(input: unknown): Promise<unknown>;
  handleStream(input: unknown): AsyncGenerator<StreamEvent, void, unknown>;
  handleSendTask(params: TaskSendParams): Promise<Task>;
  handleGetTask(taskId: string): Promise<Task>;
  handleCancelTask(taskId: string): Promise<Task>;
}

// A2A Payment Header Schema (x402 integration)
export const A2APaymentHeaderSchema = z.object({
  'X-Payment-Token': z.string().optional(),
  'X-Payment-Amount': z.string().optional(),
  'X-Payment-Network': z.string().optional(),
  'X-Payment-Token-Contract': z.string().optional(),
});

export type A2APaymentHeader = z.infer<typeof A2APaymentHeaderSchema>;
