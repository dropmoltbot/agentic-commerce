/**
 * LLM Client Service
 * 
 * Provides streaming and non-streaming interactions with LLM providers.
 * Supports OpenAI and Anthropic Claude.
 */

import OpenAI from 'openai';
import type { LLMConfig } from '../types/config.js';
import { logger } from '../utils/logger.js';

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface LLMClient {
  complete(messages: LLMMessage[]): Promise<LLMResponse>;
  stream(messages: LLMMessage[]): AsyncGenerator<string, void, unknown>;
}

export function createLLMClient(config: LLMConfig): LLMClient {
  switch (config.provider) {
    case 'openai':
      return createOpenAIClient(config);
    case 'anthropic':
      return createAnthropicClient(config);
    default:
      throw new Error(`Unsupported LLM provider: ${config.provider}`);
  }
}

function createOpenAIClient(config: LLMConfig): LLMClient {
  const client = new OpenAI({
    apiKey: config.apiKey,
  });

  return {
    async complete(messages: LLMMessage[]): Promise<LLMResponse> {
      try {
        logger.debug('OpenAI complete request', { model: config.model, messages: messages.length });
        
        const response = await client.chat.completions.create({
          model: config.model,
          messages,
          temperature: config.temperature,
          max_tokens: config.maxTokens,
        });

        return {
          content: response.choices[0]?.message?.content || '',
          usage: response.usage ? {
            promptTokens: response.usage.prompt_tokens,
            completionTokens: response.usage.completion_tokens,
            totalTokens: response.usage.total_tokens,
          } : undefined,
        };
      } catch (error) {
        logger.error('OpenAI complete error:', error);
        throw error;
      }
    },

    async* stream(messages: LLMMessage[]): AsyncGenerator<string, void, unknown> {
      try {
        logger.debug('OpenAI stream request', { model: config.model, messages: messages.length });
        
        const stream = await client.chat.completions.create({
          model: config.model,
          messages,
          temperature: config.temperature,
          max_tokens: config.maxTokens,
          stream: true,
        });

        for await (const chunk of stream) {
          const content = chunk.choices[0]?.delta?.content;
          if (content) {
            yield content;
          }
        }
      } catch (error) {
        logger.error('OpenAI stream error:', error);
        throw error;
      }
    },
  };
}

function createAnthropicClient(config: LLMConfig): LLMClient {
  // Placeholder for Anthropic implementation
  // In production, use @anthropic-ai/sdk
  logger.info('Using Anthropic client (placeholder implementation)');
  
  return {
    async complete(messages: LLMMessage[]): Promise<LLMResponse> {
      // Placeholder - would use actual Anthropic SDK
      logger.debug('Anthropic complete request', { model: config.model });
      
      return {
        content: 'Anthropic completion not yet implemented. Please use OpenAI provider.',
      };
    },

    async* stream(messages: LLMMessage[]): AsyncGenerator<string, void, unknown> {
      logger.debug('Anthropic stream request', { model: config.model });
      yield 'Anthropic streaming not yet implemented. Please use OpenAI provider.';
    },
  };
}

export default createLLMClient;
