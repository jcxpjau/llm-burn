import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LLM_BURN_METADATA } from '../constants';
import { TrackLLMBurnOptions } from '../decorators/track-llm-burn.decorator';
import { LLMBurnService } from '../llm-burn.service';

/**
 * Blocks execution when a budget cap is exceeded.
 *
 * Checks two thresholds in order:
 * 1. **Per-method budget** — set via `@TrackLLMBurn({ budget: N })` on the handler.
 * 2. **Global budget** — set via `LLMBurnModule.forRoot({ globalBudget: N })`.
 *
 * Apply globally or per-controller:
 * ```typescript
 * // Global
 * app.useGlobalGuards(app.get(BudgetGuard));
 *
 * // Per-controller
 * @UseGuards(BudgetGuard)
 * @Controller('ai')
 * export class AiController {}
 * ```
 */
@Injectable()
export class BudgetGuard implements CanActivate {
  private readonly logger = new Logger(BudgetGuard.name);

  constructor(
    private readonly llmBurnService: LLMBurnService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<TrackLLMBurnOptions>(LLM_BURN_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);

    // ── 1. Per-method budget ──────────────────────────────────────────────────
    if (options?.budget != null) {
      const methodName = context.getHandler().name;
      const methodCost = this.llmBurnService.getMethodCost(methodName);

      if (methodCost >= options.budget) {
        const msg =
          `Method "${methodName}" has exceeded its budget cap of $${options.budget.toFixed(4)} ` +
          `(current: $${methodCost.toFixed(4)}).`;
        this.logger.warn(msg);
        throw new ForbiddenException(msg);
      }
    }

    // ── 2. Global budget ──────────────────────────────────────────────────────
    const status = this.llmBurnService.getBudgetStatus();
    if (status.isExceeded) {
      const msg =
        `Global LLM budget of $${status.globalBudget!.toFixed(4)} exceeded ` +
        `(spent: $${status.totalCost.toFixed(4)}).`;
      this.logger.warn(msg);
      throw new ForbiddenException(msg);
    }

    return true;
  }
}
