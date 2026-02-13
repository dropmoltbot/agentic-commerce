/**
 * Type definitions for Agentic Commerce configuration
 */

export interface AppConfig {
  agent: AgentConfig;
  server: ServerConfig;
  llm: LLMConfig;
  payments: PaymentsConfig;
  identity: IdentityConfig;
  a2a: A2AConfig;
}

export interface AgentConfig {
  name: string;
  description: string;
  version: string;
  author: string;
  license: string;
  repository: string;
}

export interface ServerConfig {
  port: number;
  host: string;
  allowedOrigins: string[];
  rateLimits: {
    requestsPerMinute: number;
    paymentAttemptsPerMinute: number;
  };
}

export interface LLMConfig {
  provider: 'openai' | 'anthropic';
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  streaming: boolean;
}

export interface PaymentsConfig {
  enabled: boolean;
  protocol: 'x402';
  network: 'base-sepolia' | 'base' | 'ethereum' | 'sepolia';
  receivableAddress: string;
  defaultPrice: bigint;
  minimumPrice: bigint;
  maxDailyReceivable: bigint;
  maxPerPayment: bigint;
  requireConfirmation: boolean;
  storage: {
    type: 'sqlite' | 'postgres' | 'memory';
    connectionString?: string;
  };
}

export interface IdentityConfig {
  enabled: boolean;
  agentId: string;
  privateKey: string;
  registryAddress: string;
}

export interface A2AConfig {
  enabled: boolean;
  endpoint: string;
  maxTaskDuration: number;
  trustedAgents: string[];
}

export interface EntrypointConfig {
  id: string;
  path: string;
  method: string;
  streaming: boolean;
  pricing?: {
    enabled: boolean;
    amount: bigint;
  };
}
