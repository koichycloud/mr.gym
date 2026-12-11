import { randomUUID } from "crypto";
import prisma from "../prisma";
import { GeminiAIPlanningProvider, GeminiClientLike } from "../ai/gemini-provider";
import { MockAIPlanningProvider } from "../ai/mock-provider";
import { executePlanningGeneration } from "../ai/planning-engine";
import { buildPlanningPrompt } from "../ai/prompt-builder";
import { runGuardedAIGeneration } from "../ai/generation-client-guard";
import { setTestAuthContext } from "../auth-utils";
import {
  solicitarGeneracionPlanIA,
  aprobarGeneracionIA,
} from "../../app/actions/planes-ia";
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
      id: "lifecycle-sample-socio",
      codigo: "LC-001",
      edad: 29,
      sexo: "M",
    },
    medidasActuales: {
      fecha: "2026-12-01",
      pesoKg: 75,
      tallaCm: 175,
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
      tiempoEntrenando: "1 año",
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
      lesionesDeclaradas: "Tendinitis hombro derecho",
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
      observaciones: "Prueba de ciclo de vida controlado",
      motivoVersion: "Test lifecycle",
    },
  };
}

async function runLifecycleSuite() {
  console.log("══════════════════════════════════════════════════════════════════");
  console.log("SUITE DE CICLO DE VIDA Y ANTI-BLOQUEO DE GENERACIÓN IA (12 CASOS)");
  console.log("══════════════════════════════════════════════════════════════════\n");

  const dbUrl = process.env.DATABASE_URL || "";
  assert(
    dbUrl.includes("localhost") ||
      dbUrl.includes("127.0.0.1") ||
      dbUrl.includes("mr_gym_dev"),
    "BD verificada como entorno local de pruebas (mr_gym_dev)"
  );

  // Configurar contexto local de prueba controlado
  const env = process.env as Record<string, string | undefined>;
  const prevAuthBypass = env.AUTH_BYPASS_FOR_TEST;
  const prevNodeEnv = env.NODE_ENV;
  const prevVercelEnv = env.VERCEL_ENV;
  const prevApiKey = env.GEMINI_API_KEY;
  env.AUTH_BYPASS_FOR_TEST = "true";
  env.NODE_ENV = "development";
  delete env.VERCEL_ENV;
  env.GEMINI_API_KEY = "fake-local-lifecycle-key";

  setTestAuthContext({
    userId: "test-admin-lifecycle",
    name: "Admin Lifecycle Test",
    role: "ADMIN",
    permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
  });

  // Construir fixture JSON válido desde MockAIPlanningProvider (0 cuota real)
  const sampleInput = createSampleInput();
  const samplePrompt = buildPlanningPrompt(sampleInput);
  const mockFixture = await new MockAIPlanningProvider("VALID", 0).generateStructuredPlan(
    sampleInput,
    samplePrompt
  );
  assert(
    mockFixture.success && Boolean(mockFixture.rawText),
    "Fixture JSON válido preparado sin consumir cuota real"
  );
  const validPlanJson = mockFixture.rawText!;

  // =========================================================================
  // PRUEBA DE TIMEOUT EFECTIVO INCLUSO SI EL SDK IGNORA ABORTSIGNAL (CASO 4)
  // =========================================================================
  console.log("▶ [CASO 4] Timeout efectivo en GeminiAIPlanningProvider incluso con SDK colgado...");
  let abortSignalCount = 0;
  const hangingClient: GeminiClientLike = {
    models: {
      generateContent(params) {
        params.config?.abortSignal?.addEventListener("abort", () => {
          abortSignalCount++;
        });
        // Simula SDK/socket que jamás resuelve ni rechaza al recibir abortSignal
        return new Promise(() => {});
      },
    },
  };
  const fastTimeoutGemini = new GeminiAIPlanningProvider(
    "fake-local-lifecycle-key",
    80,
    "gemini-3.6-flash",
    hangingClient
  );
  const tStart = Date.now();
  const timeoutRes = await fastTimeoutGemini.generateStructuredPlan(sampleInput, samplePrompt);
  const tElapsed = Date.now() - tStart;
  assert(timeoutRes.success === false, "Timeout retorna success=false");
  assert(timeoutRes.isTimeout === true, "Timeout marca isTimeout=true");
  assert(timeoutRes.errorCode === "TIMEOUT", `errorCode es TIMEOUT (obtenido: ${timeoutRes.errorCode})`);
  assert(abortSignalCount === 1, "Se propaga controller.abort() al AbortSignal del SDK");
  assert(tElapsed < 1500, `Resuelve de inmediato tras el límite (${tElapsed}ms), nunca queda colgado`);

  // =========================================================================
  // PRUEBAS DE GUARDIA DE INTERFAZ: LIBERACIÓN DE CARGA Y ANTI-DOBLE CLIC (CASOS 10 y 11)
  // =========================================================================
  console.log("\n▶ [CASOS 10 y 11] Interfaz siempre libera estado de carga y bloquea doble clic...");
  {
    const inFlightRef = { current: false };
    let loadingState = false;
    let calls = 0;

    // Doble clic concurrente
    const p1 = runGuardedAIGeneration({
      inFlightRef,
      timeoutMs: 2000,
      onStart: () => {
        loadingState = true;
      },
      onFinish: () => {
        loadingState = false;
      },
      execute: async () => {
        calls++;
        await new Promise((r) => setTimeout(r, 40));
        return { success: true };
      },
    });
    const p2 = runGuardedAIGeneration({
      inFlightRef,
      timeoutMs: 2000,
      onStart: () => {
        loadingState = true;
      },
      onFinish: () => {
        loadingState = false;
      },
      execute: async () => {
        calls++;
        return { success: true };
      },
    });

    const [r1, r2] = await Promise.all([p1, p2]);
    assert(r1.skipped === false && r1.data?.success === true, "Primera solicitud completa exitosamente");
    assert(r2.skipped === true, "Segundo clic simultáneo es bloqueado (skipped=true)");
    assert(calls === 1, `Un doble clic ejecuta exactamente 1 solicitud (ejecutadas: ${calls})`);
    assert(loadingState === false && inFlightRef.current === false, "Indicador de carga liberado tras éxito");

    // Excepción lanzada por Server Action
    const rErr = await runGuardedAIGeneration({
      inFlightRef,
      timeoutMs: 2000,
      onStart: () => {
        loadingState = true;
      },
      onFinish: () => {
        loadingState = false;
      },
      execute: async () => {
        throw new Error("Fallo de red simulado");
      },
    });
    assert(rErr.skipped === false && Boolean(rErr.error), "Excepción capturada y convertida en error legible");
    assert(loadingState === false && inFlightRef.current === false, "Indicador de carga liberado tras excepción");

    // Stream HTTP colgado -> timeout de seguridad del cliente
    const rClientTimeout = await runGuardedAIGeneration({
      inFlightRef,
      timeoutMs: 60,
      onStart: () => {
        loadingState = true;
      },
      onFinish: () => {
        loadingState = false;
      },
      execute: () => new Promise(() => {}),
    });
    assert(rClientTimeout.timedOut === true && Boolean(rClientTimeout.error), "Timeout de cliente corta espera indefinida");
    assert(loadingState === false && inFlightRef.current === false, "Indicador de carga liberado tras timeout de cliente");
  }

  // =========================================================================
  // PRUEBAS END-TO-END SOBRE SOCIO EFÍMERO LOCAL (CASOS 1, 2, 3, 5, 6, 7, 8, 9, 12)
  // =========================================================================
  const testSocioId = randomUUID();
  const testPerfilId = randomUUID();

  try {
    const trainer = await prisma.personal.findFirst();
    assert(Boolean(trainer), "Existe entrenador en BD local para fixture efímero");

    await prisma.socio.create({
      data: {
        id: testSocioId,
        codigo: "LC-" + Math.floor(1000 + Math.random() * 9000),
        nombres: "TestLifecycle",
        apellidos: "Controlado",
        tipoDocumento: "DNI",
        numeroDocumento: "992" + Math.floor(10000 + Math.random() * 90000),
        sexo: "M",
        fechaNacimiento: new Date("1995-03-10"),
        estado: "ACTIVO",
      },
    });

    await prisma.medidaFisica.create({
      data: {
        socioId: testSocioId,
        peso: 75,
        altura: 175,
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
        tiempoEntrenando: "14 meses",
        diasPorSemana: 3,
        duracionMinutos: 60,
        lesionesReportadas: "Tendinitis hombro derecho",
        alergiasDeclaradas: "Maní",
      },
    });

    // CASO 2: Error 429
    console.log("\n▶ [CASO 2] Gemini devuelve error 429...");
    const provider429 = new GeminiAIPlanningProvider("fake-local-lifecycle-key", 5000, "gemini-3.6-flash", {
      models: {
        async generateContent() {
          throw Object.assign(new Error("429 RESOURCE_EXHAUSTED quota exceeded"), { status: 429 });
        },
      },
    });
    const res429 = await solicitarGeneracionPlanIA(testSocioId, { provider: provider429, bypassLock: true });
    assert(res429.success === false, "429 devuelve success=false");
    assert(Boolean((res429 as any).correlationId), "429 incluye correlationId");
    assert(Boolean(res429.error && res429.error.includes("429")), `429 devuelve mensaje claro: ${res429.error}`);
    assert(Boolean(res429.generacionId), "429 persiste GeneracionIA en estado ERROR");

    // CASO 3: Error 503
    console.log("\n▶ [CASO 3] Gemini devuelve error 503...");
    const provider503 = new GeminiAIPlanningProvider("fake-local-lifecycle-key", 5000, "gemini-3.6-flash", {
      models: {
        async generateContent() {
          throw Object.assign(new Error("503 UNAVAILABLE"), { status: 503 });
        },
      },
    });
    const res503 = await solicitarGeneracionPlanIA(testSocioId, { provider: provider503, bypassLock: true });
    assert(res503.success === false && Boolean(res503.error?.includes("503")), "503 devuelve error controlado claro");

    // CASO 5: Structured Output inválido (JSON roto)
    console.log("\n▶ [CASO 5] Structured Output inválido (JSON malformado)...");
    const providerBadJson = new GeminiAIPlanningProvider("fake-local-lifecycle-key", 5000, "gemini-3.6-flash", {
      models: {
        async generateContent() {
          return { text: "{ respuesta truncada sin cerrar" };
        },
      },
    });
    const resBadJson = await solicitarGeneracionPlanIA(testSocioId, { provider: providerBadJson, bypassLock: true });
    assert(resBadJson.success === false && Boolean(resBadJson.generacionId), "JSON roto devuelve error controlado y persiste ERROR");

    // CASO 6: Zod rechaza respuesta incompleta
    console.log("\n▶ [CASO 6] Zod rechaza respuesta con esquema inválido...");
    const providerBadZod = new GeminiAIPlanningProvider("fake-local-lifecycle-key", 5000, "gemini-3.6-flash", {
      models: {
        async generateContent() {
          return {
            text: JSON.stringify({
              metadataGeneracion: { versionSchema: "2.0" },
              planEntrenamiento: { niveles: [] },
              planAlimentacion: { recetas: [] },
            }),
          };
        },
      },
    });
    const resBadZod = await solicitarGeneracionPlanIA(testSocioId, { provider: providerBadZod, bypassLock: true });
    assert(
      resBadZod.success === false && Boolean(resBadZod.error?.includes("estructura requerida")),
      "Zod rechaza esquema incompleto con error controlado"
    );

    // CASO 8 & 9: Error de base de datos devuelve error controlado (sin colgar ni crashear)
    console.log("\n▶ [CASOS 8 y 9] Error de base de datos y error controlado en Server Action...");
    const origTx = prisma.$transaction.bind(prisma);
    (prisma as any).$transaction = async () => {
      throw Object.assign(new Error("Simulated Prisma DB connection lost"), {
        name: "PrismaClientKnownRequestError",
      });
    };
    try {
      const okProviderDuringDbErr = new GeminiAIPlanningProvider("fake-local-lifecycle-key", 5000, "gemini-3.6-flash", {
        models: {
          async generateContent() {
            return { text: validPlanJson };
          },
        },
      });
      const dbErrRes = await executePlanningGeneration(testSocioId, {
        provider: okProviderDuringDbErr,
      });
      assert(dbErrRes.success === false, "Fallo de BD retorna success=false sin lanzar excepción no manejada");
      assert(Boolean(dbErrRes.correlationId), "Fallo de BD incluye correlationId");
      assert(
        Boolean(dbErrRes.error && dbErrRes.error.includes("base de datos")),
        `Fallo de BD retorna mensaje controlado seguro: ${dbErrRes.error}`
      );
    } finally {
      (prisma as any).$transaction = origTx;
    }

    // Error controlado en Server Action ante socio inexistente
    const notFoundActionRes = await solicitarGeneracionPlanIA("socio-inexistente-999", {
      bypassLock: true,
    });
    assert(
      notFoundActionRes.success === false && Boolean((notFoundActionRes as any).correlationId),
      "Server Action devuelve error controlado con correlationId para socio inexistente"
    );

    // CASOS 1, 7 y 12: Gemini responde correctamente -> Safety Evaluator marca revisión -> HITL bloquea auto-aprobación
    console.log("\n▶ [CASOS 1, 7 y 12] Generación correcta -> Safety Evaluator -> HITL pendiente...");
    const providerOk = new GeminiAIPlanningProvider("fake-local-lifecycle-key", 5000, "gemini-3.6-flash", {
      models: {
        async generateContent() {
          return {
            text: validPlanJson,
            usageMetadata: { promptTokenCount: 1200, candidatesTokenCount: 3400 },
          };
        },
      },
    });
    const resOk = await solicitarGeneracionPlanIA(testSocioId, { provider: providerOk, bypassLock: true });
    assert(resOk.success === true && Boolean(resOk.generacionId), "Generación válida completa exitosamente");
    assert(Boolean((resOk as any).correlationId), "Generación válida incluye correlationId");
    assert(resOk.requiresHumanReview === true, "Safety Evaluator exige revisión humana por lesión y alergia");

    const genRecord = await prisma.generacionIA.findUnique({ where: { id: resOk.generacionId! } });
    assert(genRecord?.estado === "GENERADO", "GeneracionIA queda pendiente en estado GENERADO (sin auto-aprobar)");

    const autoEntr = await prisma.planEntrenamiento.findFirst({ where: { socioId: testSocioId } });
    const autoAlim = await prisma.planAlimentacion.findFirst({ where: { socioId: testSocioId } });
    assert(autoEntr === null && autoAlim === null, "HITL: Ningún plan se materializa automáticamente");

    const blockedApproval = await aprobarGeneracionIA({
      generacionId: resOk.generacionId!,
      confirmacionRevisionHumana: false,
    });
    assert(
      blockedApproval.success === false,
      "Safety Evaluator / HITL rechaza aprobación si falta confirmación humana explícita"
    );
  } finally {
    await prisma.planAlimentacion.deleteMany({ where: { socioId: testSocioId } });
    await prisma.planEntrenamiento.deleteMany({ where: { socioId: testSocioId } });
    await prisma.auditLog.deleteMany({ where: { detalles: { contains: testSocioId } } });
    await prisma.generacionIA.deleteMany({ where: { socioId: testSocioId } });
    await prisma.medidaFisica.deleteMany({ where: { socioId: testSocioId } });
    await prisma.perfilPlanificacion.deleteMany({ where: { socioId: testSocioId } });
    await prisma.socio.deleteMany({ where: { id: testSocioId } });

    if (prevAuthBypass === undefined) delete env.AUTH_BYPASS_FOR_TEST;
    else env.AUTH_BYPASS_FOR_TEST = prevAuthBypass;
    if (prevNodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = prevNodeEnv;
    if (prevVercelEnv === undefined) delete env.VERCEL_ENV;
    else env.VERCEL_ENV = prevVercelEnv;
    if (prevApiKey === undefined) delete env.GEMINI_API_KEY;
    else env.GEMINI_API_KEY = prevApiKey;
  }

  console.log("\n══════════════════════════════════════════════════════════════════");
  console.log(`🎉 SUITE DE CICLO DE VIDA IA PASADA: ${passed}/${total} ASERCIONES`);
  console.log("══════════════════════════════════════════════════════════════════");
}

runLifecycleSuite()
  .catch((err) => {
    console.error("\n❌ ERROR EN SUITE DE CICLO DE VIDA IA:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
