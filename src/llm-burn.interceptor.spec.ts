import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { firstValueFrom, of } from 'rxjs';
import { LLM_BURN_METADATA, LLM_BURN_OPTIONS } from './constants';
import { LLMBurnInterceptor } from './llm-burn.interceptor';
import { LLMBurnService } from './llm-burn.service';

function makeContext(metadata: unknown, handlerName = 'testMethod'): ExecutionContext {
  const handler = function testMethod() { /* noop */ };
  Object.defineProperty(handler, 'name', { value: handlerName });
  return {
    getHandler: () => handler,
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

function makeCallHandler(returnValue: unknown): CallHandler {
  return { handle: () => of(returnValue) };
}

async function intercept(interceptor: LLMBurnInterceptor, ctx: ExecutionContext, handler: CallHandler) {
  return firstValueFrom(interceptor.intercept(ctx, handler));
}

describe('LLMBurnInterceptor', () => {
  let interceptor: LLMBurnInterceptor;
  let service: LLMBurnService;
  let reflector: Reflector;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        LLMBurnInterceptor,
        LLMBurnService,
        Reflector,
        { provide: LLM_BURN_OPTIONS, useValue: { enableLogging: false } },
      ],
    }).compile();

    interceptor = module.get(LLMBurnInterceptor);
    service = module.get(LLMBurnService);
    reflector = module.get(Reflector);
  });

  afterEach(() => service.reset());

  it('records usage from OpenAI response shape', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model: 'gpt-4o', provider: 'openai' });

    await intercept(interceptor, makeContext(null), makeCallHandler({
      model: 'gpt-4o',
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    }));

    const stats = service.getStats();
    expect(stats.totalCalls).toBe(1);
    expect(stats.totalInputTokens).toBe(100);
    expect(stats.totalOutputTokens).toBe(50);
  });

  it('records usage from Anthropic response shape', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model: 'claude-3-5-sonnet-20241022' });

    await intercept(interceptor, makeContext(null), makeCallHandler({
      model: 'claude-3-5-sonnet-20241022',
      usage: { input_tokens: 200, output_tokens: 80 },
    }));

    const stats = service.getStats();
    expect(stats.totalInputTokens).toBe(200);
    expect(stats.totalOutputTokens).toBe(80);
  });

  it('uses custom extractUsage when provided', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({
      model: 'gpt-4o',
      extractUsage: (_result: unknown) => ({ inputTokens: 42, outputTokens: 13 }),
    });

    await intercept(interceptor, makeContext(null), makeCallHandler({ custom: 'data' }));

    const stats = service.getStats();
    expect(stats.totalInputTokens).toBe(42);
    expect(stats.totalOutputTokens).toBe(13);
  });

  it('skips recording when no LLM_BURN_METADATA', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue(undefined);

    await intercept(interceptor, makeContext(null), makeCallHandler({ anything: true }));

    expect(service.getStats().totalCalls).toBe(0);
  });

  it('logs warn when usage cannot be extracted from response', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model: 'gpt-4o', provider: 'openai' });
    const warnSpy = jest.spyOn((interceptor as any).logger, 'warn').mockImplementation();

    await intercept(interceptor, makeContext(null), makeCallHandler({}));

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Could not extract usage'));
  });

  it('logs error when extractUsage throws', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({
      model: 'gpt-4o',
      extractUsage: () => { throw new Error('extraction failed'); },
    });
    const errorSpy = jest.spyOn((interceptor as any).logger, 'error').mockImplementation();

    await intercept(interceptor, makeContext(null), makeCallHandler({ any: 'data' }));

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to record usage'));
  });

  it('records usage from flat format { inputTokens, outputTokens }', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model: 'gpt-4o', provider: 'openai' });

    await intercept(interceptor, makeContext(null), makeCallHandler({ inputTokens: 100, outputTokens: 50 }));

    const stats = service.getStats();
    expect(stats.totalInputTokens).toBe(100);
    expect(stats.totalOutputTokens).toBe(50);
  });

  it('records usage from flat format using model from response', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ provider: 'openai' });

    await intercept(interceptor, makeContext(null), makeCallHandler({
      inputTokens: 10, outputTokens: 5, model: 'gpt-4o-mini',
    }));

    expect(service.getStats().byModel['gpt-4o-mini']).toBeDefined();
  });

  it('records usage from LangChain format', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model: 'gpt-4o', provider: 'openai' });

    await intercept(interceptor, makeContext(null), makeCallHandler({
      llmOutput: { tokenUsage: { promptTokens: 300, completionTokens: 150 } },
    }));

    const stats = service.getStats();
    expect(stats.totalInputTokens).toBe(300);
    expect(stats.totalOutputTokens).toBe(150);
  });

  it('warns when response is a non-object primitive', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model: 'gpt-4o', provider: 'openai' });
    const warnSpy = jest.spyOn((interceptor as any).logger, 'warn').mockImplementation();

    await intercept(interceptor, makeContext(null), makeCallHandler('plain string'));

    expect(warnSpy).toHaveBeenCalled();
  });

  it.each([
    ['o1-preview', 'openai'],
    ['o3-mini', 'openai'],
    ['text-davinci-003', 'openai'],
    ['llama-3', 'unknown'],
  ])('detectProvider: model "%s" → provider "%s"', async (model, expectedProvider) => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model });
    const recordSpy = jest.spyOn(service, 'record');

    await intercept(interceptor, makeContext(null), makeCallHandler({ inputTokens: 10, outputTokens: 5 }));

    expect(recordSpy).toHaveBeenCalledWith(expect.any(String), model, expectedProvider, 10, 5);
  });

  it('uses provider and model from extractUsage result over options', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({
      model: 'gpt-4o',
      provider: 'openai',
      extractUsage: () => ({ inputTokens: 5, outputTokens: 3, model: 'claude-3-opus-20240229', provider: 'anthropic' }),
    });
    const recordSpy = jest.spyOn(service, 'record');

    await intercept(interceptor, makeContext(null), makeCallHandler({}));

    expect(recordSpy).toHaveBeenCalledWith(
      expect.any(String), 'claude-3-opus-20240229', 'anthropic', 5, 3,
    );
  });

  it('falls back to "unknown" model and detectProvider when neither usage nor options have them', async () => {
    // extractUsage returns tokens but no model/provider, options also have none
    jest.spyOn(reflector, 'get').mockReturnValue({
      extractUsage: () => ({ inputTokens: 1, outputTokens: 1 }), // no model, no provider
    });
    const recordSpy = jest.spyOn(service, 'record');

    await intercept(interceptor, makeContext(null), makeCallHandler({}));

    expect(recordSpy).toHaveBeenCalledWith(
      expect.any(String), 'unknown', 'unknown', 1, 1,
    );
  });

  it('uses options.model when OpenAI response has no model field', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model: 'gpt-4o', provider: 'openai' });
    const recordSpy = jest.spyOn(service, 'record');

    // OpenAI format without model field in response → options.model should be used
    await intercept(interceptor, makeContext(null), makeCallHandler({
      usage: { prompt_tokens: 10, completion_tokens: 5 }, // no top-level model
    }));

    expect(recordSpy).toHaveBeenCalledWith(
      expect.any(String), 'gpt-4o', 'openai', 10, 5,
    );
  });

  it('uses options.model when Anthropic response has no model field', async () => {
    jest.spyOn(reflector, 'get').mockReturnValue({ model: 'claude-3-5-sonnet-20241022', provider: 'anthropic' });
    const recordSpy = jest.spyOn(service, 'record');

    // Anthropic format without model field in response → options.model should be used
    await intercept(interceptor, makeContext(null), makeCallHandler({
      usage: { input_tokens: 20, output_tokens: 10 }, // no top-level model
    }));

    expect(recordSpy).toHaveBeenCalledWith(
      expect.any(String), 'claude-3-5-sonnet-20241022', 'anthropic', 20, 10,
    );
  });
});
