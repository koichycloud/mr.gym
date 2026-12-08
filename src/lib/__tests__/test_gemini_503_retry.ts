import { randomUUID } from "crypto";
import prisma from "../prisma";
import {
  GeminiAIPlanningProvider,
  GeminiClientLike,
  DEFAULT_GEMINI_503_RETRY_POLICY,
  classifyGeminiError,
} from "../ai/gemini-provider";
import { MockAIPlanningProvider } from "../ai/mock-provider";
import { buildPlanningPrompt } from "../ai/prompt-builder";
import { setTestAuthContext } from "../auth-utils";
import { solicitarGeneracionPlanIA, aprobarGeneracionIA } from "../../app/actions/planes-ia";
import { PlanningAIInput } from "../validations";

let total = 0;
let passed = 0;

function assert(condition: boolean, message: string) {
  total++;
  if (condition) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ❌ FALLÓ: ${message}`);
    throw new Error(`Aserción fallida: ${message}`);
  }
}

function createSampleInput(): PlanningAIInput {
  return {
    socio: {
      id: "retry-503-test-socio",
      codigo: "R503-001",
      edad: 30,
      sexo: "M",
    },
    medidasActuales: {
      fecha: "2026-12-02",
      pesoKg: 76,
      tallaCm: 176,
      porcentajeGrasa: 16,
      porcentajeMusculo: 42,
      imc: 24.5,
      perimetrosCm: {},
    },
    evolucionHistorica: null,
    objetivos: {
      principal: "HIPERTROFIA",
      secundario: "Fuerza",
      nivel: "INTERMEDIO",
      tiempoEntrenando: "1-2 años",
      experienciaPrevia: "Gimnasio",
    },
    disponibilidad: {
      diasPorSemana: 3,
      diasPreferidos: ["LUNES", "MIERCOLES", "VIERNES"],
      duracionMinutosPorSesion: 60,
      horarioPreferido: "TARDE",
    },
    entrenamiento: {
      tipoPreferido: "Torso / Pierna",
      ejerciciosExcluidos: null,
      lesionesDeclaradas: "Molestia leve en rodilla derecha",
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
      observaciones: "Prueba controlada de reintentos 503",
      motivoVersion: "Test retry 503",
    },
  };
}

function make503Error() {
  return Object.assign(
    new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'),
    { status: 503 }
  );
}

async function runRetry503Suite() {
  console.log("══════════════════════════════════════════════════════════════════");
  console.log("SUITE DE REINTENTOS CONTROLADOS HTTP 503 — GEMINI PROVIDER (10 CASOS)");
  console.log("══════════════════════════════════════════════════════════════════\n");

  // Verificar constantes de política por defecto de producción
  assert(DEFAULT_GEMINI_503_RETRY_POLICY.maxAttempts === 3, "Política por defecto: maxAttempts = 3");
  assert(
    DEFAULT_GEMINI_503_RETRY_POLICY.backoffBaseMs[0] === 2000 &&
      DEFAULT_GEMINI_503_RETRY_POLICY.backoffBaseMs[1] === 5000,
    "Política por defecto: backoff base [2000ms, 5000ms]"
  );
  assert(
    DEFAULT_GEMINI_503_RETRY_POLICY.backoffJitterMaxMs[0] === 500 &&
      DEFAULT_GEMINI_503_RETRY_POLICY.backoffJitterMaxMs[1] === 1000,
    "Política por defecto: jitter máximo [500ms, 1000ms]"
  );
  assert(
    DEFAULT_GEMINI_503_RETRY_POLICY.minRemainingBudgetMs === 45000,
    "Política por defecto: presupuesto mínimo restante = 45000ms"
  );

  // Verificar clasificación segura de sdkStatus sin exponer texto crudo
  const c503 = classifyGeminiError(make503Error(), 90000);
  assert(
    c503.code === "SERVICE_UNAVAILABLE" && c503.httpStatus === 503 && c503.sdkStatus === "UNAVAILABLE",
    "Clasificación 503 extrae sdkStatus seguro UNAVAILABLE"
  );
  const cUnknown = classifyGeminiError(new Error("raw internal secret payload XYZ_999"), 90000);
  assert(cUnknown.sdkStatus === "UNKNOWN", "Mensaje crudo desconocido clasifica sdkStatus como UNKNOWN (nunca texto crudo)");

  const env = process.env as Record<string, string | undefined>;
  const prevEnv = {
    NODE_ENV: env.NODE_ENV,
    VERCEL_ENV: env.VERCEL_ENV,
    AI_PROVIDER: env.AI_PROVIDER,
    AI_GEMINI_PRODUCTION_ENABLED: env.AI_GEMINI_PRODUCTION_ENABLED,
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    AUTH_BYPASS_FOR_TEST: env.AUTH_BYPASS_FOR_TEST,
  };

  // Fixture JSON válido sin consumir cuota real
  const sampleInput = createSampleInput();
  const samplePrompt = buildPlanningPrompt(sampleInput);
  const mockRes = await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
    sampleInput,
    samplePrompt
  );
  const validPlanJson = mockRes.rawText!;

  try {
    // Simular entorno Production habilitado para pruebas unitarias de GeminiAIPlanningProvider
    env.NODE_ENV = "production";
    env.VERCEL_ENV = "production";
    env.AI_PROVIDER = "gemini";
    env.AI_GEMINI_PRODUCTION_ENABLED = "true";
    env.GEMINI_API_KEY = "fake-prod-key-for-503-tests";

    // =========================================================================
    // CASO 1: Primer 503, segundo intento exitoso
    // =========================================================================
    console.log("▶ [CASO 1] Primer 503, segundo intento exitoso...");
    {
      let virtualNow = 1_000_000;
      const recordedSleeps: number[] = [];
      let callCount = 0;
      const seenSignals: AbortSignal[] = [];

      const client: GeminiClientLike = {
        models: {
          async generateContent(params) {
            callCount++;
            if (params.config?.abortSignal) {
              seenSignals.push(params.config.abortSignal);
            }
            virtualNow += 2300;
            if (callCount === 1) throw make503Error();
            return {
              text: validPlanJson,
              usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 3000 },
            };
          },
        },
      };

      const provider = new GeminiAIPlanningProvider(undefined, 90000, "gemini-3.6-flash", client, {
        now: () => virtualNow,
        random: () => 0.5, // jitter = 250ms -> total wait 2250ms
        sleep: async (ms) => {
          recordedSleeps.push(ms);
          virtualNow += ms;
        },
      });

      const res = await provider.generateStructuredPlan(sampleInput, samplePrompt);
      assert(res.success === true && Boolean(res.rawText), "Caso 1: recupera exitosamente en el 2.º intento");
      assert(callCount === 2, `Caso 1: exactamente 2 intentos ejecutados (obtenidos: ${callCount})`);
      assert(
        recordedSleeps.length === 1 && recordedSleeps[0] >= 2000 && recordedSleeps[0] <= 2500,
        `Caso 1: backoff entre 2000–2500ms (obtenido: ${recordedSleeps[0]}ms)`
      );
      assert(
        seenSignals.length === 2 && seenSignals[0] !== seenSignals[1],
        "Caso 1: AbortController independiente por intento"
      );
    }

    // =========================================================================
    // CASO 2: Dos 503 y tercer intento exitoso
    // =========================================================================
    console.log("\n▶ [CASO 2] Dos 503 y tercer intento exitoso...");
    {
      let virtualNow = 2_000_000;
      const recordedSleeps: number[] = [];
      let callCount = 0;
      const seenSignals: AbortSignal[] = [];

      const client: GeminiClientLike = {
        models: {
          async generateContent(params) {
            callCount++;
            if (params.config?.abortSignal) {
              seenSignals.push(params.config.abortSignal);
            }
            virtualNow += 2000;
            if (callCount <= 2) throw make503Error();
            return {
              text: validPlanJson,
              usageMetadata: { promptTokenCount: 1100, candidatesTokenCount: 3100 },
            };
          },
        },
      };

      const provider = new GeminiAIPlanningProvider(undefined, 90000, "gemini-3.6-flash", client, {
        now: () => virtualNow,
        random: () => 1.0, // jitter máximo: 500ms y 1000ms
        sleep: async (ms) => {
          recordedSleeps.push(ms);
          virtualNow += ms;
        },
      });

      const res = await provider.generateStructuredPlan(sampleInput, samplePrompt);
      assert(res.success === true && Boolean(res.rawText), "Caso 2: recupera exitosamente en el 3.er intento");
      assert(callCount === 3, `Caso 2: exactamente 3 intentos ejecutados (obtenidos: ${callCount})`);
      assert(
        recordedSleeps.length === 2 && recordedSleeps[0] === 2500 && recordedSleeps[1] === 6000,
        `Caso 2: backoff exacto con jitter máximo [2500ms, 6000ms] (obtenidos: ${JSON.stringify(recordedSleeps)})`
      );
      assert(
        new Set(seenSignals).size === 3,
        "Caso 2: 3 AbortController distintos e independientes"
      );
    }

    // =========================================================================
    // CASO 3: Tres respuestas 503 -> cierra en error controlado 503 sin 4.º intento
    // =========================================================================
    console.log("\n▶ [CASO 3] Tres respuestas 503 consecutivas...");
    {
      let virtualNow = 3_000_000;
      const recordedSleeps: number[] = [];
      let callCount = 0;

      const client: GeminiClientLike = {
        models: {
          async generateContent() {
            callCount++;
            virtualNow += 1500;
            throw make503Error();
          },
        },
      };

      const provider = new GeminiAIPlanningProvider(undefined, 90000, "gemini-3.6-flash", client, {
        now: () => virtualNow,
        random: () => 0,
        sleep: async (ms) => {
          recordedSleeps.push(ms);
          virtualNow += ms;
        },
      });

      const res = await provider.generateStructuredPlan(sampleInput, samplePrompt);
      assert(res.success === false, "Caso 3: retorna success=false tras 3 errores 503");
      assert(res.errorCode === "SERVICE_UNAVAILABLE", "Caso 3: errorCode es SERVICE_UNAVAILABLE");
      assert(callCount === 3, `Caso 3: máximo 3 intentos totales, nunca 4 (obtenidos: ${callCount})`);
      assert(
        recordedSleeps.length === 2 && recordedSleeps[0] === 2000 && recordedSleeps[1] === 5000,
        `Caso 3: exactamente 2 esperas [2000ms, 5000ms] (obtenidas: ${JSON.stringify(recordedSleeps)})`
      );
    }

    // =========================================================================
    // CASO 4: Respuesta 429 -> CERO reintentos
    // =========================================================================
    console.log("\n▶ [CASO 4] Respuesta 429 -> cero reintentos...");
    {
      let callCount = 0;
      let sleepCalls = 0;
      const client: GeminiClientLike = {
        models: {
          async generateContent() {
            callCount++;
            throw Object.assign(new Error("429 RESOURCE_EXHAUSTED quota exceeded"), { status: 429 });
          },
        },
      };
      const provider = new GeminiAIPlanningProvider(undefined, 90000, "gemini-3.6-flash", client, {
        sleep: async () => {
          sleepCalls++;
        },
      });
      const res = await provider.generateStructuredPlan(sampleInput, samplePrompt);
      assert(res.success === false && res.errorCode === "RATE_LIMIT", "Caso 4: 429 clasificado como RATE_LIMIT");
      assert(callCount === 1 && sleepCalls === 0, "Caso 4: 429 ejecuta exactamente 1 intento y 0 reintentos");
    }

    // =========================================================================
    // CASO 5: Respuestas 400, 401, 403, 404 y error de red -> CERO reintentos
    // =========================================================================
    console.log("\n▶ [CASO 5] Respuestas 400, 401, 403, 404 y error de red -> cero reintentos...");
    const nonRetryableCases = [
      { label: "400", err: Object.assign(new Error("400 INVALID_ARGUMENT"), { status: 400 }), code: "INVALID_REQUEST" },
      { label: "401", err: Object.assign(new Error("401 UNAUTHENTICATED"), { status: 401 }), code: "AUTH_ERROR" },
      { label: "403", err: Object.assign(new Error("403 PERMISSION_DENIED"), { status: 403 }), code: "AUTH_ERROR" },
      { label: "404", err: Object.assign(new Error("404 NOT_FOUND"), { status: 404 }), code: "MODEL_NOT_FOUND" },
      { label: "Network", err: Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } }), code: "CONNECTION_ERROR" },
    ];
    for (const tc of nonRetryableCases) {
      let callCount = 0;
      let sleepCalls = 0;
      const client: GeminiClientLike = {
        models: {
          async generateContent() {
            callCount++;
            throw tc.err;
          },
        },
      };
      const provider = new GeminiAIPlanningProvider(undefined, 90000, "gemini-3.6-flash", client, {
        sleep: async () => {
          sleepCalls++;
        },
      });
      const res = await provider.generateStructuredPlan(sampleInput, samplePrompt);
      assert(
        res.success === false && res.errorCode === tc.code && callCount === 1 && sleepCalls === 0,
        `Caso 5 (${tc.label}): errorCode=${res.errorCode}, intentos=${callCount}, reintentos=0`
      );
    }

    // =========================================================================
    // CASO 6 y CASO 8: Timeout -> CERO reintentos + limpieza de temporizadores y cancelación
    // =========================================================================
    console.log("\n▶ [CASOS 6 y 8] Timeout (0 reintentos), cancelación AbortSignal y limpieza de timers...");
    {
      let callCount = 0;
      let sleepCalls = 0;
      let abortFired = 0;

      const hangingClient: GeminiClientLike = {
        models: {
          generateContent(params) {
            callCount++;
            params.config?.abortSignal?.addEventListener("abort", () => {
              abortFired++;
            });
            return new Promise(() => {});
          },
        },
      };

      const provider = new GeminiAIPlanningProvider(undefined, 80, "gemini-3.6-flash", hangingClient, {
        sleep: async () => {
          sleepCalls++;
        },
      });
      const res = await provider.generateStructuredPlan(sampleInput, samplePrompt);
      assert(res.success === false && res.isTimeout === true && res.errorCode === "TIMEOUT", "Caso 6: clasificado como TIMEOUT");
      assert(callCount === 1 && sleepCalls === 0, "Caso 6: Timeout ejecuta 1 intento y 0 reintentos");
      assert(abortFired === 1, "Caso 8: AbortSignal cancela correctamente el intento colgado");
    }

    // =========================================================================
    // CASO 7: Presupuesto restante inferior a 45 segundos -> NO iniciar reintento
    // =========================================================================
    console.log("\n▶ [CASO 7] Presupuesto restante < 45s -> no iniciar reintento...");
    {
      let virtualNow = 5_000_000;
      let callCount = 0;
      let sleepCalls = 0;

      const slow503Client: GeminiClientLike = {
        models: {
          async generateContent() {
            callCount++;
            // El primer intento tarda 46s -> quedan 44s (< 45s requeridos)
            virtualNow += 46_000;
            throw make503Error();
          },
        },
      };

      const provider = new GeminiAIPlanningProvider(undefined, 90000, "gemini-3.6-flash", slow503Client, {
        now: () => virtualNow,
        random: () => 0,
        sleep: async () => {
          sleepCalls++;
        },
      });
      const res = await provider.generateStructuredPlan(sampleInput, samplePrompt);
      assert(res.success === false && res.errorCode === "SERVICE_UNAVAILABLE", "Caso 7: devuelve último error 503");
      assert(callCount === 1 && sleepCalls === 0, "Caso 7: no inicia reintento ni duerme cuando quedan 44s (< 45s)");
    }

    // Caso 7b: Quedan exactamente 46s antes de esperar, pero el backoff de 2s dejaría 44s (< 45s) -> NO reintentar
    {
      let virtualNow = 6_000_000;
      let callCount = 0;
      let sleepCalls = 0;

      const borderline503Client: GeminiClientLike = {
        models: {
          async generateContent() {
            callCount++;
            // Tarda 44s -> quedan 46s, pero tras 2s de backoff quedarían 44s (< 45s)
            virtualNow += 44_000;
            throw make503Error();
          },
        },
      };

      const provider = new GeminiAIPlanningProvider(undefined, 90000, "gemini-3.6-flash", borderline503Client, {
        now: () => virtualNow,
        random: () => 0,
        sleep: async () => {
          sleepCalls++;
        },
      });
      const res = await provider.generateStructuredPlan(sampleInput, samplePrompt);
      assert(
        res.success === false && res.errorCode === "SERVICE_UNAVAILABLE" && callCount === 1 && sleepCalls === 0,
        "Caso 7b: no permite que el backoff reduzca el presupuesto por debajo de 45s"
      );
    }

    // =========================================================================
    // CASOS 9 y 10: Integración en BD local -> 1 solo GeneracionIA, 1 solo AuditLog y HITL intacto
    // =========================================================================
    console.log("\n▶ [CASOS 9 y 10] 1 solo registro GeneracionIA (sin duplicados) y HITL obligatorio...");
    const dbUrl = process.env.DATABASE_URL || "";
    assert(
      dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1") || dbUrl.includes("mr_gym_dev"),
      "BD local verificada (mr_gym_dev)"
    );

    env.NODE_ENV = "development";
    delete env.VERCEL_ENV;
    env.AUTH_BYPASS_FOR_TEST = "true";
    setTestAuthContext({
      userId: "test-admin-503-retry",
      name: "Admin 503 Test",
      role: "ADMIN",
      permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
    });

    const testSocioId = randomUUID();
    const testPerfilId = randomUUID();
    const testSocioCodigo = "R5-" + Math.floor(1000 + Math.random() * 9000);

    try {
      const trainer = await prisma.personal.findFirst();
      assert(Boolean(trainer), "Entrenador encontrado en BD local");

      await prisma.socio.create({
        data: {
          id: testSocioId,
          codigo: testSocioCodigo,
          nombres: "TestRetry503",
          apellidos: "Integridad",
          tipoDocumento: "DNI",
          numeroDocumento: "993" + Math.floor(10000 + Math.random() * 90000),
          sexo: "M",
          fechaNacimiento: new Date("1995-04-20"),
          estado: "ACTIVO",
        },
      });

      await prisma.medidaFisica.create({
        data: {
          socioId: testSocioId,
          peso: 76,
          altura: 176,
          porcentajeGrasa: 16,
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
          diasPorSemana: 3,
          duracionMinutos: 60,
          lesionesReportadas: "Molestia leve en rodilla derecha",
          alergiasDeclaradas: "Maní",
        },
      });

      // A) Dos 503 en rama training bloque 1 (recupera en su 3.er intento) + bloque 2 y nutrition exitosos en 1.er intento
      //    -> debe crear EXACTAMENTE 1 GeneracionIA (GENERADO) y 1 AuditLog (GENERAR_PLAN_IA)
      const parsedValid = JSON.parse(validPlanJson);
      const validBlock1Json = JSON.stringify({
        metadataGeneracion: parsedValid.metadataGeneracion,
        planEntrenamiento: {
          ...parsedValid.planEntrenamiento,
          niveles: parsedValid.planEntrenamiento.niveles.slice(0, 3),
        },
        evaluacionSeguridad: {
          requiresHumanReview: true,
          banderasAdvertencia: parsedValid.evaluacionSeguridad?.banderasAdvertencia || [],
          observacionesMedicasDeclaradas: parsedValid.evaluacionSeguridad?.observacionesMedicasDeclaradas || "",
        },
      });
      const validBlock2Json = JSON.stringify({
        niveles: parsedValid.planEntrenamiento.niveles.slice(3, 6),
        evaluacionSeguridad: {
          requiresHumanReview: true,
          banderasAdvertencia: [],
          observacionesMedicasDeclaradas: parsedValid.evaluacionSeguridad?.observacionesMedicasDeclaradas || "",
        },
      });
      const validNutritionJson = JSON.stringify({
        planAlimentacion: parsedValid.planAlimentacion,
        evaluacionSeguridad: {
          requiresHumanReview: true,
          banderasAdvertencia: [],
          alergiasDetectadasYMitigadas: parsedValid.evaluacionSeguridad?.alergiasDetectadasYMitigadas || [],
        },
      });

      let trainingCalls = 0;
      let trainingBlock2Calls = 0;
      let nutritionCalls = 0;
      const recoveringProvider = new GeminiAIPlanningProvider(
        "fake-local-key",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const schemaProps = (params.config?.responseSchema as any)?.properties;
              const isBlock1 = Boolean(schemaProps?.planEntrenamiento);
              const isBlock2 = Boolean(schemaProps?.niveles);
              if (isBlock1) {
                trainingCalls++;
                if (trainingCalls <= 2) throw make503Error();
                return {
                  text: validBlock1Json,
                  usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 1500 },
                };
              }
              if (isBlock2) {
                trainingBlock2Calls++;
                return {
                  text: validBlock2Json,
                  usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 1500 },
                };
              }
              nutritionCalls++;
              return {
                text: validNutritionJson,
                usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 2500 },
              };
            },
          },
        },
        {
          sleep: async () => {}, // sin demora real en test unitario
        }
      );

      const okActionRes = await solicitarGeneracionPlanIA(testSocioId, {
        provider: recoveringProvider,
        bypassLock: true,
      });

      assert(
        okActionRes.success === true && trainingCalls === 3 && trainingBlock2Calls === 1 && nutritionCalls === 1,
        `Caso 9a: recuperación tras dos 503 completa en el 3.er intento de training (block1=${trainingCalls}, block2=${trainingBlock2Calls}, nutrition=${nutritionCalls})`
      );
      const gensAfterRecovery = await prisma.generacionIA.findMany({ where: { socioId: testSocioId } });
      assert(
        gensAfterRecovery.length === 1 && gensAfterRecovery[0].estado === "GENERADO",
        `Caso 9a: exactamente 1 registro GeneracionIA en estado GENERADO (encontrados: ${gensAfterRecovery.length})`
      );

      const auditsAfterRecovery = await prisma.auditLog.findMany({
        where: { detalles: { contains: testSocioCodigo } },
      });
      assert(
        auditsAfterRecovery.length === 1 &&
          auditsAfterRecovery[0].accion === "GENERAR_PLAN_IA" &&
          Boolean(okActionRes.correlationId) &&
          (auditsAfterRecovery[0].detalles?.includes(okActionRes.correlationId!) ?? false),
        `Caso 9a: exactamente 1 AuditLog final con correlationId único (encontrados: ${auditsAfterRecovery.length})`
      );

      // Caso 10: HITL obligatorio -> cero planes materializados automáticamente y bloqueo sin confirmación humana
      const autoEntr = await prisma.planEntrenamiento.findFirst({ where: { socioId: testSocioId } });
      const autoAlim = await prisma.planAlimentacion.findFirst({ where: { socioId: testSocioId } });
      assert(autoEntr === null && autoAlim === null, "Caso 10: ningún plan se materializa automáticamente");

      const blockedApprove = await aprobarGeneracionIA({
        generacionId: okActionRes.generacionId!,
        confirmacionRevisionHumana: false,
      });
      assert(
        blockedApprove.success === false,
        "Caso 10: resultado recuperado sigue exigiendo revisión humana explícita (HITL)"
      );

      // B) Tres 503 definitivos -> debe crear EXACTAMENTE 1 registro ERROR adicional y 1 AuditLog de error
      let failTrainingCalls = 0;
      let failNutritionCalls = 0;
      const exhaustedProvider = new GeminiAIPlanningProvider(
        "fake-local-key",
        90000,
        "gemini-3.6-flash",
        {
          models: {
            async generateContent(params) {
              const schemaProps = (params.config?.responseSchema as any)?.properties;
              const isTraining = Boolean(schemaProps?.planEntrenamiento || schemaProps?.niveles);
              if (isTraining) failTrainingCalls++;
              else failNutritionCalls++;
              throw make503Error();
            },
          },
        },
        {
          sleep: async () => {},
        }
      );

      const failActionRes = await solicitarGeneracionPlanIA(testSocioId, {
        provider: exhaustedProvider,
        bypassLock: true,
      });
      assert(
        failActionRes.success === false &&
          (failTrainingCalls >= 3 || failNutritionCalls >= 3),
        `Caso 9b: 3 fallos 503 agotan intentos por llamada y retornan error (training=${failTrainingCalls}, nutrition=${failNutritionCalls})`
      );

      const gensAfterFail = await prisma.generacionIA.findMany({
        where: { socioId: testSocioId },
        orderBy: { numeroGeneracion: "asc" },
      });
      assert(
        gensAfterFail.length === 2 && gensAfterFail[1].estado === "ERROR",
        `Caso 9b: exactamente 1 registro ERROR añadido para la solicitud fallida (total filas: ${gensAfterFail.length})`
      );

      const auditsAfterFail = await prisma.auditLog.findMany({
        where: { detalles: { contains: testSocioCodigo } },
        orderBy: { fecha: "asc" },
      });
      assert(
        auditsAfterFail.length === 2 &&
          auditsAfterFail[1].accion === "GENERAR_PLAN_IA_ERROR" &&
          Boolean(failActionRes.correlationId) &&
          (auditsAfterFail[1].detalles?.includes(failActionRes.correlationId!) ?? false),
        `Caso 9b: exactamente 1 AuditLog GENERAR_PLAN_IA_ERROR añadido con correlationId único (total logs: ${auditsAfterFail.length})`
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

  console.log("\n══════════════════════════════════════════════════════════════════");
  console.log(`🎉 TODAS LAS PRUEBAS DE REINTENTO 503 PASARON: ${passed}/${total} ASERCIONES`);
  console.log("══════════════════════════════════════════════════════════════════");
}

runRetry503Suite()
  .catch((err) => {
    console.error("\n❌ ERROR EN SUITE DE REINTENTO 503:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
