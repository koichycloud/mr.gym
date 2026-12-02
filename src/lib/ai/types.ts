import { PlanningAIInput, PlanningAIOutput } from "../validations";

export interface AIProviderMetrics {
  promptTokens?: number;
  completionTokens?: number;
  tiempoGeneracionMs?: number;
}

export type AIProviderErrorCode =
  | "BLOCKED_PRODUCTION"
  | "MISSING_KEY"
  | "INVALID_REQUEST"
  | "AUTH_ERROR"
  | "MODEL_NOT_FOUND"
  | "RATE_LIMIT"
  | "SERVICE_UNAVAILABLE"
  | "TIMEOUT"
  | "CONNECTION_ERROR"
  | "EMPTY_RESPONSE"
  | "PROVIDER_ERROR";

export interface AIProviderResponse {
  success: boolean;
  rawText?: string;
  metrics?: AIProviderMetrics;
  error?: string;
  errorCode?: AIProviderErrorCode;
  isTimeout?: boolean;
}

export interface AIPlanningProvider {
  name: string;
  generateStructuredPlan(
    input: PlanningAIInput,
    prompt: { systemPrompt: string; userPrompt: string }
  ): Promise<AIProviderResponse>;
}

export interface PlanningEngineOptions {
  userId?: string;
  provider?: AIPlanningProvider;
  customSnapshotNote?: string;
  correlationId?: string;
}

export interface PlanningEngineResult {
  success: boolean;
  correlationId?: string;
  generacionId?: string;
  perfilId?: string;
  socioId?: string;
  output?: PlanningAIOutput;
  requiresHumanReview: boolean;
  banderasAdvertencia: string[];
  metrics?: AIProviderMetrics;
  error?: string;
}
