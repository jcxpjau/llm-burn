export interface ModelPricing {
    inputPricePerMillion: number;
    outputPricePerMillion: number;
    cachedInputPricePerMillion?: number;
}
export interface LLMBurnModuleOptions {
    globalBudget?: number;
    throwOnBudgetExceeded?: boolean;
    customPrices?: Record<string, ModelPricing>;
    enableLogging?: boolean;
}
export interface LLMBurnModuleAsyncOptions {
    imports?: any[];
    useFactory: (...args: any[]) => LLMBurnModuleOptions | Promise<LLMBurnModuleOptions>;
    inject?: any[];
}
