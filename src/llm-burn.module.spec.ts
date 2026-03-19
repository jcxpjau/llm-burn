import { APP_INTERCEPTOR } from '@nestjs/core';
import { LLM_BURN_OPTIONS } from './constants';
import { BudgetGuard } from './guards/budget.guard';
import { LLMBurnInterceptor } from './llm-burn.interceptor';
import { LLMBurnModule } from './llm-burn.module';
import { LLMBurnService } from './llm-burn.service';

describe('LLMBurnModule', () => {
  describe('forRoot', () => {
    it('returns a DynamicModule with correct structure', () => {
      const mod = LLMBurnModule.forRoot({ globalBudget: 5 });

      expect(mod.module).toBe(LLMBurnModule);
      expect(mod.providers).toEqual(expect.arrayContaining([
        expect.objectContaining({ provide: LLM_BURN_OPTIONS, useValue: { globalBudget: 5 } }),
        LLMBurnService,
        LLMBurnInterceptor,
        BudgetGuard,
      ]));
      expect(mod.exports).toEqual(expect.arrayContaining([LLMBurnService, LLMBurnInterceptor, BudgetGuard]));
    });

    it('uses empty options by default', () => {
      const mod = LLMBurnModule.forRoot();
      const optionsProvider = (mod.providers as any[]).find(p => p.provide === LLM_BURN_OPTIONS);
      expect(optionsProvider.useValue).toEqual({});
    });
  });

  describe('forRootAsync', () => {
    it('returns a DynamicModule with async factory provider', () => {
      const factory = () => ({ globalBudget: 10 });
      const mod = LLMBurnModule.forRootAsync({ useFactory: factory });

      expect(mod.module).toBe(LLMBurnModule);
      const optionsProvider = (mod.providers as any[]).find(p => p.provide === LLM_BURN_OPTIONS);
      expect(optionsProvider.useFactory).toBe(factory);
      expect(optionsProvider.inject).toEqual([]);
    });

    it('passes inject tokens through', () => {
      const fakeToken = 'FAKE_TOKEN';
      const mod = LLMBurnModule.forRootAsync({
        useFactory: (val: string) => ({ globalBudget: Number(val) }),
        inject: [fakeToken],
      });
      const optionsProvider = (mod.providers as any[]).find(p => p.provide === LLM_BURN_OPTIONS);
      expect(optionsProvider.inject).toContain(fakeToken);
    });

    it('passes imports through', () => {
      const fakeModule = class FakeModule {};
      const mod = LLMBurnModule.forRootAsync({
        useFactory: () => ({}),
        imports: [fakeModule as any],
      });
      expect((mod.imports as any[])).toContain(fakeModule);
    });

    it('defaults imports to empty array when omitted', () => {
      const mod = LLMBurnModule.forRootAsync({ useFactory: () => ({}) });
      expect(mod.imports).toEqual([]);
    });
  });

  describe('forRootWithGlobalInterceptor', () => {
    it('includes APP_INTERCEPTOR provider using LLMBurnInterceptor', () => {
      const mod = LLMBurnModule.forRootWithGlobalInterceptor({ globalBudget: 2 });

      const globalInterceptorProvider = (mod.providers as any[]).find(p => p.provide === APP_INTERCEPTOR);
      expect(globalInterceptorProvider).toBeDefined();
      expect(globalInterceptorProvider.useClass).toBe(LLMBurnInterceptor);
    });

    it('uses empty options by default', () => {
      const mod = LLMBurnModule.forRootWithGlobalInterceptor();
      const optionsProvider = (mod.providers as any[]).find(p => p.provide === LLM_BURN_OPTIONS);
      expect(optionsProvider.useValue).toEqual({});
    });

    it('exports LLMBurnService, LLMBurnInterceptor, BudgetGuard', () => {
      const mod = LLMBurnModule.forRootWithGlobalInterceptor();
      expect(mod.exports).toEqual(expect.arrayContaining([LLMBurnService, LLMBurnInterceptor, BudgetGuard]));
    });
  });
});
