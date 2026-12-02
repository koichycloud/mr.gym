import { randomUUID } from "crypto";
import prisma from "../prisma";
import { collectPlanningData } from "./data-collector";
import { sanitizePlanningAIInput } from "./sanitizer";
import { buildPlanningPrompt } from "./prompt-builder";
import { parseAndValidateAIOutput } from "./parser";
import { evaluatePlanningSafety } from "./safety-evaluator";
import { getActiveExerciseCatalog, reconcilePlanTrainingExercises } from "./catalog-helper";
import { getAIPlanningProvider } from "./provider-factory";
import {
  PlanningEngineOptions,
  PlanningEngineResult,
  AIPlanningProvider,
  AIProviderResponse,
} from "./types";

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

  // 4. Ensamblado del prompt estructurado con catálogo de ejercicios oficial
  const tPrompt = Date.now();
  const prompt = buildPlanningPrompt(sanitizedInput, activeCatalog);
  logStage(correlationId, "prompt_build", Date.now() - tPrompt);

  // Validar si el usuarioId existe físicamente en BD (para evitar FK violations con mocks o tokens de test)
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

  // 5. Invocación del proveedor IA (Mock o Real según configuración)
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
  logStage(correlationId, "provider_call", Date.now() - tProvider, {
    provider: provider.name,
    success: aiResponse.success,
    errorCode: aiResponse.errorCode ?? null,
    isTimeout: Boolean(aiResponse.isTimeout),
    promptTokens: aiResponse.metrics?.promptTokens ?? null,
    completionTokens: aiResponse.metrics?.completionTokens ?? null,
  });

  // 6. Manejo de fallo a nivel de comunicación del proveedor (Error / Timeout)
  if (!aiResponse.success || !aiResponse.rawText) {
    const errorMsg = aiResponse.error || "Fallo desconocido en la comunicación con el proveedor IA.";

    let generacionId: string | undefined;
    try {
      const tDbErr = Date.now();
      const errorRecord = await prisma.$transaction(async (tx) => {
        // Bloqueo pesimista de fila en PerfilPlanificacion para serializar la asignación de correlativos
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
            promptTokens: aiResponse.metrics?.promptTokens || null,
            completionTokens: aiResponse.metrics?.completionTokens || null,
            tiempoGeneracionMs: aiResponse.metrics?.tiempoGeneracionMs || null,
            inputSnapshot: sanitizedInput as any,
            rawOutput: { error: errorMsg, isTimeout: Boolean(aiResponse.isTimeout) },
          },
        });
      });
      generacionId = errorRecord.id;
      logStage(correlationId, "db_persist_error_record", Date.now() - tDbErr, {
        estado: "ERROR",
        totalMs: Date.now() - pipelineStart,
      });
    } catch {
      console.error("[AI][PlanningEngine] No se pudo persistir registro ERROR en GeneracionIA", {
        correlationId,
        totalMs: Date.now() - pipelineStart,
      });
    }

    return {
      success: false,
      correlationId,
      generacionId,
      perfilId: rawData.perfil.id,
      socioId: rawData.socio.id,
      requiresHumanReview: true,
      banderasAdvertencia: [errorMsg],
      metrics: aiResponse.metrics,
      error: errorMsg,
    };
  }

  // 7. Parseo JSON y Validación estricta con Zod
  const tParse = Date.now();
  const parseResult = parseAndValidateAIOutput(aiResponse.rawText);
  logStage(correlationId, "zod_parse", Date.now() - tParse, {
    success: parseResult.success,
  });

  if (!parseResult.success || !parseResult.data) {
    const errorMsg = parseResult.error || "La respuesta del proveedor IA no cumplió con el schema validado.";

    let generacionId: string | undefined;
    try {
      const tDbInvalid = Date.now();
      const invalidRecord = await prisma.$transaction(async (tx) => {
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
            promptTokens: aiResponse.metrics?.promptTokens || null,
            completionTokens: aiResponse.metrics?.completionTokens || null,
            tiempoGeneracionMs: aiResponse.metrics?.tiempoGeneracionMs || null,
            inputSnapshot: sanitizedInput as any,
            rawOutput: parseResult.rawJson || { rawText: aiResponse.rawText },
          },
        });
      });
      generacionId = invalidRecord.id;
      logStage(correlationId, "db_persist_zod_error", Date.now() - tDbInvalid, {
        estado: "ERROR",
        totalMs: Date.now() - pipelineStart,
      });
    } catch {
      console.error("[AI][PlanningEngine] No se pudo persistir registro ERROR de Zod en GeneracionIA", {
        correlationId,
        totalMs: Date.now() - pipelineStart,
      });
    }

    return {
      success: false,
      correlationId,
      generacionId,
      perfilId: rawData.perfil.id,
      socioId: rawData.socio.id,
      requiresHumanReview: true,
      banderasAdvertencia: [errorMsg],
      metrics: aiResponse.metrics,
      error: errorMsg,
    };
  }

  // 8. Reconciliación Determinista de Ejercicios contra Catálogo Activo (FASE C)
  const tSafety = Date.now();
  const reconciliation = reconcilePlanTrainingExercises(
    parseResult.data.planEntrenamiento,
    activeCatalog
  );

  const planEntrenamientoReconciliado = reconciliation.plan;

  // 9. Evaluación de Seguridad Biomecánica, Nutricional y Catálogo
  const candidateOutput = {
    ...parseResult.data,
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
          promptTokens: aiResponse.metrics?.promptTokens || null,
          completionTokens: aiResponse.metrics?.completionTokens || null,
          tiempoGeneracionMs: aiResponse.metrics?.tiempoGeneracionMs || null,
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
      metrics: aiResponse.metrics,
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
      metrics: aiResponse.metrics,
      error: errorMsg,
    };
  }
}
