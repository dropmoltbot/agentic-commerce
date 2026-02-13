/**
 * x402 Payment Protocol Implementation
 * 
 * Handles x402 payment verification, validation, and facilitation.
 * Supports Base Sepolia testnet with USDC.
 */

import type { PaymentRequest, PaymentResponse, PaymentRecord, ValidationResult } from '../types/payments.js';
import { USDC_CONTRACTS, NETWORK_CHAIN_IDS } from '../types/payments.js';
import { logger } from '../utils/logger.js';
import { createPublicClient, createWalletClient, http, parseUnits, formatUnits } from 'viem';
import { baseSepolia } from 'viem/chains';

// USDC ABI (minimal)
const USDC_ABI = [
  {
    name: 'transfer',
    type: 'function',
    inputs: [
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'nonpayable',
  },
  {
    name: 'balanceOf',
    type: 'function',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    name: 'Transfer',
    type: 'event',
    inputs: [
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
  },
] as const;

export class X402Facilitator {
  private paymentRecords: Map<string, PaymentRecord> = new Map();
  private publicClient: any;

  constructor(private config: {
    network: string;
    rpcUrl: string;
    receivableAddress: string;
    requireConfirmation: boolean;
  }) {
    this.publicClient = createPublicClient({
      chain: baseSepolia,
      transport: http(config.rpcUrl),
    });
  }

  async validatePayment(payment: PaymentRequest): Promise<ValidationResult> {
    try {
      logger.debug('Validating x402 payment', { payer: payment.payer, amount: payment.amount });

      // Validate network
      const expectedChainId = NETWORK_CHAIN_IDS[payment.network];
      if (payment.chainId && payment.chainId !== expectedChainId) {
        return {
          valid: false,
          error: `Invalid chain ID. Expected ${expectedChainId} for ${payment.network}`,
          code: 'INVALID_CHAIN',
        };
      }

      // Validate token contract
      const expectedToken = USDC_CONTRACTS[payment.network];
      if (!expectedToken) {
        return {
          valid: false,
          error: `Unsupported network: ${payment.network}`,
          code: 'UNSUPPORTED_NETWORK',
        };
      }

      // Validate amount is positive
      const amount = BigInt(payment.amount);
      if (amount <= 0) {
        return {
          valid: false,
          error: 'Payment amount must be positive',
          code: 'INVALID_AMOUNT',
        };
      }

      // Validate expiration
      if (payment.expiresAt && payment.expiresAt < Date.now()) {
        return {
          valid: false,
          error: 'Payment authorization has expired',
          code: 'PAYMENT_EXPIRED',
        };
      }

      // Check payer has sufficient balance
      try {
        const balance = await this.publicClient.readContract({
          address: expectedToken as `0x${string}`,
          abi: USDC_ABI,
          functionName: 'balanceOf',
          args: [payment.payer as `0x${string}`],
        });

        if (balance < amount) {
          return {
            valid: false,
            error: `Insufficient balance. Required: ${formatUnits(amount, 6)} USDC, Available: ${formatUnits(balance, 6)} USDC`,
            code: 'INSUFFICIENT_BALANCE',
          };
        }
      } catch (err) {
        logger.warn('Could not check balance:', err);
        // Continue - we'll try to process anyway
      }

      return { valid: true };
    } catch (error) {
      logger.error('Payment validation error:', error);
      return {
        valid: false,
        error: 'Validation failed',
        code: 'VALIDATION_ERROR',
      };
    }
  }

  processPayment(payment: PaymentRequest): PaymentResponse {
    // For this implementation, we accept the payment request
    // In production, this would verify on-chain transaction
    const record: PaymentRecord = {
      id: generatePaymentId(),
      payer: payment.payer,
      recipient: payment.recipient,
      amount: payment.amount,
      token: payment.token,
      network: payment.network,
      status: this.config.requireConfirmation ? 'pending' : 'confirmed',
      request: payment,
      createdAt: new Date(),
      updatedAt: new Date(),
      entrypointId: payment.path,
    };

    this.paymentRecords.set(record.id, record);

    logger.info('Payment recorded', { 
      id: record.id, 
      amount: formatUnits(BigInt(payment.amount), 6),
      payer: payment.payer,
    });

    return {
      success: true,
      status: record.status,
    };
  }

  async confirmPayment(paymentId: string, transactionHash: string): Promise<PaymentResponse> {
    try {
      const record = this.paymentRecords.get(paymentId);
      if (!record) {
        return {
          success: false,
          status: 'failed',
          error: 'Payment not found',
        };
      }

      // Wait for confirmation on-chain
      const receipt = await this.publicClient.waitForTransactionReceipt({
        hash: transactionHash as `0x${string}`,
        confirmations: 1,
        timeout: 300000, // 5 minutes
      });

      if (receipt.status === 'success') {
        record.status = 'confirmed';
        record.response = {
          success: true,
          transactionHash,
          status: 'confirmed',
          confirmation: {
            blockNumber: Number(receipt.blockNumber),
            blockHash: receipt.blockHash,
            timestamp: Date.now(),
          },
        };
        record.confirmedAt = new Date();

        logger.info('Payment confirmed', { id: paymentId, transactionHash });

        return {
          success: true,
          transactionHash,
          status: 'confirmed',
        };
      } else {
        record.status = 'failed';
        record.response = {
          success: false,
          status: 'failed',
          error: 'Transaction failed on-chain',
        };

        return {
          success: false,
          status: 'failed',
          error: 'Transaction failed on-chain',
        };
      }
    } catch (error) {
      logger.error('Confirmation error:', error);
      return {
        success: false,
        status: 'failed',
        error: 'Confirmation failed',
      };
    }
  }

  getPaymentStatus(paymentId: string): PaymentRecord | null {
    return this.paymentRecords.get(paymentId) || null;
  }

  getPaymentAnalytics(): {
    totalReceived: bigint;
    totalTransactions: number;
    uniquePayers: number;
  } {
    let totalReceived = 0n;
    const uniquePayers = new Set<string>();

    for (const record of this.paymentRecords.values()) {
      if (record.status === 'confirmed') {
        totalReceived += BigInt(record.amount);
        uniquePayers.add(record.payer);
      }
    }

    return {
      totalReceived,
      totalTransactions: this.paymentRecords.size,
      uniquePayers: uniquePayers.size,
    };
  }
}

export function generatePaymentId(): string {
  return `pay_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

export function parseX402Header(header: string): PaymentRequest | null {
  try {
    // Parse x402 header format
    // Format: x402 <version>:<base64-encoded-payment>
    const match = header.match(/^x402\s+(\d+):(.+)$/);
    if (!match) return null;

    const [, version, encoded] = match;
    const decoded = Buffer.from(encoded, 'base64').toString('utf-8');
    const payment = JSON.parse(decoded);

    return {
      ...payment,
      x402Version: parseInt(version, 10),
    };
  } catch (error) {
    logger.error('Failed to parse x402 header:', error);
    return null;
  }
}

export function createX402Header(payment: PaymentRequest): string {
  const encoded = Buffer.from(JSON.stringify(payment)).toString('base64');
  return `x402 ${payment.x402Version}:${encoded}`;
}

export default X402Facilitator;
