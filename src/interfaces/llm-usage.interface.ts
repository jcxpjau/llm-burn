export interface LLMCallRecord {
  /** Decorated method name */
  method: string;
  /** Model used (e.g. "gpt-4o", "claude-3-5-sonnet-20241022") */
  model: string;
  /** Provider name ("openai" | "anthropic" | custom) */
  provider: string;
  inputTokens: number;
  outputTokens: number;
  /** Calculated USD cost */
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
  /** Per-method breakdown */
  byMethod: Record<string, MethodStats>;
  /** Per-model breakdown */
  byModel: Record<string, ModelStats>;
  /** All raw call records */
  records: LLMCallRecord[];
}

export interface BudgetStatus {
  globalBudget?: number;
  totalCost: number;
  remaining?: number;
  isExceeded: boolean;
  percentUsed?: number;
}
