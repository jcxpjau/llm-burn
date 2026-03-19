export interface TrackLLMBurnOptions {
    model?: string;
    provider?: string;
    budget?: number;
    extractUsage?: (result: unknown) => ExtractedUsage | null;
}
export interface ExtractedUsage {
    inputTokens: number;
    outputTokens: number;
    model?: string;
    provider?: string;
}
export declare function TrackLLMBurn(options?: TrackLLMBurnOptions): MethodDecorator;
