import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { LLM_BURN_OPTIONS } from './constants';
import { LLMBurnModuleOptions, ModelPricing } from './interfaces/llm-burn-module-options.interface';
import { BudgetStatus, LLMCallRecord, LLMStats, MethodStats, ModelStats } from './interfaces/llm-usage.interface';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const builtInPrices: Record<string, Record<string, ModelPricing>> = require('./prices.json');

@Injectable()
export class LLMBurnService {
  private readonly logger = new Logger(LLMBurnService.name);
  private readonly records: LLMCallRecord[] = [];
  private readonly prices: Record<string, ModelPricing>;

  constructor(
    @Optional() @Inject(LLM_BURN_OPTIONS)
    private readonly options: LLMBurnModuleOptions = {},
  ) {
    // Flatten built-in prices into a single map keyed by model name
    const flat: Record<string, ModelPricing> = {};
    for (const providerModels of Object.values(builtInPrices)) {
      if (typeof providerModels === 'object' && !Array.isArray(providerModels)) {
        for (const [model, pricing] of Object.entries(providerModels)) {
          if (typeof pricing === 'object' && 'inputPricePerMillion' in pricing) {
            flat[model] = pricing as ModelPricing;
          }
        }
      }
    }

    // Load external prices file if provided
    const externalPrices = this.loadExternalPrices(options.pricesPath);

    // Priority: customPrices > pricesPath > built-in
    this.prices = { ...flat, ...externalPrices, ...(options.customPrices ?? {}) };
  }

  private loadExternalPrices(pricesPath?: string): Record<string, ModelPricing> {
    if (!pricesPath) return {};

    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const raw: Record<string, unknown> = require(require('path').resolve(pricesPath));
      const result: Record<string, ModelPricing> = {};

      for (const [key, value] of Object.entries(raw)) {
        if (typeof value !== 'object' || value === null) continue;

        if ('inputPricePerMillion' in value) {
          // Flat format: { "gpt-4o": { inputPricePerMillion, outputPricePerMillion } }
          result[key] = value as ModelPricing;
        } else {
          // Nested format: { "openai": { "gpt-4o": { inputPricePerMillion, outputPricePerMillion } } }
          for (const [model, pricing] of Object.entries(value as object)) {
            if (typeof pricing === 'object' && pricing !== null && 'inputPricePerMillion' in pricing) {
              result[model] = pricing as ModelPricing;
            }
          }
        }
      }

      this.logger.log(`[LLMBurn] Loaded external prices from "${pricesPath}" (${Object.keys(result).length} models).`);
      return result;
    } catch (err) {
      this.logger.error(`[LLMBurn] Failed to load prices from "${pricesPath}": ${(err as Error).message}`);
      return {};
    }
  }

  // ─── Cost calculation ───────────────────────────────────────────────────────

  /**
   * Calculate USD cost for a given number of tokens.
   * Returns 0 and logs a warning when the model is unknown.
   */
  calculateCost(
    model: string,
    inputTokens: number,
    outputTokens: number,
    useCachedInput = false,
  ): number {
    const pricing = this.getPricing(model);
    if (!pricing) {
      this.logger.warn(`Unknown model "${model}" — cost recorded as $0. Add it via customPrices.`);
      return 0;
    }

    const inputRate = useCachedInput && pricing.cachedInputPricePerMillion != null
      ? pricing.cachedInputPricePerMillion
      : pricing.inputPricePerMillion;

    return (inputTokens * inputRate + outputTokens * pricing.outputPricePerMillion) / 1_000_000;
  }

  getPricing(model: string): ModelPricing | undefined {
    // Exact match first, then prefix match (e.g. "gpt-4o" matches "gpt-4o-2024-11-20")
    if (this.prices[model]) return this.prices[model];
    const prefixMatch = Object.keys(this.prices).find((key) => model.startsWith(key));
    return prefixMatch ? this.prices[prefixMatch] : undefined;
  }

  // ─── Recording ──────────────────────────────────────────────────────────────

  record(
    method: string,
    model: string,
    provider: string,
    inputTokens: number,
    outputTokens: number,
  ): LLMCallRecord {
    const cost = this.calculateCost(model, inputTokens, outputTokens);
    const record: LLMCallRecord = {
      method,
      model,
      provider,
      inputTokens,
      outputTokens,
      cost,
      timestamp: new Date(),
    };

    this.records.push(record);

    if (this.options.enableLogging) {
      this.logger.log(
        `[${method}] model=${model} in=${inputTokens} out=${outputTokens} cost=$${cost.toFixed(6)}`,
      );
    }

    return record;
  }

  // ─── Stats ──────────────────────────────────────────────────────────────────

  getStats(): LLMStats {
    const byMethod: Record<string, MethodStats> = {};
    const byModel: Record<string, ModelStats> = {};

    let totalCost = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    for (const r of this.records) {
      totalCost += r.cost;
      totalInputTokens += r.inputTokens;
      totalOutputTokens += r.outputTokens;

      // by method
      if (!byMethod[r.method]) {
        byMethod[r.method] = { totalCost: 0, totalCalls: 0, totalInputTokens: 0, totalOutputTokens: 0 };
      }
      byMethod[r.method].totalCost += r.cost;
      byMethod[r.method].totalCalls++;
      byMethod[r.method].totalInputTokens += r.inputTokens;
      byMethod[r.method].totalOutputTokens += r.outputTokens;
      byMethod[r.method].lastCalledAt = r.timestamp;

      // by model
      if (!byModel[r.model]) {
        byModel[r.model] = { totalCost: 0, totalCalls: 0, totalInputTokens: 0, totalOutputTokens: 0 };
      }
      byModel[r.model].totalCost += r.cost;
      byModel[r.model].totalCalls++;
      byModel[r.model].totalInputTokens += r.inputTokens;
      byModel[r.model].totalOutputTokens += r.outputTokens;
    }

    return {
      totalCost,
      totalInputTokens,
      totalOutputTokens,
      totalCalls: this.records.length,
      byMethod,
      byModel,
      records: [...this.records],
    };
  }

  getTotalCost(): number {
    return this.records.reduce((sum, r) => sum + r.cost, 0);
  }

  getMethodCost(method: string): number {
    return this.records
      .filter((r) => r.method === method)
      .reduce((sum, r) => sum + r.cost, 0);
  }

  getBudgetStatus(): BudgetStatus {
    const totalCost = this.getTotalCost();
    const globalBudget = this.options.globalBudget;

    if (globalBudget == null) {
      return { totalCost, isExceeded: false };
    }

    return {
      globalBudget,
      totalCost,
      remaining: Math.max(0, globalBudget - totalCost),
      isExceeded: totalCost >= globalBudget,
      percentUsed: (totalCost / globalBudget) * 100,
    };
  }

  getGlobalBudget(): number | undefined {
    return this.options.globalBudget;
  }

  /** Reset all recorded usage. Useful for testing or periodic resets. */
  reset(): void {
    this.records.length = 0;
  }

  /** List all known model names from prices.json + customPrices. */
  listKnownModels(): string[] {
    return Object.keys(this.prices);
  }
}
