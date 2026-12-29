/**
 * Definición oficial centralizada de la metodología de entrenamiento de tres niveles de Mr. Gym.
 *
 * Niveles oficiales (basados en meses reales y consistentes de entrenamiento, nunca en antigüedad de membresía):
 * - INICIAL:    0 a < 12 meses (0 a 11 meses completos) — Adaptación y desarrollo de capacidades físicas
 * - INTERMEDIO: 12 a < 24 meses (12 a 23 meses completos) — Desarrollo de fuerza e hipertrofia
 * - AVANZADO:   24 meses o más — Especialización y desarrollo muscular
 */

export const NIVELES_OFICIALES_TRES = [
  "INICIAL",
  "INTERMEDIO",
  "AVANZADO",
] as const;

export type NivelOficialTipo = (typeof NIVELES_OFICIALES_TRES)[number];

/**
 * Incluye alias histórico PRINCIPIANTE únicamente para compatibilidad de lectura de perfiles y catálogo Ejercicio existentes.
 */
export const NIVELES_PERFIL_ADMITIDOS = [
  "INICIAL",
  "PRINCIPIANTE",
  "INTERMEDIO",
  "AVANZADO",
] as const;

export type NivelPerfilAdmitido = (typeof NIVELES_PERFIL_ADMITIDOS)[number];

export const TRIMESTRES_VALIDOS = [1, 2, 3, 4] as const;
export type TrimestreOficial = (typeof TRIMESTRES_VALIDOS)[number];

export const BLOQUES_ESPECIALIZACION_AVANZADO = [
  "DESARROLLO",
  "INTENSIFICACION",
  "ESPECIALIZACION",
  "CONSOLIDACION",
] as const;

export type BloqueEspecializacionAvanzado =
  (typeof BLOQUES_ESPECIALIZACION_AVANZADO)[number];

export const SISTEMAS_ENTRENAMIENTO = [
  "PIRAMIDAL_ASCENDENTE",
  "PIRAMIDAL_DESCENDENTE",
  "ANTAGONISTA",
  "GVT_10X10",
  "SUPERSERIE",
  "SERIE_COMPUESTA",
  "SERIE_GIGANTE",
] as const;

export type SistemaEntrenamientoTipo = (typeof SISTEMAS_ENTRENAMIENTO)[number];

export const ROLES_EJERCICIO_GRUPO = [
  "PIRAMIDE",
  "AGONISTA",
  "ANTAGONISTA",
  "PRINCIPAL_GVT",
  "COMPLEMENTARIO",
  "SUPERSERIE",
  "COMPUESTA",
  "GIGANTE",
] as const;

export type RolEjercicioGrupo = (typeof ROLES_EJERCICIO_GRUPO)[number];

export interface TrimestreDefinition {
  trimestre: TrimestreOficial;
  titulo: string;
  objetivos: string[];
  aplicacion: string[];
  resultadoEsperado: string;
  sistemasPrincipales: SistemaEntrenamientoTipo[];
  notaImportante?: string;
}

export interface BloqueAvanzadoDefinition {
  bloque: BloqueEspecializacionAvanzado;
  codigoOrden: "A" | "B" | "C" | "D";
  titulo: string;
  descripcion: string;
  sistemasPrincipales: SistemaEntrenamientoTipo[];
}

export interface NivelMetodologiaDefinition {
  tipo: NivelOficialTipo;
  numeroNivel: 1 | 2 | 3;
  nombreOficial: string;
  rangoMesesTexto: string;
  minMeses: number;
  maxMesesExclusive: number | null;
  sistemasPermitidos: readonly SistemaEntrenamientoTipo[];
  sistemasConservadoresRespaldo: readonly SistemaEntrenamientoTipo[];
  descripcionOrganizacion: string;
}

export const THREE_LEVEL_DEFINITIONS: Record<
  NivelOficialTipo,
  NivelMetodologiaDefinition
> = {
  INICIAL: {
    tipo: "INICIAL",
    numeroNivel: 1,
    nombreOficial: "INICIAL — Adaptación y desarrollo de capacidades físicas",
    rangoMesesTexto: "Desde 0 hasta menos de 12 meses",
    minMeses: 0,
    maxMesesExclusive: 12,
    sistemasPermitidos: ["PIRAMIDAL_ASCENDENTE", "PIRAMIDAL_DESCENDENTE"],
    sistemasConservadoresRespaldo: [
      "PIRAMIDAL_ASCENDENTE",
      "PIRAMIDAL_DESCENDENTE",
    ],
    descripcionOrganizacion:
      "Cuatro trimestres progresivos centrados en adaptación anatómica, aprendizaje técnico, resistencia y coordinación mediante pirámides ascendentes y descendentes.",
  },
  INTERMEDIO: {
    tipo: "INTERMEDIO",
    numeroNivel: 2,
    nombreOficial: "INTERMEDIO — Desarrollo de fuerza e hipertrofia",
    rangoMesesTexto: "Desde 12 hasta menos de 24 meses",
    minMeses: 12,
    maxMesesExclusive: 24,
    sistemasPermitidos: ["ANTAGONISTA", "GVT_10X10"],
    sistemasConservadoresRespaldo: [
      "ANTAGONISTA",
      "PIRAMIDAL_ASCENDENTE",
      "PIRAMIDAL_DESCENDENTE",
    ],
    descripcionOrganizacion:
      "Cuatro trimestres estructurados mediante sistema antagonista predominante y aplicación selectiva del sistema alemán (GVT 10x10) en grupos prioritarios.",
  },
  AVANZADO: {
    tipo: "AVANZADO",
    numeroNivel: 3,
    nombreOficial: "AVANZADO — Especialización y desarrollo muscular",
    rangoMesesTexto: "24 meses o más",
    minMeses: 24,
    maxMesesExclusive: null,
    sistemasPermitidos: ["SUPERSERIE", "SERIE_COMPUESTA", "SERIE_GIGANTE"],
    sistemasConservadoresRespaldo: [
      "SUPERSERIE",
      "ANTAGONISTA",
      "PIRAMIDAL_ASCENDENTE",
      "PIRAMIDAL_DESCENDENTE",
    ],
    descripcionOrganizacion:
      "Organización flexible por bloques adaptables (Desarrollo, Intensificación, Especialización, Consolidación) con aplicación planificada de superseries, series compuestas y series gigantes.",
  },
};

export const INICIAL_TRIMESTRES: Record<TrimestreOficial, TrimestreDefinition> = {
  1: {
    trimestre: 1,
    titulo: "Primer trimestre: familiarización, adaptación, acondicionamiento y técnica",
    objetivos: [
      "Familiarización con el gimnasio y los equipos",
      "Adaptación anatómica y muscular",
      "Acondicionamiento físico general",
      "Aprendizaje de la técnica de ejecución",
      "Coordinación de movimientos básicos",
      "Desarrollo de tolerancia inicial al esfuerzo",
    ],
    aplicacion: [
      "Cargas conservadoras",
      "Movimientos controlados",
      "Pirámides ascendentes y descendentes sencillas",
      "Prioridad en la ejecución correcta",
      "Volumen moderado y recuperación suficiente",
    ],
    resultadoEsperado:
      "El socio conoce los ejercicios básicos y puede ejecutarlos de manera consistente y segura.",
    sistemasPrincipales: ["PIRAMIDAL_ASCENDENTE", "PIRAMIDAL_DESCENDENTE"],
  },
  2: {
    trimestre: 2,
    titulo: "Segundo trimestre: desarrollo de capacidades físicas",
    objetivos: [
      "Coordinación general y específica",
      "Mejora de la fuerza básica",
      "Perfeccionamiento técnico",
      "Control corporal",
      "Incremento gradual de la tolerancia al entrenamiento",
    ],
    aplicacion: [
      "Pirámides ascendentes para progresar gradualmente en carga",
      "Pirámides descendentes para continuar el trabajo con cargas ajustadas",
      "Progresión controlada de repeticiones y volumen",
      "Conservación de la técnica en todas las series",
    ],
    resultadoEsperado:
      "El socio domina los movimientos fundamentales y tolera una planificación más estructurada.",
    sistemasPrincipales: ["PIRAMIDAL_ASCENDENTE", "PIRAMIDAL_DESCENDENTE"],
  },
  3: {
    trimestre: 3,
    titulo: "Tercer trimestre: resistencia, ritmo y fuerza",
    objetivos: [
      "Resistencia muscular",
      "Ritmo de ejecución",
      "Desarrollo de fuerza general",
      "Coordinación bajo fatiga controlada",
      "Consolidación de patrones técnicos",
    ],
    aplicacion: [
      "Alternancia planificada de pirámides ascendentes y descendentes",
      "Control del volumen",
      "Descansos adecuados",
      "Evitar que la fatiga deteriore la técnica",
    ],
    resultadoEsperado:
      "El socio mantiene la calidad del movimiento durante toda la sesión.",
    sistemasPrincipales: ["PIRAMIDAL_ASCENDENTE", "PIRAMIDAL_DESCENDENTE"],
  },
  4: {
    trimestre: 4,
    titulo: "Cuarto trimestre: integración de capacidades físicas",
    objetivos: [
      "Fuerza",
      "Coordinación",
      "Equilibrio",
      "Flexibilidad",
      "Resistencia",
      "Técnica",
      "Velocidad de ejecución",
    ],
    aplicacion: [
      "Integración de ejercicios y patrones motores",
      "Pirámides ascendentes y descendentes ajustadas al objetivo",
      "Mayor variedad de movimientos sin perder control técnico",
      "Evaluación de fuerza, coordinación, resistencia y recuperación",
    ],
    resultadoEsperado:
      "Una condición física más completa y una evaluación profesional que determine si el socio está preparado para el nivel intermedio.",
    sistemasPrincipales: ["PIRAMIDAL_ASCENDENTE", "PIRAMIDAL_DESCENDENTE"],
  },
};

export const INTERMEDIO_TRIMESTRES: Record<
  TrimestreOficial,
  TrimestreDefinition
> = {
  1: {
    trimestre: 1,
    titulo: "Primer trimestre: consolidación de fuerza e hipertrofia",
    objetivos: [
      "Consolidar la fuerza muscular",
      "Aumentar progresivamente el volumen",
      "Mejorar capacidad de recuperación",
      "Introducir combinaciones antagonistas",
      "Mejorar equilibrio muscular",
    ],
    aplicacion: [
      "Sistema antagonista como metodología principal (pecho/espalda, bíceps/tríceps, cuádriceps/isquiotibiales)",
    ],
    resultadoEsperado:
      "El socio domina las combinaciones de ejercicios y mantiene la técnica durante las sesiones.",
    sistemasPrincipales: ["ANTAGONISTA"],
  },
  2: {
    trimestre: 2,
    titulo: "Segundo trimestre: hipertrofia y sobrecarga progresiva",
    objetivos: [
      "Incrementar el desarrollo muscular",
      "Mejorar fuerza en ejercicios fundamentales",
      "Organizar volumen semanal",
      "Mejorar tolerancia al trabajo por grupo muscular",
    ],
    aplicacion: [
      "Sistema antagonista",
      "Progresión de cargas, repeticiones y volumen",
      "Control de fatiga y recuperación",
    ],
    resultadoEsperado:
      "Mayor desarrollo muscular y mejor respuesta al entrenamiento estructurado.",
    sistemasPrincipales: ["ANTAGONISTA"],
  },
  3: {
    trimestre: 3,
    titulo: "Tercer trimestre: especialización de volumen",
    objetivos: [
      "Introducir el sistema alemán (GVT 10x10) de manera selectiva",
      "Incrementar tolerancia al volumen",
      "Trabajar grupos musculares prioritarios",
      "Mejorar capacidad de recuperación",
    ],
    aplicacion: [
      "German Volume Training (10x10) aplicado exclusivamente a ejercicios seleccionados",
      "Trabajo complementario con volumen separado",
      "Control de cargas, descansos y técnica",
    ],
    resultadoEsperado:
      "El socio demuestra capacidad para tolerar un estímulo de volumen elevado y recuperarse adecuadamente.",
    sistemasPrincipales: ["GVT_10X10", "ANTAGONISTA"],
    notaImportante:
      "No prescribir 10x10 para todos los ejercicios ni aplicar volumen excesivo simultáneo en varios grupos musculares; evitar GVT ante limitaciones físicas o baja tolerancia.",
  },
  4: {
    trimestre: 4,
    titulo: "Cuarto trimestre: consolidación y evaluación de progresión",
    objetivos: [
      "Consolidar fuerza e hipertrofia",
      "Identificar fortalezas y debilidades",
      "Evaluar recuperación y revisar técnica",
      "Determinar tolerancia al volumen",
      "Valorar si reúne condiciones para el nivel avanzado",
    ],
    aplicacion: [
      "Combinación individualizada de sistema antagonista y bloques selectivos de GVT",
      "Ajustes de volumen y esfuerzo según respuesta individual",
    ],
    resultadoEsperado:
      "Una evaluación profesional que determine si corresponde avanzar al nivel avanzado.",
    sistemasPrincipales: ["ANTAGONISTA", "GVT_10X10"],
  },
};

export const AVANZADO_BLOQUES: Record<
  BloqueEspecializacionAvanzado,
  BloqueAvanzadoDefinition
> = {
  DESARROLLO: {
    bloque: "DESARROLLO",
    codigoOrden: "A",
    titulo: "Desarrollo",
    descripcion:
      "Fuerza e hipertrofia mediante trabajo estructurado y superseries seleccionadas (con énfasis antagonista).",
    sistemasPrincipales: ["SUPERSERIE"],
  },
  INTENSIFICACION: {
    bloque: "INTENSIFICACION",
    codigoOrden: "B",
    titulo: "Intensificación",
    descripcion:
      "Mayor densidad y estímulo muscular mediante superseries seleccionadas manteniendo calidad técnica y recuperación.",
    sistemasPrincipales: ["SUPERSERIE"],
  },
  ESPECIALIZACION: {
    bloque: "ESPECIALIZACION",
    codigoOrden: "C",
    titulo: "Especialización",
    descripcion:
      "Series compuestas y series gigantes sobre grupos musculares prioritarios de manera selectiva y planificada.",
    sistemasPrincipales: ["SERIE_COMPUESTA", "SERIE_GIGANTE"],
  },
  CONSOLIDACION: {
    bloque: "CONSOLIDACION",
    codigoOrden: "D",
    titulo: "Consolidación",
    descripcion:
      "Ajuste individualizado de volumen, recuperación y evaluación de rendimiento sin fatiga excesiva.",
    sistemasPrincipales: ["SUPERSERIE", "SERIE_COMPUESTA"],
  },
};

export const TRAINING_SYSTEM_LABELS: Record<
  SistemaEntrenamientoTipo,
  string
> = {
  PIRAMIDAL_ASCENDENTE: "Pirámide Ascendente",
  PIRAMIDAL_DESCENDENTE: "Pirámide Descendente",
  ANTAGONISTA: "Sistema Antagonista",
  GVT_10X10: "Sistema Alemán (GVT 10x10)",
  SUPERSERIE: "Superserie",
  SERIE_COMPUESTA: "Serie Compuesta",
  SERIE_GIGANTE: "Serie Gigante",
};

export const BLOQUE_AVANZADO_LABELS: Record<
  BloqueEspecializacionAvanzado,
  string
> = {
  DESARROLLO: "Bloque Desarrollo",
  INTENSIFICACION: "Bloque Intensificación",
  ESPECIALIZACION: "Bloque Especialización",
  CONSOLIDACION: "Bloque Consolidación",
};

/** Normaliza alias históricos del campo `PerfilPlanificacion.nivel` ("PRINCIPIANTE" -> "INICIAL"). */
export function normalizePerfilNivelAlias(raw?: string | null): NivelOficialTipo | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  if (upper === "INICIAL" || upper === "PRINCIPIANTE") return "INICIAL";
  if (upper === "INTERMEDIO") return "INTERMEDIO";
  if (upper === "AVANZADO") return "AVANZADO";
  return null;
}

/** Convierte nivel semántico oficial a entero persistido en `PlanEntrenamiento.nivelActual` (1..3). */
export function levelTipoToNumero(tipo: NivelOficialTipo): 1 | 2 | 3 {
  if (tipo === "AVANZADO") return 3;
  if (tipo === "INTERMEDIO") return 2;
  return 1;
}

/** Convierte entero 1..3 de la nueva escala oficial a `INICIAL | INTERMEDIO | AVANZADO`. */
export function numeroToLevelTipo(num: unknown): NivelOficialTipo | null {
  if (num === 1) return "INICIAL";
  if (num === 2) return "INTERMEDIO";
  if (num === 3) return "AVANZADO";
  return null;
}

/** Clasifica un entero de meses reales y consistentes de entrenamiento en la escala oficial de 3 niveles. */
export function classifyExperienceMonths(meses: number): {
  nivelTipo: NivelOficialTipo;
  numeroNivel: 1 | 2 | 3;
  nombreOficial: string;
} {
  if (typeof meses !== "number" || !Number.isFinite(meses) || meses < 0) {
    throw new Error(`Meses de experiencia inválidos: ${meses}`);
  }
  const completos = Math.floor(meses);
  if (completos < 12) {
    return {
      nivelTipo: "INICIAL",
      numeroNivel: 1,
      nombreOficial: THREE_LEVEL_DEFINITIONS.INICIAL.nombreOficial,
    };
  }
  if (completos < 24) {
    return {
      nivelTipo: "INTERMEDIO",
      numeroNivel: 2,
      nombreOficial: THREE_LEVEL_DEFINITIONS.INTERMEDIO.nombreOficial,
    };
  }
  return {
    nivelTipo: "AVANZADO",
    numeroNivel: 3,
    nombreOficial: THREE_LEVEL_DEFINITIONS.AVANZADO.nombreOficial,
  };
}

/**
 * Parsea la porción de experiencia real declarada en `tiempoEntrenando`, devolviendo `null` cuando
 * el dato está ausente o es demasiado ambiguo (cruza límites 12 o 24 meses) para evitar inventar un nivel.
 */
export function parseMesesExperienciaFromText(
  tiempoEntrenando?: string | null
): number | null {
  if (!tiempoEntrenando) return null;

  // Separar metadatos estructurados añadidos después de · o | (ej. "14 meses · Trimestre 2 · Inactividad 6 meses")
  const primarySegment = tiempoEntrenando.split(/[·|]/)[0]?.trim() || "";
  if (!primarySegment) return null;

  const lower = primarySegment
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

  if (
    lower === "" ||
    lower.includes("no declarado") ||
    lower.includes("sin dato") ||
    lower.includes("desconocid") ||
    lower === "n/a" ||
    lower === "na" ||
    lower === "-" ||
    lower.includes("hace tiempo") ||
    lower === "poco"
  ) {
    return null;
  }

  // Casos explícitos de 0 meses / sin experiencia previa
  if (
    lower === "0" ||
    /^0\s*(mes|meses|ano|anos|m)?$/.test(lower) ||
    lower.includes("sin experiencia") ||
    lower.includes("primera vez") ||
    lower.includes("cero meses") ||
    lower === "ninguna" ||
    lower === "ninguno" ||
    lower === "nunca" ||
    lower.includes("recien inic")
  ) {
    return 0;
  }

  // Formato compuesto "X años y Y meses" o "X año y medio"
  const yearsAndMonths = lower.match(/(\d+(?:[.,]\d+)?)\s*anos?\s*(?:y\s*)?(\d+)\s*mes/);
  if (yearsAndMonths) {
    const yrs = parseFloat(yearsAndMonths[1].replace(",", "."));
    const mos = parseInt(yearsAndMonths[2], 10);
    if (Number.isFinite(yrs) && Number.isFinite(mos)) {
      return Math.max(0, Math.round(yrs * 12) + mos);
    }
  }

  const yearsAndHalf = lower.match(/(\d+)\s*anos?\s*y\s*medio/);
  if (yearsAndHalf) {
    const yrs = parseInt(yearsAndHalf[1], 10);
    return yrs * 12 + 6;
  }

  // Rango en meses "X a Y meses" o "X-Y meses": solo determinable si ambos extremos caen en el mismo nivel
  const monthRange = lower.match(/(\d+)\s*(?:a|-)\s*(\d+)\s*mes/);
  if (monthRange) {
    const minM = parseInt(monthRange[1], 10);
    const maxM = parseInt(monthRange[2], 10);
    const tierMin = classifyExperienceMonths(minM).nivelTipo;
    const tierMax = classifyExperienceMonths(maxM).nivelTipo;
    return tierMin === tierMax ? minM : null;
  }

  // Rango en años "X a Y años": solo determinable si ambos extremos caen en el mismo nivel (>= 24 meses)
  const yearRange = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:a|-)\s*(\d+(?:[.,]\d+)?)\s*anos?/);
  if (yearRange) {
    const minM = Math.round(parseFloat(yearRange[1].replace(",", ".")) * 12);
    const maxM = Math.round(parseFloat(yearRange[2].replace(",", ".")) * 12);
    const tierMin = classifyExperienceMonths(minM).nivelTipo;
    const tierMax = classifyExperienceMonths(maxM).nivelTipo;
    return tierMin === tierMax ? minM : null;
  }

  // Expresión simple "< N meses" o ">= N meses" o "N meses"
  const lessThanMonths = lower.match(/(?:menos de|<)\s*(\d+)\s*mes/);
  if (lessThanMonths) {
    const limit = parseInt(lessThanMonths[1], 10);
    if (limit <= 12 && limit > 0) return Math.max(0, limit - 1);
    return null;
  }

  const moreThanYears = lower.match(/(?:mas de|>)\s*(\d+(?:[.,]\d+)?)\s*anos?/);
  if (moreThanYears) {
    const yrs = parseFloat(moreThanYears[1].replace(",", "."));
    const m = Math.round(yrs * 12);
    return m >= 24 ? m : null;
  }

  const singleMonths = lower.match(/^~?\s*(\d+)\s*(?:mes|meses|m)\b/);
  if (singleMonths) {
    return parseInt(singleMonths[1], 10);
  }

  const singleYears = lower.match(/^~?\s*(\d+(?:[.,]\d+)?)\s*(?:ano|anos|a)\b/);
  if (singleYears) {
    const yrs = parseFloat(singleYears[1].replace(",", "."));
    if (Number.isFinite(yrs)) return Math.max(0, Math.round(yrs * 12));
  }

  const singleWeeksOrDays = lower.match(/^~?\s*(\d+)\s*(?:semana|semanas|dia|dias)\b/);
  if (singleWeeksOrDays) {
    const val = parseInt(singleWeeksOrDays[1], 10);
    return lower.includes("semana") ? Math.floor(val / 4.34) : 0;
  }

  // Número entero directo (ej. "8") asumido como meses solo si es texto numérico puro
  if (/^\d+$/.test(lower)) {
    return parseInt(lower, 10);
  }

  return null;
}

export const INACTIVITY_REVIEW_THRESHOLD_MONTHS = 3;

export interface ParsedProfileMethodologyMeta {
  mesesExperiencia: number | null;
  mesesInactividad: number | null;
  inactividadProlongada: boolean;
  trimestreExplicito: TrimestreOficial | null;
  bloqueExplicito: BloqueEspecializacionAvanzado | null;
  confirmacionEntrenadorNivel: boolean;
}

/**
 * Extrae metadatos estructurados (meses de experiencia, meses de inactividad reciente, trimestre o bloque
 * explícitos) desde los campos existentes de `PerfilPlanificacion`.
 */
export function parseProfileMethodologyMeta(perfil?: {
  mesesExperiencia?: number | null;
  mesesInactividad?: number | null;
  trimestreObjetivo?: number | null;
  bloqueEspecializacion?: string | null;
  confirmacionEntrenadorNivel?: boolean | null;
  tiempoEntrenando?: string | null;
  experienciaPrevia?: string | null;
  observaciones?: string | null;
} | null): ParsedProfileMethodologyMeta {
  if (!perfil) {
    return {
      mesesExperiencia: null,
      mesesInactividad: null,
      inactividadProlongada: false,
      trimestreExplicito: null,
      bloqueExplicito: null,
      confirmacionEntrenadorNivel: false,
    };
  }

  const mesesExperiencia =
    typeof perfil.mesesExperiencia === "number" &&
    Number.isFinite(perfil.mesesExperiencia) &&
    perfil.mesesExperiencia >= 0
      ? Math.floor(perfil.mesesExperiencia)
      : parseMesesExperienciaFromText(perfil.tiempoEntrenando);

  const combinedText = [
    perfil.tiempoEntrenando || "",
    perfil.experienciaPrevia || "",
    perfil.observaciones || "",
  ]
    .join(" · ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  let mesesInactividad: number | null =
    typeof perfil.mesesInactividad === "number" &&
    Number.isFinite(perfil.mesesInactividad) &&
    perfil.mesesInactividad >= 0
      ? Math.floor(perfil.mesesInactividad)
      : null;

  if (mesesInactividad === null) {
    const inactMonthsMatch = combinedText.match(
      /(?:inactividad(?:\s+reciente)?|inactivo|sin entrenar(?:\s+hace)?|pausa(?:\s+de)?|dejo de entrenar(?:\s+hace)?)\s*:?\s*(?:de\s*)?(\d+)\s*(?:mes|meses)/
    );
    const inactYearsMatch = combinedText.match(
      /(?:inactividad(?:\s+reciente)?|inactivo|sin entrenar(?:\s+hace)?|pausa(?:\s+de)?|dejo de entrenar(?:\s+hace)?)\s*:?\s*(?:de\s*)?(\d+(?:[.,]\d+)?)\s*(?:ano|anos)/
    );
    if (inactMonthsMatch) {
      mesesInactividad = parseInt(inactMonthsMatch[1], 10);
    } else if (inactYearsMatch) {
      mesesInactividad = Math.round(
        parseFloat(inactYearsMatch[1].replace(",", ".")) * 12
      );
    } else if (
      combinedText.includes("inactividad prolongada") ||
      combinedText.includes("inactivo prolongad") ||
      combinedText.includes("retomando tras pausa larga")
    ) {
      mesesInactividad = 6;
    }
  }

  let trimestreExplicito: TrimestreOficial | null = null;
  if (
    perfil.trimestreObjetivo === 1 ||
    perfil.trimestreObjetivo === 2 ||
    perfil.trimestreObjetivo === 3 ||
    perfil.trimestreObjetivo === 4
  ) {
    trimestreExplicito = perfil.trimestreObjetivo;
  } else {
    const triMatch = combinedText.match(/trimestre\s*:?\s*([1-4])\b/);
    if (triMatch) {
      trimestreExplicito = Number(triMatch[1]) as TrimestreOficial;
    }
  }

  let bloqueExplicito: BloqueEspecializacionAvanzado | null = null;
  if (
    perfil.bloqueEspecializacion &&
    (BLOQUES_ESPECIALIZACION_AVANZADO as readonly string[]).includes(
      perfil.bloqueEspecializacion.toUpperCase()
    )
  ) {
    bloqueExplicito =
      perfil.bloqueEspecializacion.toUpperCase() as BloqueEspecializacionAvanzado;
  } else {
    const bloqueMatch = combinedText.match(
      /bloque\s*:?\s*(desarrollo|intensificacion|especializacion|consolidacion)\b/
    );
    if (bloqueMatch) {
      bloqueExplicito =
        bloqueMatch[1].toUpperCase() as BloqueEspecializacionAvanzado;
    }
  }

  const confirmacionEntrenadorNivel =
    Boolean(perfil.confirmacionEntrenadorNivel) ||
    combinedText.includes("confirmacion entrenador") ||
    combinedText.includes("nivel confirmado");

  const inactividadProlongada =
    typeof mesesInactividad === "number" &&
    mesesInactividad >= INACTIVITY_REVIEW_THRESHOLD_MONTHS;

  return {
    mesesExperiencia,
    mesesInactividad,
    inactividadProlongada,
    trimestreExplicito,
    bloqueExplicito,
    confirmacionEntrenadorNivel,
  };
}

/**
 * Construye el texto limpio de `tiempoEntrenando` conservando legibilidad para el entrenador.
 */
export function formatExperienceDurationText(params: {
  mesesExperiencia: number | null;
  mesesInactividad?: number | null;
  trimestreObjetivo?: TrimestreOficial | null;
  bloqueEspecializacion?: BloqueEspecializacionAvanzado | null;
  nivel?: NivelOficialTipo | string | null;
  fallbackText?: string;
}): string {
  const parts: string[] = [];
  if (
    typeof params.mesesExperiencia === "number" &&
    Number.isFinite(params.mesesExperiencia) &&
    params.mesesExperiencia >= 0
  ) {
    const m = Math.floor(params.mesesExperiencia);
    parts.push(m === 1 ? "1 mes" : `${m} meses`);
  } else if (params.fallbackText && params.fallbackText.trim().length > 0) {
    parts.push(params.fallbackText.split(/[·|]/)[0].trim());
  }

  const nivelNorm = normalizePerfilNivelAlias(params.nivel);
  if (nivelNorm === "AVANZADO" && params.bloqueEspecializacion) {
    parts.push(`Bloque ${params.bloqueEspecializacion}`);
  } else if (
    (nivelNorm === "INICIAL" || nivelNorm === "INTERMEDIO") &&
    params.trimestreObjetivo
  ) {
    parts.push(`Trimestre ${params.trimestreObjetivo}`);
  }

  if (
    typeof params.mesesInactividad === "number" &&
    Number.isFinite(params.mesesInactividad) &&
    params.mesesInactividad > 0
  ) {
    parts.push(`Inactividad ${Math.floor(params.mesesInactividad)} meses`);
  }

  return parts.join(" · ").slice(0, 100);
}

/**
 * Resuelve de forma determinista y sin solapamientos el trimestre vigente en backend:
 * - INICIAL: 0–2 -> T1, 3–5 -> T2, 6–8 -> T3, 9–11 -> T4
 * - INTERMEDIO: 12–14 -> T1, 15–17 -> T2, 18–20 -> T3, 21–23 -> T4
 * - AVANZADO: null (no utiliza trimestres; utiliza bloqueEspecializacion)
 * Lanza error si no existen meses fiables dentro del rango del nivel (nunca inventa valores).
 */
export function resolveNivelTrimestre(
  mesesExperiencia: number | null | undefined,
  nivelTipo: NivelOficialTipo
): TrimestreOficial | null {
  if (nivelTipo === "AVANZADO") {
    return null;
  }

  if (
    mesesExperiencia === null ||
    mesesExperiencia === undefined ||
    typeof mesesExperiencia !== "number" ||
    !Number.isFinite(mesesExperiencia) ||
    mesesExperiencia < 0
  ) {
    throw new Error(
      `No existen meses reales de experiencia fiables para determinar el trimestre del nivel ${nivelTipo}. Solicite evaluación o confirmación explícita del entrenador.`
    );
  }

  const m = Math.floor(mesesExperiencia);

  if (nivelTipo === "INICIAL") {
    if (m <= 2) return 1;
    if (m <= 5) return 2;
    if (m <= 8) return 3;
    if (m <= 11) return 4;
    throw new Error(
      `Los meses de experiencia (${m}) exceden el rango de INICIAL (0–11 meses). Requiere confirmación profesional de nivel o trimestre.`
    );
  }

  // INTERMEDIO: 12–23 meses inclusive
  if (m < 12 || m > 23) {
    throw new Error(
      `Los meses de experiencia (${m}) están fuera del rango de INTERMEDIO (12–23 meses). Requiere confirmación profesional de nivel o trimestre.`
    );
  }
  if (m <= 14) return 1;
  if (m <= 17) return 2;
  if (m <= 20) return 3;
  return 4;
}

/**
 * Construye una justificación determinista de la etapa (trimestre o bloque) resuelta en backend.
 */
export function buildStageJustification(params: {
  nivelTipo: NivelOficialTipo;
  trimestre?: TrimestreOficial | null;
  bloqueEspecializacion?: BloqueEspecializacionAvanzado | null;
  mesesExperiencia?: number | null;
  origen?: "PLAN_VIGENTE_ACTUAL" | "EVALUACION_INICIAL";
  inactividadProlongada?: boolean;
  confirmacionEntrenadorNivel?: boolean;
}): string {
  const {
    nivelTipo,
    trimestre,
    bloqueEspecializacion,
    mesesExperiencia,
    origen,
    inactividadProlongada,
    confirmacionEntrenadorNivel,
  } = params;

  const baseExp =
    typeof mesesExperiencia === "number" && Number.isFinite(mesesExperiencia)
      ? `${Math.floor(mesesExperiencia)} meses reales de experiencia`
      : confirmacionEntrenadorNivel
      ? "confirmación técnica del entrenador"
      : origen === "PLAN_VIGENTE_ACTUAL"
      ? "plan vigente autorizado"
      : "evaluación del perfil";

  if (nivelTipo === "AVANZADO") {
    const bloqueKey = bloqueEspecializacion || "DESARROLLO";
    const bloqueDef = AVANZADO_BLOQUES[bloqueKey];
    const reactNote = inactividadProlongada
      ? " con ajuste conservador por inactividad reciente"
      : "";
    return `AVANZADO — Bloque ${bloqueDef.codigoOrden} (${bloqueDef.titulo}) asignado por ${baseExp}${reactNote}: ${bloqueDef.descripcion}`;
  }

  const q = trimestre || 1;
  const triDef =
    nivelTipo === "INICIAL"
      ? INICIAL_TRIMESTRES[q]
      : INTERMEDIO_TRIMESTRES[q];
  const motivo = inactividadProlongada
    ? `reactivación conservadora tras inactividad prolongada (${baseExp})`
    : baseExp;
  return `${nivelTipo} — ${triDef.titulo} (T${q}) asignado por ${motivo}. Resultado esperado: ${triDef.resultadoEsperado}`;
}

/** Helper de vista previa UI para mostrar trimestre sugerido dentro de formularios interactivos. */
export function deriveDefaultTrimestreForLevel(
  nivelTipo: NivelOficialTipo,
  mesesExperiencia?: number | null,
  inactividadProlongada = false
): TrimestreOficial | null {
  if (nivelTipo === "AVANZADO") return null;
  if (inactividadProlongada) return 1;
  try {
    return resolveNivelTrimestre(mesesExperiencia, nivelTipo);
  } catch {
    return 1;
  }
}

export interface MemberClassificationResult {
  determinable: boolean;
  nivelTipo: NivelOficialTipo | null;
  numeroNivel: 1 | 2 | 3 | null;
  mesesExperiencia: number | null;
  mesesInactividad: number | null;
  inactividadProlongada: boolean;
  trimestreSugerido: TrimestreOficial | null;
  bloqueSugerido: BloqueEspecializacionAvanzado | null;
  justificacionEtapa: string | null;
  requiereClasificacionEntrenador: boolean;
  requiereRevisionEntrenador: boolean;
  usarVarianteConservadora: boolean;
  motivoClasificacion: string;
  motivosRevision: string[];
}

/**
 * Clasifica la experiencia del socio bajo los límites oficiales de 3 niveles contrastando
 * capacidad física, lesiones e inactividad. Ignora intencionalmente antigüedad de membresía.
 */
export function classifyMemberFromProfile(perfil?: {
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
  // Ignorados intencionalmente para clasificación:
  socioCreatedAt?: Date | string | null;
  antiguedadMembresiaMeses?: number | null;
} | null): MemberClassificationResult {
  const meta = parseProfileMethodologyMeta(perfil);
  const declaredAlias = normalizePerfilNivelAlias(perfil?.nivel);
  const motivosRevision: string[] = [];

  if (meta.mesesExperiencia === null && !meta.confirmacionEntrenadorNivel) {
    return {
      determinable: false,
      nivelTipo: null,
      numeroNivel: null,
      mesesExperiencia: null,
      mesesInactividad: meta.mesesInactividad,
      inactividadProlongada: meta.inactividadProlongada,
      trimestreSugerido: meta.trimestreExplicito,
      bloqueSugerido: meta.bloqueExplicito,
      justificacionEtapa: null,
      requiereClasificacionEntrenador: true,
      requiereRevisionEntrenador: true,
      usarVarianteConservadora: true,
      motivoClasificacion:
        "No existe información suficiente sobre meses reales de entrenamiento. Solicite clasificación o confirmación del entrenador; no se deduce experiencia desde la antigüedad de membresía.",
      motivosRevision: [
        "Experiencia de entrenamiento ausente o ambigua: requiere clasificación o confirmación explícita del entrenador.",
      ],
    };
  }

  // Si el entrenador confirmó explícitamente el nivel sin meses exactos o con meses cronológicos:
  const chrono =
    meta.mesesExperiencia !== null
      ? classifyExperienceMonths(meta.mesesExperiencia)
      : declaredAlias
      ? {
          nivelTipo: declaredAlias,
          numeroNivel: levelTipoToNumero(declaredAlias),
          nombreOficial: THREE_LEVEL_DEFINITIONS[declaredAlias].nombreOficial,
        }
      : null;

  if (!chrono) {
    return {
      determinable: false,
      nivelTipo: null,
      numeroNivel: null,
      mesesExperiencia: null,
      mesesInactividad: meta.mesesInactividad,
      inactividadProlongada: meta.inactividadProlongada,
      trimestreSugerido: null,
      bloqueSugerido: null,
      justificacionEtapa: null,
      requiereClasificacionEntrenador: true,
      requiereRevisionEntrenador: true,
      usarVarianteConservadora: true,
      motivoClasificacion:
        "Nivel no determinado. Solicite clasificación o confirmación profesional del entrenador.",
      motivosRevision: [
        "Nivel de entrenamiento pendiente de clasificación del entrenador.",
      ],
    };
  }

  let effectiveNivelTipo = chrono.nivelTipo;

  if (declaredAlias && declaredAlias !== chrono.nivelTipo) {
    motivosRevision.push(
      `Discrepancia entre nivel evaluado (${declaredAlias}) y experiencia declarada (${meta.mesesExperiencia} meses -> ${chrono.nivelTipo}). Requiere validación profesional.`
    );
    // Si el entrenador seleccionó un nivel más conservador o confirmó ajuste clínico explícito:
    if (levelTipoToNumero(declaredAlias) < chrono.numeroNivel) {
      effectiveNivelTipo = declaredAlias;
    }
  }

  const capCardio = String(perfil?.capacidadCardiovascular || "").toUpperCase();
  const capFuerza = String(perfil?.capacidadFuerza || "").toUpperCase();
  const hasInjuries = Boolean(perfil?.lesionesReportadas?.trim());

  let usarVarianteConservadora = false;

  if (meta.inactividadProlongada) {
    motivosRevision.push(
      `Inactividad prolongada detectada (${meta.mesesInactividad} meses sin entrenar): evaluar tolerancia real y aplicar progresión conservadora antes de exigir alto volumen o densidad.`
    );
    usarVarianteConservadora = true;
  }

  if (
    (effectiveNivelTipo === "INTERMEDIO" || effectiveNivelTipo === "AVANZADO") &&
    (capCardio === "BAJA" || capFuerza === "BAJA")
  ) {
    motivosRevision.push(
      `Incompatibilidad entre experiencia cronológica (${effectiveNivelTipo}) y capacidad física actual (${capFuerza === "BAJA" ? "fuerza baja" : "capacidad cardiovascular baja"}): aplicar variante conservadora y revisión del entrenador.`
    );
    usarVarianteConservadora = true;
  }

  if (hasInjuries) {
    usarVarianteConservadora = true;
  }

  const effectiveNumero = levelTipoToNumero(effectiveNivelTipo);
  let trimestreSugerido: TrimestreOficial | null = null;
  if (effectiveNivelTipo !== "AVANZADO") {
    if (meta.trimestreExplicito) {
      trimestreSugerido = meta.trimestreExplicito;
    } else if (meta.inactividadProlongada) {
      trimestreSugerido = 1;
    } else if (
      meta.mesesExperiencia !== null &&
      effectiveNivelTipo === chrono.nivelTipo
    ) {
      trimestreSugerido = resolveNivelTrimestre(
        meta.mesesExperiencia,
        effectiveNivelTipo
      );
    } else {
      return {
        determinable: false,
        nivelTipo: null,
        numeroNivel: null,
        mesesExperiencia: meta.mesesExperiencia,
        mesesInactividad: meta.mesesInactividad,
        inactividadProlongada: meta.inactividadProlongada,
        trimestreSugerido: null,
        bloqueSugerido: null,
        justificacionEtapa: null,
        requiereClasificacionEntrenador: true,
        requiereRevisionEntrenador: true,
        usarVarianteConservadora: true,
        motivoClasificacion: `No existen meses reales de experiencia fiables en el rango de ${effectiveNivelTipo} ni trimestre confirmado (1 a 4). Solicite evaluación o confirmación del trimestre actual antes de generar.`,
        motivosRevision: [
          `Falta experiencia en meses fiables o confirmación de trimestre para ${effectiveNivelTipo}.`,
        ],
      };
    }
  }

  const bloqueSugerido =
    effectiveNivelTipo === "AVANZADO"
      ? meta.bloqueExplicito || "DESARROLLO"
      : null;

  const justificacionEtapa = buildStageJustification({
    nivelTipo: effectiveNivelTipo,
    trimestre: trimestreSugerido,
    bloqueEspecializacion: bloqueSugerido,
    mesesExperiencia: meta.mesesExperiencia,
    origen: "EVALUACION_INICIAL",
    inactividadProlongada: meta.inactividadProlongada,
    confirmacionEntrenadorNivel: meta.confirmacionEntrenadorNivel,
  });

  return {
    determinable: true,
    nivelTipo: effectiveNivelTipo,
    numeroNivel: effectiveNumero,
    mesesExperiencia: meta.mesesExperiencia,
    mesesInactividad: meta.mesesInactividad,
    inactividadProlongada: meta.inactividadProlongada,
    trimestreSugerido,
    bloqueSugerido,
    justificacionEtapa,
    requiereClasificacionEntrenador: false,
    requiereRevisionEntrenador: motivosRevision.length > 0 || hasInjuries,
    usarVarianteConservadora,
    motivoClasificacion:
      meta.mesesExperiencia !== null
        ? `${THREE_LEVEL_DEFINITIONS[effectiveNivelTipo].nombreOficial} (${meta.mesesExperiencia} meses de experiencia real).`
        : `${THREE_LEVEL_DEFINITIONS[effectiveNivelTipo].nombreOficial} (confirmado por entrenador).`,
    motivosRevision,
  };
}

export interface HistoricalPlanCompatibilityInfo {
  escala: "TRES_NIVELES" | "SEIS_NIVELES_HISTORICA";
  isOfficialThreeLevel: boolean;
  isHistoricalSixLevel: boolean;
  nivelActualNumero: number | null;
  nivelTipo: NivelOficialTipo | null;
  displayLabel: string;
  originalDenomination: string | null;
  requiresProfessionalReviewForNewScale: boolean;
  reviewNotice: string | null;
}

/**
 * Adaptador de compatibilidad no destructivo para planes/propuestas históricas (escala 1–6 o 6 niveles).
 * Conserva denominación y significado originales sin reinterpretar silenciosamente ni mutar registros.
 */
export function inspectHistoricalTrainingPlan(planOrInput?: {
  nivelActual?: number | null;
  versionSchema?: string | null;
  estado?: string | null;
  activo?: boolean;
  contenido?: any;
  rawOutput?: any;
} | null): HistoricalPlanCompatibilityInfo {
  if (!planOrInput) {
    return {
      escala: "SEIS_NIVELES_HISTORICA",
      isOfficialThreeLevel: false,
      isHistoricalSixLevel: false,
      nivelActualNumero: null,
      nivelTipo: null,
      displayLabel: "Sin nivel asignado",
      originalDenomination: null,
      requiresProfessionalReviewForNewScale: false,
      reviewNotice: null,
    };
  }

  const contenido =
    planOrInput.contenido ||
    planOrInput.rawOutput?.planEntrenamiento ||
    {};
  const meta = planOrInput.rawOutput?.metadataGeneracion || {};
  const niveles = Array.isArray(contenido?.niveles)
    ? contenido.niveles
    : Array.isArray(contenido?.nivelesProgresivos)
    ? contenido.nivelesProgresivos
    : [];
  const firstNivel = niveles[0] || null;
  const rawNivelActual =
    typeof planOrInput.nivelActual === "number"
      ? planOrInput.nivelActual
      : niveles.length > 1 && typeof meta?.nivelInicialRecomendado === "number"
      ? meta.nivelInicialRecomendado
      : typeof firstNivel?.numeroNivel === "number"
      ? firstNivel.numeroNivel
      : typeof meta?.nivelInicialRecomendado === "number"
      ? meta.nivelInicialRecomendado
      : null;

  const versionSchema = String(
    planOrInput.versionSchema || meta?.versionSchema || contenido?.versionSchema || ""
  ).trim();

  const firstNivelTipo = normalizePerfilNivelAlias(firstNivel?.nivelTipo);
  const metaNivelTipo = normalizePerfilNivelAlias(meta?.nivelTipoObjetivo || contenido?.nivelTipo);

  const isMultiLevelHistorical = niveles.length > 1;
  const hasExplicitNewScale =
    !isMultiLevelHistorical &&
    (Boolean(firstNivelTipo) ||
      Boolean(metaNivelTipo) ||
      versionSchema === "3.0");

  if (hasExplicitNewScale) {
    const resolvedTipo =
      (typeof rawNivelActual === "number" ? numeroToLevelTipo(rawNivelActual) : null) ||
      firstNivelTipo ||
      metaNivelTipo ||
      "INICIAL";
    const resolvedNum = levelTipoToNumero(resolvedTipo);
    const officialName = THREE_LEVEL_DEFINITIONS[resolvedTipo].nombreOficial;
    const origName =
      typeof firstNivel?.nombreNivel === "string" && firstNivel.nombreNivel.trim()
        ? firstNivel.nombreNivel.trim()
        : officialName;

    return {
      escala: "TRES_NIVELES",
      isOfficialThreeLevel: true,
      isHistoricalSixLevel: false,
      nivelActualNumero: resolvedNum,
      nivelTipo: resolvedTipo,
      displayLabel: resolvedTipo,
      originalDenomination: origName,
      requiresProfessionalReviewForNewScale: false,
      reviewNotice: null,
    };
  }

  // Escala histórica 1–6 (ya sea multi-nivel de 6 etapas o generación previa 1..6 sin nivelTipo)
  const matchingLevelObj =
    niveles.find((n: any) => Number(n?.numeroNivel) === rawNivelActual) ||
    firstNivel ||
    null;
  const origName =
    typeof matchingLevelObj?.nombreNivel === "string" &&
    matchingLevelObj.nombreNivel.trim()
      ? matchingLevelObj.nombreNivel.trim()
      : null;

  const numLabel = rawNivelActual ? `Nivel ${rawNivelActual}` : "Escala previa";
  return {
    escala: "SEIS_NIVELES_HISTORICA",
    isOfficialThreeLevel: false,
    isHistoricalSixLevel: true,
    nivelActualNumero: rawNivelActual,
    nivelTipo: null,
    displayLabel: `${numLabel} (Escala histórica 1–6)`,
    originalDenomination: origName,
    requiresProfessionalReviewForNewScale: true,
    reviewNotice:
      `Este plan utiliza la escala histórica 1–6 (${origName ? `${numLabel}: ${origName}` : numLabel}) y se conserva con su significado original. Requiere revisión profesional para asignar el nuevo nivel oficial (INICIAL, INTERMEDIO o AVANZADO) antes de una nueva generación.`,
  };
}

/** Determina patrón funcional aproximado para validar pares antagonistas y agrupaciones del mismo grupo muscular. */
export function inferFunctionalPattern(exercise: {
  grupoMuscular?: string | null;
  nombre?: string | null;
}): {
  macroGrupo: string;
  subPatron:
    | "EMPUJE_PECHO"
    | "TRACCION_ESPALDA"
    | "FLEXION_BICEPS"
    | "EXTENSION_TRICEPS"
    | "CUADRICEPS_RODILLA"
    | "ISQUIO_CADERA"
    | "HOMBROS"
    | "CORE_ANTERIOR"
    | "CORE_POSTERIOR"
    | "GENERAL";
} {
  const grupo = String(exercise.grupoMuscular || "").trim().toUpperCase();
  const norm = String(exercise.nombre || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (
    grupo === "PECHO" ||
    norm.includes("press banca") ||
    norm.includes("press de banca") ||
    norm.includes("press inclinado") ||
    norm.includes("apertura") ||
    norm.includes("cruce") ||
    norm.includes("flexion") ||
    norm.includes("push up") ||
    norm.includes("peck")
  ) {
    return { macroGrupo: "PECHO", subPatron: "EMPUJE_PECHO" };
  }

  if (
    grupo === "ESPALDA" ||
    norm.includes("remo") ||
    norm.includes("jalon") ||
    norm.includes("dominad") ||
    norm.includes("pulldown") ||
    norm.includes("pull over") ||
    norm.includes("pull-over") ||
    norm.includes("face pull")
  ) {
    return { macroGrupo: "ESPALDA", subPatron: "TRACCION_ESPALDA" };
  }

  if (
    norm.includes("tricep") ||
    norm.includes("frances") ||
    norm.includes("skull") ||
    norm.includes("pushdown") ||
    norm.includes("fondo") ||
    norm.includes("patada")
  ) {
    return { macroGrupo: "BRAZOS_TRICEPS", subPatron: "EXTENSION_TRICEPS" };
  }

  if (
    norm.includes("bicep") ||
    norm.includes("curl") && !norm.includes("femoral") && !norm.includes("leg curl") ||
    norm.includes("martillo") ||
    norm.includes("predicador")
  ) {
    return { macroGrupo: "BRAZOS_BICEPS", subPatron: "FLEXION_BICEPS" };
  }

  if (
    norm.includes("femoral") ||
    norm.includes("isquio") ||
    norm.includes("rumano") ||
    norm.includes("peso muerto") ||
    norm.includes("hip thrust") ||
    norm.includes("gluteo") ||
    norm.includes("leg curl")
  ) {
    return { macroGrupo: "PIERNAS_POSTERIOR", subPatron: "ISQUIO_CADERA" };
  }

  if (
    grupo === "PIERNAS" ||
    norm.includes("sentadilla") ||
    norm.includes("squat") ||
    norm.includes("prensa") ||
    norm.includes("leg press") ||
    norm.includes("extensiones de cuadriceps") ||
    norm.includes("leg extension") ||
    norm.includes("zancad") ||
    norm.includes("bulgara")
  ) {
    return { macroGrupo: "PIERNAS_ANTERIOR", subPatron: "CUADRICEPS_RODILLA" };
  }

  if (
    grupo === "HOMBROS" ||
    norm.includes("militar") ||
    norm.includes("elevacion") ||
    norm.includes("hombro") ||
    norm.includes("deltoide") ||
    norm.includes("pajaros")
  ) {
    return { macroGrupo: "HOMBROS", subPatron: "HOMBROS" };
  }

  if (
    grupo === "CORE" ||
    norm.includes("plancha") ||
    norm.includes("crunch") ||
    norm.includes("abdom") ||
    norm.includes("pallof")
  ) {
    return { macroGrupo: "CORE", subPatron: "CORE_ANTERIOR" };
  }

  return { macroGrupo: grupo || "GENERAL", subPatron: "GENERAL" };
}

/**
 * Valida si dos ejercicios conforman una pareja antagonista o de oposición biomecánica coherente.
 */
export function areExercisesCompatibleAntagonists(
  exA: { grupoMuscular?: string | null; nombre?: string | null },
  exB: { grupoMuscular?: string | null; nombre?: string | null }
): boolean {
  const pA = inferFunctionalPattern(exA);
  const pB = inferFunctionalPattern(exB);

  const validPairs: Array<[string, string]> = [
    ["EMPUJE_PECHO", "TRACCION_ESPALDA"],
    ["FLEXION_BICEPS", "EXTENSION_TRICEPS"],
    ["CUADRICEPS_RODILLA", "ISQUIO_CADERA"],
    ["CORE_ANTERIOR", "CORE_POSTERIOR"],
    ["HOMBROS", "TRACCION_ESPALDA"],
    ["EMPUJE_PECHO", "ISQUIO_CADERA"],
    ["TRACCION_ESPALDA", "CUADRICEPS_RODILLA"],
  ];

  const matchPair = validPairs.some(
    ([x, y]) =>
      (pA.subPatron === x && pB.subPatron === y) ||
      (pA.subPatron === y && pB.subPatron === x)
  );
  if (matchPair) return true;

  // Rechazar parejas que pertenecen exactamente al mismo subpatrón agonista (eso sería serie compuesta, no antagonista)
  if (pA.subPatron === pB.subPatron && pA.subPatron !== "GENERAL") {
    return false;
  }

  return pA.macroGrupo !== pB.macroGrupo;
}

/**
 * Valida si un grupo de ejercicios comparte grupo muscular o región anatómica relacionada
 * (requerido para `SERIE_COMPUESTA` y `SERIE_GIGANTE`).
 */
export function areExercisesSameMuscleOrRegion(
  exercises: Array<{ grupoMuscular?: string | null; nombre?: string | null }>
): boolean {
  if (!Array.isArray(exercises) || exercises.length < 2) return false;
  const groups = exercises.map((e) =>
    String(e.grupoMuscular || "").trim().toUpperCase()
  );
  const firstGroup = groups[0];
  if (firstGroup && groups.every((g) => g === firstGroup)) {
    return true;
  }

  const patterns = exercises.map((e) => inferFunctionalPattern(e).macroGrupo);
  if (patterns.every((p) => p === patterns[0])) return true;

  // Regiones anatómicas relacionadas permitidas: empuje torso (PECHO+HOMBROS+BRAZOS_TRICEPS), tracción torso (ESPALDA+BRAZOS_BICEPS)
  const upperPush = new Set(["PECHO", "HOMBROS", "BRAZOS_TRICEPS", "BRAZOS"]);
  const upperPull = new Set(["ESPALDA", "BRAZOS_BICEPS", "BRAZOS"]);
  const lowerBody = new Set(["PIERNAS", "PIERNAS_ANTERIOR", "PIERNAS_POSTERIOR"]);
  if (
    patterns.every((p) => upperPush.has(p)) ||
    patterns.every((p) => upperPull.has(p)) ||
    patterns.every((p) => lowerBody.has(p))
  ) {
    return true;
  }

  return false;
}

/** Detecta textos con pesos absolutos (kg/lb) o porcentajes de 1RM inventados cuando no proceden de datos reales. */
export function containsUnfoundedAbsoluteLoad(text?: string | null): boolean {
  if (!text) return false;
  return /\b\d+(?:[.,]\d+)?\s*(?:kg|kgs|kilos|lb|lbs|%|%\s*1rm|rm)\b/i.test(text);
}

export function extractMinRepValue(repsText: string): number | null {
  const m = String(repsText || "").match(/(\d+)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * Comprueba la coherencia estructural de una pirámide ascendente o descendente serie por serie.
 */
export function validatePyramidProgression(params: {
  sistema: "PIRAMIDAL_ASCENDENTE" | "PIRAMIDAL_DESCENDENTE";
  seriesProgresion?: Array<{
    numeroSerie: number;
    repeticiones: string;
    cargaRelativa: string;
    ordenCarga?: number | null;
    descansoSegundos: number;
    intensidadRpe?: number | null;
  }> | null;
}): { valid: boolean; error?: string } {
  const sets = params.seriesProgresion;
  if (!Array.isArray(sets) || sets.length < 3) {
    return {
      valid: false,
      error: `El método ${TRAINING_SYSTEM_LABELS[params.sistema]} requiere al menos 3 series estructuradas en seriesProgresion.`,
    };
  }

  for (let i = 0; i < sets.length; i++) {
    const s = sets[i];
    if (s.numeroSerie !== i + 1) {
      return {
        valid: false,
        error: `Numeración secuencial inválida en pirámide (esperado serie ${i + 1}, recibido ${s.numeroSerie}).`,
      };
    }
    if (containsUnfoundedAbsoluteLoad(s.cargaRelativa)) {
      return {
        valid: false,
        error: `No se deben inventar pesos absolutos o %1RM en la pirámide ("${s.cargaRelativa}"). Use carga relativa o indicación de progresión.`,
      };
    }
  }

  const withOrder = sets.filter((s) => typeof s.ordenCarga === "number");
  if (withOrder.length === sets.length) {
    if (params.sistema === "PIRAMIDAL_ASCENDENTE") {
      for (let i = 1; i < sets.length; i++) {
        if ((sets[i].ordenCarga as number) < (sets[i - 1].ordenCarga as number)) {
          return {
            valid: false,
            error: "Pirámide ascendente inválida: la carga relativa debe incrementarse progresivamente entre series.",
          };
        }
      }
      if ((sets[sets.length - 1].ordenCarga as number) <= (sets[0].ordenCarga as number)) {
        return {
          valid: false,
          error: "Pirámide ascendente inválida: la carga relativa final debe ser mayor que la inicial.",
        };
      }
      const rFirst = extractMinRepValue(sets[0].repeticiones);
      const rLast = extractMinRepValue(sets[sets.length - 1].repeticiones);
      if (rFirst !== null && rLast !== null && rLast > rFirst) {
        return {
          valid: false,
          error: `Pirámide ascendente incoherente: las repeticiones aumentaron (${rFirst} -> ${rLast}) en lugar de reducirse al subir carga.`,
        };
      }
    } else {
      // PIRAMIDAL_DESCENDENTE
      for (let i = 1; i < sets.length; i++) {
        if ((sets[i].ordenCarga as number) > (sets[i - 1].ordenCarga as number)) {
          return {
            valid: false,
            error: "Pirámide descendente inválida: la carga relativa debe reducirse progresivamente entre series.",
          };
        }
      }
      if ((sets[sets.length - 1].ordenCarga as number) >= (sets[0].ordenCarga as number)) {
        return {
          valid: false,
          error: "Pirámide descendente inválida: la carga relativa final debe ser menor que la inicial.",
        };
      }
      const rFirst = extractMinRepValue(sets[0].repeticiones);
      const rLast = extractMinRepValue(sets[sets.length - 1].repeticiones);
      if (rFirst !== null && rLast !== null && rLast < rFirst) {
        return {
          valid: false,
          error: `Pirámide descendente incoherente: las repeticiones disminuyeron (${rFirst} -> ${rLast}) en lugar de mantenerse o incrementarse al bajar carga.`,
        };
      }
    }
  }

  return { valid: true };
}
