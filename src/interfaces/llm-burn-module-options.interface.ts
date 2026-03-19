export interface ModelPricing {
  /** USD per 1 million input tokens */
  inputPricePerMillion: number;
  /** USD per 1 million output tokens */
  outputPricePerMillion: number;
  /** USD per 1 million cached input tokens (optional) */
  cachedInputPricePerMillion?: number;
}

export interface LLMBurnModuleOptions {
  /**
   * Global budget cap in USD. When exceeded, BudgetGuard blocks further requests.
   * If not set, no global budget limit is enforced.
   */
  globalBudget?: number;

  /**
   * Throw an exception when budget is exceeded instead of just logging.
   * @default true
   */
  throwOnBudgetExceeded?: boolean;

  /**
   * Override or extend model prices. Keys are model names (e.g. "gpt-4o").
   * Merged with built-in prices.json — custom entries take precedence.
   */
  customPrices?: Record<string, ModelPricing>;

  /**
   * Log each tracked call to the NestJS logger.
   * @default false
   */
  enableLogging?: boolean;
}

export interface LLMBurnModuleAsyncOptions {
  imports?: any[];
  useFactory: (...args: any[]) => LLMBurnModuleOptions | Promise<LLMBurnModuleOptions>;
  inject?: any[];
}
