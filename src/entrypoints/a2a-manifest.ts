import { Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from '../utils/logger';
import { agentConfig } from '../config';

const app = new Hono();

app.use(cors());

app.get('/.well-known/agent.json', async (c: Context) => {
  try {
    return c.json({
      '@context': ['https://www.w3.org/ns/aido/'],
      '@type': 'Agent',
      id: agentConfig.agentId,
      name: agentConfig.name,
      description: agentConfig.description,
      url: agentConfig.url,
      version: `${agentConfig.version}.${agentConfig.commit || '0'}`,
      capabilities: agentConfig.capabilities,
      supportedStandards: ['ERC-8001', 'ERC-8004', 'ERC-875'],
      endpoint: 'https://your-domain.com',
    });
  } catch (error) {
    logger.error('A2A manifest error', error);
    return c.json({ error: 'Failed to generate manifest' }, 500);
  }
});

export { app as a2aManifest };