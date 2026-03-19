"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var LLMBurnModule_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LLMBurnModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const constants_1 = require("./constants");
const budget_guard_1 = require("./guards/budget.guard");
const llm_burn_interceptor_1 = require("./llm-burn.interceptor");
const llm_burn_service_1 = require("./llm-burn.service");
let LLMBurnModule = LLMBurnModule_1 = class LLMBurnModule {
    static forRoot(options = {}) {
        const optionsProvider = {
            provide: constants_1.LLM_BURN_OPTIONS,
            useValue: options,
        };
        return {
            module: LLMBurnModule_1,
            providers: [optionsProvider, llm_burn_service_1.LLMBurnService, llm_burn_interceptor_1.LLMBurnInterceptor, budget_guard_1.BudgetGuard],
            exports: [llm_burn_service_1.LLMBurnService, llm_burn_interceptor_1.LLMBurnInterceptor, budget_guard_1.BudgetGuard],
        };
    }
    static forRootAsync(asyncOptions) {
        const optionsProvider = {
            provide: constants_1.LLM_BURN_OPTIONS,
            useFactory: asyncOptions.useFactory,
            inject: asyncOptions.inject ?? [],
        };
        return {
            module: LLMBurnModule_1,
            imports: asyncOptions.imports ?? [],
            providers: [optionsProvider, llm_burn_service_1.LLMBurnService, llm_burn_interceptor_1.LLMBurnInterceptor, budget_guard_1.BudgetGuard],
            exports: [llm_burn_service_1.LLMBurnService, llm_burn_interceptor_1.LLMBurnInterceptor, budget_guard_1.BudgetGuard],
        };
    }
    static forRootWithGlobalInterceptor(options = {}) {
        const optionsProvider = {
            provide: constants_1.LLM_BURN_OPTIONS,
            useValue: options,
        };
        const globalInterceptorProvider = {
            provide: core_1.APP_INTERCEPTOR,
            useClass: llm_burn_interceptor_1.LLMBurnInterceptor,
        };
        return {
            module: LLMBurnModule_1,
            providers: [optionsProvider, llm_burn_service_1.LLMBurnService, llm_burn_interceptor_1.LLMBurnInterceptor, budget_guard_1.BudgetGuard, globalInterceptorProvider],
            exports: [llm_burn_service_1.LLMBurnService, llm_burn_interceptor_1.LLMBurnInterceptor, budget_guard_1.BudgetGuard],
        };
    }
};
exports.LLMBurnModule = LLMBurnModule;
exports.LLMBurnModule = LLMBurnModule = LLMBurnModule_1 = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({})
], LLMBurnModule);
//# sourceMappingURL=llm-burn.module.js.map