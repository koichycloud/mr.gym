import { randomUUID } from "crypto";
import prisma from "../prisma";
import {
  GeminiAIPlanningProvider,
  TRAINING_AI_RESPONSE_SCHEMA,
  TRAINING_CONTINUATION_AI_RESPONSE_SCHEMA,
  NUTRITION_AI_RESPONSE_SCHEMA,
} from "../ai/gemini-provider";
import { MockAIPlanningProvider } from "../ai/mock-provider";
import {
  buildPlanningPrompt,
  buildSplitPlanningPrompts,
} from "../ai/prompt-builder";
import {
  parseAndValidateAIOutput,
  parseAndValidateTrainingAIOutput,
  parseAndValidateTrainingBlockPrimaryOutput,
  parseAndValidateTrainingBlockContinuationOutput,
  unifyTrainingBlocksAIOutput,
  parseAndValidateNutritionAIOutput,
  unifyAndValidateSplitAIOutput,
} from "../ai/parser";
import { ParallelAIRateLimiter } from "../ai/rate-limiter";
import { executePlanningGeneration } from "../ai/planning-engine";
import { getActiveExerciseCatalog } from "../ai/catalog-helper";
import { setTestAuthContext } from "../auth-utils";
import {
  solicitarGeneracionPlanIA,
  aprobarGeneracionIA,
} from "../../app/actions/planes-ia";
import { PlanningAIInput, PlanningAIOutput } from "../validations";

let total = 0;
let passed = 0;

function assert(cond: boolean, message: string) {
  total++;
  if (cond) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ❌ FALLÓ: ${message}`);
    throw new Error(`Aserción fallida: ${message}`);
  }
}

function createSampleInput(): PlanningAIInput {
  return {
    socio: { id: "socio-parallel-test", codigo: "SOC-PAR1", edad: 29, sexo: "M" },
    medidasActuales: {
      fecha: "2026-12-02",
      pesoKg: 78,
      tallaCm: 178,
      porcentajeGrasa: 15,
      porcentajeMusculo: 43,
      imc: 24.6,
      perimetrosCm: {},
    },
    evolucionHistorica: null,
    objetivos: {
      principal: "HIPERTROFIA",
      secundario: "Fuerza base",
      nivel: "INTERMEDIO",
      tiempoEntrenando: "2 años",
      experienciaPrevia: "Gimnasio",
    },
    disponibilidad: {
      diasPorSemana: 4,
      diasPreferidos: ["LUNES", "MARTES", "JUEVES", "VIERNES"],
      duracionMinutosPorSesion: 60,
      horarioPreferido: "NOCHE",
    },
    entrenamiento: {
      tipoPreferido: "Torso / Pierna",
      ejerciciosExcluidos: null,
      lesionesDeclaradas: "Molestia leve en hombro derecho",
      capacidadCardiovascular: "Media",
      capacidadFuerza: "Media",
      equipamientoDisponible: "GIMNASIO_COMPLETO",
    },
    alimentacionDeclarada: {
      preferencia: "Omnívoro",
      alergiasIntolerancias: "Maní, Mariscos",
      alimentosEvitados: null,
      comidasPorDia: 4,
      consumoAguaLitrosPorDia: 3,
    },
    criterioEntrenador: {
      observaciones: "Prueba automatizada de generación paralela",
      motivoVersion: "Test paralelo",
    },
  };
}

function makeHttpError(status: number, sdkStatus: string) {
  return Object.assign(
    new Error(`got status: ${sdkStatus}. {"error":{"code":${status},"status":"${sdkStatus}"}}`),
    { status, error: { code: status, status: sdkStatus } }
  );
}

function waitOrAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const err = new Error("Aborted before wait");
      err.name = "AbortError";
      reject(err);
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      const err = new Error("Aborted during wait");
      err.name = "AbortError";
      reject(err);
    };
    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

async function runParallelSuite() {
  console.log("══════════════════════════════════════════════════════════════════");
  console.log("SUITE DE GENERACIÓN IA EN PARALELO (ENTRENAMIENTO + ALIMENTACIÓN)");
  console.log("══════════════════════════════════════════════════════════════════\n");

  const env = process.env as Record<string, string | undefined>;
  const prevEnv = {
    NODE_ENV: env.NODE_ENV,
    VERCEL_ENV: env.VERCEL_ENV,
    AI_PROVIDER: env.AI_PROVIDER,
    AI_GEMINI_PRODUCTION_ENABLED: env.AI_GEMINI_PRODUCTION_ENABLED,
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    AUTH_BYPASS_FOR_TEST: env.AUTH_BYPASS_FOR_TEST,
    AI_MAX_RPM: env.AI_MAX_RPM,
  };

  try {
    env.NODE_ENV = "production";
    env.VERCEL_ENV = "production";
    env.AI_PROVIDER = "gemini";
    env.AI_GEMINI_PRODUCTION_ENABLED = "true";
    env.GEMINI_API_KEY = "fake-prod-key-parallel-suite";
    env.AUTH_BYPASS_FOR_TEST = "true";

    // Construir fixtures estrictos y separados (sin mezclar entrenamiento en nutrición ni viceversa)
    const catalog = await getActiveExerciseCatalog();
    const sampleInput = createSampleInput();
    const fullPrompt = buildPlanningPrompt(sampleInput, catalog);
    const mockFull = await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
      sampleInput,
      fullPrompt
    );
    const fullPlan: PlanningAIOutput = parseAndValidateAIOutput(mockFull.rawText!).data!;

    const stripNarrative = (nivel: PlanningAIOutput["planEntrenamiento"]["niveles"][number]) => ({
      ...nivel,
      sesiones: nivel.sesiones.map(({ vueltaALaCalma: _vc, ...ses }) => ({
        ...ses,
        ejercicios: ses.ejercicios.map(({ instrucciones: _inst, observaciones: _obs, ...ej }) => ej),
      })),
    });

    const trainingBlock1Json = JSON.stringify({
      metadataGeneracion: fullPlan.metadataGeneracion,
      planEntrenamiento: {
        ...fullPlan.planEntrenamiento,
        niveles: fullPlan.planEntrenamiento.niveles.slice(0, 3).map(stripNarrative),
      },
      evaluacionSeguridad: {
        requiresHumanReview: true,
        banderasAdvertencia: ["Precaución articular en hombro derecho (niveles 1-3)"],
        observacionesMedicasDeclaradas: "Molestia leve en hombro derecho",
      },
    });

    const trainingBlock2Json = JSON.stringify({
      niveles: fullPlan.planEntrenamiento.niveles.slice(3, 6).map(stripNarrative),
      evaluacionSeguridad: {
        requiresHumanReview: true,
        banderasAdvertencia: ["Control de carga en hombro derecho (niveles 4-6)"],
        observacionesMedicasDeclaradas: "Molestia leve en hombro derecho",
      },
    });

    const trainingOnlyJson = JSON.stringify({
      metadataGeneracion: fullPlan.metadataGeneracion,
      planEntrenamiento: {
        ...fullPlan.planEntrenamiento,
        niveles: fullPlan.planEntrenamiento.niveles.map(stripNarrative),
      },
      evaluacionSeguridad: {
        requiresHumanReview: true,
        banderasAdvertencia: ["Precaución articular en hombro derecho"],
        observacionesMedicasDeclaradas: "Molestia leve en hombro derecho",
      },
    });

    const nutritionOnlyJson = JSON.stringify({
      planAlimentacion: fullPlan.planAlimentacion,
      evaluacionSeguridad: {
        requiresHumanReview: true,
        banderasAdvertencia: ["Exclusión total de maní y mariscos"],
        alergiasDetectadasYMitigadas: ["Maní", "Mariscos"],
      },
    });

    const identifySegment = (schema: any): "block1" | "block2" | "nutrition" => {
      if (schema === TRAINING_AI_RESPONSE_SCHEMA) return "block1";
      if (schema === TRAINING_CONTINUATION_AI_RESPONSE_SCHEMA) return "block2";
      return "nutrition";
    };

    // Verificar separación estricta, compacidad y conservación de requisitos en esquemas OpenAPI y prompts
    console.log("▶ [VERIFICACIÓN DE ESQUEMAS Y PROMPTS COMPACTOS POR BLOQUES]");
    const exProps =
      TRAINING_AI_RESPONSE_SCHEMA.properties.planEntrenamiento.properties.niveles.items.properties
        .sesiones.items.properties.ejercicios.items.properties;
    const sesProps =
      TRAINING_AI_RESPONSE_SCHEMA.properties.planEntrenamiento.properties.niveles.items.properties
        .sesiones.items.properties;
    assert(
      !("planAlimentacion" in TRAINING_AI_RESPONSE_SCHEMA.properties) &&
        "planEntrenamiento" in TRAINING_AI_RESPONSE_SCHEMA.properties &&
        "niveles" in TRAINING_CONTINUATION_AI_RESPONSE_SCHEMA.properties &&
        !("metadataGeneracion" in TRAINING_CONTINUATION_AI_RESPONSE_SCHEMA.properties),
      "Esquemas de entrenamiento (Bloque 1 y Bloque 2) aislados de nutrición y sin duplicar encabezado"
    );
    assert(
      !("instrucciones" in exProps) &&
        !("observaciones" in exProps) &&
        !("vueltaALaCalma" in sesProps) &&
        "ejercicioId" in exProps &&
        "series" in exProps &&
        "repeticiones" in exProps &&
        "descansoSegundos" in exProps,
      "TRAINING_AI_RESPONSE_SCHEMA omite narrativa innecesaria manteniendo UUID y parámetros de prescripción"
    );
    assert(
      !("planEntrenamiento" in NUTRITION_AI_RESPONSE_SCHEMA.properties) &&
        !("metadataGeneracion" in NUTRITION_AI_RESPONSE_SCHEMA.properties) &&
        "planAlimentacion" in NUTRITION_AI_RESPONSE_SCHEMA.properties,
      "NUTRITION_AI_RESPONSE_SCHEMA contiene exclusivamente alimentación (sin planEntrenamiento)"
    );

    const splitPrompts = buildSplitPlanningPrompts(sampleInput, catalog);
    assert(
      Boolean(splitPrompts.trainingBlocks?.block1) && Boolean(splitPrompts.trainingBlocks?.block2),
      "buildSplitPlanningPrompts genera ambos bloques paralelos de entrenamiento (1-3 y 4-6)"
    );
    assert(
      splitPrompts.trainingBlocks!.block1.systemPrompt.includes("CATÁLOGO OFICIAL DE EJERCICIOS") &&
        splitPrompts.trainingBlocks!.block2.systemPrompt.includes("CATÁLOGO OFICIAL DE EJERCICIOS") &&
        !splitPrompts.nutrition.systemPrompt.includes("CATÁLOGO OFICIAL DE EJERCICIOS"),
      "Solo los prompts de entrenamiento inyectan el catálogo completo (ahorro de tokens en nutrición)"
    );
    assert(
      [1, 2, 3, 4, 5, 6].every((n) =>
        splitPrompts.trainingBlocks!.block1.systemPrompt.includes(`Nivel ${n}:`) &&
        splitPrompts.trainingBlocks!.block2.systemPrompt.includes(`Nivel ${n}:`)
      ) &&
        splitPrompts.trainingBlocks!.block1.userPrompt.includes("5-6 ej/sesión") &&
        splitPrompts.trainingBlocks!.block2.userPrompt.includes(`${catalog.length} ejercicios`) &&
        catalog.every((c) => splitPrompts.trainingBlocks!.block1.systemPrompt.includes(c.id)),
      "Prompt compacto conserva las 6 categorías de nivel, el rango de volumen (5-6) y todos los UUIDs del catálogo"
    );

    const parsedB1 = parseAndValidateTrainingBlockPrimaryOutput(trainingBlock1Json);
    const parsedB2 = parseAndValidateTrainingBlockContinuationOutput(trainingBlock2Json);
    const parsedTr = parsedB1.success && parsedB2.success
      ? unifyTrainingBlocksAIOutput(parsedB1.data!, parsedB2.data!)
      : { success: false as const, data: undefined };
    const parsedNu = parseAndValidateNutritionAIOutput(nutritionOnlyJson);
    assert(
      parsedB1.success &&
        parsedB2.success &&
        parsedTr.success &&
        parsedNu.success,
      "Validación Zod individual de bloques 1-3, 4-6, unificación 6 niveles y nutrición exitosa"
    );
    const unifiedCheck = unifyAndValidateSplitAIOutput(parsedTr.data!, parsedNu.data!);
    assert(
      unifiedCheck.success === true && unifiedCheck.data?.planEntrenamiento.niveles.length === 6,
      "Unificación completa supera la validación Zod integral original (planningAIOutputSchema)"
    );

    // =========================================================================
    // CASOS 1 y 4: 3 llamadas paralelas (Bloque 1 + Bloque 2 + Nutrición)
    // =========================================================================
    console.log("\n▶ [CASOS 1 y 4] Ejecución paralela de 3 ramas (1-3, 4-6, Nutrición)...");
    {
      let currentInFlight = 0;
      let maxInFlight = 0;
      const seenSchemas: any[] = [];

      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              currentInFlight++;
              maxInFlight = Math.max(maxInFlight, currentInFlight);
              seenSchemas.push(params.config?.responseSchema);
              const seg = identifySegment(params.config?.responseSchema);
              try {
                await waitOrAbort(80, params.config?.abortSignal);
                if (seg === "block1") {
                  return {
                    text: trainingBlock1Json,
                    usageMetadata: { promptTokenCount: 3200, candidatesTokenCount: 4500 },
                  };
                }
                if (seg === "block2") {
                  return {
                    text: trainingBlock2Json,
                    usageMetadata: { promptTokenCount: 3100, candidatesTokenCount: 4400 },
                  };
                }
                return {
                  text: nutritionOnlyJson,
                  usageMetadata: { promptTokenCount: 1100, candidatesTokenCount: 6800 },
                };
              } finally {
                currentInFlight--;
              }
            },
          },
        }
      );

      const t0 = Date.now();
      const res = await provider.generateParallelPlan(sampleInput, splitPrompts, {
        correlationId: "par-case-1-4",
      });
      const wallMs = Date.now() - t0;

      assert(res.success === true, "Caso 1: las 3 llamadas terminan correctamente");
      assert(maxInFlight === 3, `Caso 4: concurrencia simultánea real de 3 ramas verificada (maxInFlight=${maxInFlight})`);
      assert(
        wallMs >= 75 && wallMs < 150,
        `Caso 4: tres llamadas de 80ms completan en paralelo en ${wallMs}ms (<150ms, no secuencial >=240ms)`
      );
      assert(
        seenSchemas.includes(TRAINING_AI_RESPONSE_SCHEMA) &&
          seenSchemas.includes(TRAINING_CONTINUATION_AI_RESPONSE_SCHEMA) &&
          seenSchemas.includes(NUTRITION_AI_RESPONSE_SCHEMA),
        "Caso 1: cada llamada recibió su propio esquema Structured Output específico"
      );
      assert(
        res.metrics?.promptTokens === 7400 && res.metrics?.completionTokens === 15700,
        `Caso 1: métricas combinadas exactas de los 3 llamados (prompt=${res.metrics?.promptTokens}, completion=${res.metrics?.completionTokens})`
      );
      assert(
        res.partes.trainingBlock1?.attempts === 1 &&
          res.partes.trainingBlock2?.attempts === 1 &&
          res.partes.nutrition.attempts === 1,
        `Caso 1: diagnósticos por bloque registrados (b1=${res.partes.trainingBlock1?.elapsedMs}ms, b2=${res.partes.trainingBlock2?.elapsedMs}ms, nut=${res.partes.nutrition.elapsedMs}ms)`
      );

      // Compatibilidad retroactiva de invocación de 2 ramas sin trainingBlocks
      const legacyPrompts = { training: splitPrompts.training, nutrition: splitPrompts.nutrition };
      const legacyProvider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              return {
                text: seg === "block1" ? trainingOnlyJson : nutritionOnlyJson,
                usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 2000 },
              };
            },
          },
        }
      );
      const legacyRes = await legacyProvider.generateParallelPlan(sampleInput, legacyPrompts, {
        correlationId: "par-legacy-2",
      });
      assert(
        legacyRes.success === true && !legacyRes.trainingBlock2RawText,
        "Compatibilidad: modo 2 llamadas sigue operativo si se invoca sin trainingBlocks"
      );
    }

    // =========================================================================
    // CASO 2: Entrenamiento (ambos bloques) termina antes que nutrición
    // =========================================================================
    console.log("\n▶ [CASO 2] Bloques de entrenamiento terminan antes que nutrición...");
    {
      const completionOrder: string[] = [];
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              await waitOrAbort(seg === "nutrition" ? 90 : 25, params.config?.abortSignal);
              return {
                text:
                  seg === "block1"
                    ? trainingBlock1Json
                    : seg === "block2"
                    ? trainingBlock2Json
                    : nutritionOnlyJson,
                usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 3000 },
              };
            },
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts, {
        onPartComplete: (diag) => completionOrder.push(diag.segment || diag.part),
      });
      assert(res.success === true, "Caso 2: operación completa exitosamente cuando las 3 ramas finalizan");
      assert(
        completionOrder.slice(0, 2).every((s) => s.startsWith("training")) &&
          completionOrder[2] === "nutrition",
        `Caso 2: bloques de training terminaron antes que nutrition (orden: ${completionOrder.join(" -> ")})`
      );
    }

    // =========================================================================
    // CASO 3: Nutrición termina antes que entrenamiento
    // =========================================================================
    console.log("\n▶ [CASO 3] Nutrición termina antes que bloques de entrenamiento...");
    {
      const completionOrder: string[] = [];
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              await waitOrAbort(seg === "nutrition" ? 25 : 90, params.config?.abortSignal);
              return {
                text:
                  seg === "block1"
                    ? trainingBlock1Json
                    : seg === "block2"
                    ? trainingBlock2Json
                    : nutritionOnlyJson,
                usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 3000 },
              };
            },
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts, {
        onPartComplete: (diag) => completionOrder.push(diag.segment || diag.part),
      });
      assert(res.success === true, "Caso 3: operación completa exitosamente cuando las 3 finalizan");
      assert(
        completionOrder[0] === "nutrition" &&
          completionOrder.slice(1).every((s) => s.startsWith("training")),
        `Caso 3: nutrition terminó antes que bloques de training (orden: ${completionOrder.join(" -> ")})`
      );
    }

    // =========================================================================
    // CASO 5: Un bloque de entrenamiento falla y cancela de inmediato a los otros 2
    // =========================================================================
    console.log("\n▶ [CASO 5] Bloque de entrenamiento falla y cancela bloque hermano y nutrición...");
    {
      let block1Aborted = false;
      let nutritionSignalAborted = false;
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              if (seg === "block2") {
                await waitOrAbort(20, params.config?.abortSignal);
                throw makeHttpError(400, "INVALID_ARGUMENT");
              }
              params.config?.abortSignal?.addEventListener("abort", () => {
                if (seg === "block1") block1Aborted = true;
                else nutritionSignalAborted = true;
              });
              await waitOrAbort(5000, params.config?.abortSignal);
              return { text: seg === "block1" ? trainingBlock1Json : nutritionOnlyJson };
            },
          },
        }
      );

      const t0 = Date.now();
      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      const elapsed = Date.now() - t0;

      assert(res.success === false && res.errorCode === "INVALID_REQUEST", "Caso 5: retorna fallo controlado de training_block_2");
      assert(block1Aborted && nutritionSignalAborted, "Caso 5: AbortSignal canceló inmediatamente tanto bloque 1 como nutrition");
      assert(
        res.partes.nutrition.cancelledBySibling === true &&
          res.partes.trainingBlock1?.cancelledBySibling === true &&
          elapsed < 500,
        `Caso 5: ramas hermanas detenidas en ${elapsed}ms sin esperar 5000ms`
      );
    }

    // =========================================================================
    // CASO 6: Nutrición falla y cancela ambos bloques de entrenamiento
    // =========================================================================
    console.log("\n▶ [CASO 6] Nutrición falla y cancela ambos bloques de entrenamiento...");
    {
      let b1Aborted = false;
      let b2Aborted = false;
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              if (seg === "nutrition") {
                await waitOrAbort(20, params.config?.abortSignal);
                throw makeHttpError(403, "PERMISSION_DENIED");
              }
              params.config?.abortSignal?.addEventListener("abort", () => {
                if (seg === "block1") b1Aborted = true;
                else b2Aborted = true;
              });
              await waitOrAbort(5000, params.config?.abortSignal);
              return { text: seg === "block1" ? trainingBlock1Json : trainingBlock2Json };
            },
          },
        }
      );

      const t0 = Date.now();
      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      const elapsed = Date.now() - t0;

      assert(res.success === false && res.errorCode === "AUTH_ERROR", "Caso 6: retorna fallo controlado de nutrition");
      assert(b1Aborted && b2Aborted, "Caso 6: AbortSignal canceló ambos bloques de training inmediatamente");
      assert(
        res.partes.training.cancelledBySibling === true && elapsed < 500,
        `Caso 6: training detenido en ${elapsed}ms sin esperar 5000ms`
      );
    }

    // =========================================================================
    // CASO 8: Error 503 activa los reintentos autorizados con backoff y presupuesto >=45s
    // =========================================================================
    console.log("\n▶ [CASO 8] Error 503 activa reintentos controlados con backoff...");
    {
      let fakeClock = 1_000_000;
      const sleeps: number[] = [];
      let b1Calls = 0;
      let b2Calls = 0;
      let nuCalls = 0;

      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              fakeClock += 500;
              if (seg === "block1") {
                b1Calls++;
                if (b1Calls <= 2) throw makeHttpError(503, "UNAVAILABLE");
                return { text: trainingBlock1Json, usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 2000 } };
              }
              if (seg === "block2") {
                b2Calls++;
                return { text: trainingBlock2Json, usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 2000 } };
              }
              nuCalls++;
              if (nuCalls === 1) throw makeHttpError(503, "UNAVAILABLE");
              return { text: nutritionOnlyJson, usageMetadata: { promptTokenCount: 800, candidatesTokenCount: 2800 } };
            },
          },
        },
        {
          now: () => fakeClock,
          random: () => 0.5,
          sleep: async (ms) => {
            sleeps.push(ms);
            fakeClock += ms;
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      assert(res.success === true, "Caso 8: las 3 ramas se recuperan tras errores 503 transitorios");
      assert(
        b1Calls === 3 && b2Calls === 1 && nuCalls === 2,
        `Caso 8: block1=3, block2=1, nutrition=2 intentos (${b1Calls}/${b2Calls}/${nuCalls})`
      );
      assert(
        sleeps.includes(2250) && sleeps.includes(5500),
        `Caso 8: backoffs aplicados con jitter exacto (${JSON.stringify(sleeps)})`
      );
    }

    // =========================================================================
    // CASO 9: Error 429 (y 400/401/403/404) NO activa reintentos
    // =========================================================================
    console.log("\n▶ [CASO 9] Error 429 no activa reintentos...");
    {
      let b1Calls = 0;
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              if (seg === "block1") {
                b1Calls++;
                throw makeHttpError(429, "RESOURCE_EXHAUSTED");
              }
              await waitOrAbort(2000, params.config?.abortSignal);
              return { text: seg === "block2" ? trainingBlock2Json : nutritionOnlyJson };
            },
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      assert(res.success === false && res.errorCode === "RATE_LIMIT", "Caso 9: 429 clasificado como RATE_LIMIT");
      assert(b1Calls === 1, `Caso 9: 0 reintentos ante 429 (intentos ejecutados: ${b1Calls})`);
    }

    // =========================================================================
    // CASO 10: Timeout global compartido cancela las 3 llamadas y limpia temporizadores
    // =========================================================================
    console.log("\n▶ [CASO 10] Timeout global compartido cancela las 3 llamadas...");
    {
      let b1Aborted = false;
      let b2Aborted = false;
      let nuAborted = false;

      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              params.config?.abortSignal?.addEventListener("abort", () => {
                if (seg === "block1") b1Aborted = true;
                else if (seg === "block2") b2Aborted = true;
                else nuAborted = true;
              });
              return new Promise(() => {});
            },
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      assert(res.success === false && res.isTimeout === true && res.errorCode === "TIMEOUT", "Caso 10: retorna TIMEOUT global compartido");
      assert(b1Aborted && b2Aborted && nuAborted, "Caso 10: AbortSignal canceló realmente las 3 llamadas colgadas");
      assert(
        res.partes.trainingBlock1?.attempts === 1 &&
          res.partes.trainingBlock2?.attempts === 1 &&
          res.partes.nutrition.attempts === 1,
        "Caso 10: 0 reintentos tras agotamiento del presupuesto global"
      );
    }

    // =========================================================================
    // CONTROL DE CUOTA AI_MAX_RPM (SECCIÓN 8: 3 llamadas por generación sin subir RPM)
    // =========================================================================
    console.log("\n▶ [SECCIÓN 8] Control de cuota AI_MAX_RPM agrupa las 3 llamadas en 1 generación...");
    {
      const limiter = new ParallelAIRateLimiter({
        maxRpm: 6,
        maxConcurrentGenerations: 2,
        enforceInTest: true,
      });

      const r1 = limiter.tryReserveGenerationCalls({ generationKey: "gen-1", socioId: "s1", callCount: 3, now: 1000 });
      assert(r1.allowed === true && r1.remainingRpm === 3, "Primera generación de 3 llamadas reserva 3 de 6 RPM");
      limiter.releaseGeneration("gen-1");

      const r2 = limiter.tryReserveGenerationCalls({ generationKey: "gen-2", socioId: "s1", callCount: 3, now: 2000 });
      assert(r2.allowed === true && r2.remainingRpm === 0, "Segunda generación de 3 llamadas consume las 3 RPM restantes");
      limiter.releaseGeneration("gen-2");

      const r3 = limiter.tryReserveGenerationCalls({ generationKey: "gen-3", socioId: "s1", callCount: 3, now: 3000 });
      assert(r3.allowed === false, "Tercera generación dentro del mismo minuto es bloqueada sin sobrepasar AI_MAX_RPM");
    }

    // =========================================================================
    // CASOS 7, 11, 12, 13, 14, 15, 16: Integración completa con BD local (sin cuota real)
    // =========================================================================
    console.log("\n▶ [CASOS 7, 11, 12, 13, 14, 15, 16] Integridad transaccional, Zod, Safety Evaluator y HITL...");
    const dbNameRow = await prisma.$queryRawUnsafe<Array<{ db: string }>>("SELECT current_database() AS db");
    assert(dbNameRow[0]?.db === "mr_gym_dev", `BD verificada como local (${dbNameRow[0]?.db})`);

    // Para las pruebas de Server Actions locales con setTestAuthContext, usar entorno local de pruebas
    env.NODE_ENV = "development";
    delete env.VERCEL_ENV;
    env.AUTH_BYPASS_FOR_TEST = "true";

    setTestAuthContext({
      userId: "admin-parallel-suite",
      name: "Admin Parallel Test",
      role: "ADMIN",
      permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
    });

    const testSocioId = randomUUID();
    const testPerfilId = randomUUID();
    const testSocioCodigo = "PR-" + Math.floor(1000 + Math.random() * 9000);

    try {
      const trainer = await prisma.personal.findFirst();
      assert(Boolean(trainer), "Entrenador disponible en BD local");

      await prisma.socio.create({
        data: {
          id: testSocioId,
          codigo: testSocioCodigo,
          nombres: "TestParalelo",
          apellidos: "PropuestaUnica",
          tipoDocumento: "DNI",
          numeroDocumento: "974" + Math.floor(10000 + Math.random() * 90000),
          sexo: "M",
          fechaNacimiento: new Date("1994-06-15"),
          estado: "ACTIVO",
        },
      });

      await prisma.medidaFisica.create({
        data: {
          socioId: testSocioId,
          peso: 78,
          altura: 178,
          porcentajeGrasa: 15,
        },
      });

      await prisma.perfilPlanificacion.create({
        data: {
          id: testPerfilId,
          socioId: testSocioId,
          entrenadorId: trainer!.id,
          version: 1,
          activo: true,
          objetivoPrincipal: "HIPERTROFIA",
          nivel: "INTERMEDIO",
          diasPorSemana: 4,
          duracionMinutos: 60,
          lesionesReportadas: "Tendinitis en hombro derecho",
          alergiasDeclaradas: "Maní",
        },
      });

      // CASO 7 + 11: Bloque 2 de entrenamiento devuelve Zod inválido (<3 niveles) mientras Bloque 1 y Nutrición están en curso
      let b1AbortedOnZod = false;
      let nuAbortedOnZod = false;
      const badBlock2Json = JSON.stringify({
        niveles: fullPlan.planEntrenamiento.niveles.slice(3, 5).map(stripNarrative), // Inválido: falta nivel 6
        evaluacionSeguridad: {
          requiresHumanReview: true,
          banderasAdvertencia: [],
          observacionesMedicasDeclaradas: "",
        },
      });

      const badZodProvider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              if (seg === "block2") {
                return { text: badBlock2Json };
              }
              params.config?.abortSignal?.addEventListener("abort", () => {
                if (seg === "block1") b1AbortedOnZod = true;
                else nuAbortedOnZod = true;
              });
              await waitOrAbort(2000, params.config?.abortSignal);
              return { text: seg === "block1" ? trainingBlock1Json : nutritionOnlyJson };
            },
          },
        }
      );

      const badZodRes = await solicitarGeneracionPlanIA(testSocioId, {
        provider: badZodProvider,
        bypassLock: true,
      });

      assert(
        badZodRes.success === false && Boolean(badZodRes.error?.includes("estructura requerida")),
        "Caso 7: un bloque Zod inválido rechaza la propuesta completa"
      );
      assert(
        b1AbortedOnZod && nuAbortedOnZod,
        "Caso 7: validación Zod temprana del bloque 2 canceló bloque 1 y nutrición en vuelo"
      );

      const partialEntr = await prisma.planEntrenamiento.count({ where: { socioId: testSocioId } });
      const partialAlim = await prisma.planAlimentacion.count({ where: { socioId: testSocioId } });
      assert(partialEntr === 0 && partialAlim === 0, "Caso 11: cero escrituras parciales en tablas de planes");

      const gensAfterBadZod = await prisma.generacionIA.findMany({ where: { socioId: testSocioId } });
      assert(
        gensAfterBadZod.length === 1 && gensAfterBadZod[0].estado === "ERROR",
        `Caso 12 (error): exactamente 1 fila GeneracionIA en estado ERROR (encontradas: ${gensAfterBadZod.length})`
      );

      const auditsAfterBadZod = await prisma.auditLog.findMany({
        where: { detalles: { contains: testSocioCodigo } },
      });
      assert(
        auditsAfterBadZod.length === 1 && auditsAfterBadZod[0].accion === "GENERAR_PLAN_IA_ERROR",
        `Caso 13 (error): exactamente 1 AuditLog de error (encontrados: ${auditsAfterBadZod.length})`
      );

      // CASOS 12, 13, 14, 15, 16: Generación paralela de 3 ramas -> unificación -> Zod integral -> Catálogo -> Safety Evaluator -> HITL
      // Incluir una receta con ingrediente "maní" para verificar que Safety Evaluator audita el objeto unificado completo
      const nutritionWithAllergenFlagJson = JSON.stringify({
        planAlimentacion: {
          ...fullPlan.planAlimentacion,
          recetas: fullPlan.planAlimentacion.recetas.map((rec, idx) =>
            idx === 0
              ? {
                  ...rec,
                  ingredientes: [...(rec.ingredientes || []), "Pasta de maní tostado 15g"],
                }
              : rec
          ),
        },
        evaluacionSeguridad: {
          requiresHumanReview: true,
          banderasAdvertencia: ["Revisar tolerancia individual"],
          alergiasDetectadasYMitigadas: ["Maní"],
        },
      });

      const okParallelProvider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const seg = identifySegment(params.config?.responseSchema);
              await waitOrAbort(seg === "nutrition" ? 45 : 30, params.config?.abortSignal);
              if (seg === "block1") {
                return {
                  text: trainingBlock1Json,
                  usageMetadata: { promptTokenCount: 2400, candidatesTokenCount: 3600 },
                };
              }
              if (seg === "block2") {
                return {
                  text: trainingBlock2Json,
                  usageMetadata: { promptTokenCount: 2300, candidatesTokenCount: 3500 },
                };
              }
              return {
                text: nutritionWithAllergenFlagJson,
                usageMetadata: { promptTokenCount: 1100, candidatesTokenCount: 6900 },
              };
            },
          },
        }
      );

      const okRes = await solicitarGeneracionPlanIA(testSocioId, {
        provider: okParallelProvider,
        bypassLock: true,
      });

      assert(okRes.success === true && Boolean(okRes.generacionId), "Generación paralela end-to-end completada con éxito");
      assert(
        okRes.output?.planEntrenamiento?.niveles?.length === 6 &&
          okRes.output?.planAlimentacion?.recetas?.length >= 20,
        "Propuesta combinada contiene los 6 niveles completos y las 20+ recetas completas"
      );

      // Caso 12: exactamente 1 fila nueva GeneracionIA para esta solicitud (total 2 contando la fallida previa)
      const allGens = await prisma.generacionIA.findMany({
        where: { socioId: testSocioId },
        orderBy: { numeroGeneracion: "asc" },
      });
      assert(
        allGens.length === 2 && allGens[1].id === okRes.generacionId && allGens[1].estado === "GENERADO",
        `Caso 12 (éxito): exactamente 1 fila GeneracionIA creada en estado GENERADO`
      );

      // Caso 13: exactamente 1 AuditLog final nuevo para esta solicitud
      const allAudits = await prisma.auditLog.findMany({
        where: { detalles: { contains: testSocioCodigo } },
        orderBy: { fecha: "asc" },
      });
      assert(
        allAudits.length === 2 &&
          allAudits[1].accion === "GENERAR_PLAN_IA" &&
          Boolean(okRes.correlationId) &&
          (allAudits[1].detalles?.includes(okRes.correlationId!) ?? false),
        `Caso 13 (éxito): exactamente 1 AuditLog GENERAR_PLAN_IA con el mismo correlationId`
      );

      // Caso 14: Safety Evaluator ejecutado sobre el objeto completo (lesión entrenamiento + alérgeno nutrición)
      const warningsText = (okRes.banderasAdvertencia || []).join(" | ").toLowerCase();
      assert(
        warningsText.includes("tendinitis en hombro derecho") && warningsText.includes("maní"),
        "Caso 14: Safety Evaluator evaluó tanto entrenamiento (lesión) como alimentación (alérgeno en receta)"
      );

      // Caso 15: La propuesta terminada requiere revisión humana
      assert(
        okRes.requiresHumanReview === true && allGens[1].requiresHumanReview === true,
        "Caso 15: la propuesta terminada exige revisión humana (requiresHumanReview=true)"
      );

      // Caso 16: Cero aprobaciones ni materializaciones automáticas
      const autoPlansEntr = await prisma.planEntrenamiento.count({ where: { socioId: testSocioId } });
      const autoPlansAlim = await prisma.planAlimentacion.count({ where: { socioId: testSocioId } });
      assert(
        autoPlansEntr === 0 && autoPlansAlim === 0,
        "Caso 16: ningún plan se aprueba ni materializa automáticamente"
      );

      const unconfirmedApproval = await aprobarGeneracionIA({
        generacionId: okRes.generacionId!,
        confirmacionRevisionHumana: false,
      });
      assert(
        unconfirmedApproval.success === false,
        "Caso 16: aprobarGeneracionIA bloquea materialización sin confirmación explícita de revisión humana"
      );

      const confirmedApproval = await aprobarGeneracionIA({
        generacionId: okRes.generacionId!,
        confirmacionRevisionHumana: true,
        observacionesEntrenador: "Aprobado tras revisión humana en suite paralela.",
      });
      assert(confirmedApproval.success === true, "Caso 16: materialización permitida únicamente tras aprobación humana explícita");

      const finalEntr = await prisma.planEntrenamiento.count({ where: { socioId: testSocioId, activo: true } });
      const finalAlim = await prisma.planAlimentacion.count({ where: { socioId: testSocioId, activo: true } });
      assert(finalEntr === 1 && finalAlim === 1, "Caso 16: 1 PlanEntrenamiento y 1 PlanAlimentacion materializados tras aprobación humana");
    } finally {
      await prisma.planAlimentacion.deleteMany({ where: { socioId: testSocioId } });
      await prisma.planEntrenamiento.deleteMany({ where: { socioId: testSocioId } });
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { detalles: { contains: testSocioId } },
            { detalles: { contains: testSocioCodigo } },
          ],
        },
      });
      await prisma.generacionIA.deleteMany({ where: { socioId: testSocioId } });
      await prisma.medidaFisica.deleteMany({ where: { socioId: testSocioId } });
      await prisma.perfilPlanificacion.deleteMany({ where: { socioId: testSocioId } });
      await prisma.socio.deleteMany({ where: { id: testSocioId } });
    }
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete env[k];
      else env[k] = v;
    }
  }

  console.log("\n══════════════════════════════════════════════════════════════════");
  console.log(`🎉 SUITE DE GENERACIÓN IA EN PARALELO PASADA: ${passed}/${total} ASERCIONES`);
  console.log("══════════════════════════════════════════════════════════════════");
}

runParallelSuite()
  .catch((err) => {
    console.error("\n❌ ERROR EN SUITE PARALELA:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
