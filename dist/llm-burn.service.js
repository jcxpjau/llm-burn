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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var LLMBurnService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LLMBurnService = void 0;
const common_1 = require("@nestjs/common");
const constants_1 = require("./constants");
const builtInPrices = require('./prices.json');
let LLMBurnService = LLMBurnService_1 = class LLMBurnService {
    constructor(options = {}) {
        this.options = options;
        this.logger = new common_1.Logger(LLMBurnService_1.name);
        this.records = [];
        const flat = {};
        for (const providerModels of Object.values(builtInPrices)) {
            if (typeof providerModels === 'object' && !Array.isArray(providerModels)) {
                for (const [model, pricing] of Object.entries(providerModels)) {
                    if (typeof pricing === 'object' && 'inputPricePerMillion' in pricing) {
                        flat[model] = pricing;
                    }
                }
            }
        }
        const externalPrices = this.loadExternalPrices(options.pricesPath);
        this.prices = { ...flat, ...externalPrices, ...(options.customPrices ?? {}) };
    }
    loadExternalPrices(pricesPath) {
        if (!pricesPath)
            return {};
        try {
            const raw = require(require('path').resolve(pricesPath));
            const result = {};
            for (const [key, value] of Object.entries(raw)) {
                if (typeof value !== 'object' || value === null)
                    continue;
                if ('inputPricePerMillion' in value) {
                    result[key] = value;
                }
                else {
                    for (const [model, pricing] of Object.entries(value)) {
                        if (typeof pricing === 'object' && pricing !== null && 'inputPricePerMillion' in pricing) {
                            result[model] = pricing;
                        }
                    }
                }
            }
            this.logger.log(`[LLMBurn] Loaded external prices from "${pricesPath}" (${Object.keys(result).length} models).`);
            return result;
        }
        catch (err) {
            this.logger.error(`[LLMBurn] Failed to load prices from "${pricesPath}": ${err.message}`);
            return {};
        }
    }
    calculateCost(model, inputTokens, outputTokens, useCachedInput = false) {
        const pricing = this.getPricing(model);
        if (!pricing) {
            this.logger.warn(`Unknown model "${model}" — cost recorded as $0. Add it via customPrices.`);
            return 0;
        }
        const inputRate = useCachedInput && pricing.cachedInputPricePerMillion != null
            ? pricing.cachedInputPricePerMillion
            : pricing.inputPricePerMillion;
        return (inputTokens * inputRate + outputTokens * pricing.outputPricePerMillion) / 1000000;
    }
    getPricing(model) {
        if (this.prices[model])
            return this.prices[model];
        const prefixMatch = Object.keys(this.prices).find((key) => model.startsWith(key));
        return prefixMatch ? this.prices[prefixMatch] : undefined;
    }
    record(method, model, provider, inputTokens, outputTokens) {
        const cost = this.calculateCost(model, inputTokens, outputTokens);
        const record = {
            method,
            model,
            provider,
            inputTokens,
            outputTokens,
            cost,
            timestamp: new Date(),
        };
        this.records.push(record);
        if (this.options.enableLogging) {
            this.logger.log(`[${method}] model=${model} in=${inputTokens} out=${outputTokens} cost=$${cost.toFixed(6)}`);
        }
        return record;
    }
    getStats() {
        const byMethod = {};
        const byModel = {};
        let totalCost = 0;
        let totalInputTokens = 0;
        let totalOutputTokens = 0;
        for (const r of this.records) {
            totalCost += r.cost;
            totalInputTokens += r.inputTokens;
            totalOutputTokens += r.outputTokens;
            if (!byMethod[r.method]) {
                byMethod[r.method] = { totalCost: 0, totalCalls: 0, totalInputTokens: 0, totalOutputTokens: 0 };
            }
            byMethod[r.method].totalCost += r.cost;
            byMethod[r.method].totalCalls++;
            byMethod[r.method].totalInputTokens += r.inputTokens;
            byMethod[r.method].totalOutputTokens += r.outputTokens;
            byMethod[r.method].lastCalledAt = r.timestamp;
            if (!byModel[r.model]) {
                byModel[r.model] = { totalCost: 0, totalCalls: 0, totalInputTokens: 0, totalOutputTokens: 0 };
            }
            byModel[r.model].totalCost += r.cost;
            byModel[r.model].totalCalls++;
            byModel[r.model].totalInputTokens += r.inputTokens;
            byModel[r.model].totalOutputTokens += r.outputTokens;
        }
        return {
            totalCost,
            totalInputTokens,
            totalOutputTokens,
            totalCalls: this.records.length,
            byMethod,
            byModel,
            records: [...this.records],
        };
    }
    getTotalCost() {
        return this.records.reduce((sum, r) => sum + r.cost, 0);
    }
    getMethodCost(method) {
        return this.records
            .filter((r) => r.method === method)
            .reduce((sum, r) => sum + r.cost, 0);
    }
    getBudgetStatus() {
        const totalCost = this.getTotalCost();
        const globalBudget = this.options.globalBudget;
        if (globalBudget == null) {
            return { totalCost, isExceeded: false };
        }
        return {
            globalBudget,
            totalCost,
            remaining: Math.max(0, globalBudget - totalCost),
            isExceeded: totalCost >= globalBudget,
            percentUsed: (totalCost / globalBudget) * 100,
        };
    }
    getGlobalBudget() {
        return this.options.globalBudget;
    }
    reset() {
        this.records.length = 0;
    }
    listKnownModels() {
        return Object.keys(this.prices);
    }
};
exports.LLMBurnService = LLMBurnService;
exports.LLMBurnService = LLMBurnService = LLMBurnService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Optional)()),
    __param(0, (0, common_1.Inject)(constants_1.LLM_BURN_OPTIONS)),
    __metadata("design:paramtypes", [Object])
], LLMBurnService);
//# sourceMappingURL=llm-burn.service.js.map