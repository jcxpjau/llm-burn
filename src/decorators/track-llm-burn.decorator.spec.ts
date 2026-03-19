import 'reflect-metadata';
import { LLM_BURN_METADATA } from '../constants';
import { TrackLLMBurn } from './track-llm-burn.decorator';

describe('TrackLLMBurn decorator', () => {
  it('sets LLM_BURN_METADATA with provided options', () => {
    const options = { model: 'gpt-4o', budget: 5, provider: 'openai' };

    class TestClass {
      @TrackLLMBurn(options)
      async myMethod() { /* noop */ }
    }

    const metadata = Reflect.getMetadata(LLM_BURN_METADATA, TestClass.prototype.myMethod);
    expect(metadata).toEqual(options);
  });

  it('sets LLM_BURN_METADATA with empty object by default', () => {
    class TestClass {
      @TrackLLMBurn()
      async myMethod() { /* noop */ }
    }

    const metadata = Reflect.getMetadata(LLM_BURN_METADATA, TestClass.prototype.myMethod);
    expect(metadata).toEqual({});
  });

  it('sets LLM_BURN_METADATA with extractUsage function', () => {
    const extractor = (result: unknown) => ({ inputTokens: 1, outputTokens: 1 });

    class TestClass {
      @TrackLLMBurn({ extractUsage: extractor })
      async myMethod() { /* noop */ }
    }

    const metadata = Reflect.getMetadata(LLM_BURN_METADATA, TestClass.prototype.myMethod);
    expect(metadata.extractUsage).toBe(extractor);
  });

  it('applies to different methods independently', () => {
    class TestClass {
      @TrackLLMBurn({ model: 'gpt-4o' })
      async methodA() { /* noop */ }

      @TrackLLMBurn({ model: 'claude-3-5-sonnet-20241022' })
      async methodB() { /* noop */ }
    }

    expect(Reflect.getMetadata(LLM_BURN_METADATA, TestClass.prototype.methodA)).toEqual({ model: 'gpt-4o' });
    expect(Reflect.getMetadata(LLM_BURN_METADATA, TestClass.prototype.methodB)).toEqual({ model: 'claude-3-5-sonnet-20241022' });
  });
});
