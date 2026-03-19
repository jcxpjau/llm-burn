# llm-burn

> NestJS library for tracking LLM call costs per method using interceptors.

Track token usage and USD cost of every OpenAI and Anthropic call in your NestJS application — with zero changes to your business logic. Apply a decorator, register the module, and get real-time cost breakdowns per method, per model, and globally. Optionally enforce budget caps that block requests once a spending threshold is reached.

## Table of Contents

- [Installation](#installation)
- [Quick Start](#quick-start)
- [Module Registration](#module-registration)
  - [Synchronous](#synchronous)
  - [Async (with ConfigService)](#async-with-configservice)
  - [With Global Interceptor](#with-global-interceptor)
- [Decorator](#decorator-trackllmburn)
- [Budget Guard](#budget-guard)
  - [How it works](#how-it-works)
  - [Applying the guard](#applying-the-guard)
- [LLMBurnService](#llmburnservice)
- [Supported Response Formats](#supported-response-formats)
  - [Custom extractor](#custom-extractor)
- [Supported Models & Pricing](#supported-models--pricing)
  - [Custom Prices](#custom-prices)
- [API Reference](#api-reference)
  - [LLMBurnModuleOptions](#llmburnmoduleoptions)
  - [TrackLLMBurnOptions](#trackllmburnoptions)
  - [LLMStats](#llmstats)
  - [BudgetStatus](#budgetstatus)

---

## Installation

```bash
npm install llm-burn
```

**Peer dependencies** (already installed in any NestJS project):

```bash
npm install @nestjs/common @nestjs/core reflect-metadata rxjs
```

---

## Quick Start

**1. Register the module in `AppModule`:**

```typescript
import { Module } from '@nestjs/common';
import { LLMBurnModule } from 'llm-burn';

@Module({
  imports: [
    LLMBurnModule.forRoot({
      globalBudget: 10.00,   // block all LLM calls after $10 spent
      enableLogging: true,
    }),
  ],
})
export class AppModule {}
```

**2. Decorate the method that calls your LLM:**

```typescript
import { Injectable } from '@nestjs/common';
import { TrackLLMBurn } from 'llm-burn';

@Injectable()
export class AiService {
  @TrackLLMBurn({ model: 'gpt-4o', budget: 2.00 })
  async summarize(text: string) {
    return this.openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: text }],
    });
  }
}
```

**3. Query costs anywhere:**

```typescript
import { Injectable } from '@nestjs/common';
import { LLMBurnService } from 'llm-burn';

@Injectable()
export class DashboardService {
  constructor(private readonly llmBurn: LLMBurnService) {}

  getReport() {
    return this.llmBurn.getStats();
  }
}
```

---

## Module Registration

### Synchronous

```typescript
LLMBurnModule.forRoot({
  globalBudget: 10.00,
  enableLogging: true,
})
```

### Async (with ConfigService)

Use when options depend on other providers such as `ConfigService`:

```typescript
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LLMBurnModule } from 'llm-burn';

LLMBurnModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (cfg: ConfigService) => ({
    globalBudget: cfg.get<number>('LLM_BUDGET'),
    enableLogging: cfg.get<boolean>('LLM_LOGGING'),
  }),
})
```

### With Global Interceptor

Registers `LLMBurnInterceptor` as an `APP_INTERCEPTOR`, so **every route** in your application is automatically intercepted. You still need `@TrackLLMBurn()` on each method to tell the interceptor what to extract.

```typescript
LLMBurnModule.forRootWithGlobalInterceptor({
  globalBudget: 5.00,
  enableLogging: true,
})
```

---

## Decorator: `@TrackLLMBurn`

Marks a method for LLM cost tracking. The interceptor automatically extracts token usage from OpenAI and Anthropic response shapes.

```typescript
import { TrackLLMBurn } from 'llm-burn';

@TrackLLMBurn(options?: TrackLLMBurnOptions)
```

**Example:**

```typescript
@TrackLLMBurn({ model: 'claude-3-5-sonnet-20241022', budget: 1.50 })
async generateReport(prompt: string) {
  return this.anthropic.messages.create({
    model: 'claude-3-5-sonnet-20241022',
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  });
}
```

The decorator does two things:
1. Attaches tracking metadata to the method via `SetMetadata`.
2. Registers `LLMBurnInterceptor` for that method via `UseInterceptors`.

---

## Budget Guard

### How it works

`BudgetGuard` runs **before** the route handler (standard NestJS guard lifecycle). It checks two thresholds in order:

1. **Per-method budget** — reads the `budget` value from `@TrackLLMBurn({ budget: N })` and compares it against the cumulative cost of all previous calls to that method.
2. **Global budget** — checks if `totalCost >= globalBudget` across all tracked calls.

If either threshold is exceeded, it throws `ForbiddenException` (HTTP 403) and the LLM call is never made.

> **Important:** the guard checks cost **accumulated from previous calls**. The current call's cost is only recorded after it completes (in the interceptor's `tap`). This is the expected behavior for a spending limiter.

### Applying the guard

**Globally (all routes):**

```typescript
// main.ts
import { NestFactory } from '@nestjs/core';
import { BudgetGuard } from 'llm-burn';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalGuards(app.get(BudgetGuard));
  await app.listen(3000);
}
```

**Per controller:**

```typescript
import { Controller, UseGuards } from '@nestjs/common';
import { BudgetGuard } from 'llm-burn';

@UseGuards(BudgetGuard)
@Controller('ai')
export class AiController {}
```

**Per route:**

```typescript
@UseGuards(BudgetGuard)
@Post('summarize')
@TrackLLMBurn({ model: 'gpt-4o', budget: 0.50 })
async summarize(@Body() dto: SummarizeDto) { ... }
```

> When `BudgetGuard` is not registered, no request is ever blocked. Cost tracking via the interceptor still works normally.

---

## LLMBurnService

Injectable service available anywhere in your application after importing `LLMBurnModule`.

```typescript
constructor(private readonly llmBurn: LLMBurnService) {}
```

| Method | Return | Description |
|---|---|---|
| `getStats()` | `LLMStats` | Full breakdown: totals, per-method, per-model, raw records |
| `getTotalCost()` | `number` | Total USD spent across all calls |
| `getMethodCost(method)` | `number` | Cumulative USD cost for a specific method name |
| `getBudgetStatus()` | `BudgetStatus` | Global budget usage (remaining, exceeded, % used) |
| `getGlobalBudget()` | `number \| undefined` | Configured global budget, or `undefined` if not set |
| `calculateCost(model, inputTokens, outputTokens, useCachedInput?)` | `number` | Calculate USD cost for a given token count |
| `getPricing(model)` | `ModelPricing \| undefined` | Retrieve pricing info for a model (supports prefix matching) |
| `listKnownModels()` | `string[]` | All model names from built-in + custom prices |
| `record(method, model, provider, inputTokens, outputTokens)` | `LLMCallRecord` | Manually record a call (advanced use) |
| `reset()` | `void` | Clear all recorded usage (useful in tests or periodic resets) |

**Example — cost dashboard endpoint:**

```typescript
@Get('cost-report')
getCostReport() {
  const stats = this.llmBurn.getStats();
  const budget = this.llmBurn.getBudgetStatus();
  return { stats, budget };
}
```

---

## Supported Response Formats

The interceptor auto-detects four response shapes. No configuration needed for standard SDKs.

| Format | Example response shape |
|---|---|
| **OpenAI SDK** | `{ usage: { prompt_tokens, completion_tokens }, model }` |
| **Anthropic SDK** | `{ usage: { input_tokens, output_tokens }, model }` |
| **Flat** | `{ inputTokens, outputTokens, model? }` |
| **LangChain** | `{ llmOutput: { tokenUsage: { promptTokens, completionTokens } } }` |

### Custom extractor

For non-standard SDKs or wrappers, provide an `extractUsage` function:

```typescript
@TrackLLMBurn({
  model: 'my-custom-model',
  extractUsage: (result: unknown) => {
    const r = result as MyCustomResponse;
    if (!r?.meta?.tokens) return null;
    return {
      inputTokens: r.meta.tokens.input,
      outputTokens: r.meta.tokens.output,
      model: r.meta.model,       // optional override
      provider: 'my-provider',   // optional override
    };
  },
})
async callCustomLLM(prompt: string) { ... }
```

Return `null` from `extractUsage` if usage cannot be extracted — the interceptor will log a warning and skip recording.

---

## Supported Models & Pricing

Prices are in USD per 1 million tokens (updated March 2026).

### OpenAI

| Model | Input / M | Output / M | Cached Input / M |
|---|---|---|---|
| `gpt-4o` | $2.50 | $10.00 | $1.25 |
| `gpt-4o-mini` | $0.15 | $0.60 | $0.075 |
| `gpt-4-turbo` | $10.00 | $30.00 | — |
| `gpt-4` | $30.00 | $60.00 | — |
| `gpt-3.5-turbo` | $0.50 | $1.50 | — |
| `o1` | $15.00 | $60.00 | $7.50 |
| `o1-mini` | $3.00 | $12.00 | $1.50 |
| `o1-preview` | $15.00 | $60.00 | $7.50 |
| `o3` | $10.00 | $40.00 | $2.50 |
| `o3-mini` | $1.10 | $4.40 | $0.55 |
| `gpt-4.5-preview` | $75.00 | $150.00 | $37.50 |

### Anthropic

| Model | Input / M | Output / M |
|---|---|---|
| `claude-opus-4-6` | $15.00 | $75.00 |
| `claude-sonnet-4-6` | $3.00 | $15.00 |
| `claude-haiku-4-5` | $0.80 | $4.00 |
| `claude-3-5-sonnet-20241022` | $3.00 | $15.00 |
| `claude-3-5-haiku-20241022` | $0.80 | $4.00 |
| `claude-3-opus-20240229` | $15.00 | $75.00 |
| `claude-3-sonnet-20240229` | $3.00 | $15.00 |
| `claude-3-haiku-20240307` | $0.25 | $1.25 |
| `claude-2.1` | $8.00 | $24.00 |

> **Prefix matching:** dated model variants (e.g. `gpt-4o-2024-11-20`) are matched automatically via prefix. A response reporting `gpt-4o-2024-11-20` will resolve to the `gpt-4o` pricing entry if no exact match exists.

### Custom Prices

Add or override any model price at module registration:

```typescript
LLMBurnModule.forRoot({
  customPrices: {
    'my-fine-tuned-gpt4': {
      inputPricePerMillion: 5.00,
      outputPricePerMillion: 20.00,
    },
    'local-llama': {
      inputPricePerMillion: 0,
      outputPricePerMillion: 0,
    },
  },
})
```

Custom entries take precedence over built-in prices.

---

## API Reference

### LLMBurnModuleOptions

| Option | Type | Default | Description |
|---|---|---|---|
| `globalBudget` | `number` | — | USD cap for total spend. `BudgetGuard` blocks when exceeded. |
| `enableLogging` | `boolean` | `false` | Log each tracked call via NestJS Logger. |
| `customPrices` | `Record<string, ModelPricing>` | — | Override or extend built-in model prices. |

### TrackLLMBurnOptions

| Option | Type | Description |
|---|---|---|
| `model` | `string` | Model name used as fallback when the response doesn't include one. |
| `provider` | `string` | Provider hint (`"openai"`, `"anthropic"`, or custom). Auto-detected from model name when omitted. |
| `budget` | `number` | Per-method USD cap. `BudgetGuard` blocks calls once this is reached. |
| `extractUsage` | `(result: unknown) => ExtractedUsage \| null` | Custom extractor for non-standard response shapes. |

### LLMStats

```typescript
interface LLMStats {
  totalCost: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCalls: number;
  byMethod: Record<string, MethodStats>;  // breakdown per decorated method
  byModel: Record<string, ModelStats>;    // breakdown per model name
  records: LLMCallRecord[];               // all raw records
}
```

### BudgetStatus

```typescript
interface BudgetStatus {
  globalBudget?: number;   // configured cap (undefined if not set)
  totalCost: number;       // total USD spent
  remaining?: number;      // USD left before cap (0 when exceeded)
  isExceeded: boolean;
  percentUsed?: number;    // 0–100+
}
```

---

## License

MIT
