import { Test, TestingModule } from '@nestjs/testing';
import { LLM_BURN_OPTIONS } from './constants';
import { LLMBurnService } from './llm-burn.service';

describe('LLMBurnService', () => {
  let service: LLMBurnService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LLMBurnService,
        {
          provide: LLM_BURN_OPTIONS,
          useValue: { globalBudget: 1.0, enableLogging: false },
        },
      ],
    }).compile();

    service = module.get<LLMBurnService>(LLMBurnService);
  });

  afterEach(() => service.reset());

  describe('calculateCost', () => {
    it('calculates gpt-4o cost correctly', () => {
      // 1000 input + 500 output at $2.50/$10.00 per million
      const cost = service.calculateCost('gpt-4o', 1000, 500);
      expect(cost).toBeCloseTo((1000 * 2.5 + 500 * 10.0) / 1_000_000, 8);
    });

    it('calculates claude-3-5-sonnet cost correctly', () => {
      const cost = service.calculateCost('claude-3-5-sonnet-20241022', 2000, 1000);
      expect(cost).toBeCloseTo((2000 * 3.0 + 1000 * 15.0) / 1_000_000, 8);
    });

    it('returns 0 for unknown model', () => {
      const cost = service.calculateCost('unknown-model-xyz', 1000, 500);
      expect(cost).toBe(0);
    });

    it('uses cached input price when requested', () => {
      const cost = service.calculateCost('gpt-4o', 1000, 500, true);
      // cached: $1.25/M input, $10.00/M output
      expect(cost).toBeCloseTo((1000 * 1.25 + 500 * 10.0) / 1_000_000, 8);
    });
  });

  describe('record & getStats', () => {
    it('records a call and accumulates stats', () => {
      service.record('generateText', 'gpt-4o', 'openai', 1000, 500);
      const stats = service.getStats();

      expect(stats.totalCalls).toBe(1);
      expect(stats.totalInputTokens).toBe(1000);
      expect(stats.totalOutputTokens).toBe(500);
      expect(stats.totalCost).toBeGreaterThan(0);
      expect(stats.byMethod['generateText']).toBeDefined();
      expect(stats.byModel['gpt-4o']).toBeDefined();
    });

    it('aggregates multiple calls', () => {
      service.record('methodA', 'gpt-4o-mini', 'openai', 500, 200);
      service.record('methodA', 'gpt-4o-mini', 'openai', 300, 100);
      service.record('methodB', 'claude-3-haiku-20240307', 'anthropic', 1000, 800);

      const stats = service.getStats();
      expect(stats.totalCalls).toBe(3);
      expect(stats.byMethod['methodA'].totalCalls).toBe(2);
      expect(stats.byMethod['methodB'].totalCalls).toBe(1);
    });
  });

  describe('budget', () => {
    it('reports budget not exceeded initially', () => {
      const status = service.getBudgetStatus();
      expect(status.isExceeded).toBe(false);
      expect(status.globalBudget).toBe(1.0);
    });

    it('reports budget exceeded after large usage', () => {
      // 100k input + 50k output on gpt-4o ≈ $0.75 — still under $1
      service.record('bigCall', 'gpt-4o', 'openai', 100_000, 50_000);
      expect(service.getBudgetStatus().isExceeded).toBe(false);

      // Another 50k input + 50k output pushes it over
      service.record('bigCall2', 'gpt-4o', 'openai', 100_000, 100_000);
      expect(service.getBudgetStatus().isExceeded).toBe(true);
    });
  });

  describe('getMethodCost', () => {
    it('returns cumulative cost for a specific method', () => {
      service.record('doChat', 'gpt-4o-mini', 'openai', 1000, 500);
      service.record('doChat', 'gpt-4o-mini', 'openai', 1000, 500);
      service.record('other', 'gpt-4o-mini', 'openai', 9999, 9999);

      const chat = service.getMethodCost('doChat');
      const other = service.getMethodCost('other');
      expect(chat).toBeGreaterThan(0);
      expect(other).toBeGreaterThan(chat); // more tokens
    });
  });

  describe('reset', () => {
    it('clears all records', () => {
      service.record('x', 'gpt-4o-mini', 'openai', 100, 100);
      service.reset();
      expect(service.getStats().totalCalls).toBe(0);
      expect(service.getTotalCost()).toBe(0);
    });
  });

  describe('prefix matching', () => {
    it('matches gpt-4o by prefix for dated variants', () => {
      const p = service.getPricing('gpt-4o-2099-99-99');
      expect(p).toBeDefined();
    });
  });

  describe('getGlobalBudget', () => {
    it('returns the configured global budget', () => {
      expect(service.getGlobalBudget()).toBe(1.0);
    });
  });

  describe('listKnownModels', () => {
    it('returns a non-empty list of model names', () => {
      const models = service.listKnownModels();
      expect(Array.isArray(models)).toBe(true);
      expect(models.length).toBeGreaterThan(0);
      expect(models).toContain('gpt-4o');
    });
  });

  describe('getBudgetStatus without globalBudget', () => {
    let serviceNoBudget: LLMBurnService;

    beforeEach(async () => {
      const module = await (await import('@nestjs/testing')).Test.createTestingModule({
        providers: [
          LLMBurnService,
          { provide: LLM_BURN_OPTIONS, useValue: { enableLogging: false } },
        ],
      }).compile();
      serviceNoBudget = module.get(LLMBurnService);
    });

    it('reports isExceeded false and no globalBudget when not configured', () => {
      const status = serviceNoBudget.getBudgetStatus();
      expect(status.isExceeded).toBe(false);
      expect(status.globalBudget).toBeUndefined();
    });

    it('getGlobalBudget returns undefined when not set', () => {
      expect(serviceNoBudget.getGlobalBudget()).toBeUndefined();
    });
  });

  describe('record with enableLogging', () => {
    let loggingService: LLMBurnService;

    beforeEach(async () => {
      const module = await (await import('@nestjs/testing')).Test.createTestingModule({
        providers: [
          LLMBurnService,
          { provide: LLM_BURN_OPTIONS, useValue: { enableLogging: true } },
        ],
      }).compile();
      loggingService = module.get(LLMBurnService);
    });

    it('logs when enableLogging is true', () => {
      const logSpy = jest.spyOn((loggingService as any).logger, 'log').mockImplementation();
      loggingService.record('myMethod', 'gpt-4o', 'openai', 100, 50);
      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('myMethod'));
    });
  });

  describe('customPrices', () => {
    it('uses customPrices for cost calculation', async () => {
      const module = await (await import('@nestjs/testing')).Test.createTestingModule({
        providers: [
          LLMBurnService,
          {
            provide: LLM_BURN_OPTIONS,
            useValue: {
              enableLogging: false,
              customPrices: {
                'my-custom-model': { inputPricePerMillion: 1.0, outputPricePerMillion: 2.0 },
              },
            },
          },
        ],
      }).compile();
      const customService = module.get(LLMBurnService);
      const cost = customService.calculateCost('my-custom-model', 1_000_000, 1_000_000);
      expect(cost).toBeCloseTo(3.0, 6);
    });
  });
});
