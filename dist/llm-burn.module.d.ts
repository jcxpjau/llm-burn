import { DynamicModule } from '@nestjs/common';
import { LLMBurnModuleAsyncOptions, LLMBurnModuleOptions } from './interfaces/llm-burn-module-options.interface';
export declare class LLMBurnModule {
    static forRoot(options?: LLMBurnModuleOptions): DynamicModule;
    static forRootAsync(asyncOptions: LLMBurnModuleAsyncOptions): DynamicModule;
    static forRootWithGlobalInterceptor(options?: LLMBurnModuleOptions): DynamicModule;
}
