/**
 * Type definitions for x402 payment handling
 */

import { z } from 'zod';

// x402 Payment Request Schema
export const PaymentRequestSchema = z.object({
  x402Version: z.number().default(1),
  path: z.string(),
  amount: z.string(), // Amount in atomic units (e.g., micro-USDC)
  token: z.enum(['USDC']),
  network: z.enum(['base-sepolia', 'base', 'ethereum', 'sepolia']),
  chainId: z.number().optional(),
  timestamp: z.number(),
  payer: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  recipient: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  nonce: z.string().optional(),
  expiresAt: z.number().optional(),
  signature: z.string().regex(/^0x[a-fA-F0-9]{130}$/).optional(),
});

export type PaymentRequest = z.infer<typeof PaymentRequestSchema>;

// Payment Response Schema
export const PaymentResponseSchema = z.object({
  success: z.boolean(),
  transactionHash: z.string().optional(),
  error: z.string().optional(),
  status: z.enum(['pending', 'confirmed', 'failed']),
  confirmation: z.object({
    blockNumber: z.number().optional(),
    blockHash: z.string().optional(),
    timestamp: z.number().optional(),
  }).optional(),
});

export type PaymentResponse = z.infer<typeof PaymentResponseSchema>;

// Payment Record Schema (for storage)
export const PaymentRecordSchema = z.object({
  id: z.string(),
  payer: z.string(),
  recipient: z.string(),
  amount: z.string(), // Stored as string to preserve precision
  token: z.enum(['USDC']),
  network: z.string(),
  status: z.enum(['pending', 'confirmed', 'failed']),
  request: PaymentRequestSchema,
  response: PaymentResponseSchema.optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  confirmedAt: z.date().optional(),
  entrypointId: z.string(),
  metadata: z.record(z.unknown()).optional(),
});

export type PaymentRecord = z.infer<typeof PaymentRecordSchema>;

// Payment Policy Schema
export const PaymentPolicySchema = z.object({
  enabled: z.boolean(),
  perPaymentMin: z.bigint().optional(),
  perPaymentMax: z.bigint().optional(),
  perDayMax: z.bigint().optional(),
  perHourMax: z.bigint().optional(),
  perSenderDayMax: z.bigint().optional(),
  perSenderHourMax: z.bigint().optional(),
  allowList: z.array(z.string()).optional(),
  blockList: z.array(z.string()).optional(),
});

export type PaymentPolicy = z.infer<typeof PaymentPolicySchema>;

// Payment Facilitator Interface
export interface PaymentFacilitator {
  validatePayment(payment: PaymentRequest): Promise<ValidationResult>;
  processPayment(payment: PaymentRequest): Promise<PaymentResponse>;
  verifyPayment(paymentId: string): Promise<PaymentResponse>;
  getPaymentStatus(paymentId: string): Promise<PaymentRecord | null>;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  code?: string;
  suggestedAmount?: bigint;
}

// USDC Contract Addresses by Network
export const USDC_CONTRACTS: Record<string, string> = {
  'base-sepolia': '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
  'base': '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  'ethereum': '0xA0b86a33E6441d1e5b47B71E6965D95D61D576F3',
  'sepolia': '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
};

// Network Chain IDs
export const NETWORK_CHAIN_IDS: Record<string, number> = {
  'base-sepolia': 84532,
  'base': 8453,
  'ethereum': 1,
  'sepolia': 11155111,
};
