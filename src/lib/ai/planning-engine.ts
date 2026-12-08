import { randomUUID } from "crypto";
import prisma from "../prisma";
import { collectPlanningData } from "./data-collector";
import { sanitizePlanningAIInput } from "./sanitizer";
import { buildPlanningPrompt, buildSplitPlanningPrompts } from "./prompt-builder";
import {
  parseAndValidateAIOutput,
  parseAndValidateTrainingAIOutput,
  parseAndValidateTrainingBlockPrimaryOutput,
  parseAndValidateTrainingBlockContinuationOutput,
  unifyTrainingBlocksAIOutput,
  parseAndValidateNutritionAIOutput,
  unifyAndValidateSplitAIOutput,
} from "./parser";
import { evaluatePlanningSafety } from "./safety-evaluator";
import { getActiveExerciseCatalog, reconcilePlanTrainingExercises } from "./catalog-helper";
import { getAIPlanningProvider } from "./provider-factory";
import {
  PlanningEngineOptions,
  PlanningEngineResult,
  AIPlanningProvider,
  AIProviderResponse,
  AIProviderMetrics,
  AISegmentKind,
} from "./types";
import {
  PlanningAIOutput,
  TrainingAIOutput,
  TrainingBlockPrimaryAIOutput,
  TrainingBlockContinuationAIOutput,
  NutritionAIOutput,
} from "../validations";

function logStage(
  correlationId: string,
  stage: string,
  elapsedMs: number,
  extra?: Record<string, string | number | boolean | null | undefined>
) {
  console.info("[AI][PlanningEngine]", {
    correlationId,
    stage,
    elapsedMs,
    ...extra,
  });
}

/**
 * Motor central de planificación con Inteligencia Artificial.
 * Orquesta la recopilación de datos, sanitización, inyección del catálogo activo,
 * ensamblado de prompt, invocación del proveedor IA, validación de esquemas Zod,
 * reconciliación determinista de catálogo, evaluación de seguridad y registro
 * transaccional en la tabla GeneracionIA.
 */
export async function executePlanningGeneration(
  socioId: string,
  options: PlanningEngineOptions = {}
): Promise<PlanningEngineResult> {
  const correlationId = options.correlationId || randomUUID().slice(0, 12);
  const pipelineStart = Date.now();

  const provider = typeof options.provider === "object" && options.provider !== null
    ? (options.provider as AIPlanningProvider)
    : getAIPlanningProvider();

  // 1. Recopilación de datos de la base de datos
  let rawData: Awaited<ReturnType<typeof collectPlanningData>>;
  try {
    const t0 = Date.now();
    rawData = await collectPlanningData(socioId);
    logStage(correlationId, "collect_data", Date.now() - t0);
  } catch (err: any) {
    console.error("[AI][PlanningEngine] Error en etapa collect_data", {
      correlationId,
      elapsedMs: Date.now() - pipelineStart,
    });
    const errorMsg =
      err?.message && !String(err.message).includes("prisma")
        ? err.message
        : "Error al consultar los datos del socio en la base de datos. Intente nuevamente.";
    return {
      success: false,
      correlationId,
      socioId,
      requiresHumanReview: true,
      banderasAdvertencia: [errorMsg],
      error: errorMsg,
    };
  }

  // 2. Sanitización y eliminación estricta de PII (PlanningAIInput)
  const tSanitize = Date.now();
  const sanitizedInput = sanitizePlanningAIInput(rawData);

  // 3. Obtener catálogo activo de ejercicios para inyección en prompt y reconciliación
  let activeCatalog: Awaited<ReturnType<typeof getActiveExerciseCatalog>>;
  try {
    activeCatalog = await getActiveExerciseCatalog();
    logStage(correlationId, "sanitize_and_catalog", Date.now() - tSanitize, {
      catalogSize: activeCatalog.length,
    });
  } catch {
    console.error("[AI][PlanningEngine] Error en etapa catalog", {
      correlationId,
      elapsedMs: Date.now() - pipelineStart,
    });
    const errorMsg =
      "Error al cargar el catálogo de ejercicios desde la base de datos. Intente nuevamente.";
    return {
      success: false,
      correlationId,
      perfilId: rawData.perfil.id,
      socioId: rawData.socio.id,
      requiresHumanReview: true,
      banderasAdvertencia: [errorMsg],
      error: errorMsg,
    };
  }

  // 4. Validar si el usuarioId existe físicamente en BD (para evitar FK violations con mocks o tokens de test)
  let validUsuarioId: string | null = null;
  if (options.userId) {
    try {
      const userRecord = await prisma.user.findUnique({
        where: { id: options.userId },
        select: { id: true },
      });
      if (userRecord) validUsuarioId = userRecord.id;
    } catch {
      validUsuarioId = null;
    }
  }

  const persistErrorGeneration = async (
    stageTag: "db_persist_error_record" | "db_persist_zod_error",
    errorMsg: string,
    metrics: AIProviderMetrics | undefined,
    rawOutputPayload: any
  ): Promise<string | undefined> => {
    try {
      const tDb = Date.now();
      const errorRecord = await prisma.$transaction(async (tx) => {
        await tx.$queryRawUnsafe(
          `SELECT id FROM "PerfilPlanificacion" WHERE id = $1 FOR UPDATE`,
          rawData.perfil.id
        );
        const maxResult = await tx.$queryRawUnsafe<{ max_num: number | null }[]>(
          `SELECT MAX("numeroGeneracion") as max_num FROM "GeneracionIA" WHERE "perfilPlanificacionId" = $1`,
          rawData.perfil.id
        );
        const numeroGeneracion = Number(maxResult[0]?.max_num || 0) + 1;

        return await tx.generacionIA.create({
          data: {
            socioId: rawData.socio.id,
            perfilPlanificacionId: rawData.perfil.id,
            entrenadorId: rawData.perfil.entrenadorId,
            usuarioId: validUsuarioId,
            numeroGeneracion,
            modeloUtilizado: provider.name,
            versionSchema: "2.0",
            estado: "ERROR",
            requiresHumanReview: true,
            banderasAdvertencia: [errorMsg],
            promptTokens: metrics?.promptTokens || null,
            completionTokens: metrics?.completionTokens || null,
            tiempoGeneracionMs: metrics?.tiempoGeneracionMs || null,
            inputSnapshot: sanitizedInput as any,
            rawOutput: rawOutputPayload,
          },
        });
      });
      logStage(correlationId, stageTag, Date.now() - tDb, {
        estado: "ERROR",
        totalMs: Date.now() - pipelineStart,
      });
      return errorRecord.id;
    } catch {
      console.error("[AI][PlanningEngine] No se pudo persistir registro ERROR en GeneracionIA", {
        correlationId,
        stageTag,
        totalMs: Date.now() - pipelineStart,
      });
      return undefined;
    }
  };

  let validatedOutputData: PlanningAIOutput;
  let effectiveMetrics: AIProviderMetrics | undefined;

  // =========================================================================
  // 5–7A. FLUJO PARALELO DIVIDIDO (ENTRENAMIENTO + ALIMENTACIÓN EN PARALELO)
  // =========================================================================
  if (typeof provider.generateParallelPlan === "function") {
    const tPrompt = Date.now();
    const splitPrompts = buildSplitPlanningPrompts(sanitizedInput, activeCatalog);
    logStage(correlationId, "prompt_build", Date.now() - tPrompt, {
      mode: "parallel_split",
    });

    let cachedTrainingData: TrainingAIOutput | undefined;
    let cachedTrainingBlock1: TrainingBlockPrimaryAIOutput | undefined;
    let cachedTrainingBlock2: TrainingBlockContinuationAIOutput | undefined;
    let cachedNutritionData: NutritionAIOutput | undefined;

    const tProvider = Date.now();
    let parallelRes: Awaited<ReturnType<NonNullable<AIPlanningProvider["generateParallelPlan"]>>>;

    try {
      parallelRes = await provider.generateParallelPlan(sanitizedInput, splitPrompts, {
        correlationId,
        socioId: rawData.socio.id,
        validatePart: (part: AISegmentKind, rawText: string) => {
          if (part === "training_block_1") {
            const b1 = parseAndValidateTrainingBlockPrimaryOutput(rawText);
            if (b1.success && b1.data) {
              cachedTrainingBlock1 = b1.data;
              return { valid: true };
            }
            return { valid: false, error: b1.error, rawJson: b1.rawJson };
          }
          if (part === "training_block_2") {
            const b2 = parseAndValidateTrainingBlockContinuationOutput(rawText);
            if (b2.success && b2.data) {
              cachedTrainingBlock2 = b2.data;
              return { valid: true };
            }
            return { valid: false, error: b2.error, rawJson: b2.rawJson };
          }
          if (part === "training") {
            const tr = parseAndValidateTrainingAIOutput(rawText);
            if (tr.success && tr.data) {
              cachedTrainingData = tr.data;
              return { valid: true };
            }
            return { valid: false, error: tr.error, rawJson: tr.rawJson };
          }
          const nu = parseAndValidateNutritionAIOutput(rawText);
          if (nu.success && nu.data) {
            cachedNutritionData = nu.data;
            return { valid: true };
          }
          return { valid: false, error: nu.error, rawJson: nu.rawJson };
        },
        onPartComplete: (partDiag) => {
          logStage(correlationId, `part_${partDiag.segment || partDiag.part}_ready`, partDiag.elapsedMs, {
            attempts: partDiag.attempts,
            promptTokens: partDiag.promptTokens ?? null,
            completionTokens: partDiag.completionTokens ?? null,
          });
        },
      });
    } catch {
      const elapsed = Date.now() - tProvider;
      parallelRes = {
        success: false,
        errorCode: "PROVIDER_ERROR",
        error: "Error inesperado al invocar la generación paralela del proveedor IA.",
        isTimeout: false,
        partes: {
          training: {
            part: "training",
            success: false,
            attempts: 0,
            elapsedMs: elapsed,
            errorCode: "PROVIDER_ERROR",
          },
          nutrition: {
            part: "nutrition",
            success: false,
            attempts: 0,
            elapsedMs: elapsed,
            errorCode: "PROVIDER_ERROR",
          },
        },
        metrics: { tiempoGeneracionMs: elapsed },
      };
    }

    effectiveMetrics = parallelRes.metrics;

    logStage(correlationId, "provider_call", Date.now() - tProvider, {
      provider: provider.name,
      mode: "parallel_split",
      success: parallelRes.success,
      errorCode: parallelRes.errorCode ?? null,
      isTimeout: Boolean(parallelRes.isTimeout),
      trainingSuccess: parallelRes.partes.training.success,
      trainingAttempts: parallelRes.partes.training.attempts,
      trainingMs: parallelRes.partes.training.elapsedMs,
      nutritionSuccess: parallelRes.partes.nutrition.success,
      nutritionAttempts: parallelRes.partes.nutrition.attempts,
      nutritionMs: parallelRes.partes.nutrition.elapsedMs,
      promptTokens: parallelRes.metrics?.promptTokens ?? null,
      completionTokens: parallelRes.metrics?.completionTokens ?? null,
    });

    const isSegmentedTraining = Boolean(
      parallelRes.trainingBlock1RawText || parallelRes.trainingBlock2RawText
    );
    const hasAllRawParts =
      parallelRes.success &&
      Boolean(parallelRes.nutritionRawText) &&
      (isSegmentedTraining
        ? Boolean(parallelRes.trainingBlock1RawText && parallelRes.trainingBlock2RawText)
        : Boolean(parallelRes.trainingRawText));

    if (!hasAllRawParts) {
      const errorMsg =
        parallelRes.error ||
        "Fallo desconocido en la generación paralela con el proveedor IA.";

      const isValidationErr = parallelRes.errorCode === "VALIDATION_ERROR";
      if (isValidationErr) {
        logStage(correlationId, "zod_parse", 0, { success: false, mode: "parallel_split" });
      }

      const generacionId = await persistErrorGeneration(
        isValidationErr ? "db_persist_zod_error" : "db_persist_error_record",
        errorMsg,
        effectiveMetrics,
        {
          error: errorMsg,
          errorCode: parallelRes.errorCode ?? "PROVIDER_ERROR",
          isTimeout: Boolean(parallelRes.isTimeout),
          partes: parallelRes.partes,
          ...(parallelRes.validationRawJson ? { invalidPayload: parallelRes.validationRawJson } : {}),
        }
      );

      return {
        success: false,
        correlationId,
        generacionId,
        perfilId: rawData.perfil.id,
        socioId: rawData.socio.id,
        requiresHumanReview: true,
        banderasAdvertencia: [errorMsg],
        metrics: effectiveMetrics,
        error: errorMsg,
      };
    }

    // Parseo individual + unificación de bloques (1-3 y 4-6) + Zod integral completo
    const tParse = Date.now();
    let trParsed: { success: boolean; data?: TrainingAIOutput; error?: string };

    if (isSegmentedTraining) {
      const b1 = cachedTrainingBlock1
        ? { success: true as const, data: cachedTrainingBlock1 }
        : parseAndValidateTrainingBlockPrimaryOutput(parallelRes.trainingBlock1RawText!);
      const b2 = cachedTrainingBlock2
        ? { success: true as const, data: cachedTrainingBlock2 }
        : parseAndValidateTrainingBlockContinuationOutput(parallelRes.trainingBlock2RawText!);

      if (!b1.success || !b1.data || !b2.success || !b2.data) {
        trParsed = {
          success: false,
          error:
            (!b1.success ? b1.error : b2.error) ||
            "Uno de los bloques de entrenamiento no cumplió con la estructura requerida.",
        };
      } else {
        trParsed = unifyTrainingBlocksAIOutput(b1.data, b2.data);
      }
    } else {
      trParsed = cachedTrainingData
        ? { success: true as const, data: cachedTrainingData }
        : parseAndValidateTrainingAIOutput(parallelRes.trainingRawText!);
    }
    const nuParsed = cachedNutritionData
      ? { success: true as const, data: cachedNutritionData }
      : parseAndValidateNutritionAIOutput(parallelRes.nutritionRawText!);

    if (!trParsed.success || !trParsed.data || !nuParsed.success || !nuParsed.data) {
      logStage(correlationId, "zod_parse", Date.now() - tParse, {
        success: false,
        mode: "parallel_split",
      });
      const errorMsg =
        (!trParsed.success ? trParsed.error : nuParsed.error) ||
        "La respuesta del proveedor IA no cumplió con la estructura requerida.";
      const generacionId = await persistErrorGeneration(
        "db_persist_zod_error",
        errorMsg,
        effectiveMetrics,
        {
          error: errorMsg,
          partes: parallelRes.partes,
        }
      );
      return {
        success: false,
        correlationId,
        generacionId,
        perfilId: rawData.perfil.id,
        socioId: rawData.socio.id,
        requiresHumanReview: true,
        banderasAdvertencia: [errorMsg],
        metrics: effectiveMetrics,
        error: errorMsg,
      };
    }

    const unifiedResult = unifyAndValidateSplitAIOutput(trParsed.data, nuParsed.data);
    logStage(correlationId, "zod_parse", Date.now() - tParse, {
      success: unifiedResult.success,
      mode: "parallel_split",
    });

    if (!unifiedResult.success || !unifiedResult.data) {
      const errorMsg =
        unifiedResult.error ||
        "La respuesta IA unificada no cumplió con el schema validado.";
      const generacionId = await persistErrorGeneration(
        "db_persist_zod_error",
        errorMsg,
        effectiveMetrics,
        {
          error: errorMsg,
          partes: parallelRes.partes,
          rawUnified: unifiedResult.rawJson,
        }
      );
      return {
        success: false,
        correlationId,
        generacionId,
        perfilId: rawData.perfil.id,
        socioId: rawData.socio.id,
        requiresHumanReview: true,
        banderasAdvertencia: [errorMsg],
        metrics: effectiveMetrics,
        error: errorMsg,
      };
    }

    validatedOutputData = unifiedResult.data;
  } else {
    // =======================================================================
    // 5–7B. COMPATIBILIDAD CON PROVEEDORES MOCK / STUBS DE UNA SOLA LLAMADA
    // =======================================================================
    const tPrompt = Date.now();
    const prompt = buildPlanningPrompt(sanitizedInput, activeCatalog);
    logStage(correlationId, "prompt_build", Date.now() - tPrompt, {
      mode: "single",
    });

    const tProvider = Date.now();
    let aiResponse: AIProviderResponse;
    try {
      aiResponse = await provider.generateStructuredPlan(sanitizedInput, prompt);
    } catch {
      aiResponse = {
        success: false,
        errorCode: "PROVIDER_ERROR",
        error: "Error inesperado al invocar al proveedor de Inteligencia Artificial.",
        metrics: {
          tiempoGeneracionMs: Date.now() - tProvider,
        },
      };
    }
    effectiveMetrics = aiResponse.metrics;

    logStage(correlationId, "provider_call", Date.now() - tProvider, {
      provider: provider.name,
      mode: "single",
      success: aiResponse.success,
      errorCode: aiResponse.errorCode ?? null,
      isTimeout: Boolean(aiResponse.isTimeout),
      promptTokens: aiResponse.metrics?.promptTokens ?? null,
      completionTokens: aiResponse.metrics?.completionTokens ?? null,
    });

    if (!aiResponse.success || !aiResponse.rawText) {
      const errorMsg =
        aiResponse.error || "Fallo desconocido en la comunicación con el proveedor IA.";
      const generacionId = await persistErrorGeneration(
        "db_persist_error_record",
        errorMsg,
        effectiveMetrics,
        { error: errorMsg, isTimeout: Boolean(aiResponse.isTimeout) }
      );
      return {
        success: false,
        correlationId,
        generacionId,
        perfilId: rawData.perfil.id,
        socioId: rawData.socio.id,
        requiresHumanReview: true,
        banderasAdvertencia: [errorMsg],
        metrics: effectiveMetrics,
        error: errorMsg,
      };
    }

    const tParse = Date.now();
    const parseResult = parseAndValidateAIOutput(aiResponse.rawText);
    logStage(correlationId, "zod_parse", Date.now() - tParse, {
      success: parseResult.success,
      mode: "single",
    });

    if (!parseResult.success || !parseResult.data) {
      const errorMsg =
        parseResult.error || "La respuesta del proveedor IA no cumplió con el schema validado.";
      const generacionId = await persistErrorGeneration(
        "db_persist_zod_error",
        errorMsg,
        effectiveMetrics,
        parseResult.rawJson || { rawText: aiResponse.rawText }
      );
      return {
        success: false,
        correlationId,
        generacionId,
        perfilId: rawData.perfil.id,
        socioId: rawData.socio.id,
        requiresHumanReview: true,
        banderasAdvertencia: [errorMsg],
        metrics: effectiveMetrics,
        error: errorMsg,
      };
    }

    validatedOutputData = parseResult.data;
  }

  // 8. Reconciliación Determinista de Ejercicios contra Catálogo Activo (FASE C)
  const tSafety = Date.now();
  const reconciliation = reconcilePlanTrainingExercises(
    validatedOutputData.planEntrenamiento,
    activeCatalog
  );

  const planEntrenamientoReconciliado = reconciliation.plan;

  // 9. Evaluación de Seguridad Biomecánica, Nutricional y Catálogo
  const candidateOutput = {
    ...validatedOutputData,
    planEntrenamiento: planEntrenamientoReconciliado,
  };

  const safetyEvaluation = evaluatePlanningSafety(
    sanitizedInput,
    candidateOutput,
    activeCatalog,
    reconciliation.warnings
  );

  logStage(correlationId, "reconcile_and_safety", Date.now() - tSafety, {
    requiresHumanReview: safetyEvaluation.requiresHumanReview,
    warningCount: safetyEvaluation.banderasAdvertencia.length,
  });

  // Actualizar banderas en el objeto resultante
  const finalizedOutput = {
    ...candidateOutput,
    evaluacionSeguridad: {
      requiresHumanReview: safetyEvaluation.requiresHumanReview,
      banderasAdvertencia: safetyEvaluation.banderasAdvertencia,
      observacionesMedicasDeclaradas: safetyEvaluation.observacionesMedicasDeclaradas,
      alergiasDetectadasYMitigadas: safetyEvaluation.alergiasDetectadasYMitigadas,
    },
  };

  // 10. Persistencia Atómica y Concurrente de la Generación Exitosa en GeneracionIA
  try {
    const tPersist = Date.now();
    const generacionRecord = await prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe(
        `SELECT id FROM "PerfilPlanificacion" WHERE id = $1 FOR UPDATE`,
        rawData.perfil.id
      );

      const maxResult = await tx.$queryRawUnsafe<{ max_num: number | null }[]>(
        `SELECT MAX("numeroGeneracion") as max_num FROM "GeneracionIA" WHERE "perfilPlanificacionId" = $1`,
        rawData.perfil.id
      );
      const numeroGeneracion = Number(maxResult[0]?.max_num || 0) + 1;

      return await tx.generacionIA.create({
        data: {
          socioId: rawData.socio.id,
          perfilPlanificacionId: rawData.perfil.id,
          entrenadorId: rawData.perfil.entrenadorId,
          usuarioId: validUsuarioId,
          numeroGeneracion,
          modeloUtilizado: provider.name,
          versionSchema: finalizedOutput.metadataGeneracion.versionSchema,
          estado: "GENERADO",
          requiresHumanReview: safetyEvaluation.requiresHumanReview,
          banderasAdvertencia: safetyEvaluation.banderasAdvertencia as any,
          promptTokens: effectiveMetrics?.promptTokens || null,
          completionTokens: effectiveMetrics?.completionTokens || null,
          tiempoGeneracionMs: effectiveMetrics?.tiempoGeneracionMs || null,
          inputSnapshot: sanitizedInput as any,
          rawOutput: finalizedOutput as any,
        },
      });
    });

    logStage(correlationId, "db_persist_success", Date.now() - tPersist, {
      estado: "GENERADO",
      totalMs: Date.now() - pipelineStart,
    });

    return {
      success: true,
      correlationId,
      generacionId: generacionRecord.id,
      perfilId: rawData.perfil.id,
      socioId: rawData.socio.id,
      output: finalizedOutput,
      requiresHumanReview: safetyEvaluation.requiresHumanReview,
      banderasAdvertencia: safetyEvaluation.banderasAdvertencia,
      metrics: effectiveMetrics,
    };
  } catch {
    console.error("[AI][PlanningEngine] Error de base de datos al guardar GeneracionIA", {
      correlationId,
      totalMs: Date.now() - pipelineStart,
    });
    const errorMsg =
      "Error de base de datos al guardar la propuesta generada. Intente nuevamente.";
    return {
      success: false,
      correlationId,
      perfilId: rawData.perfil.id,
      socioId: rawData.socio.id,
      requiresHumanReview: true,
      banderasAdvertencia: [errorMsg],
      metrics: effectiveMetrics,
      error: errorMsg,
    };
  }
}
