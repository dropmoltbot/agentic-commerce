/**
 * A2A (Agent-to-Agent) Client
 * 
 * Implements the A2A protocol for communicating with other agents.
 * Supports discovery, synchronous/streaming invocation, and task management.
 */

import type { AgentCard, A2AClient, Task, TaskSendParams, StreamEvent, InvokeOptions, StreamOptions } from '../types/a2a.js';
import { logger } from '../utils/logger.js';

export function createA2AClient(): A2AClient {
  return new A2AClientImpl();
}

class A2AClientImpl implements A2AClient {
  private agentCardCache = new Map<string, AgentCard>();

  async fetchAgentCard(url: string): Promise<AgentCard> {
    // Check cache first
    if (this.agentCardCache.has(url)) {
      return this.agentCardCache.get(url)!;
    }

    try {
      logger.debug(`Fetching agent card from: ${url}`);
      
      const response = await fetch(`${url}/.well-known/agent.json`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const agentCard = await response.json() as AgentCard;
      this.agentCardCache.set(url, agentCard);
      
      logger.debug(`Fetched agent card: ${agentCard.name}`);
      return agentCard;
    } catch (error) {
      logger.error(`Failed to fetch agent card from ${url}:`, error);
      throw error;
    }
  }

  async invoke(agentUrl: string, input: unknown, options?: InvokeOptions): Promise<unknown> {
    try {
      logger.debug(`Invoking agent: ${agentUrl}`);
      
      // Fetch agent card to understand capabilities
      const agentCard = await this.fetchAgentCard(agentUrl);
      
      const response = await fetch(`${agentUrl}/assistant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(options?.metadata?.authToken && { 'Authorization': `Bearer ${options.metadata.authToken}` }),
        },
        body: JSON.stringify({ input }),
        signal: options?.timeout ? AbortSignal.timeout(options.timeout) : undefined,
      });

      if (!response.ok) {
        if (response.status === 402) {
          const paymentInfo = await response.json();
          throw new PaymentRequiredError(paymentInfo);
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      logger.error(`Agent invocation failed: ${agentUrl}`, error);
      throw error;
    }
  }

  async* stream(agentUrl: string, input: unknown, options?: StreamOptions): AsyncGenerator<StreamEvent, void, unknown> {
    try {
      logger.debug(`Streaming from agent: ${agentUrl}`);
      
      const response = await fetch(`${agentUrl}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({ input }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error('No response body');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value, { stream: true });
          const lines = text.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.type === 'status') {
                  yield { type: 'status', status: data.status };
                } else if (data.type === 'content') {
                  yield { type: 'status', status: { state: 'working', message: { role: 'agent', parts: [{ type: 'text', text: data.content }] }, timestamp: new Date().toISOString() } };
                } else if (data.type === 'error') {
                  yield { type: 'error', error: data.error };
                }
              } catch (err) {
                // Ignore malformed JSON
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      logger.error(`Agent streaming failed: ${agentUrl}`, error);
      yield { type: 'error', error: String(error) };
    }
  }

  async sendTask(agentUrl: string, params: TaskSendParams): Promise<Task> {
    try {
      logger.debug(`Sending task to agent: ${agentUrl}`);
      
      const taskId = params.id || generateId();
      
      const response = await fetch(`${agentUrl}/tasks/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: taskId,
          sessionId: params.sessionId,
          message: params.message,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json() as Task;
    } catch (error) {
      logger.error(`Failed to send task:`, error);
      throw error;
    }
  }

  async getTask(agentUrl: string, taskId: string): Promise<Task> {
    try {
      logger.debug(`Getting task status: ${taskId}`);
      
      const response = await fetch(`${agentUrl}/tasks/${taskId}`, {
        method: 'GET',
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json() as Task;
    } catch (error) {
      logger.error(`Failed to get task:`, error);
      throw error;
    }
  }

  async cancelTask(agentUrl: string, taskId: string): Promise<Task> {
    try {
      logger.debug(`Cancelling task: ${taskId}`);
      
      const response = await fetch(`${agentUrl}/tasks/${taskId}/cancel`, {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json() as Task;
    } catch (error) {
      logger.error(`Failed to cancel task:`, error);
      throw error;
    }
  }

  async* resubscribeTask(agentUrl: string, taskId: string): AsyncGenerator<import('../types/a2a.js').TaskStatus, void, unknown> {
    try {
      logger.debug(`Resubscribing to task: ${taskId}`);
      
      const response = await fetch(`${agentUrl}/tasks/${taskId}/resubscribe`, {
        method: 'POST',
        headers: { 'Accept': 'text/event-stream' },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      if (!response.body) return;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value, { stream: true });
          const lines = text.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const status = JSON.parse(line.slice(6));
                yield status;
              } catch {
                // Ignore malformed JSON
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      logger.error(`Failed to resubscribe to task:`, error);
      throw error;
    }
  }
}

export class PaymentRequiredError extends Error {
  constructor(public paymentInfo: unknown) {
    super('Payment required to invoke this agent');
    this.name = 'PaymentRequiredError';
  }
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export default createA2AClient;
