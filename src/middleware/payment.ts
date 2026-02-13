import { Context, Next } from 'hono';
import { logger } from '../utils/logger';
import { verifyPayment } from '../services/x402';

export const verifyPayment = async (c: Context, next: Next) => {
  try {
    const authHeader = c.req.header('Authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.warn('Payment verification failed: missing auth');
      return c.json({ error: 'authorization required' }, 403);
    }

    const token = authHeader.substring(7);

    const payment = await verifyPayment(token);

    if (!payment) {
      logger.warn('Payment verification failed: invalid token');
      return c.json({ error: 'invalid payment token' }, 403);
    }

    // Set payment info for downstream handlers
    c.set('paymentId', payment.id);
    c.set('sender', payment.sender);

    logger.info('Payment verified', { paymentId: payment.id });

    await next();
  } catch (error) {
    logger.error('Payment verification error', error);
    return c.json({ error: 'Payment verification failed' }, 500);
  }
};