/**
 * Resolución determinista en backend del único nivel de entrenamiento objetivo a generar (`nivelObjetivoGeneracion`).
 * Prioridad obligatoria:
 * 1. Si existe un programa vigente (PlanEntrenamiento activo) con nivelActual asignado, respetar ese nivel.
 * 2. Si es una primera generación / no existe nivel asignado, calcular nivelInicialRecomendado desde la evaluación del socio.
 * 3. Validar estrictamente que el nivel se encuentre en el rango admitido [1..6].
 */

export const MIN_TRAINING_LEVEL = 1;
export const MAX_TRAINING_LEVEL = 6;

export type TargetLevelOrigin = "PLAN_VIGENTE_ACTUAL" | "EVALUACION_INICIAL";

export interface TargetLevelResolution {
  nivelObjetivoGeneracion: number;
  nivelInicialRecomendado: number;
  origen: TargetLevelOrigin;
}

export interface TargetLevelParams {
  activeTrainingPlan?: {
    id?: string | null;
    activo?: boolean;
    estado?: string | null;
    nivelActual?: number | null;
  } | null;
  perfil?: {
    nivel?: string | null;
    tiempoEntrenando?: string | null;
    capacidadCardiovascular?: string | null;
    capacidadFuerza?: string | null;
  } | null;
}

export function isSupportedTrainingLevel(level: unknown): level is number {
  return (
    typeof level === "number" &&
    Number.isInteger(level) &&
    level >= MIN_TRAINING_LEVEL &&
    level <= MAX_TRAINING_LEVEL
  );
}

/**
 * Calcula el nivel inicial recomendado determinista según la evaluación del socio.
 */
export function computeNivelInicialRecomendado(perfil?: {
  nivel?: string | null;
  tiempoEntrenando?: string | null;
  capacidadCardiovascular?: string | null;
  capacidadFuerza?: string | null;
} | null): number {
  const nivelUpper = String(perfil?.nivel || "PRINCIPIANTE")
    .trim()
    .toUpperCase();

  if (nivelUpper === "AVANZADO") return 3;
  if (nivelUpper === "INTERMEDIO") return 2;
  return 1;
}

/**
 * Resuelve la variable de negocio única `nivelObjetivoGeneracion` en backend.
 */
export function resolveNivelObjetivoGeneracion(
  params: TargetLevelParams
): TargetLevelResolution {
  const nivelInicialRecomendado = computeNivelInicialRecomendado(params.perfil);
  const activePlan = params.activeTrainingPlan;

  let resolved: number;
  let origen: TargetLevelOrigin;

  if (
    activePlan &&
    activePlan.activo !== false &&
    String(activePlan.estado || "").toUpperCase() !== "ARCHIVADO" &&
    activePlan.nivelActual !== null &&
    activePlan.nivelActual !== undefined
  ) {
    if (!isSupportedTrainingLevel(activePlan.nivelActual)) {
      throw new Error(
        `Nivel actual asignado inválido (${activePlan.nivelActual}). Los niveles admitidos son 1 a 6.`
      );
    }
    resolved = activePlan.nivelActual;
    origen = "PLAN_VIGENTE_ACTUAL";
  } else {
    resolved = nivelInicialRecomendado;
    origen = "EVALUACION_INICIAL";
  }

  if (!isSupportedTrainingLevel(resolved)) {
    throw new Error(
      `nivelObjetivoGeneracion inválido (${resolved}). Debe pertenecer al rango 1..6.`
    );
  }

  return {
    nivelObjetivoGeneracion: resolved,
    nivelInicialRecomendado,
    origen,
  };
}

/**
 * Obtiene el nivel objetivo protegido desde un objeto `PlanningAIInput`.
 */
export function resolveTargetLevelFromInput(input: {
  objetivos?: {
    nivel?: string | null;
    nivelObjetivoGeneracion?: number | null;
  } | null;
}): number {
  const explicit = input?.objetivos?.nivelObjetivoGeneracion;
  if (explicit !== null && explicit !== undefined) {
    if (!isSupportedTrainingLevel(explicit)) {
      throw new Error(
        `nivelObjetivoGeneracion inválido (${explicit}). Solo se admiten niveles entre 1 y 6.`
      );
    }
    return explicit;
  }
  return computeNivelInicialRecomendado({ nivel: input?.objetivos?.nivel });
}

