import { z } from "zod";

/**
 * Esquema de validación estricta para la configuración operativa del motor de IA.
 */
export const aiConfigSchema = z.object({
  provider: z.enum(["mock", "gemini"]).default("mock"),
  model: z.string().min(1).default("gemini-3.6-flash"),
  timeoutMs: z.coerce.number().int().min(1000).max(120000).default(90000),
  cooldownMsPerSocio: z.coerce.number().int().min(0).max(60000).default(3000),
  maxRequestsPerMinutePerSocio: z.coerce.number().int().min(1).max(60).default(10),
});

export type AIConfig = z.infer<typeof aiConfigSchema> & {
  isGeminiKeyConfigured: boolean;
  isLocalDev: boolean;
  isVercelProduction: boolean;
  isPreview: boolean;
  isGeminiProductionEnabled: boolean;
};

/**
 * Detecta entornos Preview de Vercel, donde Gemini real permanece siempre bloqueado.
 */
export function isPreviewEnvironment(): boolean {
  return (process.env.VERCEL_ENV || "").trim().toLowerCase() === "preview";
}

/**
 * Verifica estrictamente si la ejecución corresponde al entorno Production de Vercel.
 */
export function isVercelProductionEnvironment(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.VERCEL_ENV === "production"
  );
}

/**
 * Verifica si el entorno actual es desarrollo local aislado.
 * Excluye explícitamente entornos de producción y Preview de Vercel.
 */
export function isLocalDevEnvironment(): boolean {
  const isProductionOrPreview =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production" ||
    isPreviewEnvironment();
  if (isProductionOrPreview) return false;

  const dbUrl = process.env.DATABASE_URL || "";
  const isLocalDb =
    dbUrl.includes("localhost") ||
    dbUrl.includes("127.0.0.1") ||
    dbUrl.includes("mr_gym_dev");

  return isLocalDb;
}

/**
 * Determina si la bandera explícita server-side de habilitación de Gemini en Production está activa.
 * Nunca acepta variables públicas (NEXT_PUBLIC_*) ni entrada del cliente.
 */
export function isGeminiProductionFlagEnabled(): boolean {
  return (process.env.AI_GEMINI_PRODUCTION_ENABLED || "").trim() === "true";
}

/**
 * Determina si el entorno actual autoriza el uso de Gemini real
 * (independiente de la presencia de GEMINI_API_KEY, para distinguir BLOCKED_PRODUCTION vs MISSING_KEY).
 * - Preview: siempre bloqueado, incluso con bandera habilitada.
 * - Desarrollo local: autorizado (comportamiento existente).
 * - Production de Vercel: autorizado únicamente si NODE_ENV === "production",
 *   VERCEL_ENV === "production", AI_GEMINI_PRODUCTION_ENABLED === "true" y AI_PROVIDER === "gemini".
 * - Otros entornos no locales: bloqueados.
 */
export function isGeminiEnvironmentAllowed(): boolean {
  if (isPreviewEnvironment()) return false;
  if (isLocalDevEnvironment()) return true;

  const rawProvider = (process.env.AI_PROVIDER || "").toLowerCase().trim();
  return (
    isVercelProductionEnvironment() &&
    isGeminiProductionFlagEnabled() &&
    rawProvider === "gemini"
  );
}

/**
 * Verifica el cumplimiento simultáneo de las 5 condiciones obligatorias para Gemini real en Production:
 * 1. NODE_ENV === "production"
 * 2. VERCEL_ENV === "production"
 * 3. AI_GEMINI_PRODUCTION_ENABLED === "true"
 * 4. AI_PROVIDER === "gemini"
 * 5. GEMINI_API_KEY configurada en servidor (no vacía)
 */
export function isGeminiProductionEnabled(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  const isGeminiKeyConfigured = Boolean(apiKey && apiKey.trim().length > 0);
  const rawProvider = (process.env.AI_PROVIDER || "").toLowerCase().trim();

  return (
    isVercelProductionEnvironment() &&
    isGeminiProductionFlagEnabled() &&
    rawProvider === "gemini" &&
    isGeminiKeyConfigured
  );
}

/**
 * Obtiene la configuración consolidada y validada del motor de IA.
 */
export function getAIConfig(): AIConfig {
  const rawProvider = (process.env.AI_PROVIDER || "mock").toLowerCase().trim();
  const provider: "mock" | "gemini" = rawProvider === "gemini" ? "gemini" : "mock";

  const rawConfig = {
    provider,
    model: (process.env.AI_MODEL || "gemini-3.6-flash").trim(),
    timeoutMs: process.env.AI_REQUEST_TIMEOUT_MS || 90000,
    cooldownMsPerSocio: process.env.AI_COOLDOWN_MS || 3000,
    maxRequestsPerMinutePerSocio: process.env.AI_MAX_RPM || 10,
  };

  const parsed = aiConfigSchema.safeParse(rawConfig);
  const validated = parsed.success
    ? parsed.data
    : {
        // Preservar el proveedor explícitamente configurado para impedir fallback silencioso a mock
        provider,
        model: rawConfig.model || "gemini-3.6-flash",
        timeoutMs: 90000,
        cooldownMsPerSocio: 3000,
        maxRequestsPerMinutePerSocio: 10,
      };

  const apiKey = process.env.GEMINI_API_KEY;
  const isGeminiKeyConfigured = Boolean(apiKey && apiKey.trim().length > 0);
  const isLocalDev = isLocalDevEnvironment();
  const isVercelProduction = isVercelProductionEnvironment();
  const isPreview = isPreviewEnvironment();

  return {
    ...validated,
    isGeminiKeyConfigured,
    isLocalDev,
    isVercelProduction,
    isPreview,
    isGeminiProductionEnabled: isGeminiProductionEnabled(),
  };
}

export interface AIEnvironmentValidationResult {
  valid: boolean;
  status?: AIDiagnosticReport["status"];
  error?: string;
}

/**
 * Valida la consistencia de la configuración operativa antes de ejecutar llamadas.
 */
export function validateAIEnvironment(): AIEnvironmentValidationResult {
  const config = getAIConfig();

  if (config.provider === "gemini") {
    if (config.isPreview) {
      return {
        valid: false,
        status: "BLOCKED_PRODUCTION",
        error:
          "Bloqueo de seguridad: El proveedor Gemini real está deshabilitado en entornos Preview de Vercel.",
      };
    }

    if (!isGeminiEnvironmentAllowed()) {
      return {
        valid: false,
        status: "BLOCKED_PRODUCTION",
        error:
          "Bloqueo de seguridad: Gemini real en producción requiere habilitación explícita (NODE_ENV=production, VERCEL_ENV=production, AI_PROVIDER=gemini y AI_GEMINI_PRODUCTION_ENABLED=true).",
      };
    }

    if (!config.isGeminiKeyConfigured) {
      return {
        valid: false,
        status: "MISSING_KEY",
        error:
          "Falta configuración de GEMINI_API_KEY. Configure la clave privada en las variables de entorno del servidor para habilitar llamadas reales.",
      };
    }

    return { valid: true, status: "READY_FOR_REAL" };
  }

  return { valid: true, status: "READY_FOR_MOCK" };
}

export interface AIDiagnosticReport {
  activeProvider: "mock" | "gemini";
  model: string;
  timeoutMs: number;
  isKeyConfigured: boolean;
  isProductionFlagEnabled: boolean;
  environmentAllowed: boolean;
  environmentType: "local_dev" | "production" | "preview" | "other";
  status: "READY_FOR_MOCK" | "READY_FOR_REAL" | "BLOCKED_PRODUCTION" | "MISSING_KEY";
  readinessMessage: string;
}

/**
 * Retorna un reporte de diagnóstico seguro y observable sin exponer claves ni datos confidenciales.
 */
export function getAIDiagnostics(): AIDiagnosticReport {
  const config = getAIConfig();
  const productionFlagEnabled = isGeminiProductionFlagEnabled();
  const geminiEnvironmentAllowed = isGeminiEnvironmentAllowed();

  const envType: AIDiagnosticReport["environmentType"] = config.isPreview
    ? "preview"
    : config.isLocalDev
    ? "local_dev"
    : process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production"
    ? "production"
    : "other";

  let status: AIDiagnosticReport["status"] = "READY_FOR_MOCK";
  let readinessMessage = "Motor de IA listo y operando en modo MOCK seguro.";
  let environmentAllowed = true;

  if (config.provider === "gemini") {
    environmentAllowed = geminiEnvironmentAllowed;

    if (config.isPreview) {
      status = "BLOCKED_PRODUCTION";
      readinessMessage =
        "Bloqueo de seguridad: Gemini real permanece deshabilitado en entornos Preview de Vercel.";
    } else if (!geminiEnvironmentAllowed) {
      status = "BLOCKED_PRODUCTION";
      readinessMessage =
        "Bloqueo de seguridad: Gemini real no habilitado en este entorno. En Vercel Production requiere AI_GEMINI_PRODUCTION_ENABLED=true.";
    } else if (!config.isGeminiKeyConfigured) {
      status = "MISSING_KEY";
      readinessMessage =
        "Proveedor Gemini configurado pero GEMINI_API_KEY no detectada en el servidor. Configure la credencial para activar llamadas reales.";
    } else {
      status = "READY_FOR_REAL";
      readinessMessage = config.isVercelProduction
        ? "Motor de IA configurado y habilitado explícitamente para ejecución real con Gemini en Vercel Production."
        : "Motor de IA configurado y listo para ejecución real con Gemini en desarrollo local.";
    }
  }

  return {
    activeProvider: config.provider,
    model: config.model,
    timeoutMs: config.timeoutMs,
    isKeyConfigured: config.isGeminiKeyConfigured,
    isProductionFlagEnabled: productionFlagEnabled,
    environmentAllowed,
    environmentType: envType,
    status,
    readinessMessage,
  };
}
