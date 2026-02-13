/**
 * Merchant Agent Factory
 * 
 * Creates a fully-configured merchant agent with all extensions:
 * - HTTP protocol support
 * - x402 payment receiving
 * - ERC-8004 onchain identity
 * - A2A agent-to-agent protocol
 * - Hono HTTP adapter
 * - LLM-powered services
 */

import { z } from 'zod';
import type { AppConfig } from './types/config.js';
import { logger } from './utils/logger.js';
import { createLLMClient } from './services/llm.js';
import { setupEntrypoints } from './entrypoints/index.js';

// Import A2A client for inter-agent communication
import { createA2AClient } from './services/a2a-client.js';

export interface MerchantAgent {
  start(): Promise<void>;
  stop(): Promise<void>;
  getInfo(): object;
}

export async function createMerchantAgent(config: AppConfig): Promise<MerchantAgent> {
  const llmClient = createLLMClient(config.llm);
  const a2aClient = createA2AClient();

  // Setup HTTP server with Hono
  const { Hono } = await import('hono');
  const { cors } = await import('hono/cors');
  const { logger: honoLogger } = await import('hono/logger');
  
  const app = new Hono();
  
  // Middleware
  app.use('*', cors({
    origin: config.server.allowedOrigins,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Payment-Token'],
    credentials: true,
  }));
  
  app.use('*', honoLogger());
  
  // Request context with dependencies
  app.use('*', async (c, next) => {
    c.set('config', config);
    c.set('llm', llmClient);
    c.set('a2a', a2aClient);
    await next();
  });
  
  // Setup all entrypoints
  await setupEntrypoints(app, config, llmClient);
  
  // Health check endpoint
  app.get('/health', (c) => c.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    agent: {
      name: config.agent.name,
      version: config.agent.version,
      payments: config.payments.enabled,
      a2a: config.a2a.enabled,
    }
  }));
  
  // Global error handler
  app.onError((err, c) => {
    logger.error('Request error:', err);
    return c.json({
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'development' ? err.message : undefined,
    }, 500);
  });

  let server: any;

  return {
    async start() {
      return new Promise((resolve) => {
        server = Bun.serve({
          port: config.server.port,
          hostname: config.server.host,
          fetch: app.fetch,
        });
        
        logger.info(`\n✅ Agentic Commerce Merchant is running!`);
        logger.info(`   ${config.agent.name} v${config.agent.version}`);
        logger.info(`\n📡 Endpoints:`);
        logger.info(`   Agent Manifest: http://${config.server.host}:${config.server.port}/.well-known/agent.json`);
        logger.info(`   Health Check:   http://${config.server.host}:${config.server.port}/health`);
        logger.info(`   Chat (SSE):     http://${config.server.host}:${config.server.port}/chat`);
        logger.info(`   Assistant:      http://${config.server.host}:${config.server.port}/assistant`);
        logger.info(`   Identity:       http://${config.server.host}:${config.server.port}/identity`);
        logger.info(`   Payment Status: http://${config.server.host}:${config.server.port}/payments/status`);
        logger.info(`\n🌐 Network: ${config.payments.network}`);
        logger.info(`💳 Receiving Address: ${config.payments.receivableAddress}`);
        logger.info(`\nPress Ctrl+C to stop\n`);
        
        resolve();
      });
    },
    
    async stop() {
      if (server) {
        server.stop();
        logger.info('Server stopped');
      }
    },
    
    getInfo() {
      return {
        name: config.agent.name,
        version: config.agent.version,
        description: config.agent.description,
        endpoints: [
          '/.well-known/agent.json',
          '/health',
          '/chat',
          '/assistant',
          '/identity',
          '/payments/status',
        ],
        capabilities: {
          payments: config.payments.enabled,
          a2a: config.a2a.enabled,
          identity: config.identity.enabled,
          streaming: true,
        },
      };
    },
  };
}
