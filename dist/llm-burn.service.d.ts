import { LLMBurnModuleOptions, ModelPricing } from './interfaces/llm-burn-module-options.interface';
import { BudgetStatus, LLMCallRecord, LLMStats } from './interfaces/llm-usage.interface';
export declare class LLMBurnService {
    private readonly options;
    private readonly logger;
    private readonly records;
    private readonly prices;
    constructor(options?: LLMBurnModuleOptions);
    private loadExternalPrices;
    calculateCost(model: string, inputTokens: number, outputTokens: number, useCachedInput?: boolean): number;
    getPricing(model: string): ModelPricing | undefined;
    record(method: string, model: string, provider: string, inputTokens: number, outputTokens: number): LLMCallRecord;
    getStats(): LLMStats;
    getTotalCost(): number;
    getMethodCost(method: string): number;
    getBudgetStatus(): BudgetStatus;
    getGlobalBudget(): number | undefined;
    reset(): void;
    listKnownModels(): string[];
}
