#!/usr/bin/env bun
/**
 * Agentic Commerce Merchant Agent
 * 
 * A production-ready merchant agent built with the Lucid Agents SDK.
 * Features: x402 payments, LLM services, onchain identity (ERC-8004), 
 * A2A protocol support, and streaming SSE responses.
 * 
 * Network: Base Sepolia (testnet)
 * Protocol: x402 payments
 * Adapter: Hono HTTP
 */

import { createMerchantAgent } from './agent.js';
import { loadConfig } from './config.js';
import { logger } from './utils/logger.js';

async function main() {
  try {
    // Load configuration from environment and config files
    const config = await loadConfig();
    
    logger.info('🚀 Starting Agentic Commerce Merchant Agent...');
    logger.info(`   Name: ${config.agent.name}`);
    logger.info(`   Version: ${config.agent.version}`);
    logger.info(`   Network: ${config.payments.network}`);
    logger.info(`   Port: ${config.server.port}`);

    // Create and start the merchant agent
    const agent = await createMerchantAgent(config);
    
    await agent.start();
    
    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`\n${signal} received. Shutting down gracefully...`);
      await agent.stop();
      process.exit(0);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGUSR2', () => shutdown('SIGUSR2')); // Nodemon restart
    
  } catch (error) {
    logger.error('Failed to start agent:', error);
    process.exit(1);
  }
}

main();
