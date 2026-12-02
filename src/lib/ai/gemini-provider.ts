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

export interface ClassifiedGeminiError {
  code: AIProviderErrorCode;
  httpStatus?: number;
  isTimeout: boolean;
  userMessage: string;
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
      isTimeout: false,
      userMessage:
        "Error de conexión al comunicarse con el servicio de Gemini. Verifique la conectividad del servidor e intente nuevamente.",
    };
  }

  return {
    code: "PROVIDER_ERROR",
    httpStatus,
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

  constructor(
    apiKey?: string,
    timeoutMs?: number,
    modelName?: string,
    clientOverride?: GeminiClientLike
  ) {
    const config = getAIConfig();
    // Sanitización defensiva: eliminar CR/LF y espacios que puedan contaminar el nombre del modelo
    this.name = (modelName || config.model || "gemini-3.6-flash").trim();
    const resolvedKey = apiKey !== undefined ? apiKey : process.env.GEMINI_API_KEY;
    this.apiKey = resolvedKey && resolvedKey.trim().length > 0 ? resolvedKey.trim() : null;
    this.timeoutMs = typeof timeoutMs === "number" ? timeoutMs : config.timeoutMs;
    this.clientOverride = clientOverride;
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

    const startTime = Date.now();
    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        const timeoutErr = new Error(
          `Timeout de ${this.timeoutMs}ms excedido esperando respuesta de Gemini.`
        );
        timeoutErr.name = "AbortError";
        reject(timeoutErr);
      }, this.timeoutMs);
    });

    try {
      const ai: GeminiClientLike =
        this.clientOverride ?? new GoogleGenAI({ apiKey: this.apiKey });

      // Llamada oficial client.models.generateContent con Structured Output, AbortSignal y respaldo Promise.race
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
      // Evitar unhandledRejection si sdkPromise rechaza después de que venza timeoutPromise
      sdkPromise.catch(() => {});

      const response = await Promise.race([sdkPromise, timeoutPromise]);
      const elapsedTime = Date.now() - startTime;

      const rawText = response.text;
      if (!rawText) {
        console.warn("[AI][GeminiProvider] Respuesta vacía del proveedor Gemini", {
          errorCode: "EMPTY_RESPONSE",
          model: this.name,
          elapsedMs: elapsedTime,
        });
        return {
          success: false,
          errorCode: "EMPTY_RESPONSE",
          error: "El proveedor Gemini no devolvió contenido en la respuesta.",
          metrics: {
            tiempoGeneracionMs: elapsedTime,
          },
        };
      }

      const metrics: AIProviderMetrics = {
        promptTokens: response.usageMetadata?.promptTokenCount || undefined,
        completionTokens: response.usageMetadata?.candidatesTokenCount || undefined,
        tiempoGeneracionMs: elapsedTime,
      };

      return {
        success: true,
        rawText,
        metrics,
      };
    } catch (error: any) {
      const elapsedTime = Date.now() - startTime;
      const classified = classifyGeminiError(error, this.timeoutMs);

      // Registro diagnóstico seguro en servidor: sin claves, sin tokens, sin PII ni contenido de planes
      console.error("[AI][GeminiProvider] Fallo en comunicación con Gemini", {
        errorCode: classified.code,
        httpStatus: classified.httpStatus ?? null,
        isTimeout: classified.isTimeout,
        model: this.name,
        elapsedMs: elapsedTime,
        environmentType: getAIDiagnostics().environmentType,
      });

      return {
        success: false,
        error: classified.userMessage,
        errorCode: classified.code,
        isTimeout: classified.isTimeout,
        metrics: {
          tiempoGeneracionMs: elapsedTime,
        },
      };
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    }
  }
}
