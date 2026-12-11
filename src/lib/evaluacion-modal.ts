import { updatePlanningProfileSchema } from "./validations";
import { normalizePerfilNivelAlias } from "./training-methodology";

export type EvaluacionModalMode = "view" | "edit";

export interface ProfileFormData {
  socioId: string;
  entrenadorId: string;
  asignacionId: string;
  fechaInicio: string;
  objetivoPrincipal: string;
  objetivoSecundario: string;
  nivel: string;
  tiempoEntrenando: string;
  experienciaPrevia: string;
  capacidadCardiovascular: string;
  capacidadFuerza: string;
  equipamientoDisponible: string;
  diasPorSemana: number;
  diasPreferidos: string[];
  duracionMinutos: number;
  horarioPreferido: string;
  tipoEntrenamiento: string;
  ejerciciosEvitados: string;
  lesionesReportadas: string;
  preferenciaAlimenticia: string;
  alergiasDeclaradas: string;
  alimentosEvitados: string;
  numeroComidasDia: number;
  consumoAguaLitros: number;
  observaciones: string;
  motivoVersionado: string;
}

/**
 * Convierte de forma segura Date, ISO string o null a formato YYYY-MM-DD para <input type="date">.
 * Evita errores de tipo cuando Next.js Server Actions devuelve instancias Date desde Prisma.
 */
export function toDateInputValue(
  value: Date | string | number | null | undefined,
  fallbackDate?: string
): string {
  const safeFallback = fallbackDate || new Date().toISOString().split("T")[0];
  if (value === null || value === undefined || value === "") {
    return safeFallback;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? safeFallback
      : value.toISOString().split("T")[0];
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return safeFallback;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    if (trimmed.includes("T")) {
      const prefix = trimmed.split("T")[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(prefix)) return prefix;
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime())
      ? safeFallback
      : parsed.toISOString().split("T")[0];
  }

  if (typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? safeFallback
      : parsed.toISOString().split("T")[0];
  }

  return safeFallback;
}

export function createDefaultProfileFormData(socioId: string): ProfileFormData {
  return {
    socioId,
    entrenadorId: "",
    asignacionId: "",
    fechaInicio: new Date().toISOString().split("T")[0],
    objetivoPrincipal: "HIPERTROFIA",
    objetivoSecundario: "",
    nivel: "INICIAL",
    tiempoEntrenando: "",
    experienciaPrevia: "",
    capacidadCardiovascular: "MEDIA",
    capacidadFuerza: "MEDIA",
    equipamientoDisponible: "GIMNASIO_COMPLETO",
    diasPorSemana: 3,
    diasPreferidos: ["LUNES", "MIERCOLES", "VIERNES"],
    duracionMinutos: 60,
    horarioPreferido: "TARDE",
    tipoEntrenamiento: "Fuerza / Hipertrofia",
    ejerciciosEvitados: "",
    lesionesReportadas: "",
    preferenciaAlimenticia: "OMNIVORO",
    alergiasDeclaradas: "",
    alimentosEvitados: "",
    numeroComidasDia: 3,
    consumoAguaLitros: 2.5,
    observaciones: "",
    motivoVersionado: "",
  };
}

export function buildProfileFormDataFromActiveProfile(
  activeProfile: any,
  socioId: string,
  assignment?: any,
  trainers?: any[],
  useTodayDateForVersion = false
): ProfileFormData {
  const defaults = createDefaultProfileFormData(socioId);
  if (!activeProfile) return defaults;

  return {
    ...defaults,
    socioId,
    entrenadorId:
      activeProfile.entrenadorId ||
      assignment?.entrenadorId ||
      trainers?.[0]?.id ||
      "",
    asignacionId: activeProfile.asignacionId || assignment?.id || "",
    fechaInicio: useTodayDateForVersion
      ? defaults.fechaInicio
      : toDateInputValue(activeProfile.fechaInicio, defaults.fechaInicio),
    objetivoPrincipal: activeProfile.objetivoPrincipal || defaults.objetivoPrincipal,
    objetivoSecundario: activeProfile.objetivoSecundario || "",
    nivel: normalizePerfilNivelAlias(activeProfile.nivel) || defaults.nivel,
    tiempoEntrenando: activeProfile.tiempoEntrenando || "",
    experienciaPrevia: activeProfile.experienciaPrevia || "",
    capacidadCardiovascular: activeProfile.capacidadCardiovascular || "MEDIA",
    capacidadFuerza: activeProfile.capacidadFuerza || "MEDIA",
    equipamientoDisponible:
      activeProfile.equipamientoDisponible || "GIMNASIO_COMPLETO",
    diasPorSemana:
      typeof activeProfile.diasPorSemana === "number"
        ? activeProfile.diasPorSemana
        : defaults.diasPorSemana,
    diasPreferidos: Array.isArray(activeProfile.diasPreferidos)
      ? [...activeProfile.diasPreferidos]
      : [],
    duracionMinutos:
      typeof activeProfile.duracionMinutos === "number"
        ? activeProfile.duracionMinutos
        : defaults.duracionMinutos,
    horarioPreferido: activeProfile.horarioPreferido || "TARDE",
    tipoEntrenamiento: activeProfile.tipoEntrenamiento || "",
    ejerciciosEvitados: activeProfile.ejerciciosEvitados || "",
    lesionesReportadas: activeProfile.lesionesReportadas || "",
    preferenciaAlimenticia: activeProfile.preferenciaAlimenticia || "OMNIVORO",
    alergiasDeclaradas: activeProfile.alergiasDeclaradas || "",
    alimentosEvitados: activeProfile.alimentosEvitados || "",
    numeroComidasDia:
      typeof activeProfile.numeroComidasDia === "number"
        ? activeProfile.numeroComidasDia
        : defaults.numeroComidasDia,
    consumoAguaLitros:
      typeof activeProfile.consumoAguaLitros === "number"
        ? activeProfile.consumoAguaLitros
        : defaults.consumoAguaLitros,
    observaciones: activeProfile.observaciones || "",
    motivoVersionado: activeProfile.motivoVersionado || "",
  };
}

export function validateProfileEditDraft(
  profileId: string,
  draft: ProfileFormData
): { valid: true } | { valid: false; error: string } {
  const diasNum = Number(draft.diasPorSemana);
  const duracionNum = Number(draft.duracionMinutos);
  const comidasNum =
    draft.numeroComidasDia !== undefined && draft.numeroComidasDia !== null
      ? Number(draft.numeroComidasDia)
      : null;
  const aguaNum =
    draft.consumoAguaLitros !== undefined && draft.consumoAguaLitros !== null
      ? Number(draft.consumoAguaLitros)
      : null;

  if (!Number.isInteger(diasNum) || diasNum < 1 || diasNum > 7) {
    return {
      valid: false,
      error: "Los días por semana deben ser un número entero entre 1 y 7.",
    };
  }
  if (!Number.isInteger(duracionNum) || duracionNum < 15 || duracionNum > 240) {
    return {
      valid: false,
      error: "La duración por sesión debe estar entre 15 y 240 minutos.",
    };
  }
  if (comidasNum !== null && (!Number.isInteger(comidasNum) || comidasNum < 1 || comidasNum > 10)) {
    return {
      valid: false,
      error: "Las comidas al día deben ser un número entero entre 1 y 10.",
    };
  }
  if (aguaNum !== null && (Number.isNaN(aguaNum) || aguaNum < 0 || aguaNum > 20)) {
    return {
      valid: false,
      error: "El consumo de agua debe estar entre 0 y 20 litros.",
    };
  }

  const parsed = updatePlanningProfileSchema.safeParse({
    id: profileId,
    objetivoPrincipal: draft.objetivoPrincipal,
    objetivoSecundario: draft.objetivoSecundario,
    nivel: draft.nivel,
    tiempoEntrenando: draft.tiempoEntrenando,
    experienciaPrevia: draft.experienciaPrevia,
    capacidadCardiovascular: draft.capacidadCardiovascular,
    capacidadFuerza: draft.capacidadFuerza,
    equipamientoDisponible: draft.equipamientoDisponible,
    diasPorSemana: diasNum,
    diasPreferidos: draft.diasPreferidos,
    duracionMinutos: duracionNum,
    horarioPreferido: draft.horarioPreferido,
    tipoEntrenamiento: draft.tipoEntrenamiento,
    ejerciciosEvitados: draft.ejerciciosEvitados,
    lesionesReportadas: draft.lesionesReportadas,
    preferenciaAlimenticia: draft.preferenciaAlimenticia,
    alergiasDeclaradas: draft.alergiasDeclaradas,
    alimentosEvitados: draft.alimentosEvitados,
    numeroComidasDia: comidasNum,
    consumoAguaLitros: aguaNum,
    observaciones: draft.observaciones,
  });

  if (!parsed.success) {
    return {
      valid: false,
      error: parsed.error.issues[0]?.message || "Revisa los campos de la evaluación.",
    };
  }

  return { valid: true };
}

export interface EvaluacionModalState {
  open: boolean;
  mode: EvaluacionModalMode;
  activeProfile: any | null;
  formDraft: ProfileFormData | null;
  validationError: string | null;
  isSaving: boolean;
}

export function createClosedEvaluacionModalState(
  activeProfile: any | null = null
): EvaluacionModalState {
  return {
    open: false,
    mode: "view",
    activeProfile,
    formDraft: null,
    validationError: null,
    isSaving: false,
  };
}

export function openEvaluacionModalView(
  activeProfile: any | null
): EvaluacionModalState {
  return {
    open: true,
    mode: "view",
    activeProfile,
    formDraft: null,
    validationError: null,
    isSaving: false,
  };
}

export function enterEvaluacionEditMode(
  state: EvaluacionModalState,
  socioId: string,
  assignment?: any,
  trainers?: any[]
): EvaluacionModalState {
  if (!state.activeProfile) return state;
  return {
    ...state,
    open: true,
    mode: "edit",
    formDraft: buildProfileFormDataFromActiveProfile(
      state.activeProfile,
      socioId,
      assignment,
      trainers,
      false
    ),
    validationError: null,
    isSaving: false,
  };
}

export function cancelEvaluacionEditMode(
  state: EvaluacionModalState
): EvaluacionModalState {
  return {
    ...state,
    open: true,
    mode: "view",
    formDraft: null,
    validationError: null,
    isSaving: false,
  };
}

export function failEvaluacionEditValidation(
  state: EvaluacionModalState,
  errorMessage: string
): EvaluacionModalState {
  return {
    ...state,
    open: true,
    mode: "edit",
    validationError: errorMessage,
    isSaving: false,
  };
}

export function completeEvaluacionEditSave(
  state: EvaluacionModalState,
  updatedProfile: any
): EvaluacionModalState {
  return {
    ...state,
    open: true,
    mode: "view",
    activeProfile: updatedProfile,
    formDraft: null,
    validationError: null,
    isSaving: false,
  };
}

export function closeEvaluacionModalState(
  state: EvaluacionModalState
): EvaluacionModalState {
  return {
    ...state,
    open: false,
    mode: "view",
    formDraft: null,
    validationError: null,
    isSaving: false,
  };
}

