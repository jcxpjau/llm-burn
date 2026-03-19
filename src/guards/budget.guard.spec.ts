import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { LLM_BURN_OPTIONS } from '../constants';
import { LLMBurnService } from '../llm-burn.service';
import { BudgetGuard } from './budget.guard';

function makeContext(handlerName = 'testHandler'): ExecutionContext {
  const handler = function () { /* noop */ };
  Object.defineProperty(handler, 'name', { value: handlerName });
  return {
    getHandler: () => handler,
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('BudgetGuard', () => {
  let guard: BudgetGuard;
  let service: LLMBurnService;
  let reflector: Reflector;

  const createGuard = async (globalBudget?: number) => {
    const module = await Test.createTestingModule({
      providers: [
        BudgetGuard,
        LLMBurnService,
        Reflector,
        { provide: LLM_BURN_OPTIONS, useValue: { globalBudget, enableLogging: false } },
      ],
    }).compile();

    guard = module.get(BudgetGuard);
    service = module.get(LLMBurnService);
    reflector = module.get(Reflector);
  };

  describe('without global budget', () => {
    beforeEach(() => createGuard(undefined));
    afterEach(() => service.reset());

    it('allows when no budget is set', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      expect(guard.canActivate(makeContext())).toBe(true);
    });
  });

  describe('with global budget', () => {
    beforeEach(() => createGuard(0.001)); // $0.001 — easy to exceed
    afterEach(() => service.reset());

    it('allows when under budget', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      expect(guard.canActivate(makeContext())).toBe(true);
    });

    it('blocks when global budget is exceeded', () => {
      // Record enough to exceed $0.001
      service.record('x', 'gpt-4o', 'openai', 10_000, 10_000); // ~$0.125
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      expect(() => guard.canActivate(makeContext())).toThrow(ForbiddenException);
    });
  });

  describe('per-method budget', () => {
    beforeEach(() => createGuard(100)); // large global budget
    afterEach(() => service.reset());

    it('blocks when per-method budget is exceeded', () => {
      service.record('expensiveMethod', 'gpt-4o', 'openai', 100_000, 100_000); // ~$1.25

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue({ budget: 0.50 }); // $0.50 cap

      expect(() => guard.canActivate(makeContext('expensiveMethod'))).toThrow(ForbiddenException);
    });

    it('allows when per-method cost is under its budget', () => {
      service.record('cheapMethod', 'gpt-4o-mini', 'openai', 100, 50);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue({ budget: 10.0 }); // $10 cap — well above

      expect(guard.canActivate(makeContext('cheapMethod'))).toBe(true);
    });
  });
});
