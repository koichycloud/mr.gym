/**
 * Resolución determinista en backend del único nivel de entrenamiento objetivo a generar (`nivelObjetivoGeneracion`).
 *
 * Prioridad obligatoria bajo la Metodología Oficial de 3 Niveles de Mr. Gym:
 * 1. Si existe un PlanEntrenamiento vigente válido dentro de la escala oficial de 3 niveles
 *    (INICIAL=1, INTERMEDIO=2, AVANZADO=3), conservar ese nivel en reevaluaciones.
 *    Si el plan vigente pertenece a la escala histórica 1–6 sin equivalencia inequívoca,
 *    exigir revisión profesional para asignar el nuevo nivel (salvo confirmación explícita del entrenador).
 * 2. Si es primera generación (o sin plan vigente), clasificar según meses reales y consistentes de experiencia:
 *    - 0 a < 12 meses: INICIAL (1)
 *    - 12 a < 24 meses: INTERMEDIO (2)
 *    - >= 24 meses: AVANZADO (3)
 *    Si no existe información suficiente de experiencia, NO inventar ni deducir de la membresía:
 *    solicitar clasificación o confirmación del entrenador y bloquear generación arbitraria.
 * 3. Contrastar la clasificación con capacidad física, lesiones e inactividad prolongada; si son incompatibles,
 *    activar revisión profesional y variante metodológica conservadora.
 */

import {
  BloqueEspecializacionAvanzado,
  BLOQUES_ESPECIALIZACION_AVANZADO,
  buildStageJustification,
  NivelOficialTipo,
  TrimestreOficial,
  classifyMemberFromProfile,
  inspectHistoricalTrainingPlan,
  levelTipoToNumero,
  numeroToLevelTipo,
  parseProfileMethodologyMeta,
  resolveNivelTrimestre,
  THREE_LEVEL_DEFINITIONS,
} from "../training-methodology";

export const MIN_TRAINING_LEVEL = 1;
export const MAX_TRAINING_LEVEL = 3;

export type TargetLevelOrigin = "PLAN_VIGENTE_ACTUAL" | "EVALUACION_INICIAL";

export interface TargetLevelResolution {
  nivelObjetivoGeneracion: 1 | 2 | 3;
  nivelTipoObjetivo: NivelOficialTipo;
  nivelInicialRecomendado: 1 | 2 | 3;
  origen: TargetLevelOrigin;
  trimestreObjetivo: TrimestreOficial | null;
  bloqueEspecializacion: BloqueEspecializacionAvanzado | null;
  justificacionEtapa: string;
  mesesExperiencia: number | null;
  mesesInactividad: number | null;
  inactividadProlongada: boolean;
  requiereRevisionClasificacion: boolean;
  usarVarianteConservadora: boolean;
  motivosRevision: string[];
}

export interface TargetLevelParams {
  activeTrainingPlan?: {
    id?: string | null;
    activo?: boolean;
    estado?: string | null;
    nivelActual?: number | null;
    versionSchema?: string | null;
    contenido?: any;
  } | null;
  perfil?: {
    nivel?: string | null;
    mesesExperiencia?: number | null;
    mesesInactividad?: number | null;
    trimestreObjetivo?: number | null;
    bloqueEspecializacion?: string | null;
    confirmacionEntrenadorNivel?: boolean | null;
    tiempoEntrenando?: string | null;
    experienciaPrevia?: string | null;
    capacidadCardiovascular?: string | null;
    capacidadFuerza?: string | null;
    lesionesReportadas?: string | null;
    observaciones?: string | null;
    // Ignorados intencionalmente: nunca usar antigüedad de membresía como experiencia
    socioCreatedAt?: Date | string | null;
    antiguedadMembresiaMeses?: number | null;
  } | null;
}

export function isSupportedTrainingLevel(level: unknown): level is 1 | 2 | 3 {
  return (
    typeof level === "number" &&
    Number.isInteger(level) &&
    level >= MIN_TRAINING_LEVEL &&
    level <= MAX_TRAINING_LEVEL
  );
}

/**
 * Calcula el nivel oficial inicial recomendado determinista desde los meses reales de experiencia y perfil.
 * Lanza error si no existe información suficiente para determinarlo (nunca inventa niveles).
 */
export function computeNivelInicialRecomendado(
  perfil?: TargetLevelParams["perfil"]
): 1 | 2 | 3 {
  const classification = classifyMemberFromProfile(perfil);
  if (!classification.determinable || !classification.numeroNivel) {
    throw new Error(classification.motivoClasificacion);
  }
  return classification.numeroNivel;
}

/**
 * Resuelve en backend las variables oficiales de negocio (`nivelObjetivoGeneracion` y `nivelTipoObjetivo`).
 */
export function resolveNivelObjetivoGeneracion(
  params: TargetLevelParams
): TargetLevelResolution {
  const activePlan = params.activeTrainingPlan;
  const hasActivePlan = Boolean(
    activePlan &&
      activePlan.activo !== false &&
      String(activePlan.estado || "").toUpperCase() !== "ARCHIVADO" &&
      activePlan.nivelActual !== null &&
      activePlan.nivelActual !== undefined
  );

  const meta = parseProfileMethodologyMeta(params.perfil);
  let classification = classifyMemberFromProfile(params.perfil);

  if (hasActivePlan && activePlan) {
    const compat = inspectHistoricalTrainingPlan({
      nivelActual: activePlan.nivelActual,
      versionSchema: activePlan.versionSchema,
      estado: activePlan.estado,
      activo: activePlan.activo,
      contenido: activePlan.contenido,
    });

    if (compat.isOfficialThreeLevel && compat.nivelTipo && compat.nivelActualNumero) {
      const resolvedNum = compat.nivelActualNumero as 1 | 2 | 3;
      const resolvedTipo = compat.nivelTipo;

      // Si el socio ya tiene plan válido en la nueva escala de 3 niveles, conservarlo en reevaluación.
      const motivos = classification.determinable ? [...classification.motivosRevision] : [];
      const capBaja =
        String(params.perfil?.capacidadCardiovascular || "").toUpperCase() === "BAJA" ||
        String(params.perfil?.capacidadFuerza || "").toUpperCase() === "BAJA";
      const hasInjuries = Boolean(params.perfil?.lesionesReportadas?.trim());
      const conservative =
        classification.usarVarianteConservadora || capBaja || hasInjuries;

      const planNiveles = Array.isArray(activePlan.contenido?.niveles)
        ? activePlan.contenido.niveles
        : Array.isArray(activePlan.contenido?.nivelesProgresivos)
        ? activePlan.contenido.nivelesProgresivos
        : [];
      const planNivel0 =
        planNiveles.find((n: any) => Number(n?.numeroNivel) === resolvedNum) ||
        planNiveles[0] ||
        null;
      const planTrimestreRaw = Number(planNivel0?.trimestre);
      const planTrimestre: TrimestreOficial | null =
        planTrimestreRaw === 1 ||
        planTrimestreRaw === 2 ||
        planTrimestreRaw === 3 ||
        planTrimestreRaw === 4
          ? (planTrimestreRaw as TrimestreOficial)
          : null;
      const planBloqueRaw = String(planNivel0?.bloqueEspecializacion || "")
        .trim()
        .toUpperCase();
      const planBloque: BloqueEspecializacionAvanzado | null = (
        BLOQUES_ESPECIALIZACION_AVANZADO as readonly string[]
      ).includes(planBloqueRaw)
        ? (planBloqueRaw as BloqueEspecializacionAvanzado)
        : null;

      let trimestreObj: TrimestreOficial | null = null;
      if (resolvedTipo !== "AVANZADO") {
        if (meta.trimestreExplicito) {
          trimestreObj = meta.trimestreExplicito;
        } else if (planTrimestre) {
          trimestreObj = planTrimestre;
        } else if (meta.inactividadProlongada) {
          trimestreObj = 1;
        } else {
          // Resuelve determinísticamente mediante resolveNivelTrimestre; lanza error si no hay meses fiables en el rango.
          trimestreObj = resolveNivelTrimestre(meta.mesesExperiencia, resolvedTipo);
        }
      }

      const bloqueObj =
        resolvedTipo === "AVANZADO"
          ? meta.bloqueExplicito ||
            planBloque ||
            (classification.determinable ? classification.bloqueSugerido : null) ||
            "DESARROLLO"
          : null;

      const justificacionEtapa = buildStageJustification({
        nivelTipo: resolvedTipo,
        trimestre: trimestreObj,
        bloqueEspecializacion: bloqueObj,
        mesesExperiencia: meta.mesesExperiencia,
        origen: "PLAN_VIGENTE_ACTUAL",
        inactividadProlongada: meta.inactividadProlongada,
        confirmacionEntrenadorNivel: meta.confirmacionEntrenadorNivel,
      });

      return {
        nivelObjetivoGeneracion: resolvedNum,
        nivelTipoObjetivo: resolvedTipo,
        nivelInicialRecomendado: resolvedNum,
        origen: "PLAN_VIGENTE_ACTUAL",
        trimestreObjetivo: trimestreObj,
        bloqueEspecializacion: bloqueObj,
        justificacionEtapa,
        mesesExperiencia: meta.mesesExperiencia,
        mesesInactividad: meta.mesesInactividad,
        inactividadProlongada: meta.inactividadProlongada,
        requiereRevisionClasificacion: motivos.length > 0 || conservative,
        usarVarianteConservadora: conservative,
        motivosRevision: motivos,
      };
    }

    // Plan vigente de escala histórica 1–6: exigir revisión profesional antes de generar bajo escala de 3 niveles.
    if (!meta.confirmacionEntrenadorNivel || !classification.determinable || !classification.nivelTipo || !classification.numeroNivel) {
      throw new Error(
        compat.reviewNotice ||
          "El plan de entrenamiento vigente pertenece a la escala histórica 1–6 y requiere revisión profesional del entrenador para asignar el nivel oficial (INICIAL, INTERMEDIO o AVANZADO)."
      );
    }

    const justificacionEtapa =
      classification.justificacionEtapa ||
      buildStageJustification({
        nivelTipo: classification.nivelTipo,
        trimestre: classification.trimestreSugerido,
        bloqueEspecializacion: classification.bloqueSugerido,
        mesesExperiencia: classification.mesesExperiencia,
        origen: "EVALUACION_INICIAL",
        inactividadProlongada: classification.inactividadProlongada,
        confirmacionEntrenadorNivel: true,
      });

    // Si el entrenador confirmó explícitamente la transición al nivel oficial de 3 niveles:
    return {
      nivelObjetivoGeneracion: classification.numeroNivel,
      nivelTipoObjetivo: classification.nivelTipo,
      nivelInicialRecomendado: classification.numeroNivel,
      origen: "EVALUACION_INICIAL",
      trimestreObjetivo: classification.trimestreSugerido,
      bloqueEspecializacion: classification.bloqueSugerido,
      justificacionEtapa,
      mesesExperiencia: classification.mesesExperiencia,
      mesesInactividad: classification.mesesInactividad,
      inactividadProlongada: classification.inactividadProlongada,
      requiereRevisionClasificacion: true,
      usarVarianteConservadora: classification.usarVarianteConservadora,
      motivosRevision: [
        `Transición confirmada desde plan histórico (${compat.displayLabel}) hacia ${classification.nivelTipo}.`,
        ...classification.motivosRevision,
      ],
    };
  }

  // Primera generación (o sin plan activo vigente): exige experiencia determinable o confirmación del entrenador
  if (!classification.determinable || !classification.numeroNivel || !classification.nivelTipo) {
    throw new Error(classification.motivoClasificacion);
  }

  return {
    nivelObjetivoGeneracion: classification.numeroNivel,
    nivelTipoObjetivo: classification.nivelTipo,
    nivelInicialRecomendado: classification.numeroNivel,
    origen: "EVALUACION_INICIAL",
    trimestreObjetivo: classification.trimestreSugerido,
    bloqueEspecializacion: classification.bloqueSugerido,
    justificacionEtapa:
      classification.justificacionEtapa ||
      buildStageJustification({
        nivelTipo: classification.nivelTipo,
        trimestre: classification.trimestreSugerido,
        bloqueEspecializacion: classification.bloqueSugerido,
        mesesExperiencia: classification.mesesExperiencia,
        origen: "EVALUACION_INICIAL",
        inactividadProlongada: classification.inactividadProlongada,
        confirmacionEntrenadorNivel: meta.confirmacionEntrenadorNivel,
      }),
    mesesExperiencia: classification.mesesExperiencia,
    mesesInactividad: classification.mesesInactividad,
    inactividadProlongada: classification.inactividadProlongada,
    requiereRevisionClasificacion: classification.requiereRevisionEntrenador,
    usarVarianteConservadora: classification.usarVarianteConservadora,
    motivosRevision: classification.motivosRevision,
  };
}

export interface TargetMethodologyFromInput {
  nivelObjetivoGeneracion: 1 | 2 | 3;
  nivelTipoObjetivo: NivelOficialTipo;
  nombreOficial: string;
  trimestreObjetivo: TrimestreOficial | null;
  bloqueEspecializacion: BloqueEspecializacionAvanzado | null;
  justificacionEtapa: string;
  mesesExperiencia: number | null;
  mesesInactividad: number | null;
  inactividadProlongada: boolean;
  requiereRevisionClasificacion: boolean;
  usarVarianteConservadora: boolean;
}

/**
 * Extrae toda la configuración metodológica protegida desde un `PlanningAIInput`.
 */
export function resolveTargetMethodologyFromInput(input: {
  objetivos?: {
    nivel?: string | null;
    nivelObjetivoGeneracion?: number | null;
    nivelTipoObjetivo?: NivelOficialTipo | null;
    trimestreObjetivo?: TrimestreOficial | null;
    bloqueEspecializacion?: BloqueEspecializacionAvanzado | null;
    justificacionEtapa?: string | null;
    mesesExperiencia?: number | null;
    mesesInactividad?: number | null;
    inactividadProlongada?: boolean | null;
    requiereRevisionClasificacion?: boolean | null;
    usarVarianteConservadora?: boolean | null;
    tiempoEntrenando?: string | null;
    experienciaPrevia?: string | null;
  } | null;
  entrenamiento?: {
    capacidadCardiovascular?: string | null;
    capacidadFuerza?: string | null;
    lesionesDeclaradas?: string | null;
  } | null;
  criterioEntrenador?: {
    observaciones?: string | null;
  } | null;
}): TargetMethodologyFromInput {
  const obj = input?.objetivos;
  const explicitNum = obj?.nivelObjetivoGeneracion;
  const explicitTipo = obj?.nivelTipoObjetivo;

  let resolvedNum: 1 | 2 | 3;
  let resolvedTipo: NivelOficialTipo;

  if (explicitNum !== null && explicitNum !== undefined) {
    if (!isSupportedTrainingLevel(explicitNum)) {
      throw new Error(
        `nivelObjetivoGeneracion inválido (${explicitNum}). En la metodología oficial de 3 niveles solo se admiten 1 (INICIAL), 2 (INTERMEDIO) y 3 (AVANZADO).`
      );
    }
    resolvedNum = explicitNum;
    resolvedTipo = numeroToLevelTipo(explicitNum)!;
    if (explicitTipo && explicitTipo !== resolvedTipo) {
      throw new Error(
        `Inconsistencia entre nivelObjetivoGeneracion (${explicitNum}) y nivelTipoObjetivo (${explicitTipo}).`
      );
    }
  } else if (explicitTipo && THREE_LEVEL_DEFINITIONS[explicitTipo]) {
    resolvedTipo = explicitTipo;
    resolvedNum = levelTipoToNumero(explicitTipo);
  } else {
    const classification = classifyMemberFromProfile({
      nivel: obj?.nivel,
      mesesExperiencia: obj?.mesesExperiencia,
      mesesInactividad: obj?.mesesInactividad,
      trimestreObjetivo: obj?.trimestreObjetivo,
      bloqueEspecializacion: obj?.bloqueEspecializacion,
      tiempoEntrenando: obj?.tiempoEntrenando,
      experienciaPrevia: obj?.experienciaPrevia,
      capacidadCardiovascular: input?.entrenamiento?.capacidadCardiovascular,
      capacidadFuerza: input?.entrenamiento?.capacidadFuerza,
      lesionesReportadas: input?.entrenamiento?.lesionesDeclaradas,
      observaciones: input?.criterioEntrenador?.observaciones,
    });
    if (!classification.determinable || !classification.numeroNivel || !classification.nivelTipo) {
      throw new Error(classification.motivoClasificacion);
    }
    resolvedNum = classification.numeroNivel;
    resolvedTipo = classification.nivelTipo;
  }

  const parsedMeta = parseProfileMethodologyMeta({
    mesesExperiencia: obj?.mesesExperiencia,
    mesesInactividad: obj?.mesesInactividad,
    trimestreObjetivo: obj?.trimestreObjetivo,
    bloqueEspecializacion: obj?.bloqueEspecializacion,
    tiempoEntrenando: obj?.tiempoEntrenando,
    experienciaPrevia: obj?.experienciaPrevia,
    observaciones: input?.criterioEntrenador?.observaciones,
  });

  const inactividadProlongada =
    Boolean(obj?.inactividadProlongada) || parsedMeta.inactividadProlongada;
  const hasInjuries = Boolean(input?.entrenamiento?.lesionesDeclaradas?.trim());
  const usarVarianteConservadora =
    Boolean(obj?.usarVarianteConservadora) || inactividadProlongada || hasInjuries;

  let trimestreObjetivo: TrimestreOficial | null = null;
  if (resolvedTipo !== "AVANZADO") {
    if (
      obj?.trimestreObjetivo === 1 ||
      obj?.trimestreObjetivo === 2 ||
      obj?.trimestreObjetivo === 3 ||
      obj?.trimestreObjetivo === 4
    ) {
      trimestreObjetivo = obj.trimestreObjetivo;
    } else if (parsedMeta.trimestreExplicito) {
      trimestreObjetivo = parsedMeta.trimestreExplicito;
    } else if (inactividadProlongada) {
      trimestreObjetivo = 1;
    } else {
      // Nunca inventar trimestre: delega a resolveNivelTrimestre y exige meses fiables
      trimestreObjetivo = resolveNivelTrimestre(parsedMeta.mesesExperiencia, resolvedTipo);
    }
  }

  const bloqueEspecializacion =
    resolvedTipo === "AVANZADO"
      ? obj?.bloqueEspecializacion || parsedMeta.bloqueExplicito || "DESARROLLO"
      : null;

  const justificacionEtapa =
    (typeof obj?.justificacionEtapa === "string" && obj.justificacionEtapa.trim().length > 0
      ? obj.justificacionEtapa.trim()
      : null) ||
    buildStageJustification({
      nivelTipo: resolvedTipo,
      trimestre: trimestreObjetivo,
      bloqueEspecializacion,
      mesesExperiencia: parsedMeta.mesesExperiencia,
      inactividadProlongada,
      confirmacionEntrenadorNivel: parsedMeta.confirmacionEntrenadorNivel,
    });

  return {
    nivelObjetivoGeneracion: resolvedNum,
    nivelTipoObjetivo: resolvedTipo,
    nombreOficial: THREE_LEVEL_DEFINITIONS[resolvedTipo].nombreOficial,
    trimestreObjetivo,
    bloqueEspecializacion,
    justificacionEtapa,
    mesesExperiencia: parsedMeta.mesesExperiencia,
    mesesInactividad: parsedMeta.mesesInactividad,
    inactividadProlongada,
    requiereRevisionClasificacion:
      Boolean(obj?.requiereRevisionClasificacion) || inactividadProlongada,
    usarVarianteConservadora,
  };
}

/**
 * Obtiene el entero del nivel objetivo (1=INICIAL, 2=INTERMEDIO, 3=AVANZADO) desde `PlanningAIInput`.
 */
export function resolveTargetLevelFromInput(
  input: Parameters<typeof resolveTargetMethodologyFromInput>[0]
): 1 | 2 | 3 {
  return resolveTargetMethodologyFromInput(input).nivelObjetivoGeneracion;
}
