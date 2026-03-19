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
   * Absolute or relative path to a JSON file with custom model prices.
   * The file must follow the same shape as the built-in prices.json.
   * Entries in this file take precedence over built-in prices, but are
   * overridden by customPrices if both are provided.
   *
   * @example
   * pricesPath: './my-prices.json'
   */
  pricesPath?: string;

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
