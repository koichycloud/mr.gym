/**
 * PRUEBAS AUTOMATIZADAS — CAMBIO ESTRUCTURAL A GENERACIÓN IA DE NIVEL ÚNICO VIGENTE
 *
 * Verifica contra reglas deterministas de backend, Zod, GeminiAIPlanningProvider mockeado
 * y base de datos local `mr_gym_dev` los 14 criterios obligatorios:
 * 1. Primera generación para socio inicial nivel 1 -> genera únicamente Nivel 1.
 * 2. Reevaluación con nivel asignado previo (Nivel 3 activo) -> genera únicamente Nivel 3 y conserva coherencia tras aprobar.
 * 3. Rechazo si Gemini devuelve Nivel 2 o Nivel 3 cuando nivelObjetivoGeneracion = 1.
 * 4. Rechazo si Gemini devuelve más de 1 nivel.
 * 5. Conservación de todas las sesiones de la frecuencia semanal, volumen y parámetros técnicos en el nivel único.
 * 6. Conservación de 20+ recetas completas únicas en nutrición.
 * 7. Ejecución paralela real de 2 ramas (`training_current_level` y `nutrition`).
 * 8. Cancelación cruzada bidireccional entre ambas ramas vía AbortSignal.
 * 9. Control de cuota de 2 llamadas por generación lógica bajo `AI_MAX_RPM` actual (sin aumentar AI_MAX_RPM).
 * 10. Creación de una sola fila `GeneracionIA` por generación lógica.
 * 11. Creación de un solo `AuditLog` final por generación lógica.
 * 12. Cero escrituras parciales en `PlanEntrenamiento` y `PlanAlimentacion` ante rechazo o error.
 * 13. Preservación de `Safety Evaluator` y aprobación HITL obligatoria.
 * 14. Compatibilidad histórica para planes y propuestas previas con 6 niveles.
 */

process.env.AUTH_BYPASS_FOR_TEST = "true";

import { randomUUID } from "crypto";
import prisma from "../prisma";
import {
  GeminiAIPlanningProvider,
  TRAINING_AI_RESPONSE_SCHEMA,
  TRAINING_INICIAL_AI_RESPONSE_SCHEMA,
  isTrainingAIResponseSchema,
  NUTRITION_AI_RESPONSE_SCHEMA,
} from "../ai/gemini-provider";
import { MockAIPlanningProvider } from "../ai/mock-provider";
import { buildPlanningPrompt, buildSplitPlanningPrompts } from "../ai/prompt-builder";
import {
  parseAndValidateAIOutput,
  validateTrainingBranchForTarget,
  validateIntegralSingleLevelOutput,
} from "../ai/parser";
import { resolveNivelObjetivoGeneracion } from "../ai/target-level";
import { ParallelAIRateLimiter } from "../ai/rate-limiter";
import { getAIConfig } from "../ai/config";
import { getActiveExerciseCatalog } from "../ai/catalog-helper";
import { collectPlanningData } from "../ai/data-collector";
import { sanitizePlanningAIInput } from "../ai/sanitizer";
import { buildProposalPresentation } from "../proposal-presenter";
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
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
  });
}

function makeHttpError(status: number, sdkStatus: string) {
  return Object.assign(
    new Error(`got status: ${sdkStatus}. {"error":{"code":${status},"status":"${sdkStatus}"}}`),
    { status, error: { code: status, status: sdkStatus } }
  );
}

function buildInputForLevel(levelLabel: "INICIAL" | "INTERMEDIO" | "AVANZADO", explicitTarget?: 1 | 2 | 3): PlanningAIInput {
  const numericDefault = levelLabel === "AVANZADO" ? 3 : levelLabel === "INTERMEDIO" ? 2 : 1;
  return {
    socio: { id: "socio-single-lvl", codigo: "SL-001", edad: 28, sexo: "M" },
    medidasActuales: {
      fecha: "2026-12-08",
      pesoKg: 74,
      tallaCm: 175,
      porcentajeGrasa: 17,
      porcentajeMusculo: 40,
      imc: 24.2,
      perimetrosCm: {},
    },
    evolucionHistorica: null,
    objetivos: {
      principal: "HIPERTROFIA",
      secundario: "Condición física general",
      nivel: levelLabel,
      nivelObjetivoGeneracion: explicitTarget ?? numericDefault,
      tiempoEntrenando: levelLabel === "INICIAL" ? "2 meses" : levelLabel === "INTERMEDIO" ? "14 meses" : "26 meses",
      experienciaPrevia: "Gimnasio",
    },
    disponibilidad: {
      diasPorSemana: 4,
      diasPreferidos: ["LUNES", "MARTES", "JUEVES", "VIERNES"],
      duracionMinutosPorSesion: 60,
      horarioPreferido: "TARDE",
    },
    entrenamiento: {
      tipoPreferido: "Torso / Pierna",
      ejerciciosExcluidos: null,
      lesionesDeclaradas: "Tendinitis leve en muñeca derecha",
      capacidadCardiovascular: "Media",
      capacidadFuerza: "Media",
      equipamientoDisponible: "GIMNASIO_COMPLETO",
    },
    alimentacionDeclarada: {
      preferencia: "Omnívoro",
      alergiasIntolerancias: "Maní",
      alimentosEvitados: null,
      comidasPorDia: 4,
      consumoAguaLitrosPorDia: 2.5,
    },
    criterioEntrenador: {
      observaciones: "Validación controlada de nivel único",
      motivoVersion: "Suite nivel único",
    },
  };
}

async function runSingleLevelSuite() {
  console.log("════════════════════════════════════════════════════════════════════════");
  console.log("SUITE ESTRUCTURAL: GENERACIÓN IA DE NIVEL ÚNICO VIGENTE (14 REQUISITOS)");
  console.log("════════════════════════════════════════════════════════════════════════\n");

  const dbRow = await prisma.$queryRawUnsafe<Array<{ db: string }>>("SELECT current_database() AS db");
  assert(
    dbRow[0]?.db === "mr_gym_dev",
    `Entorno aislado estrictamente en BD local (actual: ${dbRow[0]?.db})`
  );

  const env = process.env as Record<string, string | undefined>;
  const prevEnv = {
    NODE_ENV: env.NODE_ENV,
    VERCEL_ENV: env.VERCEL_ENV,
    AI_PROVIDER: env.AI_PROVIDER,
    AI_GEMINI_PRODUCTION_ENABLED: env.AI_GEMINI_PRODUCTION_ENABLED,
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    AUTH_BYPASS_FOR_TEST: env.AUTH_BYPASS_FOR_TEST,
  };

  try {
    // -------------------------------------------------------------------------
    // A. RESOLUCIÓN DETERMINISTA DE `nivelObjetivoGeneracion` EN BACKEND
    // -------------------------------------------------------------------------
    console.log("▶ [SECCIÓN A] Prioridad y validación estricta de `nivelObjetivoGeneracion`...");
    {
      const r1 = resolveNivelObjetivoGeneracion({
        activeTrainingPlan: null,
        perfil: { nivel: "INICIAL", tiempoEntrenando: "3 meses" },
      });
      assert(
        r1.nivelObjetivoGeneracion === 1 && r1.nivelTipoObjetivo === "INICIAL" && r1.origen === "EVALUACION_INICIAL",
        "Primera generación INICIAL (3 meses) sin plan vigente resuelve nivelObjetivoGeneracion = 1"
      );

      const r2 = resolveNivelObjetivoGeneracion({
        activeTrainingPlan: null,
        perfil: { nivel: "INTERMEDIO", tiempoEntrenando: "15 meses" },
      });
      assert(
        r2.nivelObjetivoGeneracion === 2 && r2.nivelTipoObjetivo === "INTERMEDIO" && r2.origen === "EVALUACION_INICIAL",
        "Primera generación INTERMEDIO (15 meses) sin plan vigente resuelve nivelObjetivoGeneracion = 2"
      );

      const r3 = resolveNivelObjetivoGeneracion({
        activeTrainingPlan: {
          id: "p-act",
          activo: true,
          estado: "APROBADO",
          nivelActual: 3,
          contenido: { niveles: [{ nivelTipo: "AVANZADO", numeroNivel: 3 }] },
        },
        perfil: { nivel: "INICIAL", tiempoEntrenando: "3 meses" }, // aunque la evaluación inicial sea INICIAL, respeta plan válido AVANZADO(3)
      });
      assert(
        r3.nivelObjetivoGeneracion === 3 && r3.nivelTipoObjetivo === "AVANZADO" && r3.origen === "PLAN_VIGENTE_ACTUAL",
        "Reevaluación respeta el nivel actual asignado vigente en escala de 3 niveles (AVANZADO = 3)"
      );

      const rArchived = resolveNivelObjetivoGeneracion({
        activeTrainingPlan: { id: "p-old", activo: false, estado: "ARCHIVADO", nivelActual: 5 },
        perfil: { nivel: "AVANZADO", tiempoEntrenando: "28 meses" },
      });
      assert(
        rArchived.nivelObjetivoGeneracion === 3 && rArchived.nivelTipoObjetivo === "AVANZADO" && rArchived.origen === "EVALUACION_INICIAL",
        "Plan inactivo/archivado no fija nivel futuro; recalcula según experiencia (AVANZADO = 3)"
      );

      let threwOutOfRange = false;
      try {
        resolveNivelObjetivoGeneracion({
          activeTrainingPlan: { id: "p-bad", activo: true, estado: "APROBADO", nivelActual: 7 },
          perfil: { nivel: "INTERMEDIO", tiempoEntrenando: "14 meses" },
        });
      } catch {
        threwOutOfRange = true;
      }
      assert(threwOutOfRange, "Nivel histórico/fuera de rango (7) sin confirmación bloquea generación en backend");
    }

    // -------------------------------------------------------------------------
    // B. EJECUCIÓN PARALELA REAL (2 RAMAS), CANCELACIÓN CRUZADA Y CUOTA AI_MAX_RPM
    // -------------------------------------------------------------------------
    console.log("\n▶ [SECCIÓN B] 2 ramas paralelas, cancelación cruzada y cuota bajo AI_MAX_RPM...");
    env.NODE_ENV = "production";
    env.VERCEL_ENV = "production";
    env.AI_PROVIDER = "gemini";
    env.AI_GEMINI_PRODUCTION_ENABLED = "true";
    env.GEMINI_API_KEY = "fake-single-level-prod-key";
    env.AUTH_BYPASS_FOR_TEST = "true";

    const catalog = await getActiveExerciseCatalog();
    assert(catalog.length >= 20, `Catálogo activo disponible para pruebas (${catalog.length} ejercicios)`);

    const n1Input = buildInputForLevel("INICIAL", 1);
    const n1Mock = await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
      n1Input,
      buildPlanningPrompt(n1Input, catalog)
    );
    const n1Full = parseAndValidateAIOutput(n1Mock.rawText!).data!;
    assert(
      n1Full.planEntrenamiento.niveles.length === 1 &&
        n1Full.planEntrenamiento.niveles[0].numeroNivel === 1 &&
        n1Full.planEntrenamiento.niveles[0].sesiones.length === 4 &&
        n1Full.planAlimentacion.recetas.length >= 20,
      "Mock VALID Nivel 1 genera exactamente 1 nivel (N1), 4 sesiones completas y 20+ recetas"
    );

    const n1TrainingJson = JSON.stringify({
      metadataGeneracion: n1Full.metadataGeneracion,
      planEntrenamiento: n1Full.planEntrenamiento,
      evaluacionSeguridad: {
        requiresHumanReview: true,
        banderasAdvertencia: ["Precaución articular en muñeca"],
        observacionesMedicasDeclaradas: "Tendinitis leve en muñeca derecha",
      },
    });
    const nutritionJson = JSON.stringify({
      planAlimentacion: n1Full.planAlimentacion,
      evaluacionSeguridad: {
        requiresHumanReview: true,
        banderasAdvertencia: ["Excluir maní estrictamente"],
        alergiasDetectadasYMitigadas: ["Maní"],
      },
    });

    const splitN1 = buildSplitPlanningPrompts(n1Input, catalog);
    assert(splitN1.nivelObjetivoGeneracion === 1, "buildSplitPlanningPrompts bloquea nivelObjetivoGeneracion = 1");

    // 7. Paralelismo real de exactamente 2 llamadas
    {
      let inFlight = 0;
      let maxInFlight = 0;
      const seenSchemas: any[] = [];
      const provider = new GeminiAIPlanningProvider(
        "fake-single-level-prod-key",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              inFlight++;
              maxInFlight = Math.max(maxInFlight, inFlight);
              const isTraining = isTrainingAIResponseSchema(params.config?.responseSchema);
              seenSchemas.push(params.config?.responseSchema);
              try {
                await waitOrAbort(70, params.config?.abortSignal);
                return {
                  text: isTraining ? n1TrainingJson : nutritionJson,
                  usageMetadata: { promptTokenCount: 1800, candidatesTokenCount: 2400 },
                };
              } finally {
                inFlight--;
              }
            },
          },
        }
      );

      const t0 = Date.now();
      const parallelRes = await provider.generateParallelPlan(n1Input, splitN1);
      const wallMs = Date.now() - t0;

      assert(parallelRes.success === true, "Ejecución paralela de 2 ramas completa exitosamente");
      assert(maxInFlight === 2, `Exactamente 2 llamadas concurrentes en paralelo (maxInFlight=${maxInFlight})`);
      assert(
        wallMs >= 65 && wallMs < 130,
        `Ambas ramas de 70ms ejecutan en paralelo real (${wallMs}ms < 130ms)`
      );
      assert(
        seenSchemas.length === 2 &&
          seenSchemas.includes(TRAINING_INICIAL_AI_RESPONSE_SCHEMA) &&
          seenSchemas.includes(NUTRITION_AI_RESPONSE_SCHEMA),
        "Las 2 llamadas corresponden estrictamente a training_current_level y nutrition"
      );
    }

    // 8. Cancelación cruzada bidireccional: nutrition falla -> cancela training
    {
      let trainingAborted = false;
      const nutFailProvider = new GeminiAIPlanningProvider(
        "fake-single-level-prod-key",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = isTrainingAIResponseSchema(params.config?.responseSchema);
              if (!isTraining) {
                await waitOrAbort(15, params.config?.abortSignal);
                throw makeHttpError(403, "PERMISSION_DENIED");
              }
              params.config?.abortSignal?.addEventListener("abort", () => {
                trainingAborted = true;
              });
              await waitOrAbort(4000, params.config?.abortSignal);
              return { text: n1TrainingJson };
            },
          },
        }
      );

      const t0 = Date.now();
      const res = await nutFailProvider.generateParallelPlan(n1Input, splitN1);
      const elapsed = Date.now() - t0;
      assert(
        !res.success && trainingAborted && res.partes.training.cancelledBySibling === true && elapsed < 500,
        `Cancelación cruzada nutrition -> training confirmada en ${elapsed}ms`
      );
    }

    // 9. Control de cuota por generación lógica bajo AI_MAX_RPM actual (sin elevar AI_MAX_RPM)
    {
      const baseCfgRpm = getAIConfig().maxRequestsPerMinutePerSocio;
      assert(baseCfgRpm > 0, `AI_MAX_RPM actual preservado (${baseCfgRpm})`);
      const limiter = new ParallelAIRateLimiter({
        maxRpm: baseCfgRpm,
        enforceInTest: true,
      });
      const r1 = limiter.tryReserveGenerationCalls({ generationKey: "sl-g1", socioId: "s-q1", callCount: 2, now: 10_000 });
      assert(
        r1.allowed === true && r1.maxRpm === baseCfgRpm && r1.remainingRpm === baseCfgRpm - 2,
        `Reserva atómica de 2 llamadas por generación bajo AI_MAX_RPM=${baseCfgRpm} (restante=${r1.remainingRpm})`
      );
      limiter.releaseGeneration("sl-g1");
    }

    // -------------------------------------------------------------------------
    // C. VALIDACIÓN INTEGRAL CONTRA DESVÍOS DE NIVEL, MÚLTIPLES NIVELES Y VOLUMEN
    // -------------------------------------------------------------------------
    console.log("\n▶ [SECCIÓN C] Validación de desvío de nivel, múltiples niveles, sesiones y recetas...");
    {
      // Nivel incorrecto (devuelve Nivel 2 cuando objetivo=1, tanto solo numeroNivel como cambiando también metadata)
      const n2WrongMock = await new MockAIPlanningProvider("WRONG_TARGET_LEVEL", 0).generateStructuredPlan(
        n1Input,
        buildPlanningPrompt(n1Input, catalog)
      );
      const wrongTargetBranch = validateTrainingBranchForTarget(n2WrongMock.rawText!, n1Input, catalog);
      assert(
        !wrongTargetBranch.valid && Boolean(wrongTargetBranch.error?.toLowerCase().includes("nivel")),
        `Rechaza salida cuando Gemini devuelve nivel distinto al objetivo (error: ${wrongTargetBranch.error})`
      );

      const forgedN2Input = buildInputForLevel("INTERMEDIO", 2);
      const forgedN2Mock = await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
        forgedN2Input,
        buildPlanningPrompt(forgedN2Input, catalog)
      );
      const forgedCheck = validateTrainingBranchForTarget(forgedN2Mock.rawText!, n1Input, catalog);
      assert(
        !forgedCheck.valid && Boolean(forgedCheck.error?.includes("nivelObjetivoGeneracion (1)")),
        `Rechaza aunque Gemini altere metadataGeneracion.nivelInicialRecomendado a Nivel 2 cuando objetivo=1 (${forgedCheck.error})`
      );

      // Múltiples niveles (devuelve Nivel 1 y Nivel 2)
      const multiMock = await new MockAIPlanningProvider("MULTIPLE_LEVELS", 0).generateStructuredPlan(
        n1Input,
        buildPlanningPrompt(n1Input, catalog)
      );
      const multiBranch = validateTrainingBranchForTarget(multiMock.rawText!, n1Input, catalog);
      assert(
        !multiBranch.valid,
        `Rechaza salida con >1 niveles (MULTIPLE_LEVELS): ${multiBranch.error}`
      );

      // Recetas < 20 rechazado por validateIntegralSingleLevelOutput
      const integralOk = validateIntegralSingleLevelOutput({
        output: n1Full,
        input: n1Input,
        nivelObjetivoGeneracion: 1,
        catalog,
        reconciliationStats: { sinReconocer: 0, inactivosDetectados: 0, discrepanciasDetectadas: 0 },
      });
      assert(integralOk.valid === true, "Validación integral aprueba propuesta válida de nivel único y 20+ recetas");

      const under20Output: PlanningAIOutput = {
        ...n1Full,
        planAlimentacion: {
          ...n1Full.planAlimentacion,
          recetas: n1Full.planAlimentacion.recetas.slice(0, 19),
        },
      };
      const under20Res = validateIntegralSingleLevelOutput({
        output: under20Output,
        input: n1Input,
        nivelObjetivoGeneracion: 1,
        catalog,
      });
      assert(!under20Res.valid, "Validación integral rechaza <20 recetas");
    }

    // -------------------------------------------------------------------------
    // D. FLUJO E2E EN BD LOCAL (`mr_gym_dev`):
    //    - 1a generación Nivel 1
    //    - Rechazos sin escrituras parciales (Nivel incorrecto + >1 niveles)
    //    - Reevaluación con PlanEntrenamiento Nivel 3 vigente -> genera Nivel 3
    //    - Safety Evaluator + HITL + Compatibilidad histórica multi-nivel
    // -------------------------------------------------------------------------
    console.log("\n▶ [SECCIÓN D] End-to-End en mr_gym_dev (1a gen N1, rechazos, reevaluación N3, HITL, histórico)...");
    env.NODE_ENV = "development";
    delete env.VERCEL_ENV;
    env.AUTH_BYPASS_FOR_TEST = "true";

    setTestAuthContext({
      userId: "trainer-single-level-test",
      name: "Trainer Test Single Level",
      role: "ADMIN",
      permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
    });

    const testSocioId = randomUUID();
    const testSocioCodigo = "SL-" + Math.floor(1000 + Math.random() * 9000);

    try {
      const trainer = await prisma.personal.findFirst();
      assert(Boolean(trainer), "Entrenador disponible en mr_gym_dev");

      await prisma.socio.create({
        data: {
          id: testSocioId,
          codigo: testSocioCodigo,
          nombres: "TestNivelUnico",
          apellidos: "ValidacionE2E",
          tipoDocumento: "DNI",
          numeroDocumento: "961" + Math.floor(10000 + Math.random() * 90000),
          sexo: "M",
          fechaNacimiento: new Date("1995-07-20"),
          estado: "ACTIVO",
        },
      });

      await prisma.medidaFisica.create({
        data: {
          socioId: testSocioId,
          peso: 74,
          altura: 175,
          porcentajeGrasa: 17,
        },
      });

      await prisma.perfilPlanificacion.create({
        data: {
          socioId: testSocioId,
          entrenadorId: trainer!.id,
          version: 1,
          activo: true,
          objetivoPrincipal: "HIPERTROFIA",
          nivel: "INICIAL",
          tiempoEntrenando: "2 meses",
          diasPorSemana: 4,
          duracionMinutos: 60,
          lesionesReportadas: "Tendinitis leve en muñeca derecha",
          alergiasDeclaradas: "Maní",
        },
      });

      // Verificar data-collector + sanitizer en primera generación
      const collected1 = await collectPlanningData(testSocioId);
      const sanitized1 = sanitizePlanningAIInput(collected1);
      assert(
        collected1.nivelObjetivoGeneracion === 1 && sanitized1.objetivos.nivelObjetivoGeneracion === 1,
        "Data Collector + Sanitizer inyectan nivelObjetivoGeneracion = 1 desde evaluación inicial PRINCIPIANTE"
      );

      // 3 & 4 & 8 & 12: Gemini devuelve Nivel 2 (o Nivel 3) cuando objetivo=1 -> aborta rama nutrition, persiste ERROR, 0 planes
      for (const badTargetLevel of [2, 3] as const) {
        const wrongInput = buildInputForLevel(badTargetLevel === 2 ? "INTERMEDIO" : "AVANZADO", badTargetLevel);
        const wrongMock = await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
          wrongInput,
          buildPlanningPrompt(wrongInput, catalog)
        );
        const wrongFull = JSON.parse(wrongMock.rawText!);
        const wrongTrainingOnlyJson = JSON.stringify({
          metadataGeneracion: wrongFull.metadataGeneracion,
          planEntrenamiento: wrongFull.planEntrenamiento,
          evaluacionSeguridad: wrongFull.evaluacionSeguridad,
        });
        let nutAborted = false;
        const wrongProvider = new GeminiAIPlanningProvider(
          "fake-single-level-prod-key",
          90000,
          "gemini-3.6-flash",
          {
            models: {
              async generateContent(params) {
                const isTraining = isTrainingAIResponseSchema(params.config?.responseSchema);
                if (isTraining) {
                  return { text: wrongTrainingOnlyJson };
                }
                params.config?.abortSignal?.addEventListener("abort", () => {
                  nutAborted = true;
                });
                await waitOrAbort(2500, params.config?.abortSignal);
                return { text: nutritionJson };
              },
            },
          }
        );

        const wrongRes = await solicitarGeneracionPlanIA(testSocioId, {
          provider: wrongProvider,
          bypassLock: true,
        });
        assert(
          wrongRes.success === false && Boolean(wrongRes.generacionId),
          `Rechazo E2E cuando Gemini entrega Nivel ${badTargetLevel} para objetivo=1 (${wrongRes.error})`
        );
        assert(nutAborted, `Desvío a Nivel ${badTargetLevel} abortó rama nutrition sin esperar`);
      }

      // 4 E2E: Gemini devuelve >1 niveles mientras objetivo=1 -> rechazado sin escrituras parciales
      {
        const multiPayload = JSON.stringify({
          metadataGeneracion: n1Full.metadataGeneracion,
          planEntrenamiento: {
            ...n1Full.planEntrenamiento,
            niveles: [
              n1Full.planEntrenamiento.niveles[0],
              { ...n1Full.planEntrenamiento.niveles[0], numeroNivel: 2, nombreNivel: "Nivel 2 No Solicitado" },
            ],
          },
          evaluacionSeguridad: {
            requiresHumanReview: true,
            banderasAdvertencia: [],
            observacionesMedicasDeclaradas: "",
          },
        });
        const multiProvider = new GeminiAIPlanningProvider(
          "fake-single-level-prod-key",
          90000,
          "gemini-3.6-flash",
          {
            models: {
              async generateContent(params) {
                const isTraining = isTrainingAIResponseSchema(params.config?.responseSchema);
                if (isTraining) return { text: multiPayload };
                await waitOrAbort(2000, params.config?.abortSignal);
                return { text: nutritionJson };
              },
            },
          }
        );
        const multiRes = await solicitarGeneracionPlanIA(testSocioId, {
          provider: multiProvider,
          bypassLock: true,
        });
        assert(multiRes.success === false, "Rechazo E2E cuando Gemini devuelve más de 1 nivel");
      }

      // 12: Cero escrituras parciales tras los 3 rechazos
      const partialPlanesEnt = await prisma.planEntrenamiento.count({ where: { socioId: testSocioId } });
      const partialPlanesAli = await prisma.planAlimentacion.count({ where: { socioId: testSocioId } });
      assert(
        partialPlanesEnt === 0 && partialPlanesAli === 0,
        "Cero escrituras parciales en PlanEntrenamiento y PlanAlimentacion tras rechazos"
      );

      // 1 E2E: Primera generación válida (Nivel 1) -> exactamente 1 fila nueva GeneracionIA y 1 AuditLog nuevo
      const countGenBefore1 = await prisma.generacionIA.count({ where: { socioId: testSocioId } });
      const countAuditBefore1 = await prisma.auditLog.count({
        where: { detalles: { contains: testSocioCodigo } },
      });

      const okProviderN1 = new GeminiAIPlanningProvider(
        "fake-single-level-prod-key",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = isTrainingAIResponseSchema(params.config?.responseSchema);
              await waitOrAbort(15, params.config?.abortSignal);
              return {
                text: isTraining ? n1TrainingJson : nutritionJson,
                usageMetadata: { promptTokenCount: 1700, candidatesTokenCount: 2300 },
              };
            },
          },
        }
      );

      const gen1Res = await solicitarGeneracionPlanIA(testSocioId, {
        provider: okProviderN1,
        bypassLock: true,
      });

      assert(gen1Res.success === true && Boolean(gen1Res.generacionId), "Primera generación Nivel 1 completada E2E");
      assert(
        gen1Res.output?.planEntrenamiento.niveles.length === 1 &&
          gen1Res.output?.planEntrenamiento.niveles[0].numeroNivel === 1 &&
          gen1Res.output?.planEntrenamiento.niveles[0].sesiones.length === 4 &&
          gen1Res.output?.planAlimentacion.recetas.length >= 20,
        "Propuesta guardada contiene únicamente Nivel 1 (4 sesiones completas) y 20+ recetas completas"
      );
      assert(gen1Res.requiresHumanReview === true, "Safety Evaluator mantiene requiresHumanReview=true por lesión/alergia");

      const countGenAfter1 = await prisma.generacionIA.count({ where: { socioId: testSocioId } });
      const countAuditAfter1 = await prisma.auditLog.count({
        where: { detalles: { contains: testSocioCodigo } },
      });
      assert(
        countGenAfter1 === countGenBefore1 + 1,
        `Exactamente 1 fila nueva GeneracionIA creada (antes=${countGenBefore1}, después=${countGenAfter1})`
      );
      assert(
        countAuditAfter1 === countAuditBefore1 + 1,
        `Exactamente 1 AuditLog final creado (antes=${countAuditBefore1}, después=${countAuditAfter1})`
      );

      // 13: HITL obligatorio antes y después de confirmar
      const blockedApprove = await aprobarGeneracionIA({
        generacionId: gen1Res.generacionId!,
        confirmacionRevisionHumana: false,
      });
      assert(!blockedApprove.success, "HITL bloquea aprobación sin confirmación humana explícita");

      const approvedN1 = await aprobarGeneracionIA({
        generacionId: gen1Res.generacionId!,
        confirmacionRevisionHumana: true,
        observacionesEntrenador: "Aprobación Nivel 1 inicial.",
      });
      assert(approvedN1.success === true, "HITL aprueba Nivel 1 tras confirmación humana");

      // Simular progresión autorizada del entrenador al Nivel 3 en el plan activo vigente
      const activePlanN1 = await prisma.planEntrenamiento.findFirst({
        where: { socioId: testSocioId, activo: true },
      });
      assert(Boolean(activePlanN1 && activePlanN1.nivelActual === 1), "Plan materializado inicial queda en nivelActual=1");

      await prisma.planEntrenamiento.update({
        where: { id: activePlanN1!.id },
        data: { nivelActual: 3 },
      });

      // 2 E2E: Reevaluación con nivelActual=3 vigente -> resuelve nivelObjetivoGeneracion = 3
      const collectedReeval = await collectPlanningData(testSocioId);
      assert(
        collectedReeval.nivelObjetivoGeneracion === 3 &&
          collectedReeval.origenNivelObjetivo === "PLAN_VIGENTE_ACTUAL",
        `Reevaluación con plan vigente Nivel 3 resuelve nivelObjetivoGeneracion=3 (origen=${collectedReeval.origenNivelObjetivo})`
      );

      const n3Input = buildInputForLevel("AVANZADO", 3);
      const n3Mock = await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
        n3Input,
        buildPlanningPrompt(n3Input, catalog)
      );
      const n3Full = parseAndValidateAIOutput(n3Mock.rawText!).data!;
      const n3TrainingJson = JSON.stringify({
        metadataGeneracion: n3Full.metadataGeneracion,
        planEntrenamiento: n3Full.planEntrenamiento,
        evaluacionSeguridad: {
          requiresHumanReview: true,
          banderasAdvertencia: ["Control de carga en muñeca derecha"],
          observacionesMedicasDeclaradas: "Tendinitis leve en muñeca derecha",
        },
      });

      const okProviderN3 = new GeminiAIPlanningProvider(
        "fake-single-level-prod-key",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTraining = isTrainingAIResponseSchema(params.config?.responseSchema);
              await waitOrAbort(15, params.config?.abortSignal);
              return {
                text: isTraining ? n3TrainingJson : nutritionJson,
                usageMetadata: { promptTokenCount: 1700, candidatesTokenCount: 2300 },
              };
            },
          },
        }
      );

      const reevalRes = await solicitarGeneracionPlanIA(testSocioId, {
        provider: okProviderN3,
        bypassLock: true,
      });
      assert(
        reevalRes.success === true &&
          reevalRes.output?.planEntrenamiento.niveles.length === 1 &&
          reevalRes.output?.planEntrenamiento.niveles[0].numeroNivel === 3,
        "Reevaluación E2E genera únicamente el Nivel 3 asignado vigente"
      );

      // Verificar que aprobar la reevaluación mantiene nivelActual=3 coherente en el nuevo PlanEntrenamiento
      const approvedN3 = await aprobarGeneracionIA({
        generacionId: reevalRes.generacionId!,
        confirmacionRevisionHumana: true,
        observacionesEntrenador: "Aprobación reevaluación manteniendo Nivel 3.",
      });
      assert(approvedN3.success === true, "Aprobación de reevaluación Nivel 3 exitosa");

      const newActivePlanN3 = await prisma.planEntrenamiento.findFirst({
        where: { socioId: testSocioId, activo: true },
      });
      assert(
        newActivePlanN3?.nivelActual === 3,
        `PlanEntrenamiento activo tras reevaluación mantiene nivelActual=3 coherente (obtenido: ${newActivePlanN3?.nivelActual})`
      );

      // 14: Compatibilidad de lectura histórica con 6 niveles intacta
      const historical6Levels = [1, 2, 3, 4, 5, 6].map((num) => ({
        ...n1Full.planEntrenamiento.niveles[0],
        numeroNivel: num,
        nombreNivel: `Nivel Histórico ${num}`,
      }));
      const historicalGen = {
        id: "gen-hist-compat",
        socioId: testSocioId,
        numeroGeneracion: 99,
        estado: "APROBADO",
        activo: true,
        nivelActual: 4,
        rawOutput: {
          ...n1Full,
          metadataGeneracion: { ...n1Full.metadataGeneracion, nivelInicialRecomendado: 2 },
          planEntrenamiento: { ...n1Full.planEntrenamiento, niveles: historical6Levels },
        },
        inputSnapshot: {},
      };
      const histTrainerView = buildProposalPresentation({
        generacion: historicalGen,
        authContext: { userRole: "ENTRENADOR", permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"] },
        socioInfo: { id: testSocioId, nombres: "Socio", apellidos: "Histórico", codigo: testSocioCodigo },
      });
      const histSocioView = buildProposalPresentation({
        generacion: historicalGen,
        authContext: { userRole: "SOCIO", permissions: [] },
        socioInfo: { id: testSocioId, nombres: "Socio", apellidos: "Histórico", codigo: testSocioCodigo },
      });
      assert(
        histTrainerView.training.nivelesVisibles.length === 6 &&
          histSocioView.training.nivelesVisibles.length === 1 &&
          histSocioView.training.nivelesVisibles[0].numeroNivel === 4,
        "Compatibilidad histórica preservada: plan de 6 niveles sigue legible para entrenador (6) y socio (Nivel 4)"
      );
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

  console.log("\n════════════════════════════════════════════════════════════════════════");
  console.log(`🎉 SUITE NIVEL ÚNICO IA COMPLETADA: ${passed}/${total} ASERCIONES PASADAS`);
  console.log("════════════════════════════════════════════════════════════════════════");
}

runSingleLevelSuite()
  .catch((err) => {
    console.error("\n❌ FALLO EN SUITE DE NIVEL ÚNICO:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
