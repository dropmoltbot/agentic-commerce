import { Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from '../utils/logger';
import { agentConfig } from '../config';
import { registerIdentity } from '../services/x402';

const app = new Hono();

app.use(cors());

app.get('/identity', async (c: Context) => {
  try {
    // Check if already registered
    const identity = await registerIdentity();

    // Return ERC-8004 identity
    return c.json({
      type: 'identity',
      did: identity.did,
      registry: identity.registry,
      supportedStandards: ['ERC-8001', 'ERC-8004'],
      address: identity.address,
      status: 'registered',
    });
  } catch (error) {
    logger.error('Identity endpoint error', error);
    return c.json({
      type: 'error',
      error: (error as Error).message,
    }, 500);
  }
});

export { app as identity };