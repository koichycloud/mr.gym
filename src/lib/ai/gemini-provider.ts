import { GoogleGenAI, Type } from "@google/genai";
import {
  AIPlanningProvider,
  AIProviderResponse,
  AIProviderMetrics,
  AIProviderErrorCode,
} from "./types";
import { PlanningAIInput } from "../validations";

/**
 * Esquema JSON OpenAPI 3.0 para Structured Output oficial en Gemini.
 * Mapea 1:1 el contrato estricto de planningAIOutputSchema (6 niveles y 20+ recetas).
 */
export const PLANNING_AI_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    metadataGeneracion: {
      type: Type.OBJECT,
      properties: {
        versionSchema: { type: Type.STRING },
        timestamp: { type: Type.STRING },
        resumenEstrategia: { type: Type.STRING },
        nivelInicialRecomendado: { type: Type.INTEGER },
        justificacionNivelInicial: { type: Type.STRING },
      },
      required: [
        "versionSchema",
        "timestamp",
        "resumenEstrategia",
        "nivelInicialRecomendado",
        "justificacionNivelInicial",
      ],
    },
    planEntrenamiento: {
      type: Type.OBJECT,
      properties: {
        titulo: { type: Type.STRING },
        descripcionGeneral: { type: Type.STRING },
        splitSugerido: { type: Type.STRING },
        frecuenciaSemanal: { type: Type.INTEGER },
        niveles: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              numeroNivel: { type: Type.INTEGER },
              nombreNivel: { type: Type.STRING },
              objetivoEspecifico: { type: Type.STRING },
              duracionSugeridaSemanas: { type: Type.INTEGER },
              criteriosDeProgreso: { type: Type.STRING },
              criteriosDeRegresion: { type: Type.STRING },
              sesiones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    nombre: { type: Type.STRING },
                    dia: { type: Type.STRING },
                    calentamiento: { type: Type.STRING },
                    ejercicios: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          ejercicioId: { type: Type.STRING },
                          nombre: { type: Type.STRING },
                          grupoMuscular: { type: Type.STRING },
                          series: { type: Type.INTEGER },
                          repeticiones: { type: Type.STRING },
                          descansoSegundos: { type: Type.INTEGER },
                          tempo: { type: Type.STRING },
                          rpe: { type: Type.NUMBER },
                          instrucciones: { type: Type.STRING },
                          observaciones: { type: Type.STRING },
                        },
                        required: [
                          "ejercicioId",
                          "nombre",
                          "grupoMuscular",
                          "series",
                          "repeticiones",
                          "descansoSegundos",
                        ],
                      },
                    },
                    vueltaALaCalma: { type: Type.STRING },
                  },
                  required: ["nombre", "calentamiento", "ejercicios"],
                },
              },
            },
            required: [
              "numeroNivel",
              "nombreNivel",
              "objetivoEspecifico",
              "duracionSugeridaSemanas",
              "criteriosDeProgreso",
              "criteriosDeRegresion",
              "sesiones",
            ],
          },
        },
      },
      required: [
        "titulo",
        "descripcionGeneral",
        "frecuenciaSemanal",
        "niveles",
      ],
    },
    planAlimentacion: {
      type: Type.OBJECT,
      properties: {
        titulo: { type: Type.STRING },
        descripcionGeneral: { type: Type.STRING },
        lineamientosGenerales: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        recomendacionHidratacion: { type: Type.STRING },
        objetivosNutricionalesDiarios: {
          type: Type.OBJECT,
          properties: {
            caloriasObjetivoKcal: { type: Type.INTEGER },
            proteinasObjetivoG: { type: Type.INTEGER },
            carbohidratosObjetivoG: { type: Type.INTEGER },
            grasasObjetivoG: { type: Type.INTEGER },
            resumenEstrategiaNutricional: { type: Type.STRING },
          },
          required: [
            "caloriasObjetivoKcal",
            "proteinasObjetivoG",
            "carbohidratosObjetivoG",
            "grasasObjetivoG",
          ],
        },
        recetas: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              idReceta: { type: Type.STRING },
              nombre: { type: Type.STRING },
              momentoSugerido: { type: Type.STRING },
              tiempoPreparacionMinutos: { type: Type.INTEGER },
              porcion: {
                type: Type.OBJECT,
                properties: {
                  cantidad: { type: Type.INTEGER },
                  unidad: { type: Type.STRING },
                  descripcion: { type: Type.STRING },
                },
                required: ["cantidad", "unidad", "descripcion"],
              },
              ingredientesDetalle: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    nombre: { type: Type.STRING },
                    cantidad: { type: Type.NUMBER },
                    unidad: { type: Type.STRING },
                  },
                  required: ["nombre", "cantidad", "unidad"],
                },
              },
              macrosPorcion: {
                type: Type.OBJECT,
                properties: {
                  caloriasKcal: { type: Type.INTEGER },
                  proteinasG: { type: Type.INTEGER },
                  carbohidratosG: { type: Type.INTEGER },
                  grasasG: { type: Type.INTEGER },
                },
                required: ["caloriasKcal", "proteinasG", "carbohidratosG", "grasasG"],
              },
              ingredientes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              instrucciones: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              porciones: { type: Type.INTEGER },
              opcionesSustitucion: { type: Type.STRING },
              beneficioClave: { type: Type.STRING },
            },
            required: [
              "idReceta",
              "nombre",
              "momentoSugerido",
              "tiempoPreparacionMinutos",
              "porcion",
              "ingredientesDetalle",
              "macrosPorcion",
              "ingredientes",
              "instrucciones",
              "porciones",
            ],
          },
        },
      },
      required: [
        "titulo",
        "descripcionGeneral",
        "lineamientosGenerales",
        "recomendacionHidratacion",
        "objetivosNutricionalesDiarios",
        "recetas",
      ],
    },
    evaluacionSeguridad: {
      type: Type.OBJECT,
      properties: {
        requiresHumanReview: { type: Type.BOOLEAN },
        banderasAdvertencia: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        observacionesMedicasDeclaradas: { type: Type.STRING },
        alergiasDetectadasYMitigadas: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        "requiresHumanReview",
        "banderasAdvertencia",
        "observacionesMedicasDeclaradas",
        "alergiasDetectadasYMitigadas",
      ],
    },
  },
  required: [
    "metadataGeneracion",
    "planEntrenamiento",
    "planAlimentacion",
    "evaluacionSeguridad",
  ],
};

import {
  getAIConfig,
  getAIDiagnostics,
  isLocalDevEnvironment,
  isPreviewEnvironment,
  isVercelProductionEnvironment,
  isGeminiProductionFlagEnabled,
} from "./config";

export interface GeminiClientLike {
  models: {
    generateContent(params: {
      model: string;
      contents: string;
      config?: Record<string, any>;
    }): Promise<{
      text?: string;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    }>;
  };
}

export type SafeGeminiSdkStatus =
  | "UNAVAILABLE"
  | "RESOURCE_EXHAUSTED"
  | "INVALID_ARGUMENT"
  | "FAILED_PRECONDITION"
  | "UNAUTHENTICATED"
  | "PERMISSION_DENIED"
  | "NOT_FOUND"
  | "DEADLINE_EXCEEDED"
  | "INTERNAL"
  | "ABORTED"
  | "UNKNOWN";

const SAFE_SDK_STATUS_LIST: readonly SafeGeminiSdkStatus[] = [
  "UNAVAILABLE",
  "RESOURCE_EXHAUSTED",
  "INVALID_ARGUMENT",
  "FAILED_PRECONDITION",
  "UNAUTHENTICATED",
  "PERMISSION_DENIED",
  "NOT_FOUND",
  "DEADLINE_EXCEEDED",
  "INTERNAL",
  "ABORTED",
];

const SAFE_SDK_STATUS_SET = new Set<SafeGeminiSdkStatus>(SAFE_SDK_STATUS_LIST);

export interface ClassifiedGeminiError {
  code: AIProviderErrorCode;
  httpStatus?: number;
  sdkStatus: SafeGeminiSdkStatus;
  isTimeout: boolean;
  userMessage: string;
}

export interface Gemini503RetryPolicy {
  maxAttempts: number;
  backoffBaseMs: readonly [number, number];
  backoffJitterMaxMs: readonly [number, number];
  minRemainingBudgetMs: number;
  now?: () => number;
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Política de reintentos controlada exclusivamente para HTTP 503 (SERVICE_UNAVAILABLE):
 * - Máximo 3 intentos totales (1 inicial + 2 reintentos).
 * - Backoff 2s (+0–500ms jitter) antes del 2.º intento y 5s (+0–1000ms jitter) antes del 3.er intento.
 * - Presupuesto global compartido (90s por defecto), exigiendo >= 45s disponibles antes de reintentar.
 */
export const DEFAULT_GEMINI_503_RETRY_POLICY: Readonly<
  Omit<Gemini503RetryPolicy, "now" | "random" | "sleep">
> = {
  maxAttempts: 3,
  backoffBaseMs: [2000, 5000],
  backoffJitterMaxMs: [500, 1000],
  minRemainingBudgetMs: 45000,
};

function defaultBoundedSleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      clearTimeout(timer);
      resolve();
    }, ms);
  });
}

function extractSafeSdkStatus(error: any, errorMsg: string): SafeGeminiSdkStatus {
  const directCandidates = [
    error?.error?.status,
    error?.statusText,
    typeof error?.status === "string" ? error.status : undefined,
  ];
  for (const candidate of directCandidates) {
    const normalized = String(candidate || "").trim().toUpperCase() as SafeGeminiSdkStatus;
    if (SAFE_SDK_STATUS_SET.has(normalized)) {
      return normalized;
    }
  }
  for (const known of SAFE_SDK_STATUS_LIST) {
    if (new RegExp(`\\b${known}\\b`).test(errorMsg)) {
      return known;
    }
  }
  return "UNKNOWN";
}

function extractHttpStatus(error: any, errorMsg: string): number | undefined {
  const candidates = [
    error?.status,
    error?.statusCode,
    error?.code,
    error?.error?.code,
    error?.response?.status,
  ];
  for (const c of candidates) {
    if (typeof c === "number" && Number.isInteger(c) && c >= 400 && c <= 599) {
      return c;
    }
  }
  const jsonCodeMatch = errorMsg.match(/"code"\s*:\s*(4\d\d|5\d\d)\b/);
  if (jsonCodeMatch) {
    return Number(jsonCodeMatch[1]);
  }
  const bracketStatusMatch = errorMsg.match(/\[(\d{3})\s+[^\]]+\]/);
  if (bracketStatusMatch) {
    const parsed = Number(bracketStatusMatch[1]);
    if (parsed >= 400 && parsed <= 599) return parsed;
  }
  return undefined;
}

/**
 * Clasifica errores del SDK de Gemini en categorías controladas y seguras para el cliente.
 * Nunca expone claves API, tokens, stack traces ni mensajes técnicos crudos al navegador.
 */
export function classifyGeminiError(
  error: any,
  timeoutMs: number
): ClassifiedGeminiError {
  const errorMsg = String(error?.message || error?.name || "");
  const causeCode = String(error?.cause?.code || error?.code || "").toUpperCase();
  const httpStatus = extractHttpStatus(error, errorMsg);
  const sdkStatus = extractSafeSdkStatus(error, errorMsg);

  const isTimeout =
    error?.name === "AbortError" ||
    causeCode === "ETIMEDOUT" ||
    causeCode === "UND_ERR_CONNECT_TIMEOUT" ||
    causeCode === "UND_ERR_HEADERS_TIMEOUT" ||
    /\babort(ed)?\b|\btimeout\b|timed\s*out/i.test(errorMsg);

  if (isTimeout) {
    return {
      code: "TIMEOUT",
      httpStatus,
      sdkStatus: sdkStatus === "UNKNOWN" ? "DEADLINE_EXCEEDED" : sdkStatus,
      isTimeout: true,
      userMessage: `Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) al comunicarse con el servicio de Gemini.`,
    };
  }

  // Autenticación / permisos (401/403 y 400 API_KEY_INVALID de Google)
  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    /api[_\s]*key[_\s]*(not[_\s]*valid|invalid)|unauthenticated|permission[_\s]*denied|\b401\b|\b403\b/i.test(
      errorMsg
    )
  ) {
    return {
      code: "AUTH_ERROR",
      httpStatus: httpStatus ?? 401,
      sdkStatus:
        sdkStatus !== "UNKNOWN"
          ? sdkStatus
          : httpStatus === 403
          ? "PERMISSION_DENIED"
          : "UNAUTHENTICATED",
      isTimeout: false,
      userMessage:
        "Error de autenticación o permisos con el servicio de Gemini (401/403). Verifique la credencial configurada en el servidor.",
    };
  }

  // Modelo o recurso no encontrado (404)
  if (
    httpStatus === 404 ||
    /not[_\s]*found|is not found for api version|\b404\b/i.test(errorMsg)
  ) {
    return {
      code: "MODEL_NOT_FOUND",
      httpStatus: 404,
      sdkStatus: sdkStatus !== "UNKNOWN" ? sdkStatus : "NOT_FOUND",
      isTimeout: false,
      userMessage:
        "El modelo o recurso configurado para Gemini no fue encontrado (404). Verifique la configuración del modelo en el servidor.",
    };
  }

  // Límite de solicitudes o cuota (429) — no asumir recuperación automática
  if (
    httpStatus === 429 ||
    /resource[_\s]*exhausted|\bquota\b|rate[_\s]*limit|too[_\s]*many[_\s]*requests|\b429\b/i.test(
      errorMsg
    )
  ) {
    return {
      code: "RATE_LIMIT",
      httpStatus: 429,
      sdkStatus: sdkStatus !== "UNKNOWN" ? sdkStatus : "RESOURCE_EXHAUSTED",
      isTimeout: false,
      userMessage:
        "Límite de solicitudes o cuota alcanzado en la API de Gemini (429). Revise la cuota disponible del proyecto antes de reintentar.",
    };
  }

  // Servicio temporalmente no disponible (503)
  if (
    httpStatus === 503 ||
    /\bunavailable\b|overloaded|\b503\b/i.test(errorMsg)
  ) {
    return {
      code: "SERVICE_UNAVAILABLE",
      httpStatus: 503,
      sdkStatus: sdkStatus !== "UNKNOWN" ? sdkStatus : "UNAVAILABLE",
      isTimeout: false,
      userMessage:
        "El servicio de Gemini se encuentra temporalmente no disponible (503). Intente nuevamente más tarde.",
    };
  }

  // Solicitud inválida (400)
  if (
    httpStatus === 400 ||
    /invalid[_\s]*argument|failed[_\s]*precondition|bad[_\s]*request|\b400\b/i.test(
      errorMsg
    )
  ) {
    return {
      code: "INVALID_REQUEST",
      httpStatus: 400,
      sdkStatus: sdkStatus !== "UNKNOWN" ? sdkStatus : "INVALID_ARGUMENT",
      isTimeout: false,
      userMessage:
        "Solicitud inválida al servicio de Gemini (400). Verifique la configuración y los parámetros de generación.",
    };
  }

  // Error de conexión / red
  const networkCodes = new Set([
    "ECONNREFUSED",
    "ECONNRESET",
    "ENOTFOUND",
    "EAI_AGAIN",
    "ENETUNREACH",
    "EHOSTUNREACH",
    "UND_ERR_SOCKET",
  ]);
  if (
    networkCodes.has(causeCode) ||
    /fetch failed|econnrefused|econnreset|enotfound|eai_again|enetunreach|ehostunreach|socket hang up|network\s*error/i.test(
      errorMsg
    )
  ) {
    return {
      code: "CONNECTION_ERROR",
      httpStatus,
      sdkStatus,
      isTimeout: false,
      userMessage:
        "Error de conexión al comunicarse con el servicio de Gemini. Verifique la conectividad del servidor e intente nuevamente.",
    };
  }

  return {
    code: "PROVIDER_ERROR",
    httpStatus,
    sdkStatus,
    isTimeout: false,
    userMessage:
      "Error inesperado al comunicarse con el servicio de Gemini. Consulte los registros diagnósticos del servidor.",
  };
}

/**
 * Proveedor real de planificación personalizada utilizando el SDK oficial @google/genai
 * y el modelo gemini-3.6-flash con Structured Output oficial JSON Schema.
 */
export class GeminiAIPlanningProvider implements AIPlanningProvider {
  public readonly name: string;
  private readonly apiKey: string | null;
  private readonly timeoutMs: number;
  private readonly clientOverride?: GeminiClientLike;
  private readonly retryPolicy: Gemini503RetryPolicy;

  constructor(
    apiKey?: string,
    timeoutMs?: number,
    modelName?: string,
    clientOverride?: GeminiClientLike,
    retryPolicyOverrides?: Partial<Gemini503RetryPolicy>
  ) {
    const config = getAIConfig();
    // Sanitización defensiva: eliminar CR/LF y espacios que puedan contaminar el nombre del modelo
    this.name = (modelName || config.model || "gemini-3.6-flash").trim();
    const resolvedKey = apiKey !== undefined ? apiKey : process.env.GEMINI_API_KEY;
    this.apiKey = resolvedKey && resolvedKey.trim().length > 0 ? resolvedKey.trim() : null;
    this.timeoutMs = typeof timeoutMs === "number" ? timeoutMs : config.timeoutMs;
    this.clientOverride = clientOverride;
    this.retryPolicy = {
      ...DEFAULT_GEMINI_503_RETRY_POLICY,
      ...retryPolicyOverrides,
    };
  }

  async generateStructuredPlan(
    input: PlanningAIInput,
    prompt: { systemPrompt: string; userPrompt: string }
  ): Promise<AIProviderResponse> {
    // 1. Verificación estricta de autorización de entorno (Preview siempre bloqueado; Production requiere habilitación explícita)
    if (isPreviewEnvironment()) {
      console.warn("[AI][GeminiProvider] Ejecución bloqueada en entorno Preview", {
        errorCode: "BLOCKED_PRODUCTION",
        environmentType: "preview",
        model: this.name,
      });
      return {
        success: false,
        errorCode: "BLOCKED_PRODUCTION",
        error:
          "Bloqueo de seguridad: El proveedor Gemini real está deshabilitado en entornos Preview de Vercel.",
      };
    }

    const isLocalDev = isLocalDevEnvironment();

    if (!isLocalDev) {
      const rawProvider = (process.env.AI_PROVIDER || "").toLowerCase().trim();
      const prodAuthorized =
        isVercelProductionEnvironment() &&
        isGeminiProductionFlagEnabled() &&
        rawProvider === "gemini";

      if (!prodAuthorized) {
        const diag = getAIDiagnostics();
        console.warn("[AI][GeminiProvider] Ejecución bloqueada en entorno no local", {
          errorCode: "BLOCKED_PRODUCTION",
          environmentType: diag.environmentType,
          isProductionFlagEnabled: diag.isProductionFlagEnabled,
          activeProvider: diag.activeProvider,
          model: this.name,
        });
        return {
          success: false,
          errorCode: "BLOCKED_PRODUCTION",
          error:
            "Bloqueo de seguridad: Gemini real en producción requiere habilitación explícita (NODE_ENV=production, VERCEL_ENV=production, AI_PROVIDER=gemini y AI_GEMINI_PRODUCTION_ENABLED=true).",
        };
      }

      // En Production exigir explícitamente la variable server-side GEMINI_API_KEY
      const serverKeyConfigured = Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0
      );
      if (!serverKeyConfigured || !this.apiKey) {
        console.warn("[AI][GeminiProvider] Ejecución detenida por credencial faltante en Production", {
          errorCode: "MISSING_KEY",
          environmentType: "production",
          model: this.name,
        });
        return {
          success: false,
          errorCode: "MISSING_KEY",
          error:
            "Falta configuración de GEMINI_API_KEY. Configure la clave privada en las variables de entorno del servidor para habilitar llamadas reales.",
        };
      }
    } else if (!this.apiKey) {
      // 2. Verificación de API Key en desarrollo local
      return {
        success: false,
        errorCode: "MISSING_KEY",
        error:
          "Falta configuración de GEMINI_API_KEY. Configure la clave privada en las variables de entorno del servidor para habilitar llamadas reales.",
      };
    }

    const nowFn = this.retryPolicy.now ?? Date.now;
    const randomFn = this.retryPolicy.random ?? Math.random;
    const sleepFn = this.retryPolicy.sleep ?? defaultBoundedSleep;
    const maxAttempts = Math.max(1, this.retryPolicy.maxAttempts);
    const environmentType = getAIDiagnostics().environmentType;

    const operationStart = nowFn();
    const globalDeadline = operationStart + this.timeoutMs;
    const ai: GeminiClientLike =
      this.clientOverride ?? new GoogleGenAI({ apiKey: this.apiKey });

    let lastFailure: AIProviderResponse = {
      success: false,
      errorCode: "PROVIDER_ERROR",
      error: "Error inesperado al comunicarse con el servicio de Gemini.",
      isTimeout: false,
    };

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const attemptStart = nowFn();
      const attemptBudgetMs = globalDeadline - attemptStart;

      if (attemptBudgetMs <= 0) {
        const totalElapsedMs = Math.max(0, nowFn() - operationStart);
        console.error("[AI][GeminiProvider] Presupuesto global agotado antes de iniciar intento", {
          attempt,
          maxAttempts,
          errorCode: "TIMEOUT",
          httpStatus: null,
          sdkStatus: "DEADLINE_EXCEEDED",
          attemptElapsedMs: 0,
          remainingBudgetMs: 0,
          outcome: "ERROR",
          model: this.name,
          environmentType,
        });
        return {
          success: false,
          errorCode: "TIMEOUT",
          isTimeout: true,
          error: `Tiempo de espera agotado (${Math.round(this.timeoutMs / 1000)}s) al comunicarse con el servicio de Gemini.`,
          metrics: { tiempoGeneracionMs: totalElapsedMs },
        };
      }

      // AbortController independiente por intento y temporizador acotado al presupuesto global restante
      const controller = new AbortController();
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          controller.abort();
          const timeoutErr = new Error(
            `Timeout global de ${this.timeoutMs}ms excedido esperando respuesta de Gemini.`
          );
          timeoutErr.name = "AbortError";
          reject(timeoutErr);
        }, attemptBudgetMs);
      });

      try {
        const sdkPromise = ai.models.generateContent({
          model: this.name,
          contents: prompt.userPrompt,
          config: {
            systemInstruction: prompt.systemPrompt,
            responseMimeType: "application/json",
            responseSchema: PLANNING_AI_RESPONSE_SCHEMA,
            thinkingConfig: {
              thinkingBudget: 0,
            },
            abortSignal: controller.signal,
          },
        });
        // Evitar unhandledRejection si sdkPromise rechaza después de vencer timeoutPromise
        sdkPromise.catch(() => {});

        const response = await Promise.race([sdkPromise, timeoutPromise]);
        const attemptElapsedMs = Math.max(0, nowFn() - attemptStart);
        const totalElapsedMs = Math.max(0, nowFn() - operationStart);
        const remainingBudgetMs = Math.max(0, globalDeadline - nowFn());

        const rawText = response.text;
        if (!rawText) {
          console.warn("[AI][GeminiProvider] Respuesta vacía del proveedor Gemini", {
            attempt,
            maxAttempts,
            errorCode: "EMPTY_RESPONSE",
            httpStatus: 200,
            sdkStatus: "UNKNOWN",
            attemptElapsedMs,
            remainingBudgetMs,
            outcome: "ERROR",
            model: this.name,
            environmentType,
          });
          return {
            success: false,
            errorCode: "EMPTY_RESPONSE",
            error: "El proveedor Gemini no devolvió contenido en la respuesta.",
            metrics: {
              tiempoGeneracionMs: totalElapsedMs,
            },
          };
        }

        const metrics: AIProviderMetrics = {
          promptTokens: response.usageMetadata?.promptTokenCount || undefined,
          completionTokens: response.usageMetadata?.candidatesTokenCount || undefined,
          tiempoGeneracionMs: totalElapsedMs,
        };

        console.info("[AI][GeminiProvider] Generación completada con Gemini", {
          attempt,
          maxAttempts,
          attemptElapsedMs,
          totalElapsedMs,
          remainingBudgetMs,
          outcome: "SUCCESS",
          model: this.name,
          environmentType,
        });

        return {
          success: true,
          rawText,
          metrics,
        };
      } catch (error: any) {
        const attemptElapsedMs = Math.max(0, nowFn() - attemptStart);
        const totalElapsedMs = Math.max(0, nowFn() - operationStart);
        const remainingBudgetMs = Math.max(0, globalDeadline - nowFn());
        const classified = classifyGeminiError(error, this.timeoutMs);

        lastFailure = {
          success: false,
          error: classified.userMessage,
          errorCode: classified.code,
          isTimeout: classified.isTimeout,
          metrics: {
            tiempoGeneracionMs: totalElapsedMs,
          },
        };

        // Reintentar EXCLUSIVAMENTE ante HTTP 503 clasificado como SERVICE_UNAVAILABLE
        const isRetryable503 =
          classified.code === "SERVICE_UNAVAILABLE" &&
          classified.httpStatus === 503 &&
          !classified.isTimeout &&
          !controller.signal.aborted;

        const hasMoreAttempts = attempt < maxAttempts;

        if (isRetryable503 && hasMoreAttempts) {
          const retryIdx = attempt - 1;
          const baseDelayMs = this.retryPolicy.backoffBaseMs[retryIdx] ?? 5000;
          const jitterMaxMs = this.retryPolicy.backoffJitterMaxMs[retryIdx] ?? 1000;
          const clampedRand = Math.max(0, Math.min(1, randomFn()));
          const jitterMs = Math.round(clampedRand * jitterMaxMs);
          const backoffMs = baseDelayMs + jitterMs;

          // Exigir al menos minRemainingBudgetMs (45s) disponibles tanto antes como después del backoff
          const remainingAfterBackoffMs = remainingBudgetMs - backoffMs;
          const hasSufficientBudget =
            remainingBudgetMs >= this.retryPolicy.minRemainingBudgetMs &&
            remainingAfterBackoffMs >= this.retryPolicy.minRemainingBudgetMs &&
            backoffMs < remainingBudgetMs;

          if (hasSufficientBudget) {
            console.warn("[AI][GeminiProvider] Error 503 transitorio; programando reintento controlado", {
              attempt,
              maxAttempts,
              errorCode: classified.code,
              httpStatus: classified.httpStatus ?? null,
              sdkStatus: classified.sdkStatus,
              attemptElapsedMs,
              remainingBudgetMs,
              backoffMs,
              willRetry: true,
              model: this.name,
              environmentType,
            });
            await sleepFn(backoffMs);
            continue;
          }

          console.error("[AI][GeminiProvider] Error 503 sin presupuesto suficiente para reintentar", {
            attempt,
            maxAttempts,
            errorCode: classified.code,
            httpStatus: classified.httpStatus ?? null,
            sdkStatus: classified.sdkStatus,
            attemptElapsedMs,
            remainingBudgetMs,
            minRemainingBudgetMs: this.retryPolicy.minRemainingBudgetMs,
            willRetry: false,
            outcome: "ERROR",
            model: this.name,
            environmentType,
          });
          return lastFailure;
        }

        // Fallo definitivo (no reintentable o agotados los 3 intentos)
        console.error("[AI][GeminiProvider] Fallo en comunicación con Gemini", {
          attempt,
          maxAttempts,
          errorCode: classified.code,
          httpStatus: classified.httpStatus ?? null,
          sdkStatus: classified.sdkStatus,
          isTimeout: classified.isTimeout,
          attemptElapsedMs,
          remainingBudgetMs,
          willRetry: false,
          outcome: "ERROR",
          model: this.name,
          environmentType,
        });
        return lastFailure;
      } finally {
        if (timeoutId !== null) {
          clearTimeout(timeoutId);
        }
      }
    }

    return lastFailure;
  }
}
