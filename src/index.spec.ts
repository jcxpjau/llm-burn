import {
  BudgetGuard,
  LLM_BURN_METADATA,
  LLM_BURN_OPTIONS,
  LLMBurnInterceptor,
  LLMBurnModule,
  LLMBurnService,
  TrackLLMBurn,
} from './index';

describe('index public API', () => {
  it('exports LLMBurnModule', () => expect(LLMBurnModule).toBeDefined());
  it('exports LLMBurnService', () => expect(LLMBurnService).toBeDefined());
  it('exports LLMBurnInterceptor', () => expect(LLMBurnInterceptor).toBeDefined());
  it('exports BudgetGuard', () => expect(BudgetGuard).toBeDefined());
  it('exports TrackLLMBurn', () => expect(TrackLLMBurn).toBeDefined());
  it('exports LLM_BURN_OPTIONS', () => expect(LLM_BURN_OPTIONS).toBeDefined());
  it('exports LLM_BURN_METADATA', () => expect(LLM_BURN_METADATA).toBeDefined());
});
