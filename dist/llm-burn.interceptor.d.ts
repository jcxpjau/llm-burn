import { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { LLMBurnService } from './llm-burn.service';
export declare class LLMBurnInterceptor implements NestInterceptor {
    private readonly llmBurnService;
    private readonly reflector;
    private readonly logger;
    constructor(llmBurnService: LLMBurnService, reflector: Reflector);
    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown>;
    private extractUsage;
    private detectProvider;
}
