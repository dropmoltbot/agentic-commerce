import { Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import { compress } from 'hono/compress';
import { logger } from '../utils/logger';
import { verifyPayment } from '../middleware/payment';
import { queryLLM } from '../services/llm';

const app = new Hono();

// Apply middleware
app.use(cors());
app.use(compress());

app.get('/chat', verifyPayment, async (c: Context) => {
  try {
    const { prompt } = c.req.query();

    if (!prompt) {
      return c.json({ error: 'prompt required' }, 400);
    }

    const paymentId = c.get('paymentId') as string;

    // SSE response
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        // Send starting message
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'start', paymentId })}\n\n`));

        try {
          const response = await queryLLM(prompt, true); // streaming

          for await (const chunk of response) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'content', content: chunk })}\n\n`));
          }

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done', paymentId })}\n\n`));
        } catch (error) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', error: (error as Error).message })}\n\n`));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    logger.error('Chat endpoint error', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export { app as chat };