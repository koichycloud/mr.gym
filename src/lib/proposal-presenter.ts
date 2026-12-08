/**
 * Presentador y reglas de autorización de propuestas y planes de entrenamiento/alimentación IA.
 * Centraliza la separación estricta entre la Vista del Socio y la Vista del Entrenador,
 * la normalización no destructiva de sesiones/ejercicios/recetas y las advertencias de seguridad.
 */

export type ProposalViewerRole = "socio" | "trainer";

export interface ViewerAuthContext {
  userRole?: string | null;
  permissions?: string[] | null;
  isAdmin?: boolean;
  isAuthorizedStaff?: boolean;
}

export interface SocioIdentityInfo {
  id?: string | null;
  nombres?: string | null;
  apellidos?: string | null;
  codigo?: string | null;
}

export interface NormalizedExercise {
  index: number;
  nombre: string;
  grupoMuscular: string;
  series: number | string;
  repeticiones: string;
  descansoSegundos: number | null;
  tempo: string | null;
  rpe: string | number | null;
  instrucciones: string | null;
  observaciones: string | null;
  variante: string | null;
  ejercicioId: string | null;
}

export interface NormalizedSession {
  id: string;
  index: number;
  dia: string;
  nombre: string;
  enfoque: string;
  numeroEjercicios: number;
  duracionEstimadaMinutos: number | null;
  calentamiento: string | null;
  vueltaALaCalma: string | null;
  ejercicios: NormalizedExercise[];
}

export interface NormalizedTrainingLevel {
  numeroNivel: number;
  nombreNivel: string;
  objetivoEspecifico: string;
  duracionSugeridaSemanas: number | null;
  criteriosDeProgreso: string | null;
  criteriosDeRegresion: string | null;
  isRecommendedInitial: boolean;
  isAssignedCurrent: boolean;
  sesiones: NormalizedSession[];
}

export interface NormalizedRecipe {
  key: string;
  index: number;
  nombre: string;
  categoriaGrupo: string;
  momentoLabel: string;
  tiempoPreparacionMinutos: number | null;
  porcionTexto: string;
  macrosPorcion: {
    caloriasKcal?: number;
    proteinasG?: number;
    carbohidratosG?: number;
    grasasG?: number;
  } | null;
  ingredientesDetalle: Array<{
    nombre: string;
    cantidad?: number | string;
    unidad?: string;
  }>;
  ingredientes: string[];
  instrucciones: string[];
  opcionesSustitucion: string | null;
  beneficioClave: string | null;
}

export interface ProposalSafetySummary {
  requiresHumanReview: boolean;
  hasCriticalWarnings: boolean;
  banderasAdvertencia: string[];
  alergiasDetectadasYMitigadas: string[];
  lesionesDeclaradas: string | null;
  ejerciciosEvitados: string | null;
  alergiasDeclaradas: string | null;
  alimentosEvitados: string | null;
  nivelRiesgo: string | null;
  notasSeguridad: string | null;
}

export interface ProposalHeaderSummary {
  titulo: string;
  numeroLabel: string;
  socioNombre: string;
  socioCodigo: string | null;
  estado: string;
  estadoLabel: string;
  estadoBadgeClass: string;
  fechaLabel: string | null;
  objetivoPrincipal: string;
  frecuenciaSemanal: number | null;
  splitSugerido: string | null;
  nivelInicialRecomendado: number;
  justificacionNivelInicial: string | null;
  nivelAsignadoSocio: number;
  resumenEstrategia: string | null;
  totalNiveles: number;
  totalSesionesNivelPrincipal: number;
  totalRecetas: number;
  caloriasObjetivoKcal: number | null;
}

export interface ProposalNutritionPresentation {
  available: boolean;
  titulo: string;
  descripcionGeneral: string | null;
  objetivosDiarios: {
    caloriasObjetivoKcal?: number;
    proteinasObjetivoG?: number;
    carbohidratosObjetivoG?: number;
    grasasObjetivoG?: number;
    resumenEstrategiaNutricional?: string;
  } | null;
  lineamientosGenerales: string[];
  recomendacionHidratacion: string | null;
  recetas: NormalizedRecipe[];
  categories: Array<{ key: string; label: string; count: number }>;
}

export interface ProposalTrainingPresentation {
  available: boolean;
  titulo: string;
  descripcionGeneral: string | null;
  splitSugerido: string | null;
  frecuenciaSemanal: number | null;
  nivelInicialRecomendado: number;
  nivelAsignadoSocio: number;
  justificacionNivelInicial: string | null;
  totalNivelesPlanificados: number;
  nivelesVisibles: NormalizedTrainingLevel[];
  defaultOpenLevel: number | null;
  observacionesEntrenador: string | null;
}

export interface ProposalPresentation {
  viewerRole: ProposalViewerRole;
  isAuthorizedForSocio: boolean;
  socioPendingNotice: {
    title: string;
    message: string;
    estado: string;
  } | null;
  header: ProposalHeaderSummary;
  safety: ProposalSafetySummary;
  training: ProposalTrainingPresentation;
  nutrition: ProposalNutritionPresentation;
}

const OBJECTIVE_LABELS: Record<string, string> = {
  HIPERTROFIA: "Hipertrofia Muscular",
  PERDIDA_GRASA: "Pérdida de Grasa",
  RECOMPOSICION: "Recomposición Corporal",
  FUERZA: "Fuerza y Potencia",
  RESISTENCIA: "Resistencia Cardiovascular",
  ACONDICIONAMIENTO: "Acondicionamiento General",
  MANTENIMIENTO: "Salud y Mantenimiento",
  OTRO: "Objetivo Específico",
};

function cleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function clampLevel(val: unknown, fallback = 1): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(6, Math.round(num)));
}

/**
 * Determina si el usuario actual posee permisos reales para gestionar/revisar planificación IA.
 * Nunca asume permisos por lista vacía ni concede autorización a rol SOCIO.
 */
export function canManagePlanning(ctx: ViewerAuthContext): boolean {
  const roleUpper = String(ctx.userRole || "").toUpperCase();
  if (roleUpper === "SOCIO") {
    return false;
  }
  if (ctx.isAdmin === true || roleUpper === "ADMIN" || roleUpper === "SUPERADMIN") {
    return true;
  }
  const perms = Array.isArray(ctx.permissions) ? ctx.permissions : [];
  return (
    perms.includes("PLANES_PERSONALIZADOS_GESTIONAR") ||
    perms.includes("ADMIN") ||
    perms.includes("SUPERADMIN")
  );
}

/**
 * Determina de forma estricta qué experiencia corresponde mostrar:
 * - "socio": solo programa vigente y autorizado, nivel actual asignado, sin niveles futuros ni metáforas de juego.
 * - "trainer": personal autorizado con acceso a los 6 niveles previstos, nivelInicialRecomendado, criterios y seguridad completa.
 */
export function resolveProposalViewerRole(ctx: ViewerAuthContext): ProposalViewerRole {
  const roleUpper = String(ctx.userRole || "").toUpperCase();
  if (roleUpper === "SOCIO") {
    return "socio";
  }
  if (canManagePlanning(ctx)) {
    return "trainer";
  }
  if (ctx.isAuthorizedStaff === true && roleUpper !== "RECEPCION") {
    return "trainer";
  }
  if (ctx.isAuthorizedStaff === true && Array.isArray(ctx.permissions) && ctx.permissions.includes("PLANES_PERSONALIZADOS_GESTIONAR")) {
    return "trainer";
  }
  return "socio";
}

/**
 * Solo un programa aprobado/modificado (y activo cuando exista la bandera) puede considerarse
 * programa vigente y autorizado para el socio. GENERADO / EN_REVISION / RECHAZADO / ERROR nunca se exponen como activos.
 */
export function isProposalAuthorizedForSocio(generacion: any): boolean {
  if (!generacion) return false;
  const estado = String(generacion.estado || "").toUpperCase();
  if (generacion.activo === false) return false;
  return estado === "APROBADO" || estado === "MODIFICADO";
}

export function formatObjectiveLabel(raw: unknown): string {
  const cleaned = cleanString(raw);
  if (!cleaned) return "Planificación Personalizada";
  return OBJECTIVE_LABELS[cleaned.toUpperCase()] || cleaned;
}

export function resolveNivelInicialRecomendado(generacion: any): number {
  const output = generacion?.rawOutput || {};
  const meta = output.metadataGeneracion || {};
  const planEnt = output.planEntrenamiento || generacion?.contenido || {};

  if (meta.nivelInicialRecomendado != null) {
    return clampLevel(meta.nivelInicialRecomendado, 1);
  }
  if (planEnt.nivelInicialRecomendado != null) {
    return clampLevel(planEnt.nivelInicialRecomendado, 1);
  }
  if (generacion?.nivelActual != null) {
    return clampLevel(generacion.nivelActual, 1);
  }

  const perfilNivel = String(
    generacion?.inputSnapshot?.objetivos?.nivel ||
      generacion?.perfilPlanificacion?.nivel ||
      ""
  ).toUpperCase();

  if (perfilNivel === "AVANZADO") return 3;
  if (perfilNivel === "INTERMEDIO") return 2;
  return 1;
}

export function resolveAssignedLevelForSocio(generacion: any): number {
  if (generacion?.nivelActual != null) {
    return clampLevel(generacion.nivelActual, 1);
  }
  const output = generacion?.rawOutput || {};
  if (output?.planEntrenamiento?.nivelActual != null) {
    return clampLevel(output.planEntrenamiento.nivelActual, 1);
  }
  return resolveNivelInicialRecomendado(generacion);
}

export function getRecipeCategoryGroup(r: any): string {
  const raw = String(r?.momentoSugerido || r?.momentoDelDia || r?.momento || "")
    .trim()
    .toUpperCase();
  if (raw === "DESAYUNO") return "Desayuno";
  if (raw === "ALMUERZO") return "Almuerzo";
  if (raw === "CENA") return "Cena";
  if (raw.startsWith("SNACK") || raw.includes("MERIENDA") || raw.includes("COLACION")) {
    return "Snacks";
  }
  const orig = cleanString(r?.momentoSugerido || r?.momentoDelDia || r?.momento);
  return orig || "Otro";
}

export function getRecipeMomentLabel(r: any): string {
  const raw = String(r?.momentoSugerido || r?.momentoDelDia || r?.momento || "")
    .trim()
    .toUpperCase();
  switch (raw) {
    case "DESAYUNO":
      return "Desayuno";
    case "ALMUERZO":
      return "Almuerzo";
    case "CENA":
      return "Cena";
    case "SNACK_PRE":
      return "Snack Pre-Entreno";
    case "SNACK_POST":
      return "Snack Post-Entreno";
    case "SNACK_MEDIA_MANANA":
      return "Snack Media Mañana";
    case "SNACK_MEDIA_TARDE":
      return "Snack Media Tarde";
    default:
      return cleanString(r?.momentoSugerido || r?.momentoDelDia || r?.momento) || "Comida";
  }
}

export function normalizeExercises(rawList: any[]): NormalizedExercise[] {
  if (!Array.isArray(rawList)) return [];
  return rawList.map((ej, idx) => ({
    index: idx,
    nombre: cleanString(ej?.nombre || ej?.nombreEjercicio) || `Ejercicio ${idx + 1}`,
    grupoMuscular: cleanString(ej?.grupoMuscular) || "General",
    series: ej?.series ?? "-",
    repeticiones: cleanString(String(ej?.repeticiones ?? "")) || "-",
    descansoSegundos:
      typeof ej?.descansoSegundos === "number" && Number.isFinite(ej.descansoSegundos)
        ? ej.descansoSegundos
        : null,
    tempo: cleanString(ej?.tempo ? String(ej.tempo) : null),
    rpe: ej?.rpe !== undefined && ej?.rpe !== null && String(ej.rpe).trim() !== "" ? ej.rpe : null,
    instrucciones: cleanString(ej?.instrucciones),
    observaciones: cleanString(ej?.observaciones),
    variante: cleanString(ej?.variante),
    ejercicioId: cleanString(ej?.ejercicioId),
  }));
}

function deriveSessionFocus(sesion: any, ejercicios: NormalizedExercise[]): string {
  const explicit = cleanString(
    sesion?.enfoque || sesion?.grupoMuscularPrincipal || sesion?.grupoMuscular
  );
  if (explicit) return explicit;

  const groups: string[] = [];
  for (const ej of ejercicios) {
    if (ej.grupoMuscular && ej.grupoMuscular.toLowerCase() !== "general") {
      if (!groups.includes(ej.grupoMuscular)) groups.push(ej.grupoMuscular);
    }
    if (groups.length >= 3) break;
  }
  return groups.length > 0 ? groups.join(" · ") : "Trabajo general";
}

export function normalizeTrainingLevels(
  rawLevels: any[],
  recommendedInitialLevel: number,
  assignedCurrentLevel: number,
  fallbackDurationMinutes: number | null = null
): NormalizedTrainingLevel[] {
  if (!Array.isArray(rawLevels)) return [];

  const normalized = rawLevels.map((n, idx) => {
    const numeroNivel = clampLevel(n?.numeroNivel ?? n?.nivel ?? idx + 1, idx + 1);
    const rawSesiones = Array.isArray(n?.sesiones)
      ? n.sesiones
      : Array.isArray(n?.rutinas)
      ? n.rutinas
      : [];

    const sesiones: NormalizedSession[] = rawSesiones.map((s: any, sIdx: number) => {
      const ejercicios = normalizeExercises(s?.ejercicios || []);
      const rawDur = s?.duracionEstimadaMinutos ?? s?.duracionMinutos ?? fallbackDurationMinutes;
      const duracionEstimadaMinutos =
        typeof rawDur === "number" && Number.isFinite(rawDur) && rawDur > 0 ? rawDur : null;

      return {
        id: `nivel-${numeroNivel}-sesion-${sIdx}`,
        index: sIdx,
        dia: cleanString(s?.dia) || (s?.diaSemana ? `Día ${s.diaSemana}` : `Día ${sIdx + 1}`),
        nombre: cleanString(s?.nombre || s?.nombreRutina) || `Sesión ${sIdx + 1}`,
        enfoque: deriveSessionFocus(s, ejercicios),
        numeroEjercicios: ejercicios.length,
        duracionEstimadaMinutos,
        calentamiento: cleanString(s?.calentamiento),
        vueltaALaCalma: cleanString(s?.vueltaALaCalma),
        ejercicios,
      };
    });

    return {
      numeroNivel,
      nombreNivel: cleanString(n?.nombreNivel || n?.enfoqueNivel) || `Nivel ${numeroNivel}`,
      objetivoEspecifico:
        cleanString(n?.objetivoEspecifico || n?.enfoqueNivel) ||
        "Desarrollo técnico, control postural y adaptación progresiva.",
      duracionSugeridaSemanas:
        typeof n?.duracionSugeridaSemanas === "number" && Number.isFinite(n.duracionSugeridaSemanas)
          ? n.duracionSugeridaSemanas
          : null,
      criteriosDeProgreso: cleanString(n?.criteriosDeProgreso),
      criteriosDeRegresion: cleanString(n?.criteriosDeRegresion),
      isRecommendedInitial: numeroNivel === recommendedInitialLevel,
      isAssignedCurrent: numeroNivel === assignedCurrentLevel,
      sesiones,
    };
  });

  return normalized.sort((a, b) => a.numeroNivel - b.numeroNivel);
}

export function buildSafetySummary(generacion: any): ProposalSafetySummary {
  const output = generacion?.rawOutput || {};
  const evalSeg = output.evaluacionSeguridad || {};
  const snapshot = generacion?.inputSnapshot || {};
  const perfil = generacion?.perfilPlanificacion || {};

  const requiresHumanReview = Boolean(
    generacion?.requiresHumanReview ?? evalSeg?.requiresHumanReview
  );

  const rawFlags: unknown[] = [
    ...(Array.isArray(generacion?.banderasAdvertencia) ? generacion.banderasAdvertencia : []),
    ...(Array.isArray(evalSeg?.banderasAdvertencia) ? evalSeg.banderasAdvertencia : []),
  ];
  const banderasAdvertencia = Array.from(
    new Set(rawFlags.map((f) => cleanString(String(f || ""))).filter(Boolean) as string[])
  );

  const rawAlergiasMitigadas: unknown[] = Array.isArray(evalSeg?.alergiasDetectadasYMitigadas)
    ? evalSeg.alergiasDetectadasYMitigadas
    : [];
  const alergiasDetectadasYMitigadas = Array.from(
    new Set(
      rawAlergiasMitigadas
        .map((a) => cleanString(String(a || "")))
        .filter(Boolean) as string[]
    )
  );

  const lesionesDeclaradas =
    cleanString(snapshot?.entrenamiento?.lesionesDeclaradas) ||
    cleanString(snapshot?.entrenamiento?.lesionesReportadas) ||
    cleanString(perfil?.lesionesReportadas);

  const ejerciciosEvitados =
    cleanString(snapshot?.entrenamiento?.ejerciciosEvitados) ||
    cleanString(perfil?.ejerciciosEvitados);

  const alergiasDeclaradas =
    cleanString(snapshot?.alimentacion?.alergiasDeclaradas) ||
    cleanString(perfil?.alergiasDeclaradas);

  const alimentosEvitados =
    cleanString(snapshot?.alimentacion?.alimentosEvitados) ||
    cleanString(perfil?.alimentosEvitados);

  const nivelRiesgo = cleanString(evalSeg?.nivelRiesgo);
  const notasSeguridad = cleanString(evalSeg?.notasSeguridad || evalSeg?.resumen);

  const hasCriticalWarnings =
    requiresHumanReview ||
    banderasAdvertencia.length > 0 ||
    alergiasDetectadasYMitigadas.length > 0 ||
    Boolean(lesionesDeclaradas) ||
    Boolean(alergiasDeclaradas);

  return {
    requiresHumanReview,
    hasCriticalWarnings,
    banderasAdvertencia,
    alergiasDetectadasYMitigadas,
    lesionesDeclaradas,
    ejerciciosEvitados,
    alergiasDeclaradas,
    alimentosEvitados,
    nivelRiesgo,
    notasSeguridad,
  };
}

export function buildNutritionPresentation(planAlim: any): ProposalNutritionPresentation {
  if (!planAlim) {
    return {
      available: false,
      titulo: "Plan Alimentario",
      descripcionGeneral: null,
      objetivosDiarios: null,
      lineamientosGenerales: [],
      recomendacionHidratacion: null,
      recetas: [],
      categories: [{ key: "TODAS", label: "Todas", count: 0 }],
    };
  }

  const rawRecetas: any[] = Array.isArray(planAlim.recetas)
    ? planAlim.recetas
    : Array.isArray(planAlim.recetasSugeridas)
    ? planAlim.recetasSugeridas
    : [];

  const recetas: NormalizedRecipe[] = rawRecetas.map((r, idx) => {
    const instruccionesRaw = Array.isArray(r?.instrucciones)
      ? r.instrucciones.map((s: any) => String(s)).filter(Boolean)
      : cleanString(r?.instrucciones || r?.preparacion)
      ? [String(r.instrucciones || r.preparacion).trim()]
      : [];

    const ingredientesArr = Array.isArray(r?.ingredientes)
      ? r.ingredientes.map((s: any) => String(s)).filter(Boolean)
      : cleanString(r?.ingredientes)
      ? [String(r.ingredientes).trim()]
      : [];

    const ingredientesDetalle = Array.isArray(r?.ingredientesDetalle)
      ? r.ingredientesDetalle.map((ing: any) => ({
          nombre: cleanString(ing?.nombre) || "Ingrediente",
          cantidad: ing?.cantidad ?? "",
          unidad: cleanString(ing?.unidad) || "",
        }))
      : [];

    const macros =
      r?.macrosPorcion && typeof r.macrosPorcion === "object"
        ? {
            caloriasKcal:
              typeof r.macrosPorcion.caloriasKcal === "number"
                ? r.macrosPorcion.caloriasKcal
                : undefined,
            proteinasG:
              typeof r.macrosPorcion.proteinasG === "number"
                ? r.macrosPorcion.proteinasG
                : undefined,
            carbohidratosG:
              typeof r.macrosPorcion.carbohidratosG === "number"
                ? r.macrosPorcion.carbohidratosG
                : undefined,
            grasasG:
              typeof r.macrosPorcion.grasasG === "number" ? r.macrosPorcion.grasasG : undefined,
          }
        : null;

    return {
      key: String(r?.idReceta || r?.id || `receta-${idx}`),
      index: idx,
      nombre: cleanString(r?.nombre || r?.nombreReceta) || `Receta #${idx + 1}`,
      categoriaGrupo: getRecipeCategoryGroup(r),
      momentoLabel: getRecipeMomentLabel(r),
      tiempoPreparacionMinutos:
        typeof r?.tiempoPreparacionMinutos === "number" && r.tiempoPreparacionMinutos > 0
          ? r.tiempoPreparacionMinutos
          : null,
      porcionTexto:
        cleanString(r?.porcion?.descripcion) ||
        (r?.porciones ? `${r.porciones} porción${Number(r.porciones) > 1 ? "es" : ""}` : "1 porción"),
      macrosPorcion: macros,
      ingredientesDetalle,
      ingredientes: ingredientesArr,
      instrucciones: instruccionesRaw,
      opcionesSustitucion: cleanString(r?.opcionesSustitucion),
      beneficioClave: cleanString(r?.beneficioClave),
    };
  });

  const standardOrder = ["Desayuno", "Almuerzo", "Cena", "Snacks"];
  const groupCounts = new Map<string, number>();
  for (const r of recetas) {
    groupCounts.set(r.categoriaGrupo, (groupCounts.get(r.categoriaGrupo) || 0) + 1);
  }

  const categories: Array<{ key: string; label: string; count: number }> = [
    { key: "TODAS", label: "Todas", count: recetas.length },
  ];
  for (const g of standardOrder) {
    const count = groupCounts.get(g);
    if (count) categories.push({ key: g, label: g, count });
  }
  for (const [g, count] of groupCounts.entries()) {
    if (!standardOrder.includes(g)) {
      categories.push({ key: g, label: g, count });
    }
  }

  const rawLineamientos = Array.isArray(planAlim.lineamientosGenerales)
    ? planAlim.lineamientosGenerales.map((s: any) => String(s).trim()).filter(Boolean)
    : cleanString(planAlim.lineamientosGenerales)
    ? [String(planAlim.lineamientosGenerales).trim()]
    : [];

  return {
    available:
      Boolean(planAlim.objetivosNutricionalesDiarios) ||
      rawLineamientos.length > 0 ||
      Boolean(cleanString(planAlim.recomendacionHidratacion)) ||
      recetas.length > 0,
    titulo: cleanString(planAlim.titulo) || "Pautas Alimentarias",
    descripcionGeneral: cleanString(planAlim.descripcionGeneral),
    objetivosDiarios: planAlim.objetivosNutricionalesDiarios || null,
    lineamientosGenerales: rawLineamientos,
    recomendacionHidratacion: cleanString(planAlim.recomendacionHidratacion),
    recetas,
    categories,
  };
}

function getStatusMeta(estadoRaw: string) {
  const estado = String(estadoRaw || "GENERADO").toUpperCase();
  switch (estado) {
    case "APROBADO":
      return {
        estado,
        label: "Aprobado",
        badgeClass: "badge-success text-white",
      };
    case "MODIFICADO":
      return {
        estado,
        label: "Vigente (Ajustado)",
        badgeClass: "badge-info text-white",
      };
    case "EN_REVISION":
      return {
        estado,
        label: "En Revisión",
        badgeClass: "badge-warning",
      };
    case "RECHAZADO":
      return {
        estado,
        label: "Rechazado",
        badgeClass: "badge-error text-white",
      };
    case "ARCHIVADO":
      return {
        estado,
        label: "Archivado",
        badgeClass: "badge-neutral",
      };
    case "ERROR":
      return {
        estado,
        label: "Error",
        badgeClass: "badge-error text-white",
      };
    default:
      return {
        estado: "GENERADO",
        label: "Propuesta Generada",
        badgeClass: "badge-warning",
      };
  }
}

/**
 * Construye el modelo completo de presentación para el Visor Unificado (`ProposalViewerModal`),
 * aplicando estrictamente la vista correspondiente al rol verificado (`socio` vs `trainer`).
 */
export function buildProposalPresentation(params: {
  generacion: any;
  authContext: ViewerAuthContext;
  socioInfo?: SocioIdentityInfo | null;
}): ProposalPresentation {
  const { generacion, authContext, socioInfo } = params;
  const viewerRole = resolveProposalViewerRole(authContext);
  const authorizedForSocio = isProposalAuthorizedForSocio(generacion);

  const output = generacion?.rawOutput || {};
  const meta = output.metadataGeneracion || {};
  const planEnt = output.planEntrenamiento || {};
  const planAlim = output.planAlimentacion || {};
  const snapshot = generacion?.inputSnapshot || {};
  const perfil = generacion?.perfilPlanificacion || {};

  const socioData = socioInfo || perfil?.socio || snapshot?.socio || {};
  const socioNombre =
    cleanString(`${socioData?.nombres || ""} ${socioData?.apellidos || ""}`) ||
    cleanString(socioData?.codigo) ||
    "Socio";
  const socioCodigo = cleanString(socioData?.codigo);

  const statusMeta = getStatusMeta(generacion?.estado);
  const recommendedLevel = resolveNivelInicialRecomendado(generacion);
  const assignedSocioLevel = resolveAssignedLevelForSocio(generacion);

  const rawDuration =
    typeof snapshot?.objetivos?.duracionMinutos === "number"
      ? snapshot.objetivos.duracionMinutos
      : typeof perfil?.duracionMinutos === "number"
      ? perfil.duracionMinutos
      : null;

  const allNormalizedLevels = normalizeTrainingLevels(
    planEnt.niveles || planEnt.nivelesProgresivos || [],
    recommendedLevel,
    assignedSocioLevel,
    rawDuration
  );

  const safety = buildSafetySummary(generacion);
  const fullNutrition = buildNutritionPresentation(planAlim);

  const rawDate = generacion?.createdAt || generacion?.fechaInicio || null;
  let fechaLabel: string | null = null;
  if (rawDate) {
    try {
      const d = new Date(rawDate);
      if (!Number.isNaN(d.getTime())) {
        fechaLabel = d.toLocaleDateString("es-PE", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
      }
    } catch {
      fechaLabel = null;
    }
  }

  const objetivoRaw =
    snapshot?.objetivos?.objetivoPrincipal ||
    perfil?.objetivoPrincipal ||
    planEnt?.titulo ||
    null;

  const frecuenciaRaw =
    typeof planEnt?.frecuenciaSemanal === "number"
      ? planEnt.frecuenciaSemanal
      : typeof snapshot?.objetivos?.diasPorSemana === "number"
      ? snapshot.objetivos.diasPorSemana
      : typeof perfil?.diasPorSemana === "number"
      ? perfil.diasPorSemana
      : null;

  if (viewerRole === "socio" && !authorizedForSocio) {
    return {
      viewerRole: "socio",
      isAuthorizedForSocio: false,
      socioPendingNotice: {
        estado: statusMeta.estado,
        title:
          statusMeta.estado === "RECHAZADO" || statusMeta.estado === "ERROR" || statusMeta.estado === "ARCHIVADO"
            ? "Propuesta no vigente"
            : "Programa en revisión profesional",
        message:
          statusMeta.estado === "RECHAZADO" || statusMeta.estado === "ERROR" || statusMeta.estado === "ARCHIVADO"
            ? "Esta propuesta no se encuentra aprobada ni vigente como programa activo."
            : "Tu propuesta personalizada fue generada para evaluación y está pendiente de validación y aprobación por tu entrenador. Cuando sea autorizada, aparecerá aquí tu programa vigente.",
      },
      header: {
        titulo: cleanString(planEnt?.titulo) || "Planificación Personalizada",
        numeroLabel: generacion?.numeroGeneracion ? `Propuesta #${generacion.numeroGeneracion}` : "Propuesta",
        socioNombre,
        socioCodigo,
        estado: statusMeta.estado,
        estadoLabel: statusMeta.label,
        estadoBadgeClass: statusMeta.badgeClass,
        fechaLabel,
        objetivoPrincipal: formatObjectiveLabel(objetivoRaw),
        frecuenciaSemanal: frecuenciaRaw,
        splitSugerido: cleanString(planEnt?.splitSugerido),
        nivelInicialRecomendado: recommendedLevel,
        justificacionNivelInicial: null,
        nivelAsignadoSocio: assignedSocioLevel,
        resumenEstrategia: null,
        totalNiveles: 0,
        totalSesionesNivelPrincipal: 0,
        totalRecetas: 0,
        caloriasObjetivoKcal: null,
      },
      safety: {
        requiresHumanReview: false,
        hasCriticalWarnings: Boolean(safety.lesionesDeclaradas || safety.alergiasDeclaradas),
        banderasAdvertencia: [],
        alergiasDetectadasYMitigadas: [],
        lesionesDeclaradas: safety.lesionesDeclaradas,
        ejerciciosEvitados: safety.ejerciciosEvitados,
        alergiasDeclaradas: safety.alergiasDeclaradas,
        alimentosEvitados: safety.alimentosEvitados,
        nivelRiesgo: null,
        notasSeguridad: null,
      },
      training: {
        available: false,
        titulo: "Programa de Entrenamiento",
        descripcionGeneral: null,
        splitSugerido: null,
        frecuenciaSemanal: frecuenciaRaw,
        nivelInicialRecomendado: recommendedLevel,
        nivelAsignadoSocio: assignedSocioLevel,
        justificacionNivelInicial: null,
        totalNivelesPlanificados: 0,
        nivelesVisibles: [],
        defaultOpenLevel: null,
        observacionesEntrenador: null,
      },
      nutrition: {
        available: false,
        titulo: "Plan Alimentario",
        descripcionGeneral: null,
        objetivosDiarios: null,
        lineamientosGenerales: [],
        recomendacionHidratacion: null,
        recetas: [],
        categories: [{ key: "TODAS", label: "Todas", count: 0 }],
      },
    };
  }

  // En vista del socio con programa autorizado: conservar EXCLUSIVAMENTE su nivel asignado vigente.
  // Nunca mostrar niveles futuros ni criterios/mensajes orientados a desbloquear etapas.
  let nivelesVisibles: NormalizedTrainingLevel[];
  if (viewerRole === "socio") {
    const exactMatch = allNormalizedLevels.find((n) => n.numeroNivel === assignedSocioLevel);
    const singleLevel = exactMatch || allNormalizedLevels[0] || null;
    nivelesVisibles = singleLevel
      ? [
          {
            ...singleLevel,
            criteriosDeProgreso: null,
            criteriosDeRegresion: null,
          },
        ]
      : [];
  } else {
    nivelesVisibles = allNormalizedLevels;
  }

  const defaultOpenLevel =
    viewerRole === "socio"
      ? nivelesVisibles[0]?.numeroNivel ?? assignedSocioLevel
      : nivelesVisibles.some((n) => n.numeroNivel === recommendedLevel)
      ? recommendedLevel
      : nivelesVisibles[0]?.numeroNivel ?? null;

  const principalLevel =
    nivelesVisibles.find((n) => n.numeroNivel === defaultOpenLevel) || nivelesVisibles[0] || null;

  const totalSesionesNivelPrincipal = principalLevel?.sesiones.length || 0;

  return {
    viewerRole,
    isAuthorizedForSocio: authorizedForSocio,
    socioPendingNotice: null,
    header: {
      titulo:
        cleanString(planEnt?.titulo) ||
        (viewerRole === "socio" ? "Mi Programa Vigente" : "Propuesta de Planificación"),
      numeroLabel:
        viewerRole === "socio"
          ? generacion?.numeroGeneracion
            ? `Programa v${generacion.numeroGeneracion}`
            : "Programa Vigente"
          : generacion?.numeroGeneracion
          ? `Propuesta #${generacion.numeroGeneracion}`
          : "Propuesta",
      socioNombre,
      socioCodigo,
      estado: statusMeta.estado,
      estadoLabel:
        viewerRole === "socio" && authorizedForSocio ? "Vigente y Autorizado" : statusMeta.label,
      estadoBadgeClass: statusMeta.badgeClass,
      fechaLabel,
      objetivoPrincipal: formatObjectiveLabel(objetivoRaw),
      frecuenciaSemanal: frecuenciaRaw,
      splitSugerido: cleanString(planEnt?.splitSugerido),
      nivelInicialRecomendado: recommendedLevel,
      justificacionNivelInicial:
        viewerRole === "trainer" ? cleanString(meta?.justificacionNivelInicial) : null,
      nivelAsignadoSocio: assignedSocioLevel,
      resumenEstrategia: cleanString(meta?.resumenEstrategia || planEnt?.descripcionGeneral),
      totalNiveles: nivelesVisibles.length,
      totalSesionesNivelPrincipal,
      totalRecetas: fullNutrition.recetas.length,
      caloriasObjetivoKcal:
        typeof fullNutrition.objetivosDiarios?.caloriasObjetivoKcal === "number"
          ? fullNutrition.objetivosDiarios.caloriasObjetivoKcal
          : null,
    },
    safety,
    training: {
      available: nivelesVisibles.length > 0,
      titulo:
        cleanString(planEnt?.titulo) ||
        (viewerRole === "socio" ? "Mi Programa de Entrenamiento" : "Planificación de Entrenamiento"),
      descripcionGeneral: cleanString(planEnt?.descripcionGeneral),
      splitSugerido: cleanString(planEnt?.splitSugerido),
      frecuenciaSemanal: frecuenciaRaw,
      nivelInicialRecomendado: recommendedLevel,
      nivelAsignadoSocio: assignedSocioLevel,
      justificacionNivelInicial:
        viewerRole === "trainer" ? cleanString(meta?.justificacionNivelInicial) : null,
      totalNivelesPlanificados: nivelesVisibles.length,
      nivelesVisibles,
      defaultOpenLevel,
      observacionesEntrenador: cleanString(generacion?.observaciones || planEnt?.observaciones),
    },
    nutrition: fullNutrition,
  };
}

