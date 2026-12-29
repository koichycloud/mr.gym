/**
 * PRUEBAS AUTOMATIZADAS — METODOLOGÍA OFICIAL DE ENTRENAMIENTO DE TRES NIVELES (MR. GYM)
 *
 * Cubre contra base local `mr_gym_dev` y proveedores mockeados (0 consumo de cuota real):
 * 1. Clasificación: 0, 11, 12, 23, 24+ meses; experiencia ausente -> no inventar;
 *    antigüedad de membresía ignorada; inactividad prolongada activa revisión; plan vigente válido conserva nivel.
 * 2. Metodología INICIAL: 4 trimestres con objetivos preservados; pirámides ascendentes y descendentes;
 *    estructura serie por serie coherente sin pesos inventados; rechazo de métodos intermedios/avanzados.
 * 3. Metodología INTERMEDIO: T1 antagonista predominante; T2 hipertrofia; T3 GVT selectivo; T4 consolidación;
 *    rechazo de 10x10 indiscriminado o en T1/T2; respeto de recuperación y Safety Evaluator.
 * 4. Metodología AVANZADO: superseries, series compuestas, series gigantes (>=3 ejercicios);
 *    4 bloques adaptables sin trimestres rígidos; rechazo de mezcla indiscriminada; RPE individual (no automático).
 * 5. Integridad y arquitectura: 2 llamadas paralelas reales (`maxInFlight=2`, `callCount=2`),
 *    cancelación cruzada, presupuesto compartido 90s, reintentos 503, 1 nivel único,
 *    1 GeneracionIA, 1 AuditLog, 0 escrituras parciales, Safety Evaluator, HITL y compatibilidad histórica 1-6 (y PDF).
 */

process.env.AUTH_BYPASS_FOR_TEST = "true";

import { randomUUID } from "crypto";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import prisma from "../prisma";
import { setTestAuthContext } from "../auth-utils";
import {
  INICIAL_TRIMESTRES,
  INTERMEDIO_TRIMESTRES,
  AVANZADO_BLOQUES,
  classifyExperienceMonths,
  classifyMemberFromProfile,
  inspectHistoricalTrainingPlan,
  parseMesesExperienciaFromText,
  resolveNivelTrimestre,
  THREE_LEVEL_DEFINITIONS,
} from "../training-methodology";
import {
  resolveNivelObjetivoGeneracion,
  resolveTargetMethodologyFromInput,
} from "../ai/target-level";
import { buildSplitPlanningPrompts, buildPlanningPrompt } from "../ai/prompt-builder";
import {
  parseAndValidateAIOutput,
  parseAndValidateTrainingAIOutput,
  unifyAndValidateSplitAIOutput,
  validateTrainingBranchForTarget,
  validateIntegralSingleLevelOutput,
} from "../ai/parser";
import { evaluatePlanningSafety } from "../ai/safety-evaluator";
import {
  GeminiAIPlanningProvider,
  TRAINING_AI_RESPONSE_SCHEMA,
  TRAINING_INICIAL_AI_RESPONSE_SCHEMA,
  TRAINING_INTERMEDIO_AI_RESPONSE_SCHEMA,
  TRAINING_AVANZADO_AI_RESPONSE_SCHEMA,
  getTrainingAIResponseSchema,
  isTrainingAIResponseSchema,
  NUTRITION_AI_RESPONSE_SCHEMA,
} from "../ai/gemini-provider";
import { MockAIPlanningProvider } from "../ai/mock-provider";
import { ParallelAIRateLimiter } from "../ai/rate-limiter";
import { getActiveExerciseCatalog } from "../ai/catalog-helper";
import { buildProposalPresentation } from "../proposal-presenter";
import { generateTrainingPlanPDF } from "../pdf-generator";
import { solicitarGeneracionPlanIA, aprobarGeneracionIA } from "../../app/actions/planes-ia";
import { PlanningAIInput } from "../validations";
import ProposalViewerModal from "../../app/components/planificacion/ProposalViewerModal";

let total = 0;
let passed = 0;

function assert(cond: unknown, message: string) {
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
      const err = new Error("Aborted");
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
      const err = new Error("Aborted");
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

function buildInputForThreeLevels(params: {
  nivel: "INICIAL" | "INTERMEDIO" | "AVANZADO";
  mesesExperiencia: number;
  trimestreObjetivo?: 1 | 2 | 3 | 4 | null;
  bloqueEspecializacion?: "DESARROLLO" | "INTENSIFICACION" | "ESPECIALIZACION" | "CONSOLIDACION" | null;
  mesesInactividad?: number | null;
  lesiones?: string | null;
  capacidadFuerza?: string | null;
  capacidadCardiovascular?: string | null;
  diasPorSemana?: number;
}): PlanningAIInput {
  const num = params.nivel === "AVANZADO" ? 3 : params.nivel === "INTERMEDIO" ? 2 : 1;
  const dias = params.diasPorSemana ?? 4;
  return {
    socio: { id: "socio-3lvl-test", codigo: "TL-001", edad: 29, sexo: "M" },
    medidasActuales: {
      fecha: "2026-12-10",
      pesoKg: 75,
      tallaCm: 176,
      porcentajeGrasa: 16,
      porcentajeMusculo: 42,
      imc: 24.2,
      perimetrosCm: {},
    },
    evolucionHistorica: null,
    objetivos: {
      principal: "HIPERTROFIA",
      secundario: "Desarrollo progresivo",
      nivel: params.nivel,
      nivelObjetivoGeneracion: num,
      nivelTipoObjetivo: params.nivel,
      trimestreObjetivo: params.trimestreObjetivo ?? null,
      bloqueEspecializacion: params.bloqueEspecializacion ?? null,
      mesesExperiencia: params.mesesExperiencia,
      mesesInactividad: params.mesesInactividad ?? null,
      inactividadProlongada: (params.mesesInactividad ?? 0) >= 3,
      usarVarianteConservadora:
        (params.mesesInactividad ?? 0) >= 3 ||
        Boolean(params.lesiones) ||
        params.capacidadFuerza === "BAJA" ||
        params.capacidadCardiovascular === "BAJA",
      requiereRevisionClasificacion: (params.mesesInactividad ?? 0) >= 3,
      tiempoEntrenando: `${params.mesesExperiencia} meses`,
      experienciaPrevia: "Entrenamiento en sala",
    },
    disponibilidad: {
      diasPorSemana: dias,
      diasPreferidos: ["LUNES", "MARTES", "JUEVES", "VIERNES"].slice(0, dias) as any,
      duracionMinutosPorSesion: 60,
      horarioPreferido: "TARDE",
    },
    entrenamiento: {
      tipoPreferido: "Fuerza e hipertrofia",
      ejerciciosExcluidos: null,
      lesionesDeclaradas: params.lesiones ?? null,
      capacidadCardiovascular: params.capacidadCardiovascular ?? "MEDIA",
      capacidadFuerza: params.capacidadFuerza ?? "MEDIA",
      equipamientoDisponible: "GIMNASIO_COMPLETO",
    },
    alimentacionDeclarada: {
      preferencia: "Omnívoro",
      alergiasIntolerancias: null,
      alimentosEvitados: null,
      comidasPorDia: 4,
      consumoAguaLitrosPorDia: 2.5,
    },
    criterioEntrenador: {
      observaciones: "Prueba automatizada metodología 3 niveles",
      motivoVersion: "Evaluación metodología oficial",
    },
  };
}

async function runSuite() {
  console.log("═══════════════════════════════════════════════════════════════════════════");
  console.log("SUITE INTEGRAL: METODOLOGÍA OFICIAL DE TRES NIVELES (INICIAL/INTERMEDIO/AVANZADO)");
  console.log("═══════════════════════════════════════════════════════════════════════════\n");

  const dbRow = await prisma.$queryRawUnsafe<Array<{ db: string }>>("SELECT current_database() AS db");
  assert(dbRow[0]?.db === "mr_gym_dev", `Aislamiento estricto en mr_gym_dev (actual=${dbRow[0]?.db})`);

  const catalog = await getActiveExerciseCatalog();
  assert(catalog.length >= 20, `Catálogo activo disponible (${catalog.length} ejercicios)`);

  // =========================================================================
  // 1. CLASIFICACIÓN OFICIAL DE TRES NIVELES Y LÍMITES EXACTOS
  // =========================================================================
  console.log("▶ [SECCIÓN 1] Clasificación exacta (0, 11, 12, 23, 24+ meses, ausencia, membresía, inactividad, plan vigente)...");
  {
    assert(classifyExperienceMonths(0).nivelTipo === "INICIAL", "0 meses -> INICIAL");
    assert(classifyExperienceMonths(11).nivelTipo === "INICIAL", "11 meses -> INICIAL");
    assert(classifyExperienceMonths(12).nivelTipo === "INTERMEDIO", "12 meses -> INTERMEDIO");
    assert(classifyExperienceMonths(23).nivelTipo === "INTERMEDIO", "23 meses -> INTERMEDIO");
    assert(classifyExperienceMonths(24).nivelTipo === "AVANZADO", "24 meses -> AVANZADO");

    assert(parseMesesExperienciaFromText("0 meses") === 0, "Texto '0 meses' -> 0");
    assert(parseMesesExperienciaFromText("11 meses") === 11, "Texto '11 meses' -> 11");
    assert(parseMesesExperienciaFromText("1 año") === 12, "Texto '1 año' -> 12");
    assert(parseMesesExperienciaFromText("23 meses") === 23, "Texto '23 meses' -> 23");
    assert(parseMesesExperienciaFromText("2 años") === 24, "Texto '2 años' -> 24");

    // Experiencia ausente -> NO inventar nivel ni usar antigüedad de membresía
    const missingClass = classifyMemberFromProfile({
      nivel: "AVANZADO",
      tiempoEntrenando: null,
      experienciaPrevia: null,
      socioCreatedAt: new Date("2020-01-01T00:00:00Z"),
      antiguedadMembresiaMeses: 48,
    });
    assert(
      !missingClass.determinable &&
        missingClass.nivelTipo === null &&
        missingClass.requiereClasificacionEntrenador === true,
      "Experiencia ausente no inventa nivel aunque tenga 48 meses de membresía"
    );

    // 0 meses con 36 meses de antigüedad de membresía sigue siendo INICIAL
    const longMemberBeginner = classifyMemberFromProfile({
      nivel: "INICIAL",
      tiempoEntrenando: "0 meses",
      socioCreatedAt: new Date("2023-01-01T00:00:00Z"),
      antiguedadMembresiaMeses: 36,
    });
    assert(
      longMemberBeginner.determinable && longMemberBeginner.nivelTipo === "INICIAL",
      "Antigüedad de membresía (36m) no altera experiencia real (0m -> INICIAL)"
    );

    let threwOnMissing = false;
    try {
      resolveNivelObjetivoGeneracion({
        activeTrainingPlan: null,
        perfil: { nivel: "INTERMEDIO", tiempoEntrenando: null, antiguedadMembresiaMeses: 30 },
      });
    } catch {
      threwOnMissing = true;
    }
    assert(threwOnMissing, "resolveNivelObjetivoGeneracion bloquea generación si falta experiencia real");

    // Inactividad prolongada activa revisión y variante conservadora
    const inactiveRes = resolveNivelObjetivoGeneracion({
      activeTrainingPlan: null,
      perfil: {
        nivel: "INTERMEDIO",
        tiempoEntrenando: "18 meses · Inactividad 8 meses",
        capacidadCardiovascular: "MEDIA",
        capacidadFuerza: "MEDIA",
      },
    });
    assert(
      inactiveRes.inactividadProlongada &&
        inactiveRes.requiereRevisionClasificacion &&
        inactiveRes.usarVarianteConservadora &&
        inactiveRes.trimestreObjetivo === 1,
      "Inactividad prolongada (8m) activa revisión profesional, variante conservadora y Trimestre 1"
    );

    // Plan vigente válido en la nueva escala de 3 niveles conserva su nivel en reevaluación
    const activeValidRes = resolveNivelObjetivoGeneracion({
      activeTrainingPlan: {
        id: "plan-3lvl-activo",
        activo: true,
        estado: "APROBADO",
        nivelActual: 2,
        contenido: { niveles: [{ nivelTipo: "INTERMEDIO", numeroNivel: 2, trimestre: 1 }] },
      },
      perfil: { nivel: "INICIAL", tiempoEntrenando: "4 meses" },
    });
    assert(
      activeValidRes.nivelTipoObjetivo === "INTERMEDIO" &&
        activeValidRes.nivelObjetivoGeneracion === 2 &&
        activeValidRes.origen === "PLAN_VIGENTE_ACTUAL",
      "Plan vigente válido en escala de 3 niveles conserva INTERMEDIO (2) en reevaluación"
    );

    // Plan vigente en escala histórica 1–6 sin confirmación exige revisión profesional
    let blockedLegacyActive = false;
    try {
      resolveNivelObjetivoGeneracion({
        activeTrainingPlan: {
          id: "plan-hist-1-6",
          activo: true,
          estado: "APROBADO",
          nivelActual: 1,
          contenido: {
            niveles: [{ numeroNivel: 1, nombreNivel: "Adaptación Anatómica y Aprendizaje Técnico" }],
          },
        },
        perfil: { nivel: "INICIAL", tiempoEntrenando: "14 meses" },
      });
    } catch {
      blockedLegacyActive = true;
    }
    assert(
      blockedLegacyActive,
      "Plan vigente en escala histórica 1-6 sin confirmación bloquea conversión silenciosa y exige revisión profesional"
    );
  }

  // =========================================================================
  // 2. METODOLOGÍA INICIAL (4 TRIMESTRES + PIRÁMIDES + SIN MÉTODOS AVANZADOS)
  // =========================================================================
  console.log("\n▶ [SECCIÓN 2] Metodología INICIAL (4 trimestres, pirámides asc/desc, rechazo de otros sistemas)...");
  {
    assert(Object.keys(INICIAL_TRIMESTRES).length === 4, "INICIAL conserva los 4 trimestres oficiales");
    assert(
      INICIAL_TRIMESTRES[1].objetivos.some((o) => o.toLowerCase().includes("familiariz")),
      "INICIAL T1 conserva familiarización, adaptación y técnica"
    );
    assert(
      INICIAL_TRIMESTRES[4].objetivos.length === 7,
      "INICIAL T4 conserva integración de las 7 capacidades físicas"
    );

    for (const q of [1, 2, 3, 4] as const) {
      const inInput = buildInputForThreeLevels({
        nivel: "INICIAL",
        mesesExperiencia: q === 1 ? 1 : q === 2 ? 4 : q === 3 ? 7 : 10,
        trimestreObjetivo: q,
      });
      const splitPrompt = buildSplitPlanningPrompts(inInput, catalog);
      assert(
        splitPrompt.nivelTipoObjetivo === "INICIAL" &&
          splitPrompt.trimestreObjetivo === q &&
          !splitPrompt.training.systemPrompt.includes("GVT_10X10") &&
          !splitPrompt.training.systemPrompt.includes("SERIE_GIGANTE"),
        `Prompt INICIAL T${q} excluye metodologías de niveles superiores`
      );

      const mockRes = await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
        inInput,
        buildPlanningPrompt(inInput, catalog)
      );
      const parsed = parseAndValidateAIOutput(mockRes.rawText!);
      assert(
        parsed.success &&
          parsed.data?.planEntrenamiento.niveles.length === 1 &&
          parsed.data.planEntrenamiento.niveles[0].nivelTipo === "INICIAL" &&
          parsed.data.planEntrenamiento.niveles[0].trimestre === q,
        `Mock INICIAL T${q} válido con 1 nivel INICIAL y trimestre=${q}`
      );
      const vBranch = validateTrainingBranchForTarget(
        JSON.stringify({
          metadataGeneracion: parsed.data!.metadataGeneracion,
          planEntrenamiento: parsed.data!.planEntrenamiento,
          evaluacionSeguridad: parsed.data!.evaluacionSeguridad,
        }),
        inInput,
        catalog
      );
      assert(vBranch.valid, `Parser aprueba pirámides ascendentes/descendentes INICIAL T${q}`);
    }

    // Rechazar pirámide con pesos absolutos inventados o progresión invertida
    const initInput = buildInputForThreeLevels({ nivel: "INICIAL", mesesExperiencia: 2, trimestreObjetivo: 1 });
    const validInit = parseAndValidateAIOutput(
      (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(initInput, buildPlanningPrompt(initInput, catalog))).rawText!
    ).data!;

    const badKgPayload = structuredClone(validInit);
    badKgPayload.planEntrenamiento.niveles[0].sesiones[0].ejercicios[0].seriesProgresion![0].cargaRelativa = "80 kg";
    const badKgCheck = validateIntegralSingleLevelOutput({
      output: badKgPayload,
      input: initInput,
      nivelObjetivoGeneracion: 1,
      catalog,
    });
    assert(!badKgCheck.valid, "Rechaza pirámide que inventa pesos absolutos (80 kg)");

    // Rechazar uso de método avanzado/intermedio en INICIAL
    const badSysPayload = structuredClone(validInit);
    (badSysPayload.planEntrenamiento.niveles[0] as any).sistemasAplicados = ["PIRAMIDAL_ASCENDENTE", "SUPERSERIE"];
    const badSysCheck = validateTrainingBranchForTarget(
      JSON.stringify({
        metadataGeneracion: badSysPayload.metadataGeneracion,
        planEntrenamiento: badSysPayload.planEntrenamiento,
        evaluacionSeguridad: badSysPayload.evaluacionSeguridad,
      }),
      initInput,
      catalog
    );
    assert(!badSysCheck.valid, "Rechaza métodos avanzados (SUPERSERIE) dentro de INICIAL");
  }

  // =========================================================================
  // 3. METODOLOGÍA INTERMEDIO (ANTAGONISTA Q1/Q2 + GVT SELECTIVO Q3/Q4 + SEGURIDAD)
  // =========================================================================
  console.log("\n▶ [SECCIÓN 3] Metodología INTERMEDIO (4 trimestres, antagonista, GVT selectivo y seguridad)...");
  {
    assert(Object.keys(INTERMEDIO_TRIMESTRES).length === 4, "INTERMEDIO conserva los 4 trimestres");
    assert(INTERMEDIO_TRIMESTRES[1].sistemasPrincipales[0] === "ANTAGONISTA", "INTERMEDIO T1 es predominantemente ANTAGONISTA");

    // Q1 -> Antagonista válido
    const intQ1 = buildInputForThreeLevels({ nivel: "INTERMEDIO", mesesExperiencia: 13, trimestreObjetivo: 1 });
    const mockIntQ1 = parseAndValidateAIOutput(
      (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(intQ1, buildPlanningPrompt(intQ1, catalog))).rawText!
    ).data!;
    assert(
      mockIntQ1.planEntrenamiento.niveles[0].sistemasAplicados.includes("ANTAGONISTA") &&
        !mockIntQ1.planEntrenamiento.niveles[0].sistemasAplicados.includes("GVT_10X10"),
      "INTERMEDIO T1 aplica sistema ANTAGONISTA sin GVT 10x10"
    );

    // Q2 -> Progresión hipertrofia antagonista
    const intQ2 = buildInputForThreeLevels({ nivel: "INTERMEDIO", mesesExperiencia: 16, trimestreObjetivo: 2 });
    const mockIntQ2 = parseAndValidateAIOutput(
      (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(intQ2, buildPlanningPrompt(intQ2, catalog))).rawText!
    ).data!;
    assert(
      mockIntQ2.planEntrenamiento.niveles[0].trimestre === 2 &&
        mockIntQ2.planEntrenamiento.niveles[0].sistemasAplicados.includes("ANTAGONISTA") &&
        validateIntegralSingleLevelOutput({ output: mockIntQ2, input: intQ2, nivelObjetivoGeneracion: 2, catalog }).valid,
      "INTERMEDIO T2 aplica progresión hipertrofia antagonista válida"
    );

    // Q3 -> GVT selectivo + complementarios separados
    const intQ3 = buildInputForThreeLevels({ nivel: "INTERMEDIO", mesesExperiencia: 19, trimestreObjetivo: 3 });
    const mockIntQ3 = parseAndValidateAIOutput(
      (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(intQ3, buildPlanningPrompt(intQ3, catalog))).rawText!
    ).data!;
    const vQ3 = validateIntegralSingleLevelOutput({
      output: mockIntQ3,
      input: intQ3,
      nivelObjetivoGeneracion: 2,
      catalog,
    });
    assert(
      vQ3.valid && mockIntQ3.planEntrenamiento.niveles[0].sistemasAplicados.includes("GVT_10X10"),
      "INTERMEDIO T3 aplica GVT selectivo válido con trabajo complementario separado"
    );

    // Q4 -> Consolidación y evaluación de progresión
    const intQ4 = buildInputForThreeLevels({ nivel: "INTERMEDIO", mesesExperiencia: 22, trimestreObjetivo: 4 });
    const mockIntQ4 = parseAndValidateAIOutput(
      (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(intQ4, buildPlanningPrompt(intQ4, catalog))).rawText!
    ).data!;
    assert(
      mockIntQ4.planEntrenamiento.niveles[0].trimestre === 4 &&
        validateIntegralSingleLevelOutput({ output: mockIntQ4, input: intQ4, nivelObjetivoGeneracion: 2, catalog }).valid,
      "INTERMEDIO T4 consolida y evalúa tolerancia para progresión"
    );

    // Rechazar GVT aplicado a todos los ejercicios de una sesión
    const badAllGvt = structuredClone(mockIntQ3);
    badAllGvt.planEntrenamiento.niveles[0].sesiones[0].ejercicios =
      badAllGvt.planEntrenamiento.niveles[0].sesiones[0].ejercicios.map((e) => ({
        ...e,
        series: 10,
        sistemaEntrenamiento: "GVT_10X10",
        esTrabajoComplementario: false,
      }));
    const badGvtCheck = validateIntegralSingleLevelOutput({
      output: badAllGvt,
      input: intQ3,
      nivelObjetivoGeneracion: 2,
      catalog,
    });
    assert(!badGvtCheck.valid, "Rechaza prescribir 10x10 indiscriminadamente a todos los ejercicios");

    // Rechazar GVT en T3 cuando el socio tiene lesión o inactividad prolongada
    const injuredIntQ3 = buildInputForThreeLevels({
      nivel: "INTERMEDIO",
      mesesExperiencia: 19,
      trimestreObjetivo: 3,
      lesiones: "Tendinitis grave en hombro derecho",
    });
    const injuredCheck = validateIntegralSingleLevelOutput({
      output: mockIntQ3, // intenta colar GVT pese a restricción
      input: injuredIntQ3,
      nivelObjetivoGeneracion: 2,
      catalog,
    });
    assert(!injuredCheck.valid, "Rechaza GVT cuando existen lesiones o baja tolerancia de seguridad");

    // Mock adaptativo ante lesión evita GVT y activa variante conservadora + Safety Evaluator
    const safeMockInt = parseAndValidateAIOutput(
      (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(injuredIntQ3, buildPlanningPrompt(injuredIntQ3, catalog))).rawText!
    ).data!;
    const safetyInjured = evaluatePlanningSafety(injuredIntQ3, safeMockInt, catalog);
    assert(
      safeMockInt.planEntrenamiento.niveles[0].metodologiaAdaptadaPorSeguridad === true &&
        !safeMockInt.planEntrenamiento.niveles[0].sistemasAplicados.includes("GVT_10X10") &&
        safetyInjured.requiresHumanReview === true,
      "Ante restricción en T3 aplica variante conservadora sin GVT y activa Safety Evaluator"
    );
  }

  // =========================================================================
  // 4. METODOLOGÍA AVANZADO (4 BLOQUES, SUPERSERIES, COMPUESTAS, GIGANTES, RPE)
  // =========================================================================
  console.log("\n▶ [SECCIÓN 4] Metodología AVANZADO (bloques adaptables, superseries, compuestas, gigantes, RPE)...");
  {
    assert(Object.keys(AVANZADO_BLOQUES).length === 4, "AVANZADO define 4 bloques adaptables sin trimestres");

    for (const bloque of ["DESARROLLO", "INTENSIFICACION", "ESPECIALIZACION", "CONSOLIDACION"] as const) {
      const advIn = buildInputForThreeLevels({
        nivel: "AVANZADO",
        mesesExperiencia: 30,
        bloqueEspecializacion: bloque,
      });
      const mockAdv = parseAndValidateAIOutput(
        (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(advIn, buildPlanningPrompt(advIn, catalog))).rawText!
      ).data!;
      const advLvl = mockAdv.planEntrenamiento.niveles[0];
      const vAdv = validateIntegralSingleLevelOutput({
        output: mockAdv,
        input: advIn,
        nivelObjetivoGeneracion: 3,
        catalog,
      });
      const maxRpe = Math.max(
        ...advLvl.sesiones.flatMap((s) => s.ejercicios.map((e) => Number(e.rpe || 0)))
      );
      assert(
        vAdv.valid &&
          advLvl.bloqueEspecializacion === bloque &&
          (advLvl.trimestre === undefined || advLvl.trimestre === null) &&
          maxRpe < 9.5,
        `AVANZADO bloque ${bloque} válido sin trimestres rígidos ni RPE automático máximo (maxRPE=${maxRpe})`
      );
    }

    // Rechazar confundir SERIE_COMPUESTA con ejercicios de grupos distintos o mezclar los 3 sistemas en 1 sesión
    const espIn = buildInputForThreeLevels({
      nivel: "AVANZADO",
      mesesExperiencia: 36,
      bloqueEspecializacion: "ESPECIALIZACION",
    });
    const espValid = parseAndValidateAIOutput(
      (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(espIn, buildPlanningPrompt(espIn, catalog))).rawText!
    ).data!;

    // Intentar mezclar los 3 métodos simultáneamente en la sesión 0
    const mixedBad = structuredClone(espValid);
    mixedBad.planEntrenamiento.niveles[0].sesiones[0].ejercicios[0].sistemaEntrenamiento = "SUPERSERIE";
    mixedBad.planEntrenamiento.niveles[0].sesiones[0].ejercicios[1].sistemaEntrenamiento = "SERIE_COMPUESTA";
    mixedBad.planEntrenamiento.niveles[0].sesiones[0].ejercicios[2].sistemaEntrenamiento = "SERIE_GIGANTE";
    const mixedCheck = validateIntegralSingleLevelOutput({
      output: mixedBad,
      input: espIn,
      nivelObjetivoGeneracion: 3,
      catalog,
    });
    assert(!mixedCheck.valid, "Rechaza aplicar simultáneamente superserie, serie compuesta y serie gigante en la misma sesión");

    // Safety Evaluator alerta si se fuerza RPE extremo >= 9.5 en AVANZADO
    const highRpeOut = structuredClone(espValid);
    highRpeOut.planEntrenamiento.niveles[0].sesiones[0].ejercicios[0].rpe = 10;
    const highRpeSafety = evaluatePlanningSafety(espIn, highRpeOut, catalog);
    assert(
      highRpeSafety.requiresHumanReview &&
        highRpeSafety.banderasAdvertencia.some((b) => b.includes("RPE >= 9.5")),
      "Safety Evaluator advierte RPE extremo sin asumir fallo muscular en AVANZADO"
    );

    // Rechazar SERIE_GIGANTE con <3 ejercicios o descanso > 30s entre ejercicios
    const badGigante = structuredClone(espValid);
    const gigGroup = badGigante.planEntrenamiento.niveles[0].sesiones[1].agrupacionesMetodologicas![0];
    gigGroup.descansoEntreEjerciciosSegundos = 60;
    const badGiganteCheck = validateIntegralSingleLevelOutput({
      output: badGigante,
      input: espIn,
      nivelObjetivoGeneracion: 3,
      catalog,
    });
    assert(!badGiganteCheck.valid, "Rechaza SERIE_GIGANTE con descansos excesivos (>30s) entre ejercicios");

    // Reserva atómica callCount=2 bajo AI_MAX_RPM
    const quotaLimiter = new ParallelAIRateLimiter({ maxRpm: 3, enforceInTest: true });
    const q1 = quotaLimiter.tryReserveGenerationCalls({ generationKey: "k1", socioId: "sq", callCount: 2, now: 1000 });
    const q2 = quotaLimiter.tryReserveGenerationCalls({ generationKey: "k2", socioId: "sq", callCount: 2, now: 1050 });
    assert(q1.allowed && !q2.allowed, "ParallelAIRateLimiter contabiliza callCount=2 por generación y bloquea exceso");
  }

  // =========================================================================
  // 5. INTEGRIDAD, PARALELISMO, CUOTA, HITL Y COMPATIBILIDAD HISTÓRICA E2E
  // =========================================================================
  console.log("\n▶ [SECCIÓN 5] E2E BD local: 2 ramas paralelas, cancelación cruzada, 503, HITL, compatibilidad histórica y PDF...");
  const env = process.env as Record<string, string | undefined>;
  const prevEnv = {
    NODE_ENV: env.NODE_ENV,
    VERCEL_ENV: env.VERCEL_ENV,
    AI_PROVIDER: env.AI_PROVIDER,
    AI_GEMINI_PRODUCTION_ENABLED: env.AI_GEMINI_PRODUCTION_ENABLED,
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    AUTH_BYPASS_FOR_TEST: env.AUTH_BYPASS_FOR_TEST,
  };

  const testSocioId = randomUUID();
  const testSocioCodigo = `TM3-${testSocioId.slice(0, 6).toUpperCase()}`;

  try {
    // 2 llamadas paralelas reales (`maxInFlight=2`), cuota `callCount=2`, cancelación cruzada, 503 retry, 90s budget
    env.NODE_ENV = "production";
    env.VERCEL_ENV = "production";
    env.AI_PROVIDER = "gemini";
    env.AI_GEMINI_PRODUCTION_ENABLED = "true";
    env.GEMINI_API_KEY = "fake-3lvl-key";
    env.AUTH_BYPASS_FOR_TEST = "true";

    const e2eInput = buildInputForThreeLevels({
      nivel: "INTERMEDIO",
      mesesExperiencia: 13,
      trimestreObjetivo: 1,
      lesiones: "Molestia leve lumbar",
    });
    const fullMock = parseAndValidateAIOutput(
      (await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(e2eInput, buildPlanningPrompt(e2eInput, catalog))).rawText!
    ).data!;
    const trainingJson = JSON.stringify({
      metadataGeneracion: fullMock.metadataGeneracion,
      planEntrenamiento: fullMock.planEntrenamiento,
      evaluacionSeguridad: {
        requiresHumanReview: true,
        banderasAdvertencia: ["Control lumbar"],
        observacionesMedicasDeclaradas: "Molestia leve lumbar",
      },
    });
    const nutritionJson = JSON.stringify({
      planAlimentacion: fullMock.planAlimentacion,
      evaluacionSeguridad: {
        requiresHumanReview: true,
        banderasAdvertencia: ["Excluir maní"],
        alergiasDetectadasYMitigadas: ["Maní"],
      },
    });

    const limiter = new ParallelAIRateLimiter({ maxRpm: 10, enforceInTest: true });
    let inFlight = 0;
    let maxInFlight = 0;
    let trainCalls = 0;
    let nutCalls = 0;
    const providerParallel503 = new GeminiAIPlanningProvider(
      "fake-3lvl-key",
      90000,
      "gemini-3.6-flash",
      {
        models: {
          async generateContent(params) {
            inFlight++;
            maxInFlight = Math.max(maxInFlight, inFlight);
            const isTrain = isTrainingAIResponseSchema(params.config?.responseSchema);
            try {
              if (isTrain) {
                trainCalls++;
                if (trainCalls === 1) throw makeHttpError(503, "UNAVAILABLE");
                await waitOrAbort(35, params.config?.abortSignal);
                return { text: trainingJson, usageMetadata: { promptTokenCount: 1500, candidatesTokenCount: 1800 } };
              }
              nutCalls++;
              await waitOrAbort(50, params.config?.abortSignal);
              return { text: nutritionJson, usageMetadata: { promptTokenCount: 1200, candidatesTokenCount: 2500 } };
            } finally {
              inFlight--;
            }
          },
        },
      },
      limiter
        ? {
            maxAttempts: 3,
            backoffBaseMs: [10, 20],
            backoffJitterMaxMs: [5, 5],
            minRemainingBudgetMs: 1000,
          }
        : undefined,
      limiter
    );

    const splitPrompts = buildSplitPlanningPrompts(e2eInput, catalog);
    const parOut = await providerParallel503.generateParallelPlan(e2eInput, splitPrompts, {
      correlationId: "test-3lvl-503",
      socioId: "s-503",
    });
    assert(
      parOut.success && maxInFlight === 2 && trainCalls === 2 && nutCalls === 1,
      `2 ramas paralelas (maxInFlight=${maxInFlight}) con reintento HTTP 503 exitoso en training`
    );

    // Cancelación cruzada ante error definitivo
    let siblingAborted = false;
    const cancelProvider = new GeminiAIPlanningProvider(
      "fake-3lvl-key",
      90000,
      "gemini-3.6-flash",
      {
        models: {
          async generateContent(params) {
            const isTrain = isTrainingAIResponseSchema(params.config?.responseSchema);
            if (isTrain) {
              await waitOrAbort(10, params.config?.abortSignal);
              throw makeHttpError(400, "INVALID_ARGUMENT");
            }
            params.config?.abortSignal?.addEventListener("abort", () => {
              siblingAborted = true;
            });
            await waitOrAbort(3000, params.config?.abortSignal);
            return { text: nutritionJson };
          },
        },
      }
    );
    const cancelRes = await cancelProvider.generateParallelPlan(e2eInput, splitPrompts);
    assert(
      !cancelRes.success && siblingAborted && cancelRes.partes.nutrition.cancelledBySibling === true,
      "Cancelación cruzada inmediata ante fallo de rama training"
    );

    // Flujo BD real en local `mr_gym_dev`: creación, GeneracionIA única, AuditLog único, 0 parciales, HITL
    env.NODE_ENV = "development";
    delete env.VERCEL_ENV;
    setTestAuthContext({
      userId: "trainer-3lvl-test",
      name: "Entrenador Tres Niveles",
      role: "ADMIN",
      permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
    });

    const trainer = await prisma.personal.findFirst({ where: { activo: true } });
    assert(Boolean(trainer), "Personal entrenador activo disponible en BD local");

    // Crear socio con 48 meses de antigüedad de membresía pero 13 meses de experiencia real
    await prisma.socio.create({
      data: {
        id: testSocioId,
        codigo: testSocioCodigo,
        nombres: "Socio",
        apellidos: "TresNiveles",
        tipoDocumento: "DNI",
        numeroDocumento: `99${testSocioId.slice(0, 6)}`,
        fechaNacimiento: new Date("1995-05-10T00:00:00.000Z"),
        sexo: "M",
        createdAt: new Date("2022-01-01T00:00:00.000Z"),
      },
    });
    await prisma.medidaFisica.create({
      data: { socioId: testSocioId, peso: 75, altura: 176, porcentajeGrasa: 16 },
    });
    await prisma.perfilPlanificacion.create({
      data: {
        socioId: testSocioId,
        entrenadorId: trainer!.id,
        version: 1,
        activo: true,
        objetivoPrincipal: "HIPERTROFIA",
        nivel: "INTERMEDIO",
        tiempoEntrenando: "13 meses",
        diasPorSemana: 4,
        duracionMinutos: 60,
        lesionesReportadas: "Molestia leve lumbar",
        alergiasDeclaradas: "Maní",
      },
    });

    const countAuditBefore = await prisma.auditLog.count({
      where: { detalles: { contains: testSocioCodigo } },
    });
    const genRes = await solicitarGeneracionPlanIA(testSocioId, {
      provider: new GeminiAIPlanningProvider("fake-3lvl-key", 90000, "gemini-3.6-flash", {
        models: {
          async generateContent(params) {
            const isTrain = isTrainingAIResponseSchema(params.config?.responseSchema);
            return { text: isTrain ? trainingJson : nutritionJson };
          },
        },
      }),
      bypassLock: true,
    });
    const countGenAfter = await prisma.generacionIA.count({ where: { socioId: testSocioId } });
    const countAuditAfter = await prisma.auditLog.count({
      where: { detalles: { contains: testSocioCodigo } },
    });
    assert(
      genRes.success &&
        Boolean(genRes.generacionId) &&
        countGenAfter === 1 &&
        countAuditAfter === countAuditBefore + 1 &&
        genRes.output?.planEntrenamiento.niveles.length === 1 &&
        genRes.output?.planEntrenamiento.niveles[0].nivelTipo === "INTERMEDIO",
      "solicitarGeneracionPlanIA crea exactamente 1 GeneracionIA y 1 AuditLog sin materialización automática"
    );

    const planesPreApprove = await prisma.planEntrenamiento.count({ where: { socioId: testSocioId } });
    assert(planesPreApprove === 0, "0 escrituras parciales en PlanEntrenamiento antes de HITL");

    const blockedHitl = await aprobarGeneracionIA({
      generacionId: genRes.generacionId!,
      confirmacionRevisionHumana: false,
    });
    assert(!blockedHitl.success, "HITL impide aprobar propuesta con banderas sin confirmación explícita");

    const okHitl = await aprobarGeneracionIA({
      generacionId: genRes.generacionId!,
      confirmacionRevisionHumana: true,
      observacionesEntrenador: "Aprobación oficial INTERMEDIO T1.",
    });
    assert(okHitl.success === true, "Aprobación HITL exitosa tras confirmación explícita");

    const materialized = await prisma.planEntrenamiento.findFirst({
      where: { socioId: testSocioId, activo: true },
    });
    assert(materialized?.nivelActual === 2, `PlanEntrenamiento materializado con nivelActual=2 (INTERMEDIO)`);

    // PDF del nuevo sistema incluye metodología estructurada y no falla
    const pdfBuf = generateTrainingPlanPDF(
      {
        titulo: materialized!.titulo,
        descripcionGeneral: materialized!.descripcion || "",
        version: materialized!.version,
        estado: materialized!.estado,
        nivelActual: materialized!.nivelActual,
        nivelOficialLabel: "INTERMEDIO",
        mesesExperiencia: 13,
        frecuenciaSemanal: materialized!.frecuenciaSemanal,
        splitSugerido: materialized!.splitSugerido,
        niveles: (materialized!.contenido as any).niveles,
      },
      { socioNombre: "Socio TresNiveles", socioCodigo: testSocioCodigo }
    );
    assert(pdfBuf.byteLength > 1000, `PDF generado con metodología estructurada (${pdfBuf.byteLength} bytes)`);

    // Compatibilidad histórica 1-6 (plan antiguo 6 niveles y plan mono-nivel escala 1-6 sin nivelTipo)
    const legacyPlanCompat = inspectHistoricalTrainingPlan({
      nivelActual: 1,
      estado: "APROBADO",
      activo: true,
      contenido: {
        titulo: "Plan Histórico Escala 1-6",
        frecuenciaSemanal: 4,
        niveles: [
          {
            numeroNivel: 1,
            nombreNivel: "Adaptación Anatómica y Aprendizaje Técnico",
            objetivoEspecifico: "Control técnico",
            duracionSugeridaSemanas: 4,
            criteriosDeProgreso: "Técnica estable",
            criteriosDeRegresion: "Dolor",
            sesiones: fullMock.planEntrenamiento.niveles[0].sesiones,
          },
        ],
      },
    });
    assert(
      legacyPlanCompat.isHistoricalSixLevel &&
        legacyPlanCompat.requiresProfessionalReviewForNewScale &&
        legacyPlanCompat.displayLabel.includes("Escala histórica 1–6"),
      "Adaptador histórico preserva denominación original 1-6 sin reinterpretar silenciosamente"
    );

    const legacyPres = buildProposalPresentation({
      generacion: {
        id: "hist-gen-render",
        numeroGeneracion: 1,
        estado: "APROBADO",
        activo: true,
        nivelActual: 1,
        rawOutput: {
          metadataGeneracion: { versionSchema: "2.0", nivelInicialRecomendado: 1, resumenEstrategia: "Histórico" },
          planEntrenamiento: {
            titulo: "Histórico 1-6",
            descripcionGeneral: "Plan antiguo",
            frecuenciaSemanal: 4,
            niveles: [
              {
                numeroNivel: 1,
                nombreNivel: "Adaptación Anatómica y Aprendizaje Técnico",
                objetivoEspecifico: "Base",
                duracionSugeridaSemanas: 4,
                criteriosDeProgreso: "Progreso",
                criteriosDeRegresion: "Regresión",
                sesiones: fullMock.planEntrenamiento.niveles[0].sesiones.map((s) => ({
                  ...s,
                  agrupacionesMetodologicas: undefined,
                  ejercicios: s.ejercicios.map((e) => ({
                    ...e,
                    sistemaEntrenamiento: undefined,
                    seriesProgresion: undefined,
                  })),
                })),
              },
            ],
          },
          planAlimentacion: fullMock.planAlimentacion,
          evaluacionSeguridad: fullMock.evaluacionSeguridad,
        },
        inputSnapshot: {},
      },
      authContext: { userRole: "ENTRENADOR", permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"] },
      socioInfo: { id: testSocioId, nombres: "Socio", apellidos: "Hist", codigo: testSocioCodigo },
    });

    const htmlTrainerLegacy = renderToStaticMarkup(
      React.createElement(ProposalViewerModal, {
        generacion: {
          id: "hist-gen-render",
          numeroGeneracion: 1,
          estado: "APROBADO",
          activo: true,
          nivelActual: 1,
          rawOutput: {
            metadataGeneracion: { versionSchema: "2.0", nivelInicialRecomendado: 1, resumenEstrategia: "Histórico" },
            planEntrenamiento: {
              titulo: "Histórico 1-6",
              descripcionGeneral: "Plan antiguo",
              frecuenciaSemanal: 4,
              niveles: [
                {
                  numeroNivel: 1,
                  nombreNivel: "Adaptación Anatómica y Aprendizaje Técnico",
                  objetivoEspecifico: "Base",
                  duracionSugeridaSemanas: 4,
                  criteriosDeProgreso: "Progreso",
                  criteriosDeRegresion: "Regresión",
                  sesiones: fullMock.planEntrenamiento.niveles[0].sesiones.map((s) => ({
                    ...s,
                    agrupacionesMetodologicas: undefined,
                    ejercicios: s.ejercicios.map((e) => ({
                      ...e,
                      sistemaEntrenamiento: undefined,
                      seriesProgresion: undefined,
                    })),
                  })),
                },
              ],
            },
            planAlimentacion: fullMock.planAlimentacion,
            evaluacionSeguridad: fullMock.evaluacionSeguridad,
          },
        },
        initialTab: "entrenamiento",
        viewerRole: "trainer",
        canManage: true,
        onClose: () => {},
      })
    );
    assert(
      legacyPres.training.nivelesVisibles[0].nivelTipo === null &&
        !htmlTrainerLegacy.includes("Pirámide Ascendente") &&
        !htmlTrainerLegacy.includes("Trimestre 1"),
      "Visor histórico NO fabrica etiquetas metodológicas cuando no existen en el plan persistido"
    );
    assert(
      THREE_LEVEL_DEFINITIONS.INICIAL.numeroNivel === 1 &&
        THREE_LEVEL_DEFINITIONS.INTERMEDIO.numeroNivel === 2 &&
        THREE_LEVEL_DEFINITIONS.AVANZADO.numeroNivel === 3,
      "Constantes oficiales de tres niveles intactas"
    );

    // =========================================================================
    // 6. DETERMINACIÓN CENTRALIZADA DE TRIMESTRE, STRUCTURED OUTPUT Y RECHAZOS
    // =========================================================================
    console.log("\n▶ [SECCIÓN 6] Límites de trimestre, esquemas por nivel y rechazo de omisión/desvío...");
    {
      // 6a. Límites inclusivos sin solapamientos en INICIAL (0-2, 3-5, 6-8, 9-11)
      const inicialBoundaries: Array<[number, 1 | 2 | 3 | 4]> = [
        [0, 1],
        [2, 1],
        [3, 2],
        [5, 2],
        [6, 3],
        [8, 3],
        [9, 4],
        [11, 4],
      ];
      for (const [m, expectedQ] of inicialBoundaries) {
        assert(
          resolveNivelTrimestre(m, "INICIAL") === expectedQ,
          `INICIAL: ${m} meses -> Trimestre ${expectedQ}`
        );
      }

      // 6b. Límites inclusivos sin solapamientos en INTERMEDIO (12-14, 15-17, 18-20, 21-23)
      const intermedioBoundaries: Array<[number, 1 | 2 | 3 | 4]> = [
        [12, 1],
        [14, 1],
        [15, 2],
        [17, 2],
        [18, 3],
        [20, 3],
        [21, 4],
        [23, 4],
      ];
      for (const [m, expectedQ] of intermedioBoundaries) {
        assert(
          resolveNivelTrimestre(m, "INTERMEDIO") === expectedQ,
          `INTERMEDIO: ${m} meses -> Trimestre ${expectedQ}`
        );
      }

      // 6c. AVANZADO no utiliza trimestre; retorna null independientemente de los meses
      assert(
        resolveNivelTrimestre(24, "AVANZADO") === null &&
          resolveNivelTrimestre(48, "AVANZADO") === null,
        "AVANZADO no utiliza trimestre (retorna null)"
      );

      // 6d. Meses nulos, negativos o fuera de rango detienen la determinación sin inventar
      for (const badCall of [
        () => resolveNivelTrimestre(null, "INICIAL"),
        () => resolveNivelTrimestre(undefined, "INTERMEDIO"),
        () => resolveNivelTrimestre(-1, "INICIAL"),
        () => resolveNivelTrimestre(12, "INICIAL"),
        () => resolveNivelTrimestre(11, "INTERMEDIO"),
        () => resolveNivelTrimestre(24, "INTERMEDIO"),
      ]) {
        let threw = false;
        try {
          badCall();
        } catch {
          threw = true;
        }
        assert(threw, "resolveNivelTrimestre rechaza meses ausentes o fuera de rango sin inventar valores");
      }

      // Perfil confirmado manualmente sin meses reales ni trimestre explícito NO inventa trimestre = 1
      let blockedAmbiguousConfirmed = false;
      try {
        resolveNivelObjetivoGeneracion({
          activeTrainingPlan: null,
          perfil: {
            nivel: "INICIAL",
            tiempoEntrenando: "1 a 2 años · Nivel confirmado",
          },
        });
      } catch {
        blockedAmbiguousConfirmed = true;
      }
      assert(
        blockedAmbiguousConfirmed,
        "Sin meses fiables ni trimestre confirmado bloquea generación (no inventa trimestre=1)"
      );

      // 6e. Structured Output específico por nivel: trimestre required en INICIAL/INTERMEDIO; bloque required en AVANZADO
      const iniLvlSchema =
        TRAINING_INICIAL_AI_RESPONSE_SCHEMA.properties.planEntrenamiento.properties.niveles.items;
      const intLvlSchema =
        TRAINING_INTERMEDIO_AI_RESPONSE_SCHEMA.properties.planEntrenamiento.properties.niveles.items;
      const advLvlSchema =
        TRAINING_AVANZADO_AI_RESPONSE_SCHEMA.properties.planEntrenamiento.properties.niveles.items;

      assert(
        getTrainingAIResponseSchema("INICIAL") === TRAINING_INICIAL_AI_RESPONSE_SCHEMA &&
          iniLvlSchema.required.includes("trimestre") &&
          "trimestre" in iniLvlSchema.properties &&
          !("bloqueEspecializacion" in iniLvlSchema.properties),
        "TRAINING_INICIAL_AI_RESPONSE_SCHEMA exige trimestre obligatorio y omite bloqueEspecializacion"
      );
      assert(
        getTrainingAIResponseSchema("INTERMEDIO") === TRAINING_INTERMEDIO_AI_RESPONSE_SCHEMA &&
          intLvlSchema.required.includes("trimestre") &&
          "trimestre" in intLvlSchema.properties &&
          !("bloqueEspecializacion" in intLvlSchema.properties),
        "TRAINING_INTERMEDIO_AI_RESPONSE_SCHEMA exige trimestre obligatorio y omite bloqueEspecializacion"
      );
      assert(
        getTrainingAIResponseSchema("AVANZADO") === TRAINING_AVANZADO_AI_RESPONSE_SCHEMA &&
          advLvlSchema.required.includes("bloqueEspecializacion") &&
          "bloqueEspecializacion" in advLvlSchema.properties &&
          !("trimestre" in advLvlSchema.properties) &&
          !advLvlSchema.required.includes("trimestre"),
        "TRAINING_AVANZADO_AI_RESPONSE_SCHEMA exige bloqueEspecializacion obligatorio y omite trimestre"
      );

      // 6f. Prompt e input inyectan trimestre, objetivo y justificación de la etapa
      const iniT3Input = buildInputForThreeLevels({ nivel: "INICIAL", mesesExperiencia: 7, trimestreObjetivo: 3 });
      const iniT3Prompt = buildSplitPlanningPrompts(iniT3Input, catalog);
      assert(
        iniT3Prompt.trimestreObjetivo === 3 &&
          iniT3Prompt.justificacionEtapa.includes("T3") &&
          iniT3Prompt.training.systemPrompt.includes("Trimestre 3") &&
          iniT3Prompt.training.systemPrompt.includes("Justificación de la etapa:") &&
          iniT3Prompt.training.userPrompt.includes("trimestre=3"),
        "buildSplitPlanningPrompts inyecta trimestre=3, objetivo y justificacionEtapa explícitos"
      );

      // 6g. Caso forense 124f5287-d18: Gemini omite trimestre en INICIAL -> Zod y validación rechazan
      const iniT1Input = buildInputForThreeLevels({ nivel: "INICIAL", mesesExperiencia: 1, trimestreObjetivo: 1 });
      const iniT1MockText = (
        await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
          iniT1Input,
          buildPlanningPrompt(iniT1Input, catalog)
        )
      ).rawText!;
      const iniT1Full = parseAndValidateAIOutput(iniT1MockText).data!;

      const omittedTrimestrePayload = JSON.parse(
        JSON.stringify({
          metadataGeneracion: iniT1Full.metadataGeneracion,
          planEntrenamiento: iniT1Full.planEntrenamiento,
          evaluacionSeguridad: {
            requiresHumanReview: true,
            banderasAdvertencia: [],
            observacionesMedicasDeclaradas: "",
          },
        })
      );
      delete omittedTrimestrePayload.planEntrenamiento.niveles[0].trimestre;

      const omittedCheck = validateTrainingBranchForTarget(
        JSON.stringify(omittedTrimestrePayload),
        iniT1Input,
        catalog
      );
      assert(
        !omittedCheck.valid &&
          Boolean(
            omittedCheck.error?.includes("El nivel INICIAL debe indicar un trimestre válido (1 a 4)")
          ),
        "Rechaza respuesta cuando Gemini omite trimestre en INICIAL (regresión 124f5287-d18)"
      );

      // 6h. Rechaza trimestre inválido (null, 0, 5, string, decimal)
      for (const badTrimestre of [null, 0, 5, "1", 2.5]) {
        const badPayload = JSON.parse(
          JSON.stringify({
            metadataGeneracion: iniT1Full.metadataGeneracion,
            planEntrenamiento: iniT1Full.planEntrenamiento,
            evaluacionSeguridad: {
              requiresHumanReview: true,
              banderasAdvertencia: [],
              observacionesMedicasDeclaradas: "",
            },
          })
        );
        badPayload.planEntrenamiento.niveles[0].trimestre = badTrimestre;
        const zodRes = parseAndValidateTrainingAIOutput(JSON.stringify(badPayload));
        assert(
          !zodRes.success,
          `Rechaza trimestre inválido (${JSON.stringify(badTrimestre)}) sin aplicar fallback silencioso`
        );
      }

      // 6i. Rechaza trimestre distinto al resuelto por backend (backend=T3 para 7 meses, Gemini=T1)
      const mismatchedPayload = JSON.parse(
        JSON.stringify({
          metadataGeneracion: iniT1Full.metadataGeneracion,
          planEntrenamiento: iniT1Full.planEntrenamiento,
          evaluacionSeguridad: {
            requiresHumanReview: true,
            banderasAdvertencia: [],
            observacionesMedicasDeclaradas: "",
          },
        })
      );
      mismatchedPayload.planEntrenamiento.niveles[0].trimestre = 1;
      const mismatchBranch = validateTrainingBranchForTarget(
        JSON.stringify(mismatchedPayload),
        iniT3Input,
        catalog
      );
      assert(
        !mismatchBranch.valid &&
          Boolean(mismatchBranch.error?.includes("no coincide con el trimestre resuelto por backend (3)")),
        "Rechaza respuesta cuando Gemini devuelve trimestre distinto al resuelto por backend"
      );

      // 6j. Rechaza en AVANZADO si Gemini incluye trimestre o omite bloqueEspecializacion
      const advInput = buildInputForThreeLevels({ nivel: "AVANZADO", mesesExperiencia: 30, bloqueEspecializacion: "ESPECIALIZACION" });
      const advMockText = (
        await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
          advInput,
          buildPlanningPrompt(advInput, catalog)
        )
      ).rawText!;
      const advFull = parseAndValidateAIOutput(advMockText).data!;
      const advWithTrim = JSON.parse(
        JSON.stringify({
          metadataGeneracion: advFull.metadataGeneracion,
          planEntrenamiento: advFull.planEntrenamiento,
          evaluacionSeguridad: {
            requiresHumanReview: true,
            banderasAdvertencia: [],
            observacionesMedicasDeclaradas: "",
          },
        })
      );
      advWithTrim.planEntrenamiento.niveles[0].trimestre = 2;
      assert(
        !parseAndValidateTrainingAIOutput(JSON.stringify(advWithTrim)).success,
        "Rechaza AVANZADO si Gemini incluye trimestre numérico"
      );

      const advWithoutBloque = JSON.parse(JSON.stringify(advWithTrim));
      delete advWithoutBloque.planEntrenamiento.niveles[0].trimestre;
      delete advWithoutBloque.planEntrenamiento.niveles[0].bloqueEspecializacion;
      assert(
        !parseAndValidateTrainingAIOutput(JSON.stringify(advWithoutBloque)).success,
        "Rechaza AVANZADO si Gemini omite bloqueEspecializacion"
      );

      // 6k. El parser conserva exactamente trimestre tras parse + unificación + validación integral
      const parsedT3Mock = (
        await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
          iniT3Input,
          buildPlanningPrompt(iniT3Input, catalog)
        )
      ).rawText!;
      const parsedT3Full = parseAndValidateAIOutput(parsedT3Mock).data!;
      const branchT3Ok = validateTrainingBranchForTarget(
        JSON.stringify({
          metadataGeneracion: parsedT3Full.metadataGeneracion,
          planEntrenamiento: parsedT3Full.planEntrenamiento,
          evaluacionSeguridad: {
            requiresHumanReview: true,
            banderasAdvertencia: [],
            observacionesMedicasDeclaradas: "",
          },
        }),
        iniT3Input,
        catalog
      );
      assert(
        branchT3Ok.valid && branchT3Ok.data?.planEntrenamiento.niveles[0].trimestre === 3,
        "validateTrainingBranchForTarget preserva trimestre=3 sin pérdida"
      );
      const unifiedT3 = unifyAndValidateSplitAIOutput(branchT3Ok.data!, {
        planAlimentacion: parsedT3Full.planAlimentacion,
        evaluacionSeguridad: {
          requiresHumanReview: true,
          banderasAdvertencia: [],
          alergiasDetectadasYMitigadas: [],
        },
      });
      assert(
        unifiedT3.success &&
          unifiedT3.data?.planEntrenamiento.niveles[0].trimestre === 3 &&
          validateIntegralSingleLevelOutput({
            output: unifiedT3.data!,
            input: iniT3Input,
            nivelObjetivoGeneracion: 1,
            catalog,
          }).valid,
        "unifyAndValidateSplitAIOutput y validación integral conservan trimestre=3"
      );

      // 6l. Mock paralelo completo con omisión de trimestre cancela nutrición y persiste 1 ERROR sin planes parciales
      env.NODE_ENV = "production";
      env.VERCEL_ENV = "production";
      env.AI_PROVIDER = "gemini";
      env.AI_GEMINI_PRODUCTION_ENABLED = "true";
      env.GEMINI_API_KEY = "fake-3lvl-key";
      let seenTrainingSchema: any = null;
      let nutritionAbortedOnOmit = false;
      const omitParRes = await new GeminiAIPlanningProvider(
        "fake-3lvl-key",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const isTrain = isTrainingAIResponseSchema(params.config?.responseSchema);
              if (isTrain) {
                seenTrainingSchema = params.config?.responseSchema;
                return {
                  text: JSON.stringify(omittedTrimestrePayload),
                  usageMetadata: { promptTokenCount: 1500, candidatesTokenCount: 1200 },
                };
              }
              params.config?.abortSignal?.addEventListener("abort", () => {
                nutritionAbortedOnOmit = true;
              });
              await waitOrAbort(2500, params.config?.abortSignal);
              return { text: nutritionJson };
            },
          },
        }
      ).generateParallelPlan(iniT1Input, buildSplitPlanningPrompts(iniT1Input, catalog), {
        correlationId: "test-omit-trimestre",
        socioId: "s-omit-t",
        validatePart: (part, rawText) => {
          if (part === "training_current_level") {
            const tr = validateTrainingBranchForTarget(rawText, iniT1Input, catalog);
            return tr.valid ? { valid: true } : { valid: false, error: tr.error, rawJson: tr.rawJson };
          }
          return { valid: true };
        },
      });
      assert(
        !omitParRes.success &&
          seenTrainingSchema === TRAINING_INICIAL_AI_RESPONSE_SCHEMA &&
          omitParRes.errorCode === "VALIDATION_ERROR" &&
          nutritionAbortedOnOmit &&
          omitParRes.partes.nutrition.cancelledBySibling === true,
        "Flujo paralelo usa TRAINING_INICIAL_AI_RESPONSE_SCHEMA y rechaza + cancela nutrición si se omite trimestre"
      );
    }
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete env[k];
      else env[k] = v;
    }
    await prisma.planAlimentacion.deleteMany({ where: { socioId: testSocioId } });
    await prisma.planEntrenamiento.deleteMany({ where: { socioId: testSocioId } });
    await prisma.auditLog.deleteMany({
      where: {
        OR: [{ detalles: { contains: testSocioId } }, { detalles: { contains: testSocioCodigo } }],
      },
    });
    await prisma.generacionIA.deleteMany({ where: { socioId: testSocioId } });
    await prisma.medidaFisica.deleteMany({ where: { socioId: testSocioId } });
    await prisma.perfilPlanificacion.deleteMany({ where: { socioId: testSocioId } });
    await prisma.socio.deleteMany({ where: { id: testSocioId } });
  }

  console.log("\n═══════════════════════════════════════════════════════════════════════════");
  console.log(`🎉 RESULTADO FINAL: ${passed}/${total} ASERCIONES DE METODOLOGÍA DE TRES NIVELES PASADAS`);
  console.log("═══════════════════════════════════════════════════════════════════════════");
}

runSuite()
  .catch((err) => {
    console.error("\n❌ FALLO EN SUITE METODOLOGÍA TRES NIVELES:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
