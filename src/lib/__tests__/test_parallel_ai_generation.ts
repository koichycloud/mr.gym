import { randomUUID } from "crypto";
import prisma from "../prisma";
import {
  GeminiAIPlanningProvider,
  TRAINING_AI_RESPONSE_SCHEMA,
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

    const trainingOnlyJson = JSON.stringify({
      metadataGeneracion: fullPlan.metadataGeneracion,
      planEntrenamiento: fullPlan.planEntrenamiento,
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

    // Verificar separación estricta de esquemas OpenAPI y prompts
    console.log("▶ [VERIFICACIÓN DE ESQUEMAS Y PROMPTS SEPARADOS]");
    assert(
      !("planAlimentacion" in TRAINING_AI_RESPONSE_SCHEMA.properties) &&
        "planEntrenamiento" in TRAINING_AI_RESPONSE_SCHEMA.properties,
      "TRAINING_AI_RESPONSE_SCHEMA contiene exclusivamente entrenamiento (sin planAlimentacion)"
    );
    assert(
      !("planEntrenamiento" in NUTRITION_AI_RESPONSE_SCHEMA.properties) &&
        !("metadataGeneracion" in NUTRITION_AI_RESPONSE_SCHEMA.properties) &&
        "planAlimentacion" in NUTRITION_AI_RESPONSE_SCHEMA.properties,
      "NUTRITION_AI_RESPONSE_SCHEMA contiene exclusivamente alimentación (sin planEntrenamiento)"
    );

    const splitPrompts = buildSplitPlanningPrompts(sampleInput, catalog);
    assert(
      splitPrompts.training.systemPrompt.includes("CATÁLOGO OFICIAL DE EJERCICIOS") &&
        !splitPrompts.nutrition.systemPrompt.includes("CATÁLOGO OFICIAL DE EJERCICIOS"),
      "Solo el prompt de entrenamiento inyecta el catálogo de 100 ejercicios (ahorro masivo de tokens en nutrición)"
    );

    const parsedTr = parseAndValidateTrainingAIOutput(trainingOnlyJson);
    const parsedNu = parseAndValidateNutritionAIOutput(nutritionOnlyJson);
    assert(parsedTr.success && parsedNu.success, "Validación Zod individual de entrenamiento y nutrición exitosa");
    const unifiedCheck = unifyAndValidateSplitAIOutput(parsedTr.data!, parsedNu.data!);
    assert(unifiedCheck.success === true, "Unificación supera la validación Zod integral original (planningAIOutputSchema)");

    // =========================================================================
    // CASOS 1 y 4: Ambas llamadas terminan correctamente Y se ejecutan en paralelo real
    // =========================================================================
    console.log("\n▶ [CASOS 1 y 4] Ejecución paralela real y finalización conjunta exitosa...");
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
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              try {
                await waitOrAbort(80, params.config?.abortSignal);
                return {
                  text: isTraining ? trainingOnlyJson : nutritionOnlyJson,
                  usageMetadata: {
                    promptTokenCount: isTraining ? 4500 : 1200,
                    candidatesTokenCount: isTraining ? 7200 : 6800,
                  },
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

      assert(res.success === true, "Caso 1: ambas llamadas terminan correctamente");
      assert(maxInFlight === 2, `Caso 4: concurrencia simultánea real verificada (maxInFlight=${maxInFlight})`);
      assert(
        wallMs >= 75 && wallMs < 150,
        `Caso 4: dos llamadas de 80ms completan en paralelo en ${wallMs}ms (<150ms, no secuencial >=160ms)`
      );
      assert(
        seenSchemas.includes(TRAINING_AI_RESPONSE_SCHEMA) &&
          seenSchemas.includes(NUTRITION_AI_RESPONSE_SCHEMA),
        "Caso 1: cada llamada recibió su propio esquema Structured Output específico"
      );
      assert(
        res.metrics?.promptTokens === 5700 && res.metrics?.completionTokens === 14000,
        `Caso 1: métricas combinadas exactas (prompt=${res.metrics?.promptTokens}, completion=${res.metrics?.completionTokens})`
      );
      assert(
        res.partes.training.attempts === 1 && res.partes.nutrition.attempts === 1,
        `Caso 1: diagnósticos individuales registrados (training=${res.partes.training.elapsedMs}ms, nutrition=${res.partes.nutrition.elapsedMs}ms)`
      );
    }

    // =========================================================================
    // CASO 2: Entrenamiento termina antes que nutrición
    // =========================================================================
    console.log("\n▶ [CASO 2] Entrenamiento termina antes que nutrición...");
    {
      const completionOrder: string[] = [];
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              await waitOrAbort(isTraining ? 25 : 90, params.config?.abortSignal);
              return {
                text: isTraining ? trainingOnlyJson : nutritionOnlyJson,
                usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 3000 },
              };
            },
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts, {
        onPartComplete: (diag) => completionOrder.push(diag.part),
      });
      assert(res.success === true, "Caso 2: operación completa exitosamente cuando ambas finalizan");
      assert(
        completionOrder[0] === "training" && completionOrder[1] === "nutrition",
        `Caso 2: training terminó antes que nutrition (orden: ${completionOrder.join(" -> ")}, tiempos: ${res.partes.training.elapsedMs}ms vs ${res.partes.nutrition.elapsedMs}ms)`
      );
    }

    // =========================================================================
    // CASO 3: Nutrición termina antes que entrenamiento
    // =========================================================================
    console.log("\n▶ [CASO 3] Nutrición termina antes que entrenamiento...");
    {
      const completionOrder: string[] = [];
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              await waitOrAbort(isTraining ? 90 : 25, params.config?.abortSignal);
              return {
                text: isTraining ? trainingOnlyJson : nutritionOnlyJson,
                usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 3000 },
              };
            },
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts, {
        onPartComplete: (diag) => completionOrder.push(diag.part),
      });
      assert(res.success === true, "Caso 3: operación completa exitosamente cuando ambas finalizan");
      assert(
        completionOrder[0] === "nutrition" && completionOrder[1] === "training",
        `Caso 3: nutrition terminó antes que training (orden: ${completionOrder.join(" -> ")}, tiempos: ${res.partes.nutrition.elapsedMs}ms vs ${res.partes.training.elapsedMs}ms)`
      );
    }

    // =========================================================================
    // CASO 5: Entrenamiento falla y nutrición se cancela de inmediato
    // =========================================================================
    console.log("\n▶ [CASO 5] Entrenamiento falla y nutrición se cancela...");
    {
      let nutritionSignalAborted: boolean = false;
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              if (isTraining) {
                await waitOrAbort(20, params.config?.abortSignal);
                throw makeHttpError(400, "INVALID_ARGUMENT");
              }
              params.config?.abortSignal?.addEventListener("abort", () => {
                nutritionSignalAborted = true;
              });
              await waitOrAbort(5000, params.config?.abortSignal);
              return { text: nutritionOnlyJson };
            },
          },
        }
      );

      const t0 = Date.now();
      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      const elapsed = Date.now() - t0;

      assert(res.success === false && res.errorCode === "INVALID_REQUEST", "Caso 5: retorna fallo controlado de training");
      assert(Boolean(nutritionSignalAborted), "Caso 5: AbortSignal de nutrition fue cancelado inmediatamente");
      assert(
        res.partes.nutrition.cancelledBySibling === true && elapsed < 500,
        `Caso 5: nutrition se detuvo en ${elapsed}ms sin esperar los 5000ms`
      );
    }

    // =========================================================================
    // CASO 6: Nutrición falla y entrenamiento se cancela de inmediato
    // =========================================================================
    console.log("\n▶ [CASO 6] Nutrición falla y entrenamiento se cancela...");
    {
      let trainingSignalAborted: boolean = false;
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              if (!isTraining) {
                await waitOrAbort(20, params.config?.abortSignal);
                throw makeHttpError(403, "PERMISSION_DENIED");
              }
              params.config?.abortSignal?.addEventListener("abort", () => {
                trainingSignalAborted = true;
              });
              await waitOrAbort(5000, params.config?.abortSignal);
              return { text: trainingOnlyJson };
            },
          },
        }
      );

      const t0 = Date.now();
      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      const elapsed = Date.now() - t0;

      assert(res.success === false && res.errorCode === "AUTH_ERROR", "Caso 6: retorna fallo controlado de nutrition");
      assert(Boolean(trainingSignalAborted), "Caso 6: AbortSignal de training fue cancelado inmediatamente");
      assert(
        res.partes.training.cancelledBySibling === true && elapsed < 500,
        `Caso 6: training se detuvo en ${elapsed}ms sin esperar los 5000ms`
      );
    }

    // =========================================================================
    // CASO 8: Error 503 activa los reintentos autorizados con backoff y presupuesto >=45s
    // =========================================================================
    console.log("\n▶ [CASO 8] Error 503 activa reintentos controlados con backoff...");
    {
      let fakeClock = 1_000_000;
      const sleeps: number[] = [];
      let trCalls = 0;
      let nuCalls = 0;

      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              fakeClock += 500;
              if (isTraining) {
                trCalls++;
                if (trCalls <= 2) throw makeHttpError(503, "UNAVAILABLE");
                return { text: trainingOnlyJson, usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 3000 } };
              } else {
                nuCalls++;
                if (nuCalls === 1) throw makeHttpError(503, "UNAVAILABLE");
                return { text: nutritionOnlyJson, usageMetadata: { promptTokenCount: 800, candidatesTokenCount: 2800 } };
              }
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
      assert(res.success === true, "Caso 8: ambas ramas se recuperan tras errores 503 transitorios");
      assert(
        trCalls === 3 && nuCalls === 2,
        `Caso 8: training ejecutó 3 intentos y nutrition 2 intentos (tr=${trCalls}, nu=${nuCalls})`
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
      let trCalls = 0;
      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              if (isTraining) {
                trCalls++;
                throw makeHttpError(429, "RESOURCE_EXHAUSTED");
              }
              await waitOrAbort(2000, params.config?.abortSignal);
              return { text: nutritionOnlyJson };
            },
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      assert(res.success === false && res.errorCode === "RATE_LIMIT", "Caso 9: 429 clasificado como RATE_LIMIT");
      assert(trCalls === 1, `Caso 9: 0 reintentos ante 429 (intentos ejecutados: ${trCalls})`);
    }

    // =========================================================================
    // CASO 10: Timeout global cancela ambas llamadas y limpia temporizadores
    // =========================================================================
    console.log("\n▶ [CASO 10] Timeout global cancela ambas llamadas...");
    {
      let trAborted: boolean = false;
      let nuAborted: boolean = false;

      const provider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              params.config?.abortSignal?.addEventListener("abort", () => {
                if (isTraining) trAborted = true;
                else nuAborted = true;
              });
              return new Promise(() => {}); // Nunca responde
            },
          },
        }
      );

      const res = await provider.generateParallelPlan(sampleInput, splitPrompts);
      assert(res.success === false && res.isTimeout === true && res.errorCode === "TIMEOUT", "Caso 10: retorna TIMEOUT global");
      assert(Boolean(trAborted) && Boolean(nuAborted), "Caso 10: AbortSignal canceló realmente ambas llamadas colgadas");
      assert(
        res.partes.training.attempts === 1 && res.partes.nutrition.attempts === 1,
        "Caso 10: 0 reintentos tras agotamiento del presupuesto global"
      );
    }

    // =========================================================================
    // CONTROL DE CUOTA AI_MAX_RPM (SECCIÓN 8)
    // =========================================================================
    console.log("\n▶ [SECCIÓN 8] Control de cuota AI_MAX_RPM agrupa las 2 llamadas en 1 generación...");
    {
      const limiter = new ParallelAIRateLimiter({
        maxRpm: 4,
        maxConcurrentGenerations: 2,
        enforceInTest: true,
      });

      const r1 = limiter.tryReserveGenerationCalls({ generationKey: "gen-1", socioId: "s1", callCount: 2, now: 1000 });
      assert(r1.allowed === true && r1.remainingRpm === 2, "Primera generación paralela reserva 2 llamadas de 4 RPM");
      limiter.releaseGeneration("gen-1");

      const r2 = limiter.tryReserveGenerationCalls({ generationKey: "gen-2", socioId: "s1", callCount: 2, now: 2000 });
      assert(r2.allowed === true && r2.remainingRpm === 0, "Segunda generación paralela consume las 2 RPM restantes");
      limiter.releaseGeneration("gen-2");

      const r3 = limiter.tryReserveGenerationCalls({ generationKey: "gen-3", socioId: "s1", callCount: 2, now: 3000 });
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

      // CASO 7 + 11: Nutrición devuelve Zod inválido (<20 recetas) mientras training es válido -> rechaza propuesta completa, 0 escrituras parciales
      let siblingAbortedOnZod: boolean = false;
      const badNutritionJson = JSON.stringify({
        planAlimentacion: {
          ...fullPlan.planAlimentacion,
          recetas: fullPlan.planAlimentacion.recetas.slice(0, 3), // Inválido (< 20 recetas)
        },
        evaluacionSeguridad: {
          requiresHumanReview: true,
          banderasAdvertencia: [],
          alergiasDetectadasYMitigadas: [],
        },
      });

      const badZodProvider = new GeminiAIPlanningProvider(
        "fake-prod-key-parallel-suite",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              if (!isTraining) {
                return { text: badNutritionJson };
              }
              params.config?.abortSignal?.addEventListener("abort", () => {
                siblingAbortedOnZod = true;
              });
              await waitOrAbort(2000, params.config?.abortSignal);
              return { text: trainingOnlyJson };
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
        "Caso 7: una respuesta Zod inválida rechaza la propuesta completa"
      );
      assert(Boolean(siblingAbortedOnZod), "Caso 7: validación Zod temprana canceló la llamada hermana en vuelo");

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

      // CASOS 12, 13, 14, 15, 16: Generación paralela completa -> unificación -> Zod integral -> Catálogo -> Safety Evaluator -> HITL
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
              const isTraining = params.config?.responseSchema === TRAINING_AI_RESPONSE_SCHEMA;
              await waitOrAbort(isTraining ? 30 : 45, params.config?.abortSignal);
              return {
                text: isTraining ? trainingOnlyJson : nutritionWithAllergenFlagJson,
                usageMetadata: {
                  promptTokenCount: isTraining ? 4200 : 1100,
                  candidatesTokenCount: isTraining ? 7100 : 6900,
                },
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
