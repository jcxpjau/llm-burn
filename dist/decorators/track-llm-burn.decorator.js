"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrackLLMBurn = TrackLLMBurn;
const common_1 = require("@nestjs/common");
const constants_1 = require("../constants");
const llm_burn_interceptor_1 = require("../llm-burn.interceptor");
function TrackLLMBurn(options = {}) {
    return (0, common_1.applyDecorators)((0, common_1.SetMetadata)(constants_1.LLM_BURN_METADATA, options), (0, common_1.UseInterceptors)(llm_burn_interceptor_1.LLMBurnInterceptor));
}
//# sourceMappingURL=track-llm-burn.decorator.js.map