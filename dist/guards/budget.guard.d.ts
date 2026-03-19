import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LLMBurnService } from '../llm-burn.service';
export declare class BudgetGuard implements CanActivate {
    private readonly llmBurnService;
    private readonly reflector;
    private readonly logger;
    constructor(llmBurnService: LLMBurnService, reflector: Reflector);
    canActivate(context: ExecutionContext): boolean;
}
