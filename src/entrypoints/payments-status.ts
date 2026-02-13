import { Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from '../utils/logger';
import { getPaymentStatus } from '../services/x402';

const app = new Hono();

app.use(cors());

app.get('/payments/status', async (c: Context) => {
  try {
    // Get all payment stats
    const statuses = await getPaymentStatus();

    // Calculate totals
    const stats = {
      totalPayments: Object.values(statuses).reduce((sum, s) => sum + s.count, 0),
      totalVolume: Object.values(statuses).reduce((sum: number, s) => sum + s.volume, 0),
      volumeUSD: stats.totalVolume * 200, // Mock USD rate
      byType: Object.entries(statuses).map(([type, data]) => ({
        type,
        count: data.count,
        volume: data.volume,
      })),
    };

    return c.json({
      type: 'analytics',
      stats,
      paymentHistory: statuses,
    });
  } catch (error) {
    logger.error('Payments status error', error);
    return c.json({
      type: 'error',
      error: (error as Error).message,
    }, 500);
  }
});

export { app as paymentsStatus };