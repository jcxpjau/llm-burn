import { SetMetadata, UseInterceptors, applyDecorators } from '@nestjs/common';
import { LLM_BURN_METADATA } from '../constants';
import { LLMBurnInterceptor } from '../llm-burn.interceptor';

export interface TrackLLMBurnOptions {
  /**
   * Model name used in this method (e.g. "gpt-4o", "claude-3-5-sonnet-20241022").
   * Falls back to the model reported in the response.
   */
  model?: string;

  /**
   * Provider hint ("openai" | "anthropic" | custom).
   * Auto-detected from model name when omitted.
   */
  provider?: string;

  /**
   * Per-method USD budget cap. BudgetGuard blocks calls once this is reached.
   */
  budget?: number;

  /**
   * Custom usage extractor for non-standard response shapes.
   * Return null if usage cannot be extracted.
   */
  extractUsage?: (result: unknown) => ExtractedUsage | null;
}

export interface ExtractedUsage {
  inputTokens: number;
  outputTokens: number;
  /** Override the model for this call */
  model?: string;
  /** Override the provider for this call */
  provider?: string;
}

/**
 * Marks a method for LLM cost tracking.
 *
 * The interceptor automatically extracts token usage from OpenAI and Anthropic
 * response shapes. Use `extractUsage` for custom SDKs or wrappers.
 *
 * @example
 * ```typescript
 * @TrackLLMBurn({ model: 'gpt-4o', budget: 5.00 })
 * async generateSummary(text: string) {
 *   return this.openai.chat.completions.create({ ... });
 * }
 * ```
 */
export function TrackLLMBurn(options: TrackLLMBurnOptions = {}): MethodDecorator {
  return applyDecorators(
    SetMetadata(LLM_BURN_METADATA, options),
    UseInterceptors(LLMBurnInterceptor),
  );
}
