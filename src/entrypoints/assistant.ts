import { Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import { compress } from 'hono/compress';
import { logger } from '../utils/logger';
import { verifyPayment } from '../middleware/payment';
import { queryLLM } from '../services/llm';

const app = new Hono();

app.use(cors());
app.use(compress());

app.post('/assistant', verifyPayment, async (c: Context) => {
  try {
    const body = await c.req.json<{ prompt: string }>();

    if (!body.prompt) {
      return c.json({ error: 'prompt required' }, 400);
    }

    const paymentId = c.get('paymentId') as string;

    // Non-streaming response
    let fullResponse = '';

    try {
      const response = await queryLLM(body.prompt, false);
      for await (const chunk of response) {
        fullResponse += chunk;
      }

      return c.json({
        type: 'response',
        paymentId,
        content: fullResponse,
      });
    } catch (error) {
      logger.error('Assistant error', error);
      return c.json({
        type: 'error',
        paymentId,
        error: (error as Error).message,
      }, 500);
    }
  } catch (error) {
    logger.error('Assistant endpoint error', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export { app as assistant };