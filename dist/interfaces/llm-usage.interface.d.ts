export interface LLMCallRecord {
    method: string;
    model: string;
    provider: string;
    inputTokens: number;
    outputTokens: number;
    cost: number;
    timestamp: Date;
}
export interface MethodStats {
    totalCost: number;
    totalCalls: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    lastCalledAt?: Date;
}
export interface ModelStats {
    totalCost: number;
    totalCalls: number;
    totalInputTokens: number;
    totalOutputTokens: number;
}
export interface LLMStats {
    totalCost: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCalls: number;
    byMethod: Record<string, MethodStats>;
    byModel: Record<string, ModelStats>;
    records: LLMCallRecord[];
}
export interface BudgetStatus {
    globalBudget?: number;
    totalCost: number;
    remaining?: number;
    isExceeded: boolean;
    percentUsed?: number;
}
