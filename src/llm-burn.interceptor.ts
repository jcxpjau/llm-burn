import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { LLM_BURN_METADATA } from './constants';
import { ExtractedUsage, TrackLLMBurnOptions } from './decorators/track-llm-burn.decorator';
import { LLMBurnService } from './llm-burn.service';

@Injectable()
export class LLMBurnInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LLMBurnInterceptor.name);

  constructor(
    private readonly llmBurnService: LLMBurnService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const options = this.reflector.get<TrackLLMBurnOptions>(
      LLM_BURN_METADATA,
      context.getHandler(),
    );

    if (!options) {
      return next.handle();
    }

    const methodName = context.getHandler().name;

    return next.handle().pipe(
      tap({
        next: (result) => {
          try {
            const usage = this.extractUsage(result, options);
            if (usage) {
              const provider = usage.provider ?? options.provider ?? this.detectProvider(usage.model ?? options.model ?? '');
              const model = usage.model ?? options.model ?? 'unknown';
              this.llmBurnService.record(methodName, model, provider, usage.inputTokens, usage.outputTokens);
            } else {
              this.logger.warn(
                `[LLMBurn] Could not extract usage from response of "${methodName}". ` +
                  'Provide extractUsage option or ensure the response contains usage data.',
              );
            }
          } catch (err) {
            this.logger.error(`[LLMBurn] Failed to record usage for "${methodName}": ${(err as Error).message}`);
          }
        },
      }),
    );
  }

  // ─── Usage extraction ──────────────────────────────────────────────────────

  private extractUsage(result: unknown, options: TrackLLMBurnOptions): ExtractedUsage | null {
    // 1. Custom extractor — highest priority
    if (options.extractUsage) {
      return options.extractUsage(result);
    }

    if (result == null || typeof result !== 'object') return null;
    const res = result as Record<string, unknown>;

    // 2. OpenAI SDK format
    //    { usage: { prompt_tokens, completion_tokens }, model }
    const usage = res['usage'];
    if (usage && typeof usage === 'object') {
      const u = usage as Record<string, unknown>;

      if (typeof u['prompt_tokens'] === 'number' && typeof u['completion_tokens'] === 'number') {
        return {
          inputTokens: u['prompt_tokens'] as number,
          outputTokens: u['completion_tokens'] as number,
          model: typeof res['model'] === 'string' ? res['model'] : options.model,
        };
      }

      // 3. Anthropic SDK format
      //    { usage: { input_tokens, output_tokens }, model }
      if (typeof u['input_tokens'] === 'number' && typeof u['output_tokens'] === 'number') {
        return {
          inputTokens: u['input_tokens'] as number,
          outputTokens: u['output_tokens'] as number,
          model: typeof res['model'] === 'string' ? res['model'] : options.model,
        };
      }
    }

    // 4. Flat format (some wrappers): { inputTokens, outputTokens }
    if (typeof res['inputTokens'] === 'number' && typeof res['outputTokens'] === 'number') {
      return {
        inputTokens: res['inputTokens'] as number,
        outputTokens: res['outputTokens'] as number,
        model: typeof res['model'] === 'string' ? res['model'] : options.model,
      };
    }

    // 5. LangChain-like: { llmOutput: { tokenUsage: { promptTokens, completionTokens } } }
    const llmOutput = res['llmOutput'];
    if (llmOutput && typeof llmOutput === 'object') {
      const tokenUsage = (llmOutput as Record<string, unknown>)['tokenUsage'];
      if (tokenUsage && typeof tokenUsage === 'object') {
        const tu = tokenUsage as Record<string, unknown>;
        if (typeof tu['promptTokens'] === 'number' && typeof tu['completionTokens'] === 'number') {
          return {
            inputTokens: tu['promptTokens'] as number,
            outputTokens: tu['completionTokens'] as number,
            model: options.model,
          };
        }
      }
    }

    // 6. Google Gemini SDK: { usageMetadata: { promptTokenCount, candidatesTokenCount } }
    const usageMetadata = res['usageMetadata'];
    if (usageMetadata && typeof usageMetadata === 'object') {
      const um = usageMetadata as Record<string, unknown>;
      if (typeof um['promptTokenCount'] === 'number' && typeof um['candidatesTokenCount'] === 'number') {
        return {
          inputTokens: um['promptTokenCount'] as number,
          outputTokens: um['candidatesTokenCount'] as number,
          model: typeof res['modelVersion'] === 'string' ? res['modelVersion'] : options.model,
          provider: 'google',
        };
      }
    }

    // 7. Cohere SDK: { meta: { tokens: { input_tokens, output_tokens } } }
    const meta = res['meta'];
    if (meta && typeof meta === 'object') {
      const tokens = (meta as Record<string, unknown>)['tokens'];
      if (tokens && typeof tokens === 'object') {
        const t = tokens as Record<string, unknown>;
        if (typeof t['input_tokens'] === 'number' && typeof t['output_tokens'] === 'number') {
          return {
            inputTokens: t['input_tokens'] as number,
            outputTokens: t['output_tokens'] as number,
            model: options.model,
            provider: 'cohere',
          };
        }
      }
    }

    return null;
  }

  private detectProvider(model: string): string {
    if (model.startsWith('gpt-') || model.startsWith('o1') || model.startsWith('o3') || model.startsWith('text-')) {
      return 'openai';
    }
    if (model.startsWith('claude-')) {
      return 'anthropic';
    }
    if (model.startsWith('gemini-')) {
      return 'google';
    }
    if (model.startsWith('command-') || model.startsWith('c4ai-')) {
      return 'cohere';
    }
    if (model.startsWith('mistral-') || model.startsWith('codestral-') || model.startsWith('open-mistral') || model.startsWith('open-mixtral')) {
      return 'mistral';
    }
    return 'unknown';
  }
}
