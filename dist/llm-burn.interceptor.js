"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var LLMBurnInterceptor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LLMBurnInterceptor = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const operators_1 = require("rxjs/operators");
const constants_1 = require("./constants");
const llm_burn_service_1 = require("./llm-burn.service");
let LLMBurnInterceptor = LLMBurnInterceptor_1 = class LLMBurnInterceptor {
    constructor(llmBurnService, reflector) {
        this.llmBurnService = llmBurnService;
        this.reflector = reflector;
        this.logger = new common_1.Logger(LLMBurnInterceptor_1.name);
    }
    intercept(context, next) {
        const options = this.reflector.get(constants_1.LLM_BURN_METADATA, context.getHandler());
        if (!options) {
            return next.handle();
        }
        const methodName = context.getHandler().name;
        return next.handle().pipe((0, operators_1.tap)({
            next: (result) => {
                try {
                    const usage = this.extractUsage(result, options);
                    if (usage) {
                        const provider = usage.provider ?? options.provider ?? this.detectProvider(usage.model ?? options.model ?? '');
                        const model = usage.model ?? options.model ?? 'unknown';
                        this.llmBurnService.record(methodName, model, provider, usage.inputTokens, usage.outputTokens);
                    }
                    else {
                        this.logger.warn(`[LLMBurn] Could not extract usage from response of "${methodName}". ` +
                            'Provide extractUsage option or ensure the response contains usage data.');
                    }
                }
                catch (err) {
                    this.logger.error(`[LLMBurn] Failed to record usage for "${methodName}": ${err.message}`);
                }
            },
        }));
    }
    extractUsage(result, options) {
        if (options.extractUsage) {
            return options.extractUsage(result);
        }
        if (result == null || typeof result !== 'object')
            return null;
        const res = result;
        const usage = res['usage'];
        if (usage && typeof usage === 'object') {
            const u = usage;
            if (typeof u['prompt_tokens'] === 'number' && typeof u['completion_tokens'] === 'number') {
                return {
                    inputTokens: u['prompt_tokens'],
                    outputTokens: u['completion_tokens'],
                    model: typeof res['model'] === 'string' ? res['model'] : options.model,
                };
            }
            if (typeof u['input_tokens'] === 'number' && typeof u['output_tokens'] === 'number') {
                return {
                    inputTokens: u['input_tokens'],
                    outputTokens: u['output_tokens'],
                    model: typeof res['model'] === 'string' ? res['model'] : options.model,
                };
            }
        }
        if (typeof res['inputTokens'] === 'number' && typeof res['outputTokens'] === 'number') {
            return {
                inputTokens: res['inputTokens'],
                outputTokens: res['outputTokens'],
                model: typeof res['model'] === 'string' ? res['model'] : options.model,
            };
        }
        const llmOutput = res['llmOutput'];
        if (llmOutput && typeof llmOutput === 'object') {
            const tokenUsage = llmOutput['tokenUsage'];
            if (tokenUsage && typeof tokenUsage === 'object') {
                const tu = tokenUsage;
                if (typeof tu['promptTokens'] === 'number' && typeof tu['completionTokens'] === 'number') {
                    return {
                        inputTokens: tu['promptTokens'],
                        outputTokens: tu['completionTokens'],
                        model: options.model,
                    };
                }
            }
        }
        const usageMetadata = res['usageMetadata'];
        if (usageMetadata && typeof usageMetadata === 'object') {
            const um = usageMetadata;
            if (typeof um['promptTokenCount'] === 'number' && typeof um['candidatesTokenCount'] === 'number') {
                return {
                    inputTokens: um['promptTokenCount'],
                    outputTokens: um['candidatesTokenCount'],
                    model: typeof res['modelVersion'] === 'string' ? res['modelVersion'] : options.model,
                    provider: 'google',
                };
            }
        }
        const meta = res['meta'];
        if (meta && typeof meta === 'object') {
            const tokens = meta['tokens'];
            if (tokens && typeof tokens === 'object') {
                const t = tokens;
                if (typeof t['input_tokens'] === 'number' && typeof t['output_tokens'] === 'number') {
                    return {
                        inputTokens: t['input_tokens'],
                        outputTokens: t['output_tokens'],
                        model: options.model,
                        provider: 'cohere',
                    };
                }
            }
        }
        return null;
    }
    detectProvider(model) {
        if (model.startsWith('gpt-') || model.startsWith('o1') || model.startsWith('o3') || model.startsWith('text-')) {
            return 'openai';
        }
        if (model.startsWith('claude-')) {
            return 'anthropic';
        }
        if (model.startsWith('gemini-')) {
            return 'google';
        }
        if (model.startsWith('command-') || model.startsWith('c4ai-')) {
            return 'cohere';
        }
        if (model.startsWith('mistral-') || model.startsWith('codestral-') || model.startsWith('open-mistral') || model.startsWith('open-mixtral')) {
            return 'mistral';
        }
        return 'unknown';
    }
};
exports.LLMBurnInterceptor = LLMBurnInterceptor;
exports.LLMBurnInterceptor = LLMBurnInterceptor = LLMBurnInterceptor_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [llm_burn_service_1.LLMBurnService,
        core_1.Reflector])
], LLMBurnInterceptor);
//# sourceMappingURL=llm-burn.interceptor.js.map