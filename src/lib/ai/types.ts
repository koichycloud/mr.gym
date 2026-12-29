import { PlanningAIInput, PlanningAIOutput } from "../validations";
import {
  BloqueEspecializacionAvanzado,
  NivelOficialTipo,
  TrimestreOficial,
} from "../training-methodology";

export type AIPartKind = "training" | "nutrition";

export type AISegmentKind = "training_current_level" | "nutrition";

export interface AIPartDiagnostics {
  part: AIPartKind;
  success: boolean;
  attempts: number;
  elapsedMs: number;
  promptTokens?: number;
  completionTokens?: number;
  errorCode?: AIProviderErrorCode | "VALIDATION_ERROR" | "CANCELLED_BY_SIBLING";
  httpStatus?: number | null;
  isTimeout?: boolean;
  cancelledBySibling?: boolean;
  error?: string;
}

export interface AIProviderMetrics {
  promptTokens?: number;
  completionTokens?: number;
  tiempoGeneracionMs?: number;
  partes?: {
    training: AIPartDiagnostics;
    nutrition: AIPartDiagnostics;
  };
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

export interface SplitPlanningPrompts {
  nivelObjetivoGeneracion: 1 | 2 | 3;
  nivelTipoObjetivo: NivelOficialTipo;
  trimestreObjetivo: TrimestreOficial | null;
  bloqueEspecializacion: BloqueEspecializacionAvanzado | null;
  justificacionEtapa: string;
  training: { systemPrompt: string; userPrompt: string };
  nutrition: { systemPrompt: string; userPrompt: string };
}

export interface AIParallelGenerationOptions {
  correlationId?: string;
  socioId?: string;
  onPartComplete?: (part: AIPartDiagnostics & { segment?: AISegmentKind }) => void;
  validatePart?: (
    part: AISegmentKind,
    rawText: string
  ) => { valid: boolean; error?: string; rawJson?: any };
}

export interface AIParallelProviderResponse {
  success: boolean;
  trainingRawText?: string;
  nutritionRawText?: string;
  metrics?: AIProviderMetrics;
  partes: {
    training: AIPartDiagnostics;
    nutrition: AIPartDiagnostics;
  };
  error?: string;
  errorCode?: AIProviderErrorCode | "VALIDATION_ERROR";
  isTimeout?: boolean;
  validationRawJson?: any;
}

export interface AIPlanningProvider {
  name: string;
  generateStructuredPlan(
    input: PlanningAIInput,
    prompt: { systemPrompt: string; userPrompt: string }
  ): Promise<AIProviderResponse>;
  generateParallelPlan?(
    input: PlanningAIInput,
    prompts: SplitPlanningPrompts,
    options?: AIParallelGenerationOptions
  ): Promise<AIParallelProviderResponse>;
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
  nivelObjetivoGeneracion?: number;
  nivelTipoObjetivo?: NivelOficialTipo;
  output?: PlanningAIOutput;
  requiresHumanReview: boolean;
  banderasAdvertencia: string[];
  metrics?: AIProviderMetrics;
  error?: string;
}
