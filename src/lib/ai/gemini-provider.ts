import { randomUUID } from "crypto";
import { GoogleGenAI, Type } from "@google/genai";
import {
  AIPlanningProvider,
  AIProviderResponse,
  AIProviderMetrics,
  AIProviderErrorCode,
  AIPartKind,
  AISegmentKind,
  AIPartDiagnostics,
  SplitPlanningPrompts,
  AIParallelGenerationOptions,
  AIParallelProviderResponse,
} from "./types";
import { PlanningAIInput } from "../validations";
import {
  BLOQUES_ESPECIALIZACION_AVANZADO,
  NivelOficialTipo,
  NIVELES_OFICIALES_TRES,
  ROLES_EJERCICIO_GRUPO,
  SISTEMAS_ENTRENAMIENTO,
} from "../training-methodology";
import {
  ParallelAIRateLimiter,
  defaultParallelAIRateLimiter,
} from "./rate-limiter";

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
        nivelInicialRecomendado: { type: Type.INTEGER, minimum: 1, maximum: 3 },
        nivelTipoObjetivo: {
          type: Type.STRING,
          enum: [...NIVELES_OFICIALES_TRES],
        },
        justificacionNivelInicial: { type: Type.STRING },
      },
      required: [
        "versionSchema",
        "timestamp",
        "resumenEstrategia",
        "nivelInicialRecomendado",
        "nivelTipoObjetivo",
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

const COMPACT_SERIE_PROGRESION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    numeroSerie: { type: Type.INTEGER, minimum: 1, maximum: 12 },
    repeticiones: { type: Type.STRING },
    cargaRelativa: { type: Type.STRING },
    ordenCarga: { type: Type.INTEGER, minimum: 1, maximum: 12 },
    descansoSegundos: { type: Type.INTEGER, minimum: 15, maximum: 600 },
    intensidadRpe: { type: Type.NUMBER, minimum: 1, maximum: 10 },
  },
  required: [
    "numeroSerie",
    "repeticiones",
    "cargaRelativa",
    "ordenCarga",
    "descansoSegundos",
    "intensidadRpe",
  ],
};

const COMPACT_AGRUPACION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    grupoId: { type: Type.STRING },
    sistemaEntrenamiento: {
      type: Type.STRING,
      enum: [...SISTEMAS_ENTRENAMIENTO],
    },
    grupoMuscularObjetivo: { type: Type.STRING },
    grupoAgonista: { type: Type.STRING },
    grupoAntagonista: { type: Type.STRING },
    rondasOSets: { type: Type.INTEGER, minimum: 1, maximum: 12 },
    descansoEntreEjerciciosSegundos: {
      type: Type.INTEGER,
      minimum: 0,
      maximum: 300,
    },
    descansoEntreRondasSegundos: {
      type: Type.INTEGER,
      minimum: 15,
      maximum: 600,
    },
    protocolo: { type: Type.STRING },
    cargaConservadora: { type: Type.STRING },
    criteriosSuspension: { type: Type.STRING },
    indicacionesTecnicas: { type: Type.STRING },
    ejerciciosGrupo: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.OBJECT,
        properties: {
          ejercicioId: { type: Type.STRING },
          nombre: { type: Type.STRING },
          orden: { type: Type.INTEGER, minimum: 1, maximum: 12 },
          rol: {
            type: Type.STRING,
            enum: [...ROLES_EJERCICIO_GRUPO],
          },
        },
        required: ["nombre", "orden", "rol"],
      },
    },
  },
  required: [
    "grupoId",
    "sistemaEntrenamiento",
    "grupoMuscularObjetivo",
    "ejerciciosGrupo",
  ],
};

const COMPACT_EJERCICIO_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    ejercicioId: { type: Type.STRING },
    nombre: { type: Type.STRING },
    grupoMuscular: { type: Type.STRING },
    series: { type: Type.INTEGER, minimum: 1, maximum: 10 },
    repeticiones: { type: Type.STRING },
    descansoSegundos: { type: Type.INTEGER, minimum: 15, maximum: 600 },
    tempo: { type: Type.STRING },
    rpe: { type: Type.NUMBER, minimum: 1, maximum: 10 },
    sistemaEntrenamiento: {
      type: Type.STRING,
      enum: [...SISTEMAS_ENTRENAMIENTO],
    },
    grupoMetodoId: { type: Type.STRING },
    esTrabajoComplementario: { type: Type.BOOLEAN },
    indicacionMetodo: { type: Type.STRING },
    seriesProgresion: {
      type: Type.ARRAY,
      items: COMPACT_SERIE_PROGRESION_SCHEMA,
    },
  },
  required: [
    "ejercicioId",
    "nombre",
    "grupoMuscular",
    "series",
    "repeticiones",
    "descansoSegundos",
    "tempo",
    "rpe",
  ],
};

function createCompactNivelesSchema(
  mode: NivelOficialTipo | "GENERIC"
) {
  const isInicial = mode === "INICIAL";
  const isIntermedio = mode === "INTERMEDIO";
  const isAvanzado = mode === "AVANZADO";
  const isQuarterBased = isInicial || isIntermedio;

  const nivelTipoEnum =
    mode === "GENERIC" ? [...NIVELES_OFICIALES_TRES] : [mode];
  const minNivel = isInicial ? 1 : isIntermedio ? 2 : isAvanzado ? 3 : 1;
  const maxNivel = isInicial ? 1 : isIntermedio ? 2 : isAvanzado ? 3 : 3;

  const properties: Record<string, any> = {
    nivelTipo: {
      type: Type.STRING,
      enum: nivelTipoEnum,
    },
    numeroNivel: { type: Type.INTEGER, minimum: minNivel, maximum: maxNivel },
    nombreNivel: { type: Type.STRING },
  };

  if (isQuarterBased || mode === "GENERIC") {
    properties.trimestre = { type: Type.INTEGER, minimum: 1, maximum: 4 };
  }
  if (isAvanzado || mode === "GENERIC") {
    properties.bloqueEspecializacion = {
      type: Type.STRING,
      enum: [...BLOQUES_ESPECIALIZACION_AVANZADO],
    };
  }

  Object.assign(properties, {
    objetivoEspecifico: { type: Type.STRING },
    sistemasAplicados: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.STRING,
        enum: [...SISTEMAS_ENTRENAMIENTO],
      },
    },
    justificacionMetodo: { type: Type.STRING },
    metodologiaAdaptadaPorSeguridad: { type: Type.BOOLEAN },
    motivoAdaptacionSeguridad: { type: Type.STRING },
    duracionSugeridaSemanas: { type: Type.INTEGER, minimum: 1, maximum: 24 },
    criteriosDeProgreso: { type: Type.STRING },
    criteriosDeRegresion: { type: Type.STRING },
    sesiones: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.OBJECT,
        properties: {
          nombre: { type: Type.STRING },
          dia: { type: Type.STRING },
          calentamiento: { type: Type.STRING },
          ejercicios: {
            type: Type.ARRAY,
            minItems: "1",
            items: COMPACT_EJERCICIO_SCHEMA,
          },
          agrupacionesMetodologicas: {
            type: Type.ARRAY,
            items: COMPACT_AGRUPACION_SCHEMA,
          },
        },
        required: ["nombre", "calentamiento", "ejercicios"],
      },
    },
  });

  const required = [
    "nivelTipo",
    "numeroNivel",
    "nombreNivel",
    ...(isQuarterBased ? ["trimestre"] : []),
    ...(isAvanzado ? ["bloqueEspecializacion"] : []),
    "objetivoEspecifico",
    "sistemasAplicados",
    "justificacionMetodo",
    "duracionSugeridaSemanas",
    "criteriosDeProgreso",
    "criteriosDeRegresion",
    "sesiones",
  ];

  return {
    type: Type.ARRAY,
    minItems: "1",
    maxItems: "1",
    items: {
      type: Type.OBJECT,
      properties,
      required,
    },
  };
}

const TRAINING_EVALUACION_SEGURIDAD_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    requiresHumanReview: { type: Type.BOOLEAN },
    banderasAdvertencia: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    observacionesMedicasDeclaradas: { type: Type.STRING },
  },
  required: [
    "requiresHumanReview",
    "banderasAdvertencia",
    "observacionesMedicasDeclaradas",
  ],
};

function buildTrainingSchemaForMode(mode: NivelOficialTipo | "GENERIC") {
  const nivelTipoEnum =
    mode === "GENERIC" ? [...NIVELES_OFICIALES_TRES] : [mode];
  const minNivel = mode === "INICIAL" ? 1 : mode === "INTERMEDIO" ? 2 : mode === "AVANZADO" ? 3 : 1;
  const maxNivel = mode === "INICIAL" ? 1 : mode === "INTERMEDIO" ? 2 : mode === "AVANZADO" ? 3 : 3;

  return {
    type: Type.OBJECT,
    properties: {
      metadataGeneracion: {
        type: Type.OBJECT,
        properties: {
          versionSchema: { type: Type.STRING },
          timestamp: { type: Type.STRING },
          resumenEstrategia: { type: Type.STRING },
          nivelInicialRecomendado: { type: Type.INTEGER, minimum: minNivel, maximum: maxNivel },
          nivelTipoObjetivo: {
            type: Type.STRING,
            enum: nivelTipoEnum,
          },
          justificacionNivelInicial: { type: Type.STRING },
        },
        required: [
          "versionSchema",
          "timestamp",
          "resumenEstrategia",
          "nivelInicialRecomendado",
          "nivelTipoObjetivo",
          "justificacionNivelInicial",
        ],
      },
      planEntrenamiento: {
        type: Type.OBJECT,
        properties: {
          titulo: { type: Type.STRING },
          descripcionGeneral: { type: Type.STRING },
          splitSugerido: { type: Type.STRING },
          frecuenciaSemanal: { type: Type.INTEGER, minimum: 1, maximum: 7 },
          niveles: createCompactNivelesSchema(mode),
        },
        required: ["titulo", "descripcionGeneral", "frecuenciaSemanal", "niveles"],
      },
      evaluacionSeguridad: TRAINING_EVALUACION_SEGURIDAD_SCHEMA,
    },
    required: ["metadataGeneracion", "planEntrenamiento", "evaluacionSeguridad"],
  };
}

/**
 * Esquemas Structured Output específicos por nivel objetivo para Llamada A (`training_current_level`).
 * Garantizan a nivel de decodificador JSON que INICIAL/INTERMEDIO siempre incluyan `trimestre` (1–4)
 * y omitan `bloqueEspecializacion`, mientras AVANZADO siempre incluya `bloqueEspecializacion` y omita `trimestre`.
 */
export const TRAINING_INICIAL_AI_RESPONSE_SCHEMA = buildTrainingSchemaForMode("INICIAL");
export const TRAINING_INTERMEDIO_AI_RESPONSE_SCHEMA = buildTrainingSchemaForMode("INTERMEDIO");
export const TRAINING_AVANZADO_AI_RESPONSE_SCHEMA = buildTrainingSchemaForMode("AVANZADO");

/**
 * Esquema Structured Output compacto base / compatibilidad para Llamada A (`training_current_level`).
 */
export const TRAINING_AI_RESPONSE_SCHEMA = buildTrainingSchemaForMode("GENERIC");

export function getTrainingAIResponseSchema(nivelTipo?: NivelOficialTipo | null) {
  if (nivelTipo === "INICIAL") return TRAINING_INICIAL_AI_RESPONSE_SCHEMA;
  if (nivelTipo === "INTERMEDIO") return TRAINING_INTERMEDIO_AI_RESPONSE_SCHEMA;
  if (nivelTipo === "AVANZADO") return TRAINING_AVANZADO_AI_RESPONSE_SCHEMA;
  return TRAINING_AI_RESPONSE_SCHEMA;
}

export function isTrainingAIResponseSchema(schema: any): boolean {
  return (
    schema === TRAINING_INICIAL_AI_RESPONSE_SCHEMA ||
    schema === TRAINING_INTERMEDIO_AI_RESPONSE_SCHEMA ||
    schema === TRAINING_AVANZADO_AI_RESPONSE_SCHEMA ||
    schema === TRAINING_AI_RESPONSE_SCHEMA
  );
}

/**
 * Esquema Structured Output exclusivo para Llamada B (Alimentación y 20+ recetas).
 * No solicita niveles ni ejercicios de entrenamiento.
 */
export const NUTRITION_AI_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    planAlimentacion: PLANNING_AI_RESPONSE_SCHEMA.properties.planAlimentacion,
    evaluacionSeguridad: {
      type: Type.OBJECT,
      properties: {
        requiresHumanReview: { type: Type.BOOLEAN },
        banderasAdvertencia: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        alergiasDetectadasYMitigadas: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        "requiresHumanReview",
        "banderasAdvertencia",
        "alergiasDetectadasYMitigadas",
      ],
    },
  },
  required: ["planAlimentacion", "evaluacionSeguridad"],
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
  private readonly rateLimiter: ParallelAIRateLimiter;

  constructor(
    apiKey?: string,
    timeoutMs?: number,
    modelName?: string,
    clientOverride?: GeminiClientLike,
    retryPolicyOverrides?: Partial<Gemini503RetryPolicy>,
    rateLimiter?: ParallelAIRateLimiter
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
    this.rateLimiter = rateLimiter ?? defaultParallelAIRateLimiter;
  }

  private checkEnvironmentAndKey(): AIProviderResponse | null {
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
      return {
        success: false,
        errorCode: "MISSING_KEY",
        error:
          "Falta configuración de GEMINI_API_KEY. Configure la clave privada en las variables de entorno del servidor para habilitar llamadas reales.",
      };
    }

    return null;
  }

  async generateStructuredPlan(
    input: PlanningAIInput,
    prompt: { systemPrompt: string; userPrompt: string }
  ): Promise<AIProviderResponse> {
    const gateError = this.checkEnvironmentAndKey();
    if (gateError) {
      return gateError;
    }

    const nowFn = this.retryPolicy.now ?? Date.now;
    const randomFn = this.retryPolicy.random ?? Math.random;
    const sleepFn = this.retryPolicy.sleep ?? defaultBoundedSleep;
    const maxAttempts = Math.max(1, this.retryPolicy.maxAttempts);
    const environmentType = getAIDiagnostics().environmentType;

    const operationStart = nowFn();
    const globalDeadline = operationStart + this.timeoutMs;
    const ai: GeminiClientLike =
      this.clientOverride ?? new GoogleGenAI({ apiKey: this.apiKey ?? undefined });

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

  /**
   * Ejecuta en paralelo real (Promise.all) las dos llamadas especializadas a Gemini:
   * - Llamada A (training): TRAINING_AI_RESPONSE_SCHEMA
   * - Llamada B (nutrition): NUTRITION_AI_RESPONSE_SCHEMA
   *
   * Garantías:
   * - Presupuesto global único compartido (90s por defecto).
   * - AbortController independiente por intento y por rama.
   * - Reintentos limitados (máx. 3 intentos totales por llamada) exclusivamente ante HTTP 503 (>= 45s restantes).
   * - Si una llamada falla definitivamente (HTTP, respuesta vacía o Zod inválido), cancela de inmediato la hermana.
   * - Contabiliza ambas llamadas dentro de una misma generación lógica en el rate limiter (AI_MAX_RPM).
   */
  async generateParallelPlan(
    input: PlanningAIInput,
    prompts: SplitPlanningPrompts,
    options?: AIParallelGenerationOptions
  ): Promise<AIParallelProviderResponse> {
    const emptyDiag = (
      part: AIPartKind,
      errorCode: AIProviderErrorCode,
      error: string
    ): AIPartDiagnostics => ({
      part,
      success: false,
      attempts: 0,
      elapsedMs: 0,
      errorCode,
      httpStatus: null,
      isTimeout: false,
      cancelledBySibling: false,
      error,
    });

    const gateError = this.checkEnvironmentAndKey();
    if (gateError) {
      const code = gateError.errorCode ?? "BLOCKED_PRODUCTION";
      const msg = gateError.error ?? "Ejecución no autorizada.";
      return {
        success: false,
        errorCode: code,
        error: msg,
        isTimeout: false,
        partes: {
          training: emptyDiag("training", code, msg),
          nutrition: emptyDiag("nutrition", code, msg),
        },
        metrics: { tiempoGeneracionMs: 0 },
      };
    }

    const nowFn = this.retryPolicy.now ?? Date.now;
    const randomFn = this.retryPolicy.random ?? Math.random;
    const sleepFn = this.retryPolicy.sleep ?? defaultBoundedSleep;
    const maxAttempts = Math.max(1, this.retryPolicy.maxAttempts);
    const environmentType = getAIDiagnostics().environmentType;

    const generationKey = options?.correlationId || randomUUID().slice(0, 12);
    const socioId = options?.socioId || input?.socio?.id;
    const requiredCallCount = 2;

    // Control de cuota AI_MAX_RPM y concurrencia: reservar las 2 llamadas simultáneas (training_current_level + nutrition)
    const reservation = this.rateLimiter.tryReserveGenerationCalls({
      generationKey,
      socioId,
      callCount: requiredCallCount,
      now: nowFn(),
    });

    if (!reservation.allowed) {
      const msg =
        reservation.reason ||
        "Límite de solicitudes por minuto alcanzado para el proveedor Gemini.";
      console.warn("[AI][GeminiProvider] Generación paralela detenida por control AI_MAX_RPM", {
        correlationId: generationKey,
        errorCode: "RATE_LIMIT",
        maxRpm: reservation.maxRpm,
        remainingRpm: reservation.remainingRpm,
        activeGenerations: reservation.activeGenerations,
        model: this.name,
        environmentType,
      });
      return {
        success: false,
        errorCode: "RATE_LIMIT",
        error: msg,
        isTimeout: false,
        partes: {
          training: emptyDiag("training", "RATE_LIMIT", msg),
          nutrition: emptyDiag("nutrition", "RATE_LIMIT", msg),
        },
        metrics: { tiempoGeneracionMs: 0 },
      };
    }

    const operationStart = nowFn();
    const globalDeadline = operationStart + this.timeoutMs;
    const ai: GeminiClientLike =
      this.clientOverride ?? new GoogleGenAI({ apiKey: this.apiKey ?? undefined });

    const pairAbortController = new AbortController();
    let cancelReason: "SIBLING_FAILURE" | "GLOBAL_TIMEOUT" | null = null;
    let primaryFailure: {
      part: AIPartKind;
      errorCode: AIProviderErrorCode | "VALIDATION_ERROR";
      error: string;
      isTimeout: boolean;
      rawJson?: any;
    } | null = null;

    const triggerPairCancel = (
      reason: "SIBLING_FAILURE" | "GLOBAL_TIMEOUT",
      failureInfo?: {
        part: AIPartKind;
        errorCode: AIProviderErrorCode | "VALIDATION_ERROR";
        error: string;
        isTimeout: boolean;
        rawJson?: any;
      }
    ) => {
      if (!primaryFailure && failureInfo) {
        primaryFailure = failureInfo;
      }
      if (!pairAbortController.signal.aborted) {
        cancelReason = reason;
        pairAbortController.abort();
      }
    };

    const abortableBackoffSleep = (ms: number): Promise<boolean> => {
      if (ms <= 0) return Promise.resolve(!pairAbortController.signal.aborted);
      if (pairAbortController.signal.aborted) return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        let settled = false;
        const onAbort = () => {
          if (settled) return;
          settled = true;
          pairAbortController.signal.removeEventListener("abort", onAbort);
          resolve(false);
        };
        pairAbortController.signal.addEventListener("abort", onAbort, { once: true });
        sleepFn(ms).then(() => {
          if (settled) return;
          settled = true;
          pairAbortController.signal.removeEventListener("abort", onAbort);
          resolve(!pairAbortController.signal.aborted);
        });
      });
    };

    const executeBranch = async (
      segment: AISegmentKind,
      prompt: { systemPrompt: string; userPrompt: string },
      responseSchema: Record<string, any>
    ): Promise<{ diag: AIPartDiagnostics; rawText?: string }> => {
      const part: AIPartKind = segment === "nutrition" ? "nutrition" : "training";
      const partStart = nowFn();
      let attemptsExecuted = 0;
      let lastPromptTokens: number | undefined;
      let lastCompletionTokens: number | undefined;
      let lastDiag: AIPartDiagnostics = {
        part,
        success: false,
        attempts: 0,
        elapsedMs: 0,
        errorCode: "PROVIDER_ERROR",
        error: "Error inesperado al comunicarse con el servicio de Gemini.",
      };

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const nowBeforeAttempt = nowFn();
        const attemptBudgetMs = globalDeadline - nowBeforeAttempt;

        if (pairAbortController.signal.aborted) {
          const elapsed = Math.max(0, nowBeforeAttempt - partStart);
          if (cancelReason === "GLOBAL_TIMEOUT" || attemptBudgetMs <= 0) {
            return {
              diag: {
                part,
                success: false,
                attempts: attemptsExecuted,
                elapsedMs: elapsed,
                promptTokens: lastPromptTokens,
                completionTokens: lastCompletionTokens,
                errorCode: "TIMEOUT",
                httpStatus: null,
                isTimeout: true,
                cancelledBySibling: false,
                error: `Tiempo de espera agotado (${Math.round(this.timeoutMs / 1000)}s) al comunicarse con el servicio de Gemini.`,
              },
            };
          }
          return {
            diag: {
              part,
              success: false,
              attempts: attemptsExecuted,
              elapsedMs: elapsed,
              promptTokens: lastPromptTokens,
              completionTokens: lastCompletionTokens,
              errorCode: "CANCELLED_BY_SIBLING",
              httpStatus: null,
              isTimeout: false,
              cancelledBySibling: true,
              error: "Operación cancelada por fallo en la llamada paralela hermana.",
            },
          };
        }

        if (attemptBudgetMs <= 0) {
          const timeoutMsg = `Tiempo de espera agotado (${Math.round(this.timeoutMs / 1000)}s) al comunicarse con el servicio de Gemini.`;
          triggerPairCancel("GLOBAL_TIMEOUT", {
            part,
            errorCode: "TIMEOUT",
            error: timeoutMsg,
            isTimeout: true,
          });
          return {
            diag: {
              part,
              success: false,
              attempts: attemptsExecuted,
              elapsedMs: Math.max(0, nowFn() - partStart),
              promptTokens: lastPromptTokens,
              completionTokens: lastCompletionTokens,
              errorCode: "TIMEOUT",
              httpStatus: null,
              isTimeout: true,
              cancelledBySibling: false,
              error: timeoutMsg,
            },
          };
        }

        // En reintentos > 1, verificar cuota AI_MAX_RPM antes de lanzar otra petición HTTP
        if (attempt > 1) {
          const retryAllowed = this.rateLimiter.tryReserveRetryCall({
            generationKey,
            socioId,
            now: nowBeforeAttempt,
          });
          if (!retryAllowed) {
            triggerPairCancel("SIBLING_FAILURE", {
              part,
              errorCode: (lastDiag.errorCode as AIProviderErrorCode) || "SERVICE_UNAVAILABLE",
              error: lastDiag.error || "El servicio de Gemini se encuentra temporalmente no disponible (503).",
              isTimeout: false,
            });
            return { diag: lastDiag };
          }
        }

        attemptsExecuted++;
        const attemptStart = nowFn();
        const attemptController = new AbortController();
        let timeoutId: ReturnType<typeof setTimeout> | null = null;
        let onPairAbort: (() => void) | null = null;

        const timeoutPromise = new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            attemptController.abort();
            const timeoutErr: any = new Error(
              `Timeout global de ${this.timeoutMs}ms excedido esperando respuesta de Gemini (${part}).`
            );
            timeoutErr.name = "AbortError";
            timeoutErr.isGlobalTimeout = true;
            reject(timeoutErr);
          }, attemptBudgetMs);
        });

        const siblingCancelPromise = new Promise<never>((_, reject) => {
          onPairAbort = () => {
            attemptController.abort();
            const cancelErr: any = new Error(`Rama ${part} cancelada por evento conjunto.`);
            cancelErr.name = cancelReason === "GLOBAL_TIMEOUT" ? "AbortError" : "SiblingCancelError";
            cancelErr.isGlobalTimeout = cancelReason === "GLOBAL_TIMEOUT";
            cancelErr.isSiblingCancel = cancelReason !== "GLOBAL_TIMEOUT";
            reject(cancelErr);
          };
          if (pairAbortController.signal.aborted) {
            onPairAbort();
          } else {
            pairAbortController.signal.addEventListener("abort", onPairAbort, { once: true });
          }
        });

        try {
          const sdkPromise = ai.models.generateContent({
            model: this.name,
            contents: prompt.userPrompt,
            config: {
              systemInstruction: prompt.systemPrompt,
              responseMimeType: "application/json",
              responseSchema,
              thinkingConfig: {
                thinkingBudget: 0,
              },
              abortSignal: attemptController.signal,
            },
          });
          sdkPromise.catch(() => {});

          const response = await Promise.race([
            sdkPromise,
            timeoutPromise,
            siblingCancelPromise,
          ]);

          // Ignorar respuestas tardías si la operación conjunta ya fue cancelada o venció
          if (pairAbortController.signal.aborted) {
            const elapsed = Math.max(0, nowFn() - partStart);
            if (cancelReason === "GLOBAL_TIMEOUT") {
              return {
                diag: {
                  part,
                  success: false,
                  attempts: attemptsExecuted,
                  elapsedMs: elapsed,
                  errorCode: "TIMEOUT",
                  httpStatus: null,
                  isTimeout: true,
                  cancelledBySibling: false,
                  error: `Tiempo de espera agotado (${Math.round(this.timeoutMs / 1000)}s) al comunicarse con el servicio de Gemini.`,
                },
              };
            }
            return {
              diag: {
                part,
                success: false,
                attempts: attemptsExecuted,
                elapsedMs: elapsed,
                errorCode: "CANCELLED_BY_SIBLING",
                httpStatus: null,
                isTimeout: false,
                cancelledBySibling: true,
                error: "Operación cancelada por fallo en la llamada paralela hermana.",
              },
            };
          }

          const attemptElapsedMs = Math.max(0, nowFn() - attemptStart);
          const partElapsedMs = Math.max(0, nowFn() - partStart);
          const remainingBudgetMs = Math.max(0, globalDeadline - nowFn());

          lastPromptTokens = response.usageMetadata?.promptTokenCount || undefined;
          lastCompletionTokens = response.usageMetadata?.candidatesTokenCount || undefined;

          const rawText = response.text;
          if (!rawText) {
            const emptyMsg = `El proveedor Gemini no devolvió contenido en la respuesta (${part}).`;
            console.warn("[AI][GeminiProvider] Respuesta vacía en llamada paralela", {
              correlationId: generationKey,
              part,
              attempt,
              maxAttempts,
              errorCode: "EMPTY_RESPONSE",
              httpStatus: 200,
              sdkStatus: "UNKNOWN",
              attemptElapsedMs,
              partElapsedMs,
              remainingBudgetMs,
              outcome: "ERROR",
              model: this.name,
              environmentType,
            });
            triggerPairCancel("SIBLING_FAILURE", {
              part,
              errorCode: "EMPTY_RESPONSE",
              error: emptyMsg,
              isTimeout: false,
            });
            return {
              diag: {
                part,
                success: false,
                attempts: attemptsExecuted,
                elapsedMs: partElapsedMs,
                promptTokens: lastPromptTokens,
                completionTokens: lastCompletionTokens,
                errorCode: "EMPTY_RESPONSE",
                httpStatus: 200,
                isTimeout: false,
                cancelledBySibling: false,
                error: emptyMsg,
              },
            };
          }

          // Validación temprana por parte (JSON + Zod específico): si falla, cancelar de inmediato las ramas hermanas en curso
          if (options?.validatePart) {
            const validation = options.validatePart(segment, rawText);
            if (!validation.valid) {
              const valError =
                validation.error ||
                `La respuesta IA (${segment}) no cumple con la estructura requerida.`;
              console.warn("[AI][GeminiProvider] Validación Zod fallida en rama paralela; cancelando hermanas", {
                correlationId: generationKey,
                part: segment,
                attempt,
                maxAttempts,
                errorCode: "VALIDATION_ERROR",
                attemptElapsedMs,
                partElapsedMs,
                remainingBudgetMs,
                outcome: "ERROR",
                model: this.name,
                environmentType,
              });
              triggerPairCancel("SIBLING_FAILURE", {
                part,
                errorCode: "VALIDATION_ERROR",
                error: valError,
                isTimeout: false,
                rawJson: validation.rawJson,
              });
              return {
                diag: {
                  part,
                  success: false,
                  attempts: attemptsExecuted,
                  elapsedMs: partElapsedMs,
                  promptTokens: lastPromptTokens,
                  completionTokens: lastCompletionTokens,
                  errorCode: "VALIDATION_ERROR",
                  httpStatus: 200,
                  isTimeout: false,
                  cancelledBySibling: false,
                  error: valError,
                },
                rawText,
              };
            }
          }

          const successDiag: AIPartDiagnostics = {
            part,
            success: true,
            attempts: attemptsExecuted,
            elapsedMs: partElapsedMs,
            promptTokens: lastPromptTokens,
            completionTokens: lastCompletionTokens,
            httpStatus: 200,
            isTimeout: false,
            cancelledBySibling: false,
          };

          console.info("[AI][GeminiProvider] Rama paralela completada con Gemini", {
            correlationId: generationKey,
            part: segment,
            attempt,
            maxAttempts,
            attemptElapsedMs,
            partElapsedMs,
            remainingBudgetMs,
            promptTokens: lastPromptTokens ?? null,
            completionTokens: lastCompletionTokens ?? null,
            outcome: "SUCCESS",
            model: this.name,
            environmentType,
          });

          options?.onPartComplete?.({ ...successDiag, segment });

          return {
            diag: successDiag,
            rawText,
          };
        } catch (error: any) {
          const attemptElapsedMs = Math.max(0, nowFn() - attemptStart);
          const partElapsedMs = Math.max(0, nowFn() - partStart);
          const remainingBudgetMs = Math.max(0, globalDeadline - nowFn());

          // Si fue cancelada por fallo de su hermana (y no por timeout global), registrar cancelación limpia
          if (
            (error?.isSiblingCancel || pairAbortController.signal.aborted) &&
            cancelReason === "SIBLING_FAILURE" &&
            !error?.isGlobalTimeout
          ) {
            console.info("[AI][GeminiProvider] Rama paralela cancelada limpiamente tras fallo de hermana", {
              correlationId: generationKey,
              part,
              attempt,
              attemptElapsedMs,
              partElapsedMs,
              remainingBudgetMs,
              outcome: "CANCELLED_BY_SIBLING",
              model: this.name,
              environmentType,
            });
            return {
              diag: {
                part,
                success: false,
                attempts: attemptsExecuted,
                elapsedMs: partElapsedMs,
                promptTokens: lastPromptTokens,
                completionTokens: lastCompletionTokens,
                errorCode: "CANCELLED_BY_SIBLING",
                httpStatus: null,
                isTimeout: false,
                cancelledBySibling: true,
                error: "Operación cancelada por fallo en la llamada paralela hermana.",
              },
            };
          }

          const classified = classifyGeminiError(error, this.timeoutMs);

          lastDiag = {
            part,
            success: false,
            attempts: attemptsExecuted,
            elapsedMs: partElapsedMs,
            promptTokens: lastPromptTokens,
            completionTokens: lastCompletionTokens,
            errorCode: classified.code,
            httpStatus: classified.httpStatus ?? null,
            isTimeout: classified.isTimeout,
            cancelledBySibling: false,
            error: classified.userMessage,
          };

          const isRetryable503 =
            classified.code === "SERVICE_UNAVAILABLE" &&
            classified.httpStatus === 503 &&
            !classified.isTimeout &&
            !attemptController.signal.aborted &&
            !pairAbortController.signal.aborted;

          if (isRetryable503 && attempt < maxAttempts) {
            const retryIdx = attempt - 1;
            const baseDelayMs = this.retryPolicy.backoffBaseMs[retryIdx] ?? 5000;
            const jitterMaxMs = this.retryPolicy.backoffJitterMaxMs[retryIdx] ?? 1000;
            const clampedRand = Math.max(0, Math.min(1, randomFn()));
            const jitterMs = Math.round(clampedRand * jitterMaxMs);
            const backoffMs = baseDelayMs + jitterMs;

            const remainingAfterBackoffMs = remainingBudgetMs - backoffMs;
            const hasSufficientBudget =
              remainingBudgetMs >= this.retryPolicy.minRemainingBudgetMs &&
              remainingAfterBackoffMs >= this.retryPolicy.minRemainingBudgetMs &&
              backoffMs < remainingBudgetMs;

            if (hasSufficientBudget) {
              console.warn("[AI][GeminiProvider] Error 503 en rama paralela; programando reintento controlado", {
                correlationId: generationKey,
                part,
                attempt,
                maxAttempts,
                errorCode: classified.code,
                httpStatus: classified.httpStatus ?? null,
                sdkStatus: classified.sdkStatus,
                attemptElapsedMs,
                partElapsedMs,
                remainingBudgetMs,
                backoffMs,
                willRetry: true,
                model: this.name,
                environmentType,
              });
              const canContinue = await abortableBackoffSleep(backoffMs);
              if (!canContinue) {
                continue; // El inicio del siguiente ciclo devolverá CANCELLED_BY_SIBLING o TIMEOUT limpiamente
              }
              continue;
            }

            console.error("[AI][GeminiProvider] Error 503 en rama paralela sin presupuesto suficiente (<45s)", {
              correlationId: generationKey,
              part,
              attempt,
              maxAttempts,
              errorCode: classified.code,
              httpStatus: classified.httpStatus ?? null,
              sdkStatus: classified.sdkStatus,
              attemptElapsedMs,
              partElapsedMs,
              remainingBudgetMs,
              minRemainingBudgetMs: this.retryPolicy.minRemainingBudgetMs,
              willRetry: false,
              outcome: "ERROR",
              model: this.name,
              environmentType,
            });
            triggerPairCancel("SIBLING_FAILURE", {
              part,
              errorCode: classified.code,
              error: classified.userMessage,
              isTimeout: false,
            });
            return { diag: lastDiag };
          }

          console.error("[AI][GeminiProvider] Fallo definitivo en rama paralela; cancelando hermana", {
            correlationId: generationKey,
            part,
            attempt,
            maxAttempts,
            errorCode: classified.code,
            httpStatus: classified.httpStatus ?? null,
            sdkStatus: classified.sdkStatus,
            isTimeout: classified.isTimeout,
            attemptElapsedMs,
            partElapsedMs,
            remainingBudgetMs,
            willRetry: false,
            outcome: "ERROR",
            model: this.name,
            environmentType,
          });

          triggerPairCancel(
            classified.isTimeout ? "GLOBAL_TIMEOUT" : "SIBLING_FAILURE",
            {
              part,
              errorCode: classified.code,
              error: classified.userMessage,
              isTimeout: classified.isTimeout,
            }
          );

          return { diag: lastDiag };
        } finally {
          if (timeoutId !== null) {
            clearTimeout(timeoutId);
          }
          if (onPairAbort) {
            pairAbortController.signal.removeEventListener("abort", onPairAbort);
          }
        }
      }

      return { diag: lastDiag };
    };

    try {
      const trainingResponseSchema = getTrainingAIResponseSchema(
        prompts.nivelTipoObjetivo
      );
      const [trainingRes, nutritionRes] = await Promise.all([
        executeBranch(
          "training_current_level",
          prompts.training,
          trainingResponseSchema
        ),
        executeBranch("nutrition", prompts.nutrition, NUTRITION_AI_RESPONSE_SCHEMA),
      ]);

      const totalElapsedMs = Math.max(0, nowFn() - operationStart);
      const totalPromptTokens =
        (trainingRes.diag.promptTokens || 0) + (nutritionRes.diag.promptTokens || 0);
      const totalCompletionTokens =
        (trainingRes.diag.completionTokens || 0) + (nutritionRes.diag.completionTokens || 0);

      const combinedMetrics: AIProviderMetrics = {
        promptTokens: totalPromptTokens > 0 ? totalPromptTokens : undefined,
        completionTokens: totalCompletionTokens > 0 ? totalCompletionTokens : undefined,
        tiempoGeneracionMs: totalElapsedMs,
        partes: {
          training: trainingRes.diag,
          nutrition: nutritionRes.diag,
        },
      };

      const trainingReady = Boolean(trainingRes.diag.success && trainingRes.rawText);

      if (trainingReady && nutritionRes.diag.success && nutritionRes.rawText) {
        return {
          success: true,
          trainingRawText: trainingRes.rawText,
          nutritionRawText: nutritionRes.rawText,
          metrics: combinedMetrics,
          partes: combinedMetrics.partes!,
        };
      }

      const failure = primaryFailure as {
        part: AIPartKind;
        errorCode: AIProviderErrorCode | "VALIDATION_ERROR";
        error: string;
        isTimeout: boolean;
        rawJson?: any;
      } | null;

      const resolvedErrorCode =
        failure?.errorCode ??
        (trainingRes.diag.errorCode && trainingRes.diag.errorCode !== "CANCELLED_BY_SIBLING"
          ? trainingRes.diag.errorCode
          : nutritionRes.diag.errorCode && nutritionRes.diag.errorCode !== "CANCELLED_BY_SIBLING"
          ? nutritionRes.diag.errorCode
          : "PROVIDER_ERROR");

      const resolvedError =
        failure?.error ??
        (!trainingRes.diag.success && !trainingRes.diag.cancelledBySibling
          ? trainingRes.diag.error
          : nutritionRes.diag.error) ??
        "Fallo en la generación paralela con el servicio de Gemini.";

      const resolvedIsTimeout = Boolean(
        failure?.isTimeout || trainingRes.diag.isTimeout || nutritionRes.diag.isTimeout
      );

      return {
        success: false,
        trainingRawText: trainingRes.rawText,
        nutritionRawText: nutritionRes.rawText,
        metrics: combinedMetrics,
        partes: combinedMetrics.partes!,
        errorCode: resolvedErrorCode,
        error: resolvedError,
        isTimeout: resolvedIsTimeout,
        validationRawJson: failure?.rawJson,
      };
    } finally {
      this.rateLimiter.releaseGeneration(generationKey);
    }
  }
}
