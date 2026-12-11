import { randomUUID } from "crypto";
import prisma from "../prisma";
import {
  isLocalDevEnvironment,
  isPreviewEnvironment,
  isVercelProductionEnvironment,
  isGeminiProductionFlagEnabled,
  isGeminiEnvironmentAllowed,
  isGeminiProductionEnabled,
  getAIConfig,
  validateAIEnvironment,
  getAIDiagnostics,
} from "../ai/config";
import { getAIPlanningProvider } from "../ai/provider-factory";
import { MockAIPlanningProvider } from "../ai/mock-provider";
import {
  GeminiAIPlanningProvider,
  GeminiClientLike,
  classifyGeminiError,
} from "../ai/gemini-provider";
import { executePlanningGeneration } from "../ai/planning-engine";
import { parseAndValidateAIOutput } from "../ai/parser";
import { evaluatePlanningSafety } from "../ai/safety-evaluator";
import { buildPlanningPrompt } from "../ai/prompt-builder";
import { getActiveExerciseCatalog } from "../ai/catalog-helper";
import { isTestBypassAllowed, setTestAuthContext } from "../auth-utils";
import { aprobarGeneracionIA } from "../../app/actions/planes-ia";
import { PlanningAIInput } from "../validations";

let totalAssertions = 0;
let passedAssertions = 0;

function assert(condition: boolean, message: string) {
  totalAssertions++;
  if (condition) {
    passedAssertions++;
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ❌ FALLÓ: ${message}`);
    throw new Error(`Aserción fallida: ${message}`);
  }
}

type EnvSnapshot = Record<string, string | undefined>;

const MANAGED_ENV_KEYS = [
  "NODE_ENV",
  "VERCEL_ENV",
  "NEXT_PUBLIC_VERCEL_ENV",
  "DATABASE_URL",
  "AI_PROVIDER",
  "AI_MODEL",
  "AI_REQUEST_TIMEOUT_MS",
  "AI_GEMINI_PRODUCTION_ENABLED",
  "NEXT_PUBLIC_AI_GEMINI_PRODUCTION_ENABLED",
  "GEMINI_API_KEY",
  "AUTH_BYPASS_FOR_TEST",
] as const;

function snapshotEnv(): EnvSnapshot {
  const snap: EnvSnapshot = {};
  for (const key of MANAGED_ENV_KEYS) {
    snap[key] = process.env[key];
  }
  return snap;
}

function restoreEnv(snap: EnvSnapshot) {
  const env = process.env as Record<string, string | undefined>;
  for (const key of MANAGED_ENV_KEYS) {
    if (snap[key] === undefined) {
      delete env[key];
    } else {
      env[key] = snap[key];
    }
  }
}

function applyEnv(overrides: Record<string, string | undefined>) {
  const env = process.env as Record<string, string | undefined>;
  for (const [key, val] of Object.entries(overrides)) {
    if (val === undefined) {
      delete env[key];
    } else {
      env[key] = val;
    }
  }
}

async function withEnv(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<void> | void
) {
  const prev = snapshotEnv();
  try {
    applyEnv(overrides);
    await fn();
  } finally {
    restoreEnv(prev);
  }
}

function createSampleInput(overrides: Partial<PlanningAIInput> = {}): PlanningAIInput {
  return {
    socio: {
      id: "test-socio-gemini-prod",
      codigo: "SOC-GP01",
      edad: 30,
      sexo: "M",
    },
    medidasActuales: {
      fecha: "2026-12-01",
      pesoKg: 76,
      tallaCm: 175,
      porcentajeGrasa: 16,
      porcentajeMusculo: 42,
      imc: 24.8,
      perimetrosCm: {},
    },
    evolucionHistorica: null,
    objetivos: {
      principal: "HIPERTROFIA",
      secundario: "Fuerza general",
      nivel: "INTERMEDIO",
      tiempoEntrenando: "14 meses",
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
      lesionesDeclaradas: null,
      capacidadCardiovascular: "Media",
      capacidadFuerza: "Media",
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
      observaciones: "Prueba controlada sin cuota real",
      motivoVersion: "Test habilitación Gemini Production",
    },
    ...overrides,
  };
}

async function buildValidPlanJsonText(): Promise<string> {
  const mock = new MockAIPlanningProvider("VALID", 0);
  const input = createSampleInput();
  const prompt = buildPlanningPrompt(input);
  const res = await mock.generateStructuredPlan(input, prompt);
  if (!res.success || !res.rawText) {
    throw new Error("No se pudo construir fixture JSON válido desde MockAIPlanningProvider");
  }
  return res.rawText;
}

async function runSuite() {
  console.log("══════════════════════════════════════════════════════════════════");
  console.log("SUITE DE VALIDACIÓN: HABILITACIÓN SEGURA DE GEMINI EN PRODUCTION");
  console.log("══════════════════════════════════════════════════════════════════\n");

  const originalDbUrl = process.env.DATABASE_URL || "";
  const validPlanJson = await buildValidPlanJsonText();
  const sampleInput = createSampleInput();
  const samplePrompt = buildPlanningPrompt(sampleInput);

  // =========================================================================
  // 1. DESARROLLO LOCAL CON CONFIGURACIÓN EXISTENTE
  // =========================================================================
  console.log("▶ [ESCENARIO 1] Desarrollo local con configuración existente...");
  await withEnv(
    {
      NODE_ENV: "development",
      VERCEL_ENV: undefined,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/mr_gym_dev",
      AI_PROVIDER: "gemini",
      AI_MODEL: "gemini-3.6-flash",
      AI_GEMINI_PRODUCTION_ENABLED: undefined,
      GEMINI_API_KEY: "fake-local-dev-key-not-secret",
    },
    async () => {
      assert(isLocalDevEnvironment() === true, "isLocalDevEnvironment() es true en desarrollo local");
      assert(isPreviewEnvironment() === false, "isPreviewEnvironment() es false en desarrollo local");
      assert(isVercelProductionEnvironment() === false, "isVercelProductionEnvironment() es false en desarrollo local");
      assert(isGeminiEnvironmentAllowed() === true, "isGeminiEnvironmentAllowed() es true en local sin bandera de prod");

      const diag = getAIDiagnostics();
      assert(diag.status === "READY_FOR_REAL", `Diagnóstico local retorna READY_FOR_REAL (obtenido: ${diag.status})`);
      assert(diag.environmentType === "local_dev", `environmentType es local_dev (obtenido: ${diag.environmentType})`);
      assert(diag.environmentAllowed === true, "environmentAllowed es true en local");
      assert(diag.isKeyConfigured === true, "isKeyConfigured es true");
      assert(!JSON.stringify(diag).includes("fake-local-dev-key"), "Diagnóstico nunca expone GEMINI_API_KEY");

      const validation = validateAIEnvironment();
      assert(validation.valid === true, "validateAIEnvironment() es válido en local");

      const factoryProvider = getAIPlanningProvider();
      assert(
        factoryProvider instanceof GeminiAIPlanningProvider,
        "provider-factory selecciona GeminiAIPlanningProvider en local con AI_PROVIDER=gemini"
      );

      let callCount = 0;
      const fakeClient: GeminiClientLike = {
        models: {
          async generateContent() {
            callCount++;
            return {
              text: validPlanJson,
              usageMetadata: { promptTokenCount: 500, candidatesTokenCount: 1500 },
            };
          },
        },
      };

      const gemini = new GeminiAIPlanningProvider(undefined, 15000, "gemini-3.6-flash", fakeClient);
      const res = await gemini.generateStructuredPlan(sampleInput, samplePrompt);
      assert(callCount === 1, "GeminiAIPlanningProvider invoca al SDK en desarrollo local");
      assert(res.success === true && Boolean(res.rawText), "Generación controlada exitosa en desarrollo local");
    }
  );

  // =========================================================================
  // 2. PRODUCTION CON TODOS LOS CONTROLES HABILITADOS
  // =========================================================================
  console.log("\n▶ [ESCENARIO 2] Production con los 5 controles habilitados...");
  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
      AI_PROVIDER: "gemini",
      AI_MODEL: "gemini-3.6-flash",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      GEMINI_API_KEY: "fake-prod-server-key-not-secret",
    },
    async () => {
      assert(isLocalDevEnvironment() === false, "isLocalDevEnvironment() es false en Production");
      assert(isVercelProductionEnvironment() === true, "isVercelProductionEnvironment() es true en Production");
      assert(isGeminiProductionFlagEnabled() === true, "isGeminiProductionFlagEnabled() es true");
      assert(isGeminiEnvironmentAllowed() === true, "isGeminiEnvironmentAllowed() es true en Production habilitado");
      assert(isGeminiProductionEnabled() === true, "isGeminiProductionEnabled() es true con las 5 condiciones");

      const diag = getAIDiagnostics();
      assert(diag.status === "READY_FOR_REAL", `Diagnóstico Production habilitado retorna READY_FOR_REAL (obtenido: ${diag.status})`);
      assert(diag.environmentType === "production", `environmentType es production (obtenido: ${diag.environmentType})`);
      assert(diag.environmentAllowed === true, "environmentAllowed es true en Production habilitado");
      assert(diag.isProductionFlagEnabled === true, "isProductionFlagEnabled es true");
      assert(diag.isKeyConfigured === true, "isKeyConfigured es true");
      assert(!JSON.stringify(diag).includes("fake-prod-server-key"), "Diagnóstico en Production nunca expone GEMINI_API_KEY");

      const validation = validateAIEnvironment();
      assert(validation.valid === true, "validateAIEnvironment() es válido en Production habilitado");

      const factoryProvider = getAIPlanningProvider();
      assert(
        factoryProvider instanceof GeminiAIPlanningProvider,
        "provider-factory selecciona GeminiAIPlanningProvider en Production habilitado"
      );

      let callCount = 0;
      const fakeClient: GeminiClientLike = {
        models: {
          async generateContent(params) {
            callCount++;
            assert(params.model === "gemini-3.6-flash", `Modelo enviado al SDK es gemini-3.6-flash (obtenido: ${params.model})`);
            return {
              text: validPlanJson,
              usageMetadata: { promptTokenCount: 600, candidatesTokenCount: 1800 },
            };
          },
        },
      };

      const gemini = new GeminiAIPlanningProvider(undefined, 15000, undefined, fakeClient);
      const res = await gemini.generateStructuredPlan(sampleInput, samplePrompt);
      assert(callCount === 1, "Gemini real se ejecuta en Production cuando los 5 controles están activos");
      assert(res.success === true && Boolean(res.rawText), "Respuesta válida devuelta en Production habilitado");

      // Verificar que una variable auxiliar inválida (ej. timeout fuera de rango) NO hace fallback silencioso a mock
      process.env.AI_REQUEST_TIMEOUT_MS = "not-a-number";
      const cfgBadTimeout = getAIConfig();
      assert(cfgBadTimeout.provider === "gemini", "Config con timeout inválido preserva provider='gemini' (sin fallback silencioso a mock)");
      assert(
        getAIPlanningProvider() instanceof GeminiAIPlanningProvider,
        "provider-factory sigue devolviendo GeminiAIPlanningProvider ante timeout env inválido"
      );
    }
  );

  // =========================================================================
  // 3. PRODUCTION SIN AI_GEMINI_PRODUCTION_ENABLED=true (BLOQUEADO)
  // =========================================================================
  console.log("\n▶ [ESCENARIO 3] Production sin AI_GEMINI_PRODUCTION_ENABLED=true (y variantes)...");
  for (const flagValue of [undefined, "", "false", "1", "yes", "TRUE"]) {
    await withEnv(
      {
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
        AI_PROVIDER: "gemini",
        AI_GEMINI_PRODUCTION_ENABLED: flagValue,
        NEXT_PUBLIC_AI_GEMINI_PRODUCTION_ENABLED: "true", // Una variable pública jamás debe habilitar Gemini
        GEMINI_API_KEY: "fake-prod-server-key-not-secret",
      },
      async () => {
        assert(
          isGeminiProductionEnabled() === false,
          `Production bloqueado con AI_GEMINI_PRODUCTION_ENABLED=${JSON.stringify(flagValue)} (incluso con NEXT_PUBLIC=true)`
        );
        const diag = getAIDiagnostics();
        assert(
          diag.status === "BLOCKED_PRODUCTION",
          `Diagnóstico retorna BLOCKED_PRODUCTION para flag=${JSON.stringify(flagValue)} (obtenido: ${diag.status})`
        );
        assert(diag.environmentAllowed === false, `environmentAllowed=false para flag=${JSON.stringify(flagValue)}`);
        assert(validateAIEnvironment().valid === false, `validateAIEnvironment() bloquea para flag=${JSON.stringify(flagValue)}`);

        const providerFromFactory = getAIPlanningProvider();
        assert(
          providerFromFactory instanceof GeminiAIPlanningProvider,
          `provider-factory NO sustituye silenciosamente por Mock para flag=${JSON.stringify(flagValue)}`
        );

        let called: boolean = false;
        const fakeClient: GeminiClientLike = {
          models: {
            async generateContent() {
              called = true;
              return { text: validPlanJson };
            },
          },
        };
        const gemini = new GeminiAIPlanningProvider(undefined, 15000, "gemini-3.6-flash", fakeClient);
        const res = await gemini.generateStructuredPlan(sampleInput, samplePrompt);
        assert(called === false, `No invoca SDK cuando flag=${JSON.stringify(flagValue)}`);
        assert(res.success === false && res.errorCode === "BLOCKED_PRODUCTION", `Retorna error BLOCKED_PRODUCTION para flag=${JSON.stringify(flagValue)}`);
      }
    );
  }

  // Verificar también falta de VERCEL_ENV=production o NODE_ENV=production
  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: undefined,
      DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
      AI_PROVIDER: "gemini",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      GEMINI_API_KEY: "fake-prod-server-key-not-secret",
    },
    () => {
      assert(isGeminiProductionEnabled() === false, "Bloqueado si falta VERCEL_ENV=production aunque NODE_ENV=production y flag=true");
      assert(getAIDiagnostics().status === "BLOCKED_PRODUCTION", "Diagnóstico BLOCKED_PRODUCTION si falta VERCEL_ENV=production");
    }
  );

  await withEnv(
    {
      NODE_ENV: "development",
      VERCEL_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
      AI_PROVIDER: "gemini",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      GEMINI_API_KEY: "fake-prod-server-key-not-secret",
    },
    () => {
      assert(isGeminiProductionEnabled() === false, "Bloqueado si falta NODE_ENV=production aunque VERCEL_ENV=production y flag=true");
      assert(getAIDiagnostics().status === "BLOCKED_PRODUCTION", "Diagnóstico BLOCKED_PRODUCTION si falta NODE_ENV=production");
    }
  );

  // =========================================================================
  // 4. PRODUCTION SIN GEMINI_API_KEY -> MISSING_KEY
  // =========================================================================
  console.log("\n▶ [ESCENARIO 4] Production habilitado pero sin GEMINI_API_KEY...");
  for (const keyVal of [undefined, "", "   \r\n  "]) {
    await withEnv(
      {
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
        AI_PROVIDER: "gemini",
        AI_GEMINI_PRODUCTION_ENABLED: "true",
        GEMINI_API_KEY: keyVal,
      },
      async () => {
        const diag = getAIDiagnostics();
        assert(diag.status === "MISSING_KEY", `Diagnóstico retorna MISSING_KEY para key=${JSON.stringify(keyVal)} (obtenido: ${diag.status})`);
        assert(diag.isKeyConfigured === false, "isKeyConfigured es false");
        assert(diag.environmentAllowed === true, "environmentAllowed es true (falla por clave faltante, no por entorno)");

        const validation = validateAIEnvironment();
        assert(validation.valid === false && validation.status === "MISSING_KEY", "validateAIEnvironment() retorna MISSING_KEY");

        let called: boolean = false;
        const fakeClient: GeminiClientLike = {
          models: {
            async generateContent() {
              called = true;
              return { text: validPlanJson };
            },
          },
        };

        // Incluso si alguien intenta inyectar una clave externa al constructor, Production exige GEMINI_API_KEY server-side
        const gemini = new GeminiAIPlanningProvider("external-injected-key", 15000, "gemini-3.6-flash", fakeClient);
        const res = await gemini.generateStructuredPlan(sampleInput, samplePrompt);
        assert(called === false, "No invoca SDK sin GEMINI_API_KEY server-side en Production");
        assert(res.success === false && res.errorCode === "MISSING_KEY", "Retorna errorCode MISSING_KEY en Production");
      }
    );
  }

  // =========================================================================
  // 5. PREVIEW CON BANDERA HABILITADA -> BLOQUEADO
  // =========================================================================
  console.log("\n▶ [ESCENARIO 5] Preview con AI_GEMINI_PRODUCTION_ENABLED=true -> Bloqueado...");
  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "preview",
      DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
      AI_PROVIDER: "gemini",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      GEMINI_API_KEY: "fake-preview-key-not-secret",
    },
    async () => {
      assert(isPreviewEnvironment() === true, "isPreviewEnvironment() detecta preview");
      assert(isLocalDevEnvironment() === false, "isLocalDevEnvironment() es false en preview");
      assert(isGeminiEnvironmentAllowed() === false, "isGeminiEnvironmentAllowed() es false en preview");
      assert(isGeminiProductionEnabled() === false, "isGeminiProductionEnabled() es false en preview");

      const diag = getAIDiagnostics();
      assert(diag.status === "BLOCKED_PRODUCTION", `Diagnóstico Preview retorna BLOCKED_PRODUCTION (obtenido: ${diag.status})`);
      assert(diag.environmentType === "preview", `environmentType es preview (obtenido: ${diag.environmentType})`);
      assert(diag.environmentAllowed === false, "environmentAllowed es false en preview");
      assert(validateAIEnvironment().valid === false, "validateAIEnvironment() bloquea preview");

      let called: boolean = false;
      const fakeClient: GeminiClientLike = {
        models: {
          async generateContent() {
            called = true;
            return { text: validPlanJson };
          },
        },
      };
      const gemini = new GeminiAIPlanningProvider(undefined, 15000, "gemini-3.6-flash", fakeClient);
      const res = await gemini.generateStructuredPlan(sampleInput, samplePrompt);
      assert(called === false, "Preview jamás invoca SDK de Gemini");
      assert(res.success === false && res.errorCode === "BLOCKED_PRODUCTION", "Preview retorna error BLOCKED_PRODUCTION");
    }
  );

  // Preview incluso si NODE_ENV=development y DATABASE_URL apunta a localhost
  await withEnv(
    {
      NODE_ENV: "development",
      VERCEL_ENV: "preview",
      DATABASE_URL: "postgresql://localhost:5432/mr_gym_dev",
      AI_PROVIDER: "gemini",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      GEMINI_API_KEY: "fake-preview-key-not-secret",
    },
    () => {
      assert(isLocalDevEnvironment() === false, "Preview con NODE_ENV=development y DB local sigue bloqueado en isLocalDevEnvironment()");
      assert(getAIDiagnostics().status === "BLOCKED_PRODUCTION", "Preview con DB local sigue devolviendo BLOCKED_PRODUCTION");
    }
  );

  // =========================================================================
  // 6. AI_PROVIDER CONFIGURADO COMO MOCK
  // =========================================================================
  console.log("\n▶ [ESCENARIO 6] AI_PROVIDER configurado como mock...");
  await withEnv(
    {
      NODE_ENV: "development",
      VERCEL_ENV: undefined,
      DATABASE_URL: "postgresql://localhost:5432/mr_gym_dev",
      AI_PROVIDER: "mock",
      AI_GEMINI_PRODUCTION_ENABLED: undefined,
      GEMINI_API_KEY: undefined,
    },
    () => {
      const diag = getAIDiagnostics();
      assert(diag.status === "READY_FOR_MOCK", "Diagnóstico retorna READY_FOR_MOCK");
      assert(diag.activeProvider === "mock", "activeProvider es mock");
      assert(validateAIEnvironment().valid === true, "validateAIEnvironment() es válido en modo mock");
      assert(getAIPlanningProvider() instanceof MockAIPlanningProvider, "provider-factory retorna MockAIPlanningProvider");
    }
  );

  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
      AI_PROVIDER: "mock",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      GEMINI_API_KEY: "fake-prod-key",
    },
    () => {
      assert(getAIDiagnostics().status === "READY_FOR_MOCK", "En Production con AI_PROVIDER=mock, diagnóstico es READY_FOR_MOCK");
      assert(getAIPlanningProvider() instanceof MockAIPlanningProvider, "En Production con AI_PROVIDER=mock, usa MockAIPlanningProvider");
    }
  );

  // =========================================================================
  // 7. GEMINI FALLA EN PRODUCTION -> ERROR EXPLÍCITO Y CLASIFICADO, SIN FALLBACK
  // =========================================================================
  console.log("\n▶ [ESCENARIO 7] Errores de Gemini en Production (400, 401/403, 404, 429, 503, timeout, conexión)...");
  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
      AI_PROVIDER: "gemini",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      GEMINI_API_KEY: "fake-prod-server-key-not-secret",
    },
    async () => {
      const errorCases: Array<{
        label: string;
        err: any;
        expectedCode: string;
        expectedTimeout: boolean;
        expectedSubstring: string;
      }> = [
        {
          label: "400 solicitud inválida",
          err: Object.assign(new Error("400 INVALID_ARGUMENT: Invalid responseSchema"), { status: 400 }),
          expectedCode: "INVALID_REQUEST",
          expectedTimeout: false,
          expectedSubstring: "400",
        },
        {
          label: "401 autenticación",
          err: Object.assign(new Error("401 UNAUTHENTICATED"), { status: 401 }),
          expectedCode: "AUTH_ERROR",
          expectedTimeout: false,
          expectedSubstring: "401/403",
        },
        {
          label: "403 permisos",
          err: Object.assign(new Error("403 PERMISSION_DENIED"), { status: 403 }),
          expectedCode: "AUTH_ERROR",
          expectedTimeout: false,
          expectedSubstring: "401/403",
        },
        {
          label: "400 API_KEY_INVALID de Google",
          err: Object.assign(new Error("API key not valid. Please pass a valid API key. API_KEY_INVALID"), { status: 400 }),
          expectedCode: "AUTH_ERROR",
          expectedTimeout: false,
          expectedSubstring: "401/403",
        },
        {
          label: "404 modelo no encontrado",
          err: Object.assign(new Error("models/gemini-inexistente is not found for API version v1beta"), { status: 404 }),
          expectedCode: "MODEL_NOT_FOUND",
          expectedTimeout: false,
          expectedSubstring: "404",
        },
        {
          label: "429 cuota/rate limit",
          err: Object.assign(new Error('{"error":{"code":429,"message":"You exceeded your current quota","status":"RESOURCE_EXHAUSTED"}}'), { status: 429 }),
          expectedCode: "RATE_LIMIT",
          expectedTimeout: false,
          expectedSubstring: "429",
        },
        {
          label: "503 servicio no disponible",
          err: Object.assign(new Error("503 UNAVAILABLE: The model is overloaded"), { status: 503 }),
          expectedCode: "SERVICE_UNAVAILABLE",
          expectedTimeout: false,
          expectedSubstring: "503",
        },
        {
          label: "Timeout (AbortError)",
          err: Object.assign(new Error("This operation was aborted"), { name: "AbortError" }),
          expectedCode: "TIMEOUT",
          expectedTimeout: true,
          expectedSubstring: "Tiempo de espera agotado",
        },
        {
          label: "Error de conexión (fetch failed / ECONNREFUSED)",
          err: Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } }),
          expectedCode: "CONNECTION_ERROR",
          expectedTimeout: false,
          expectedSubstring: "conexión",
        },
      ];

      for (const tc of errorCases) {
        let attempts = 0;
        const failingClient: GeminiClientLike = {
          models: {
            async generateContent() {
              attempts++;
              throw tc.err;
            },
          },
        };
        const gemini = new GeminiAIPlanningProvider(undefined, 15000, "gemini-3.6-flash", failingClient);
        const res = await gemini.generateStructuredPlan(sampleInput, samplePrompt);
        assert(attempts === 1, `${tc.label}: ejecuta exactamente 1 intento sin reintentos automáticos ciegos`);
        assert(res.success === false, `${tc.label}: retorna success=false sin fallback a Mock`);
        assert(res.errorCode === tc.expectedCode, `${tc.label}: errorCode=${res.errorCode} (esperado: ${tc.expectedCode})`);
        assert(Boolean(res.isTimeout) === tc.expectedTimeout, `${tc.label}: isTimeout=${Boolean(res.isTimeout)}`);
        assert(
          Boolean(res.error && res.error.includes(tc.expectedSubstring)),
          `${tc.label}: mensaje seguro incluye '${tc.expectedSubstring}'`
        );
      }

      // Verificar que un error desconocido con texto sensible NO filtra detalles técnicos ni secretos al navegador
      const sensitiveErr = new Error("Internal failure contacting https://internal.local?key=SECRET_TOKEN_XYZ_999 stack trace");
      const classifiedUnknown = classifyGeminiError(sensitiveErr, 15000);
      assert(classifiedUnknown.code === "PROVIDER_ERROR", "Error desconocido se clasifica como PROVIDER_ERROR");
      assert(
        !classifiedUnknown.userMessage.includes("SECRET_TOKEN_XYZ_999") &&
          !classifiedUnknown.userMessage.includes("internal.local"),
        "Mensaje al navegador nunca expone secretos ni detalles técnicos crudos"
      );
    }
  );

  // =========================================================================
  // 8. BYPASS DE PRUEBAS EN PRODUCTION -> BLOQUEADO
  // =========================================================================
  console.log("\n▶ [ESCENARIO 8] isTestBypassAllowed() bloqueado en Production...");
  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      DATABASE_URL: "postgresql://localhost:5432/mr_gym_dev", // Incluso si alguien intentara simular DB local
      AI_PROVIDER: "gemini",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      AUTH_BYPASS_FOR_TEST: "true",
    },
    () => {
      assert(isTestBypassAllowed() === false, "isTestBypassAllowed() permanece estrictamente false en Production");
      let threwSecurityError = false;
      try {
        setTestAuthContext({
          userId: "fake-user",
          name: "Fake",
          role: "ADMIN",
          permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
        });
      } catch (e: any) {
        threwSecurityError = String(e?.message || "").includes("Violación de Seguridad");
      }
      assert(threwSecurityError === true, "setTestAuthContext() lanza Violación de Seguridad en Production");
    }
  );

  // =========================================================================
  // 9. RESPUESTA DE GEMINI INVÁLIDA -> ZOD LA RECHAZA
  // =========================================================================
  console.log("\n▶ [ESCENARIO 9] Respuesta de Gemini inválida rechazada por Zod...");
  await withEnv(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@aws-1-us-east-1.pooler.supabase.com:6543/postgres",
      AI_PROVIDER: "gemini",
      AI_GEMINI_PRODUCTION_ENABLED: "true",
      GEMINI_API_KEY: "fake-prod-server-key-not-secret",
    },
    async () => {
      const malformedClient: GeminiClientLike = {
        models: {
          async generateContent() {
            return { text: "{ json roto sin cerrar" };
          },
        },
      };
      const geminiMalformed = new GeminiAIPlanningProvider(undefined, 15000, "gemini-3.6-flash", malformedClient);
      const rawMalformed = await geminiMalformed.generateStructuredPlan(sampleInput, samplePrompt);
      assert(rawMalformed.success === true, "Provider devuelve rawText para evaluación del parser");
      const parseMalformed = parseAndValidateAIOutput(rawMalformed.rawText || "");
      assert(parseMalformed.success === false, "Parser/Zod rechaza JSON sintácticamente inválido de Gemini");

      const incompleteClient: GeminiClientLike = {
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
      };
      const geminiIncomplete = new GeminiAIPlanningProvider(undefined, 15000, "gemini-3.6-flash", incompleteClient);
      const rawIncomplete = await geminiIncomplete.generateStructuredPlan(sampleInput, samplePrompt);
      const parseIncomplete = parseAndValidateAIOutput(rawIncomplete.rawText || "");
      assert(parseIncomplete.success === false, "Zod rechaza respuesta incompleta de Gemini (sin nivel objetivo / <20 recetas)");
    }
  );

  // =========================================================================
  // 10 & 11. INTEGRACIÓN COMPLETA EN BD LOCAL: SIN FALLBACK EN FALLO, SAFETY EVALUATOR Y HITL
  // =========================================================================
  console.log("\n▶ [ESCENARIOS 10 y 11] Integración Planning Engine, Safety Evaluator y HITL en BD local...");
  const isLocalDbAvailable =
    originalDbUrl.includes("localhost") ||
    originalDbUrl.includes("127.0.0.1") ||
    originalDbUrl.includes("mr_gym_dev");

  assert(isLocalDbAvailable, "BD de prueba verificada como entorno local (mr_gym_dev)");

  const testSocioId = randomUUID();
  const testPerfilId = randomUUID();

  try {
    const trainer = await prisma.personal.findFirst();
    assert(Boolean(trainer), "Existe entrenador en BD local para prueba controlada");

    await prisma.socio.create({
      data: {
        id: testSocioId,
        codigo: "GP-" + Math.floor(1000 + Math.random() * 9000),
        nombres: "TestGemini",
        apellidos: "ProdEnable",
        tipoDocumento: "DNI",
        numeroDocumento: "991" + Math.floor(10000 + Math.random() * 90000),
        sexo: "M",
        fechaNacimiento: new Date("1994-05-15"),
        estado: "ACTIVO",
      },
    });

    await prisma.medidaFisica.create({
      data: {
        socioId: testSocioId,
        peso: 76,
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
        lesionesReportadas: "Tendinitis rotuliana leve en rodilla izquierda",
        alergiasDeclaradas: "Maní",
      },
    });

    // A) Fallo de Gemini en Production -> executePlanningGeneration guarda estado ERROR, SIN fallback a Mock
    const failingProdGemini = new GeminiAIPlanningProvider("fake-prod-server-key-not-secret", 15000, "gemini-3.6-flash", {
      models: {
        async generateContent() {
          throw Object.assign(new Error("503 UNAVAILABLE"), { status: 503 });
        },
      },
    });

    const failedEngineResult = await withEnvReturn(
      {
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        DATABASE_URL: originalDbUrl,
        AI_PROVIDER: "gemini",
        AI_GEMINI_PRODUCTION_ENABLED: "true",
        GEMINI_API_KEY: "fake-prod-server-key-not-secret",
      },
      async () => executePlanningGeneration(testSocioId, { provider: failingProdGemini })
    );

    assert(failedEngineResult.success === false, "executePlanningGeneration devuelve success=false cuando Gemini falla en Production");
    assert(Boolean(failedEngineResult.generacionId), "Se persiste registro trazable en GeneracionIA ante fallo");
    assert(
      Boolean(failedEngineResult.error && failedEngineResult.error.includes("503")),
      `Error controlado preservado para la UI: ${failedEngineResult.error}`
    );

    const errGenRecord = await prisma.generacionIA.findUnique({
      where: { id: failedEngineResult.generacionId! },
    });
    assert(errGenRecord?.estado === "ERROR", "GeneracionIA persistida con estado ERROR (sin plan ficticio Mock)");
    assert(errGenRecord?.modeloUtilizado === "gemini-3.6-flash", "modeloUtilizado refleja gemini-3.6-flash, no Mock");

    // B) Generación exitosa con Gemini (simulado) en perfil con lesión + alergia -> Safety Evaluator marca requiresHumanReview=true
    const catalog = await getActiveExerciseCatalog();
    const okProdGemini = new GeminiAIPlanningProvider("fake-prod-server-key-not-secret", 15000, "gemini-3.6-flash", {
      models: {
        async generateContent() {
          return {
            text: validPlanJson,
            usageMetadata: { promptTokenCount: 700, candidatesTokenCount: 2100 },
          };
        },
      },
    });

    const okEngineResult = await withEnvReturn(
      {
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        DATABASE_URL: originalDbUrl,
        AI_PROVIDER: "gemini",
        AI_GEMINI_PRODUCTION_ENABLED: "true",
        GEMINI_API_KEY: "fake-prod-server-key-not-secret",
      },
      async () => executePlanningGeneration(testSocioId, { provider: okProdGemini })
    );

    assert(okEngineResult.success === true && Boolean(okEngineResult.generacionId), "executePlanningGeneration completa pipeline real con Gemini en Production");
    assert(okEngineResult.requiresHumanReview === true, "Safety Evaluator exige revisión humana por lesión y alergia declaradas");
    assert(okEngineResult.banderasAdvertencia.length > 0, `Safety Evaluator registró ${okEngineResult.banderasAdvertencia.length} banderas de advertencia`);

    // Verificar directamente evaluatePlanningSafety sobre respuesta que viola reglas
    const parsedPlan = parseAndValidateAIOutput(validPlanJson).data!;
    const safetyAudit = evaluatePlanningSafety(
      createSampleInput({
        entrenamiento: {
          ...sampleInput.entrenamiento,
          lesionesDeclaradas: "Lesión lumbar",
        },
      }),
      parsedPlan,
      catalog
    );
    assert(safetyAudit.requiresHumanReview === true, "evaluatePlanningSafety detecta condición de riesgo y activa requiresHumanReview");

    // Verificar HITL: la generación queda en estado GENERADO y NO materializa planes automáticamente
    const genPending = await prisma.generacionIA.findUnique({
      where: { id: okEngineResult.generacionId! },
    });
    assert(genPending?.estado === "GENERADO", "HITL: Plan generado permanece en estado GENERADO (no se auto-aprueba)");

    const autoTraining = await prisma.planEntrenamiento.findFirst({ where: { socioId: testSocioId } });
    const autoNutrition = await prisma.planAlimentacion.findFirst({ where: { socioId: testSocioId } });
    assert(autoTraining === null && autoNutrition === null, "HITL: Ningún plan se materializa sin aprobación humana");

    // Verificar que aprobarGeneracionIA RECHAZA aprobación si no hay confirmación explícita de revisión humana
    await withEnv(
      {
        NODE_ENV: "development",
        VERCEL_ENV: undefined,
        DATABASE_URL: originalDbUrl,
        AUTH_BYPASS_FOR_TEST: "true",
      },
      async () => {
        setTestAuthContext({
          userId: "test-trainer-hitl",
          name: "Trainer Test",
          role: "ADMIN",
          permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
        });

        const blockedApproval = await aprobarGeneracionIA({
          generacionId: okEngineResult.generacionId!,
          confirmacionRevisionHumana: false,
        });
        assert(
          blockedApproval.success === false,
          "HITL / Safety Evaluator: aprobarGeneracionIA bloquea aprobación sin confirmación de revisión humana"
        );

        const stillNoPlan = await prisma.planEntrenamiento.findFirst({ where: { socioId: testSocioId } });
        assert(stillNoPlan === null, "Tras rechazo de aprobación sin confirmación, no existe plan materializado");

        // Con confirmación humana explícita, aprueba y materializa
        const confirmedApproval = await aprobarGeneracionIA({
          generacionId: okEngineResult.generacionId!,
          confirmacionRevisionHumana: true,
          observacionesEntrenador: "Revisado y aprobado en prueba controlada HITL.",
        });
        assert(confirmedApproval.success === true, "HITL: Con confirmación humana explícita, el plan se aprueba y materializa");

        const materializedTraining = await prisma.planEntrenamiento.findFirst({
          where: { socioId: testSocioId, activo: true },
        });
        const materializedNutrition = await prisma.planAlimentacion.findFirst({
          where: { socioId: testSocioId, activo: true },
        });
        assert(
          Boolean(materializedTraining && materializedNutrition),
          "HITL: PlanEntrenamiento y PlanAlimentacion materializados solo tras aprobación humana"
        );
      }
    );
  } finally {
    // Limpieza total de registros efímeros de prueba en BD local
    await prisma.planAlimentacion.deleteMany({ where: { socioId: testSocioId } });
    await prisma.planEntrenamiento.deleteMany({ where: { socioId: testSocioId } });
    await prisma.auditLog.deleteMany({ where: { detalles: { contains: testSocioId } } });
    await prisma.generacionIA.deleteMany({ where: { socioId: testSocioId } });
    await prisma.medidaFisica.deleteMany({ where: { socioId: testSocioId } });
    await prisma.perfilPlanificacion.deleteMany({ where: { socioId: testSocioId } });
    await prisma.socio.deleteMany({ where: { id: testSocioId } });
  }

  console.log("\n══════════════════════════════════════════════════════════════════");
  console.log(`🎉 TODAS LAS PRUEBAS PASARON: ${passedAssertions}/${totalAssertions} ASERCIONES`);
  console.log("══════════════════════════════════════════════════════════════════");
}

async function withEnvReturn<T>(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<T>
): Promise<T> {
  const prev = snapshotEnv();
  try {
    applyEnv(overrides);
    return await fn();
  } finally {
    restoreEnv(prev);
  }
}

runSuite()
  .catch((err) => {
    console.error("\n❌ ERROR FATAL EN SUITE DE HABILITACIÓN GEMINI PRODUCTION:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
