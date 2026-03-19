import { DynamicModule, Global, Module, Provider } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { LLM_BURN_OPTIONS } from './constants';
import { BudgetGuard } from './guards/budget.guard';
import { LLMBurnInterceptor } from './llm-burn.interceptor';
import { LLMBurnService } from './llm-burn.service';
import {
  LLMBurnModuleAsyncOptions,
  LLMBurnModuleOptions,
} from './interfaces/llm-burn-module-options.interface';

/**
 * Import once in AppModule.
 *
 * @example Synchronous
 * ```typescript
 * LLMBurnModule.forRoot({ globalBudget: 10, enableLogging: true })
 * ```
 *
 * @example Async (e.g. ConfigService)
 * ```typescript
 * LLMBurnModule.forRootAsync({
 *   imports: [ConfigModule],
 *   inject: [ConfigService],
 *   useFactory: (cfg: ConfigService) => ({
 *     globalBudget: cfg.get<number>('LLM_BUDGET'),
 *     enableLogging: true,
 *   }),
 * })
 * ```
 */
@Global()
@Module({})
export class LLMBurnModule {
  /** Synchronous configuration */
  static forRoot(options: LLMBurnModuleOptions = {}): DynamicModule {
    const optionsProvider: Provider = {
      provide: LLM_BURN_OPTIONS,
      useValue: options,
    };

    return {
      module: LLMBurnModule,
      providers: [optionsProvider, LLMBurnService, LLMBurnInterceptor, BudgetGuard],
      exports: [LLMBurnService, LLMBurnInterceptor, BudgetGuard],
    };
  }

  /** Async configuration — use when options depend on other providers (e.g. ConfigService) */
  static forRootAsync(asyncOptions: LLMBurnModuleAsyncOptions): DynamicModule {
    const optionsProvider: Provider = {
      provide: LLM_BURN_OPTIONS,
      useFactory: asyncOptions.useFactory,
      inject: asyncOptions.inject ?? [],
    };

    return {
      module: LLMBurnModule,
      imports: asyncOptions.imports ?? [],
      providers: [optionsProvider, LLMBurnService, LLMBurnInterceptor, BudgetGuard],
      exports: [LLMBurnService, LLMBurnInterceptor, BudgetGuard],
    };
  }

  /**
   * Register the interceptor globally so ALL routes are tracked automatically.
   * Combine with `@TrackLLMBurn()` to selectively capture usage.
   */
  static forRootWithGlobalInterceptor(options: LLMBurnModuleOptions = {}): DynamicModule {
    const optionsProvider: Provider = {
      provide: LLM_BURN_OPTIONS,
      useValue: options,
    };

    const globalInterceptorProvider: Provider = {
      provide: APP_INTERCEPTOR,
      useClass: LLMBurnInterceptor,
    };

    return {
      module: LLMBurnModule,
      providers: [optionsProvider, LLMBurnService, LLMBurnInterceptor, BudgetGuard, globalInterceptorProvider],
      exports: [LLMBurnService, LLMBurnInterceptor, BudgetGuard],
    };
  }
}
