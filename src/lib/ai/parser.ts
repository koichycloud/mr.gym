import {
  PlanningAIOutput,
  planningAIOutputSchema,
  TrainingAIOutput,
  trainingAIOutputSchema,
  TrainingBlockPrimaryAIOutput,
  trainingBlockPrimaryAIOutputSchema,
  TrainingBlockContinuationAIOutput,
  trainingBlockContinuationAIOutputSchema,
  NutritionAIOutput,
  nutritionAIOutputSchema,
} from "../validations";
import { z } from "zod";

export interface ParseResult {
  success: boolean;
  data?: PlanningAIOutput;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
}

export interface TrainingParseResult {
  success: boolean;
  data?: TrainingAIOutput;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
}

export interface NutritionParseResult {
  success: boolean;
  data?: NutritionAIOutput;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
}

/**
 * Limpia y extrae un bloque JSON de una respuesta de texto generada por IA.
 */
export function extractJsonFromResponse(rawText: string): string {
  if (!rawText || rawText.trim().length === 0) {
    throw new Error("La respuesta del proveedor IA está vacía.");
  }

  let text = rawText.trim();

  // Remover bloques markdown ```json ... ``` o ``` ... ```
  if (text.startsWith("```")) {
    const lines = text.split("\n");
    // Remover primera línea con ```json o ```
    lines.shift();
    // Remover última línea si termina con ```
    if (lines.length > 0 && lines[lines.length - 1].trim().startsWith("```")) {
      lines.pop();
    }
    text = lines.join("\n").trim();
  }

  // Buscar primer '{' y último '}' por si hay texto conversacional circundante
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    text = text.substring(firstBrace, lastBrace + 1);
  }

  return text;
}

function parseJsonWithZodSchema<T>(
  rawText: string,
  schema: z.ZodType<T>,
  contextLabel: string
): { success: boolean; data?: T; rawJson?: any; error?: string; validationDetails?: any } {
  let cleanedJsonString: string;
  let parsedObject: any;

  try {
    cleanedJsonString = extractJsonFromResponse(rawText);
  } catch (err: any) {
    return {
      success: false,
      error: `Error al extraer JSON${contextLabel ? ` de ${contextLabel}` : ""}: ${err.message}`,
    };
  }

  try {
    parsedObject = JSON.parse(cleanedJsonString);
  } catch (err: any) {
    return {
      success: false,
      error: `JSON sintácticamente inválido${contextLabel ? ` en respuesta de ${contextLabel}` : " devuelto por el proveedor"}: ${err.message}`,
    };
  }

  const zodValidation = schema.safeParse(parsedObject);
  if (!zodValidation.success) {
    const errorMessages = zodValidation.error.issues.map(
      (issue) => `[${issue.path.join(".") || contextLabel || "root"}]: ${issue.message}`
    );
    return {
      success: false,
      rawJson: parsedObject,
      error: `La respuesta IA${contextLabel ? ` (${contextLabel})` : ""} no cumple con la estructura requerida:\n- ${errorMessages.slice(0, 5).join("\n- ")}`,
      validationDetails: zodValidation.error.format(),
    };
  }

  return {
    success: true,
    data: zodValidation.data,
    rawJson: parsedObject,
  };
}

/**
 * Parsea el texto del proveedor y lo valida exhaustivamente contra el schema Zod.
 */
export function parseAndValidateAIOutput(rawText: string): ParseResult {
  return parseJsonWithZodSchema(rawText, planningAIOutputSchema, "");
}

/**
 * Parsea y valida exclusivamente la respuesta completa de 6 niveles de Entrenamiento.
 */
export function parseAndValidateTrainingAIOutput(rawText: string): TrainingParseResult {
  return parseJsonWithZodSchema(rawText, trainingAIOutputSchema, "entrenamiento");
}

/**
 * Parsea y valida el Bloque 1 de Entrenamiento (Niveles 1-3 + encabezado).
 */
export function parseAndValidateTrainingBlockPrimaryOutput(rawText: string): {
  success: boolean;
  data?: TrainingBlockPrimaryAIOutput;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
} {
  return parseJsonWithZodSchema(
    rawText,
    trainingBlockPrimaryAIOutputSchema,
    "entrenamiento (bloque 1: niveles 1-3)"
  );
}

/**
 * Parsea y valida el Bloque 2 de Entrenamiento (Niveles 4-6).
 */
export function parseAndValidateTrainingBlockContinuationOutput(rawText: string): {
  success: boolean;
  data?: TrainingBlockContinuationAIOutput;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
} {
  return parseJsonWithZodSchema(
    rawText,
    trainingBlockContinuationAIOutputSchema,
    "entrenamiento (bloque 2: niveles 4-6)"
  );
}

/**
 * Unifica los bloques de entrenamiento (1-3 y 4-6) y valida el contrato completo
 * de 6 niveles (trainingAIOutputSchema) antes de integrarlo con alimentación.
 */
export function unifyTrainingBlocksAIOutput(
  block1: TrainingBlockPrimaryAIOutput,
  block2: TrainingBlockContinuationAIOutput
): TrainingParseResult {
  const combinedCandidate = {
    metadataGeneracion: block1.metadataGeneracion,
    planEntrenamiento: {
      ...block1.planEntrenamiento,
      niveles: [...block1.planEntrenamiento.niveles, ...block2.niveles].sort(
        (a, b) => a.numeroNivel - b.numeroNivel
      ),
    },
    evaluacionSeguridad: {
      requiresHumanReview:
        Boolean(block1.evaluacionSeguridad.requiresHumanReview) ||
        Boolean(block2.evaluacionSeguridad.requiresHumanReview),
      banderasAdvertencia: Array.from(
        new Set([
          ...(block1.evaluacionSeguridad.banderasAdvertencia || []),
          ...(block2.evaluacionSeguridad.banderasAdvertencia || []),
        ])
      ),
      observacionesMedicasDeclaradas:
        block1.evaluacionSeguridad.observacionesMedicasDeclaradas ||
        block2.evaluacionSeguridad.observacionesMedicasDeclaradas ||
        "",
    },
  };

  const validated = trainingAIOutputSchema.safeParse(combinedCandidate);
  if (!validated.success) {
    const errorMessages = validated.error.issues.map(
      (issue) => `[${issue.path.join(".") || "training"}]: ${issue.message}`
    );
    return {
      success: false,
      rawJson: combinedCandidate,
      error: `La unificación de bloques de entrenamiento no cumple con el esquema requerido:\n- ${errorMessages.slice(0, 5).join("\n- ")}`,
      validationDetails: validated.error.format(),
    };
  }

  return {
    success: true,
    data: validated.data,
    rawJson: combinedCandidate,
  };
}

/**
 * Parsea y valida exclusivamente la respuesta de la Llamada B (Alimentación).
 */
export function parseAndValidateNutritionAIOutput(rawText: string): NutritionParseResult {
  return parseJsonWithZodSchema(rawText, nutritionAIOutputSchema, "alimentación");
}

/**
 * Unifica las salidas validadas de Entrenamiento y Alimentación en el contrato
 * original PlanningAIOutput y ejecuta la validación Zod integral completa.
 */
export function unifyAndValidateSplitAIOutput(
  trainingData: TrainingAIOutput,
  nutritionData: NutritionAIOutput
): ParseResult {
  const combinedCandidate = {
    metadataGeneracion: trainingData.metadataGeneracion,
    planEntrenamiento: trainingData.planEntrenamiento,
    planAlimentacion: nutritionData.planAlimentacion,
    evaluacionSeguridad: {
      requiresHumanReview:
        Boolean(trainingData.evaluacionSeguridad.requiresHumanReview) ||
        Boolean(nutritionData.evaluacionSeguridad.requiresHumanReview),
      banderasAdvertencia: Array.from(
        new Set([
          ...(trainingData.evaluacionSeguridad.banderasAdvertencia || []),
          ...(nutritionData.evaluacionSeguridad.banderasAdvertencia || []),
        ])
      ),
      observacionesMedicasDeclaradas:
        trainingData.evaluacionSeguridad.observacionesMedicasDeclaradas || "",
      alergiasDetectadasYMitigadas: Array.from(
        new Set(nutritionData.evaluacionSeguridad.alergiasDetectadasYMitigadas || [])
      ),
    },
  };

  const integralValidation = planningAIOutputSchema.safeParse(combinedCandidate);
  if (!integralValidation.success) {
    const errorMessages = integralValidation.error.issues.map(
      (issue) => `[${issue.path.join(".") || "root"}]: ${issue.message}`
    );
    return {
      success: false,
      rawJson: combinedCandidate,
      error: `La respuesta IA unificada no cumple con la estructura requerida:\n- ${errorMessages.slice(0, 5).join("\n- ")}`,
      validationDetails: integralValidation.error.format(),
    };
  }

  return {
    success: true,
    data: integralValidation.data,
    rawJson: combinedCandidate,
  };
}
