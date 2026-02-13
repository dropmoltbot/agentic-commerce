/**
 * Configuration Loader
 * 
 * Loads and validates configuration from environment variables and config files.
 */

import { readFile } from 'fs/promises';
import { AppConfig } from './types/config.js';
import { logger } from './utils/logger.js';

export async function loadConfig(): Promise<AppConfig> {
  // Load agent.config.json
  let agentConfig: any = {};
  try {
    const configData = await readFile('./agent.config.json', 'utf-8');
    agentConfig = JSON.parse(configData);
  } catch (error) {
    logger.warn('Could not load agent.config.json, using defaults');
  }

  // Load payments.config.json
  let paymentsConfig: any = {};
  try {
    const paymentsData = await readFile('./payments.config.json', 'utf-8');
    paymentsConfig = JSON.parse(paymentsData);
  } catch (error) {
    logger.warn('Could not load payments.config.json, using defaults');
  }

  // Environment variables take precedence
  const config: AppConfig = {
    agent: {
      name: process.env.AGENT_NAME || agentConfig.name || 'Agentic Commerce Merchant',
      description: process.env.AGENT_DESCRIPTION || agentConfig.description || 'AI-powered merchant agent',
      version: process.env.AGENT_VERSION || agentConfig.version || '1.0.0',
      author: agentConfig.author || 'Lucid Agents Team',
      license: agentConfig.license || 'MIT',
      repository: agentConfig.repository || '',
    },
    server: {
      port: parseInt(process.env.PORT || '3000', 10),
      host: process.env.HOST || 'localhost',
      allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
      rateLimits: {
        requestsPerMinute: parseInt(process.env.RATE_LIMIT_REQUESTS_PER_MINUTE || '60', 10),
        paymentAttemptsPerMinute: parseInt(process.env.RATE_LIMIT_PAYMENT_ATTEMPTS_PER_MINUTE || '10', 10),
      },
    },
    llm: {
      provider: (process.env.LLM_PROVIDER as 'openai' | 'anthropic') || 'openai',
      apiKey: process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY || '',
      model: process.env.OPENAI_MODEL || process.env.ANTHROPIC_MODEL || 'gpt-4o-mini',
      temperature: parseFloat(process.env.LLM_TEMPERATURE || '0.7'),
      maxTokens: parseInt(process.env.LLM_MAX_TOKENS || '2048', 10),
      streaming: (process.env.LLM_STREAMING || 'true') === 'true',
    },
    payments: {
      enabled: (process.env.ENABLE_PAYMENTS || 'true') === 'true',
      protocol: 'x402',
      network: (process.env.NETWORK || 'base-sepolia') as AppConfig['payments']['network'],
      receivableAddress: process.env.PAYMENTS_RECEIVABLE_ADDRESS || '0x0000000000000000000000000000000000000000',
      defaultPrice: BigInt(process.env.DEFAULT_PRICE || '1000'),
      minimumPrice: BigInt(process.env.MINIMUM_PRICE || '100'),
      maxDailyReceivable: BigInt(process.env.MAX_DAILY_RECEIVABLE || '10000000'),
      maxPerPayment: BigInt(process.env.MAX_PER_PAYMENT || '100000'),
      requireConfirmation: (process.env.REQUIRE_ONCHAIN_CONFIRMATION || 'true') === 'true',
      storage: {
        type: (process.env.PAYMENT_STORAGE || 'sqlite') as 'sqlite' | 'postgres' | 'memory',
        connectionString: process.env.DATABASE_URL,
      },
    },
    identity: {
      enabled: (process.env.ENABLE_IDENTITY || 'true') === 'true',
      agentId: process.env.AGENT_ID || 'agentic-merchant-001',
      privateKey: process.env.IDENTITY_PRIVATE_KEY || '',
      registryAddress: process.env.IDENTITY_REGISTRY_ADDRESS || '',
    },
    a2a: {
      enabled: (process.env.A2A_ENABLED || 'true') === 'true',
      endpoint: process.env.A2A_ENDPOINT || '/.well-known/agent.json',
      maxTaskDuration: parseInt(process.env.MAX_A2A_TASK_DURATION || '30000', 10),
      trustedAgents: (process.env.TRUSTED_AGENTS || '').split(',').filter(Boolean),
    },
  };

  // Validate required configuration
  validateConfig(config);

  return config;
}

function validateConfig(config: AppConfig): void {
  const errors: string[] = [];

  if (!config.llm.apiKey) {
    errors.push('Missing LLM API key (set OPENAI_API_KEY or ANTHROPIC_API_KEY)');
  }

  if (config.payments.enabled && !config.payments.receivableAddress?.startsWith('0x')) {
    errors.push('Invalid PAYMENTS_RECEIVABLE_ADDRESS (must be a valid Ethereum address)');
  }

  if (config.identity.enabled && !config.identity.privateKey) {
    logger.warn('Identity enabled but no private key provided. Identity registration will be disabled.');
  }

  if (errors.length > 0) {
    logger.error('Configuration errors:');
    errors.forEach(e => logger.error(`  - ${e}`));
    throw new Error('Invalid configuration. Please check your .env file.');
  }
}

export default loadConfig;
