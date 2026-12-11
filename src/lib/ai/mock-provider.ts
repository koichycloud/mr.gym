import { PlanningAIInput, PlanningAIOutput } from "../validations";
import { AIPlanningProvider, AIProviderResponse } from "./types";
import { calcularRangoEjerciciosPorDuracion } from "./volume-rules";
import {
  getActiveExerciseCatalog,
  normalizeExerciseName,
  CatalogExerciseItem,
} from "./catalog-helper";
import { resolveTargetMethodologyFromInput } from "./target-level";
import {
  AVANZADO_BLOQUES,
  BloqueEspecializacionAvanzado,
  INICIAL_TRIMESTRES,
  INTERMEDIO_TRIMESTRES,
  NivelOficialTipo,
  numeroToLevelTipo,
  SistemaEntrenamientoTipo,
  THREE_LEVEL_DEFINITIONS,
  TrimestreOficial,
} from "../training-methodology";

export type MockProviderBehavior =
  | "VALID"
  | "INVALID_JSON"
  | "LESS_THAN_6_LEVELS"
  | "MORE_THAN_6_LEVELS"
  | "MULTIPLE_LEVELS"
  | "WRONG_TARGET_LEVEL"
  | "LESS_THAN_20_RECIPES"
  | "DUPLICATE_RECIPES"
  | "SIMULATED_ERROR"
  | "SIMULATED_TIMEOUT";

const MOCK_EXERCISES = {
  pressBanca: {
    nombre: "Press de Banca Plano con Barra",
    grupoMuscular: "PECHO",
    series: 4,
    repeticiones: "8-10",
    descansoSegundos: 90,
    tempo: "3-0-1-0",
    rpe: 7.5,
    instrucciones: "Pies firmes en el suelo, retracción escapular y trayectoria controlada.",
  },
  pressInclinado: {
    nombre: "Press Inclinado con Mancuernas",
    grupoMuscular: "PECHO",
    series: 3,
    repeticiones: "10-12",
    descansoSegundos: 75,
    tempo: "2-0-1-0",
    rpe: 7.5,
    instrucciones: "Banco a 30 grados, control en la fase excéntrica.",
  },
  aperturasPecho: {
    nombre: "Aperturas con Mancuernas en Banco Plano",
    grupoMuscular: "PECHO",
    series: 3,
    repeticiones: "12-15",
    descansoSegundos: 60,
    tempo: "3-0-1-0",
    rpe: 7.5,
    instrucciones: "Codos semiflexionados con control del estiramiento pectoral.",
  },
  remoPolea: {
    nombre: "Remo Sentado en Polea Baja (Seated Cable Row)",
    grupoMuscular: "ESPALDA",
    series: 4,
    repeticiones: "10-12",
    descansoSegundos: 75,
    tempo: "2-0-1-1",
    rpe: 8,
    instrucciones: "Pecho erguido y retracción escapular controlada.",
  },
  jalonPecho: {
    nombre: "Jalón al Pecho en Polea (Lat Pulldown)",
    grupoMuscular: "ESPALDA",
    series: 4,
    repeticiones: "10-12",
    descansoSegundos: 75,
    tempo: "2-0-1-1",
    rpe: 7.5,
    instrucciones: "Tracción controlada hacia la parte superior del pecho.",
  },
  remoBarra: {
    nombre: "Remo con Barra Inclinado (Bent-Over Row)",
    grupoMuscular: "ESPALDA",
    series: 4,
    repeticiones: "8-10",
    descansoSegundos: 90,
    tempo: "2-0-1-0",
    rpe: 8,
    instrucciones: "Columna neutra, tracción firme hacia la cadera.",
  },
  pressMilitar: {
    nombre: "Press Militar Sentado con Mancuernas",
    grupoMuscular: "HOMBROS",
    series: 3,
    repeticiones: "10-12",
    descansoSegundos: 75,
    tempo: "2-0-1-0",
    rpe: 7.5,
    instrucciones: "Codos ligeramente adelantados en plano escapular.",
  },
  elevacionesLaterales: {
    nombre: "Elevaciones Laterales con Mancuernas",
    grupoMuscular: "HOMBROS",
    series: 3,
    repeticiones: "12-15",
    descansoSegundos: 60,
    tempo: "2-0-1-1",
    rpe: 7.5,
    instrucciones: "Elevación controlada sin balanceo de tronco.",
  },
  facePull: {
    nombre: "Face Pull en Polea Alta",
    grupoMuscular: "HOMBROS",
    series: 3,
    repeticiones: "15-20",
    descansoSegundos: 45,
    tempo: "2-0-1-1",
    rpe: 7.5,
    instrucciones: "Rotación externa controlada hacia la línea ocular.",
  },
  sentadillaTrasera: {
    nombre: "Sentadilla Trasera con Barra (Back Squat)",
    grupoMuscular: "PIERNAS",
    series: 4,
    repeticiones: "8-10",
    descansoSegundos: 120,
    tempo: "3-1-1-0",
    rpe: 8,
    instrucciones: "Columna neutra y control estable de rodillas y cadera.",
  },
  prensaPiernas: {
    nombre: "Prensa de Piernas Inclinada a 45° (Leg Press)",
    grupoMuscular: "PIERNAS",
    series: 4,
    repeticiones: "10-12",
    descansoSegundos: 90,
    tempo: "3-0-1-0",
    rpe: 8,
    instrucciones: "Descenso controlado sin despegar la zona lumbar.",
  },
  legExtension: {
    nombre: "Extensiones de Cuádriceps en Máquina (Leg Extension)",
    grupoMuscular: "PIERNAS",
    series: 3,
    repeticiones: "12-15",
    descansoSegundos: 60,
    tempo: "2-0-1-1",
    rpe: 7.5,
    instrucciones: "Pausa breve en extensión completa.",
  },
  pesoMuertoRumano: {
    nombre: "Peso Muerto Rumano con Barra (RDL)",
    grupoMuscular: "PIERNAS",
    series: 4,
    repeticiones: "10-12",
    descansoSegundos: 90,
    tempo: "3-0-1-0",
    rpe: 8,
    instrucciones: "Bisagra de cadera controlada manteniendo espalda neutra.",
  },
  legCurl: {
    nombre: "Curl Femoral Tumbado en Máquina (Lying Leg Curl)",
    grupoMuscular: "PIERNAS",
    series: 3,
    repeticiones: "12-15",
    descansoSegundos: 60,
    tempo: "2-0-1-1",
    rpe: 7.5,
    instrucciones: "Cadera estable sobre el banco durante todo el recorrido.",
  },
  curlBiceps: {
    nombre: "Curl de Bíceps con Barra de Pie",
    grupoMuscular: "BRAZOS",
    series: 3,
    repeticiones: "10-12",
    descansoSegundos: 60,
    tempo: "2-0-1-1",
    rpe: 7.5,
    instrucciones: "Codos estables pegados al torso.",
  },
  pushdownTriceps: {
    nombre: "Extensiones de Tríceps en Polea Alta con Cuerda (Pushdown)",
    grupoMuscular: "BRAZOS",
    series: 3,
    repeticiones: "12-15",
    descansoSegundos: 60,
    tempo: "2-0-1-1",
    rpe: 7.5,
    instrucciones: "Extensión completa de codo sin desplazar hombros.",
  },
  plancha: {
    nombre: "Plancha Abdominal Frontal Isométrica (Plank)",
    grupoMuscular: "CORE",
    series: 3,
    repeticiones: "45s",
    descansoSegundos: 45,
    tempo: "Isométrico",
    rpe: 7,
    instrucciones: "Alineación neutra de columna con activación abdominal.",
  },
  crunchPolea: {
    nombre: "Crunch en Polea Alta con Cuerda (Cable Crunch)",
    grupoMuscular: "CORE",
    series: 3,
    repeticiones: "15",
    descansoSegundos: 45,
    tempo: "2-0-1-1",
    rpe: 7.5,
    instrucciones: "Flexión torácica controlada manteniendo cadera fija.",
  },
  zancadas: {
    nombre: "Zancadas / Desplantes Caminando (Walking Lunges)",
    grupoMuscular: "PIERNAS",
    series: 3,
    repeticiones: "10/lado",
    descansoSegundos: 60,
    tempo: "2-0-1-0",
    rpe: 7.5,
    instrucciones: "Estabilidad de tronco y rodilla alineada.",
  },
  hipThrust: {
    nombre: "Hip Thrust con Barra en Banco",
    grupoMuscular: "PIERNAS",
    series: 3,
    repeticiones: "10-12",
    descansoSegundos: 90,
    tempo: "2-0-1-1",
    rpe: 8,
    instrucciones: "Empuje de cadera controlado sin hiperextensión lumbar.",
  },
};

export class MockAIPlanningProvider implements AIPlanningProvider {
  public name = "MockAIPlanningProvider";
  private behavior: MockProviderBehavior = "VALID";
  private delayMs = 10;

  constructor(behavior: MockProviderBehavior = "VALID", delayMs: number = 10) {
    this.behavior = behavior;
    this.delayMs = delayMs;
  }

  public setBehavior(behavior: MockProviderBehavior) {
    this.behavior = behavior;
  }

  public async generateStructuredPlan(
    input: PlanningAIInput,
    _prompt: { systemPrompt: string; userPrompt: string }
  ): Promise<AIProviderResponse> {
    const startTime = Date.now();

    if (this.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    }

    if (this.behavior === "SIMULATED_TIMEOUT") {
      return {
        success: false,
        error: "Timeout: El proveedor no respondió en el tiempo límite establecido (15000ms).",
        isTimeout: true,
        metrics: {
          tiempoGeneracionMs: 15000,
        },
      };
    }

    if (this.behavior === "SIMULATED_ERROR") {
      return {
        success: false,
        error: "API Error (500): Error interno simulado del proveedor de Inteligencia Artificial.",
        metrics: {
          tiempoGeneracionMs: Date.now() - startTime,
        },
      };
    }

    if (this.behavior === "INVALID_JSON") {
      return {
        success: true,
        rawText: "```json\n{ este no es un json valido :::: error \n```",
        metrics: {
          promptTokens: 1200,
          completionTokens: 25,
          tiempoGeneracionMs: Date.now() - startTime,
        },
      };
    }

    let activeCatalog: CatalogExerciseItem[] = [];
    try {
      activeCatalog = await getActiveExerciseCatalog();
    } catch {
      activeCatalog = [];
    }

    const nameToItemMap = new Map<string, CatalogExerciseItem>();
    for (const item of activeCatalog) {
      nameToItemMap.set(normalizeExerciseName(item.nombre), item);
    }

    const mapWithCatalog = (ej: any) => {
      const match = nameToItemMap.get(normalizeExerciseName(ej.nombre));
      return {
        ...ej,
        ejercicioId: match?.id || null,
        nombre: match?.nombre || ej.nombre,
        grupoMuscular: match?.grupoMuscular || ej.grupoMuscular,
      };
    };

    const duracionSesionMinutos = input?.disponibilidad?.duracionMinutosPorSesion || 60;
    const rangoVolumen = calcularRangoEjerciciosPorDuracion(duracionSesionMinutos);
    const cantidadEjerciciosObjetivo = rangoVolumen.sugerido;

    const targetMeta = resolveTargetMethodologyFromInput(input);
    const diasPorSemana = Math.max(1, Math.min(7, input?.disponibilidad?.diasPorSemana || 3));
    const defaultWeekDays = [
      "LUNES",
      "MARTES",
      "MIERCOLES",
      "JUEVES",
      "VIERNES",
      "SABADO",
      "DOMINGO",
    ];
    const diasPreferidos =
      Array.isArray(input?.disponibilidad?.diasPreferidos) &&
      input.disponibilidad.diasPreferidos.length > 0
        ? input.disponibilidad.diasPreferidos
        : defaultWeekDays;

    const buildLevelForTipo = (
      nivelNum: 1 | 2 | 3,
      trimestreOverride?: TrimestreOficial | null,
      bloqueOverride?: BloqueEspecializacionAvanzado | null
    ) => {
      const nivelTipo = numeroToLevelTipo(nivelNum) as NivelOficialTipo;
      const def = THREE_LEVEL_DEFINITIONS[nivelTipo];
      const usedDays = new Set<string>();
      const conservative = targetMeta.usarVarianteConservadora;
      const sistemasUsados = new Set<SistemaEntrenamientoTipo>();

      const fillUpToTarget = (baseList: any[], extrasPool: any[]) => {
        const result = [...baseList];
        const usedNames = new Set(result.map((e) => normalizeExerciseName(e.nombre)));
        for (const candidate of extrasPool) {
          if (result.length >= cantidadEjerciciosObjetivo) break;
          const mapped = mapWithCatalog(candidate);
          const norm = normalizeExerciseName(mapped.nombre);
          if (!usedNames.has(norm)) {
            usedNames.add(norm);
            result.push(mapped);
          }
        }
        return result.slice(0, rangoVolumen.max);
      };

      const fillerPool = [
        MOCK_EXERCISES.prensaPiernas,
        MOCK_EXERCISES.jalonPecho,
        MOCK_EXERCISES.pressInclinado,
        MOCK_EXERCISES.zancadas,
        MOCK_EXERCISES.hipThrust,
        MOCK_EXERCISES.elevacionesLaterales,
        MOCK_EXERCISES.plancha,
        MOCK_EXERCISES.crunchPolea,
        MOCK_EXERCISES.pesoMuertoRumano,
        MOCK_EXERCISES.remoBarra,
      ];

      const effectiveTrimestre: TrimestreOficial | null =
        nivelTipo === "AVANZADO"
          ? null
          : trimestreOverride || targetMeta.trimestreObjetivo || 1;
      const effectiveBloque: BloqueEspecializacionAvanzado | null =
        nivelTipo === "AVANZADO"
          ? bloqueOverride || targetMeta.bloqueEspecializacion || "DESARROLLO"
          : null;

      const sesiones = Array.from({ length: diasPorSemana }).map((_, sIdx) => {
        const baseDia =
          diasPreferidos[sIdx] || defaultWeekDays[sIdx % defaultWeekDays.length];
        const dia = usedDays.has(baseDia) ? `Día ${sIdx + 1}` : baseDia;
        usedDays.add(dia);

        let ejercicios: any[] = [];
        const agrupacionesMetodologicas: any[] = [];
        let nombreSesion = `Sesión ${sIdx + 1}`;

        if (nivelTipo === "INICIAL") {
          nombreSesion = `Sesión ${sIdx + 1} - Base y Técnica (T${effectiveTrimestre})`;
          const ascSets = [
            {
              numeroSerie: 1,
              repeticiones: "15",
              cargaRelativa: "Ligera (adaptación técnica)",
              ordenCarga: 1,
              descansoSegundos: 60,
              intensidadRpe: 6,
            },
            {
              numeroSerie: 2,
              repeticiones: "12",
              cargaRelativa: "Moderada controlada",
              ordenCarga: 2,
              descansoSegundos: 75,
              intensidadRpe: 6.5,
            },
            {
              numeroSerie: 3,
              repeticiones: "10",
              cargaRelativa: "Media-alta controlada",
              ordenCarga: 3,
              descansoSegundos: 75,
              intensidadRpe: 7,
            },
          ];
          const descSets = [
            {
              numeroSerie: 1,
              repeticiones: "10",
              cargaRelativa: "Media-alta controlada",
              ordenCarga: 3,
              descansoSegundos: 75,
              intensidadRpe: 7,
            },
            {
              numeroSerie: 2,
              repeticiones: "12",
              cargaRelativa: "Moderada fluida",
              ordenCarga: 2,
              descansoSegundos: 60,
              intensidadRpe: 6.5,
            },
            {
              numeroSerie: 3,
              repeticiones: "15",
              cargaRelativa: "Ligera (control técnico)",
              ordenCarga: 1,
              descansoSegundos: 60,
              intensidadRpe: 6,
            },
          ];

          const primaryAsc = mapWithCatalog({
            ...(sIdx % 2 === 0 ? MOCK_EXERCISES.prensaPiernas : MOCK_EXERCISES.pressBanca),
            series: 3,
            repeticiones: "15-12-10",
            rpe: 7,
            sistemaEntrenamiento: "PIRAMIDAL_ASCENDENTE",
            grupoMetodoId: "PIR-ASC-1",
            indicacionMetodo: "Incremento gradual de carga manteniendo técnica limpia.",
            seriesProgresion: ascSets,
          });
          const secondaryDesc = mapWithCatalog({
            ...(sIdx % 2 === 0 ? MOCK_EXERCISES.remoPolea : MOCK_EXERCISES.legExtension),
            series: 3,
            repeticiones: "10-12-15",
            rpe: 6.5,
            sistemaEntrenamiento: "PIRAMIDAL_DESCENDENTE",
            grupoMetodoId: "PIR-DESC-1",
            indicacionMetodo: "Descarga progresiva priorizando ritmo y postura.",
            seriesProgresion: descSets,
          });

          sistemasUsados.add("PIRAMIDAL_ASCENDENTE");
          sistemasUsados.add("PIRAMIDAL_DESCENDENTE");

          agrupacionesMetodologicas.push(
            {
              grupoId: "PIR-ASC-1",
              sistemaEntrenamiento: "PIRAMIDAL_ASCENDENTE",
              grupoMuscularObjetivo: primaryAsc.grupoMuscular,
              rondasOSets: 3,
              descansoEntreRondasSegundos: 75,
              indicacionesTecnicas: "Subir carga gradualmente reduciendo repeticiones con técnica estable.",
              ejerciciosGrupo: [
                {
                  ejercicioId: primaryAsc.ejercicioId,
                  nombre: primaryAsc.nombre,
                  orden: 1,
                  rol: "PIRAMIDE",
                },
              ],
            },
            {
              grupoId: "PIR-DESC-1",
              sistemaEntrenamiento: "PIRAMIDAL_DESCENDENTE",
              grupoMuscularObjetivo: secondaryDesc.grupoMuscular,
              rondasOSets: 3,
              descansoEntreRondasSegundos: 60,
              indicacionesTecnicas: "Reducir carga gradualmente manteniendo calidad técnica.",
              ejerciciosGrupo: [
                {
                  ejercicioId: secondaryDesc.ejercicioId,
                  nombre: secondaryDesc.nombre,
                  orden: 1,
                  rol: "PIRAMIDE",
                },
              ],
            }
          );

          ejercicios = fillUpToTarget([primaryAsc, secondaryDesc], fillerPool);
        } else if (nivelTipo === "INTERMEDIO") {
          const isGvtTrimestre =
            (effectiveTrimestre === 3 || effectiveTrimestre === 4) &&
            !conservative &&
            sIdx === 0;

          if (isGvtTrimestre) {
            nombreSesion = `Sesión ${sIdx + 1} - Especialización GVT Selectiva (T${effectiveTrimestre})`;
            const gvtMain = mapWithCatalog({
              ...MOCK_EXERCISES.pressBanca,
              series: 10,
              repeticiones: "10",
              descansoSegundos: 75,
              rpe: 7.5,
              sistemaEntrenamiento: "GVT_10X10",
              grupoMetodoId: "GVT-1",
              esTrabajoComplementario: false,
              indicacionMetodo: "Protocolo selectivo 10x10 con carga conservadora controlada.",
            });
            const comp1 = mapWithCatalog({
              ...MOCK_EXERCISES.remoPolea,
              series: 3,
              esTrabajoComplementario: true,
            });
            const comp2 = mapWithCatalog({
              ...MOCK_EXERCISES.elevacionesLaterales,
              series: 3,
              esTrabajoComplementario: true,
            });
            const comp3 = mapWithCatalog({
              ...MOCK_EXERCISES.curlBiceps,
              series: 3,
              esTrabajoComplementario: true,
            });

            sistemasUsados.add("GVT_10X10");
            agrupacionesMetodologicas.push({
              grupoId: "GVT-1",
              sistemaEntrenamiento: "GVT_10X10",
              grupoMuscularObjetivo: gvtMain.grupoMuscular,
              rondasOSets: 10,
              descansoEntreRondasSegundos: 75,
              protocolo: "10x10",
              cargaConservadora:
                "Carga conservadora moderada acorde a tolerancia y recuperación observada",
              criteriosSuspension:
                "Suspender o reducir volumen si aparece pérdida técnica o fatiga excesiva",
              indicacionesTecnicas:
                "Mantener tempo 3-0-1-0 uniforme en las 10 series del ejercicio principal.",
              ejerciciosGrupo: [
                {
                  ejercicioId: gvtMain.ejercicioId,
                  nombre: gvtMain.nombre,
                  orden: 1,
                  rol: "PRINCIPAL_GVT",
                },
              ],
            });

            ejercicios = fillUpToTarget([gvtMain, comp1, comp2, comp3], fillerPool);
          } else {
            nombreSesion =
              sIdx % 2 === 0
                ? `Sesión ${sIdx + 1} - Parejas Antagonistas Torso (T${effectiveTrimestre})`
                : `Sesión ${sIdx + 1} - Parejas Antagonistas Pierna/Brazos (T${effectiveTrimestre})`;

            const ag1 = mapWithCatalog({
              ...(sIdx % 2 === 0 ? MOCK_EXERCISES.pressBanca : MOCK_EXERCISES.legExtension),
              sistemaEntrenamiento: "ANTAGONISTA",
              grupoMetodoId: "ANT-1",
            });
            const ant1 = mapWithCatalog({
              ...(sIdx % 2 === 0 ? MOCK_EXERCISES.remoPolea : MOCK_EXERCISES.legCurl),
              sistemaEntrenamiento: "ANTAGONISTA",
              grupoMetodoId: "ANT-1",
            });
            const ag2 = mapWithCatalog({
              ...MOCK_EXERCISES.curlBiceps,
              sistemaEntrenamiento: "ANTAGONISTA",
              grupoMetodoId: "ANT-2",
            });
            const ant2 = mapWithCatalog({
              ...MOCK_EXERCISES.pushdownTriceps,
              sistemaEntrenamiento: "ANTAGONISTA",
              grupoMetodoId: "ANT-2",
            });

            sistemasUsados.add("ANTAGONISTA");
            agrupacionesMetodologicas.push(
              {
                grupoId: "ANT-1",
                sistemaEntrenamiento: "ANTAGONISTA",
                grupoMuscularObjetivo:
                  sIdx % 2 === 0 ? "Pecho y Espalda" : "Cuádriceps e Isquiotibiales",
                grupoAgonista: sIdx % 2 === 0 ? "Pecho" : "Cuádriceps",
                grupoAntagonista: sIdx % 2 === 0 ? "Espalda" : "Isquiotibiales",
                rondasOSets: 3,
                descansoEntreEjerciciosSegundos: 30,
                descansoEntreRondasSegundos: 90,
                indicacionesTecnicas: "Alternar agonista y antagonista conservando control postural.",
                ejerciciosGrupo: [
                  {
                    ejercicioId: ag1.ejercicioId,
                    nombre: ag1.nombre,
                    orden: 1,
                    rol: "AGONISTA",
                  },
                  {
                    ejercicioId: ant1.ejercicioId,
                    nombre: ant1.nombre,
                    orden: 2,
                    rol: "ANTAGONISTA",
                  },
                ],
              },
              {
                grupoId: "ANT-2",
                sistemaEntrenamiento: "ANTAGONISTA",
                grupoMuscularObjetivo: "Bíceps y Tríceps",
                grupoAgonista: "Bíceps",
                grupoAntagonista: "Tríceps",
                rondasOSets: 3,
                descansoEntreEjerciciosSegundos: 30,
                descansoEntreRondasSegundos: 75,
                indicacionesTecnicas: "Ejecución alternada equilibrada sin balanceo.",
                ejerciciosGrupo: [
                  {
                    ejercicioId: ag2.ejercicioId,
                    nombre: ag2.nombre,
                    orden: 1,
                    rol: "AGONISTA",
                  },
                  {
                    ejercicioId: ant2.ejercicioId,
                    nombre: ant2.nombre,
                    orden: 2,
                    rol: "ANTAGONISTA",
                  },
                ],
              }
            );

            ejercicios = fillUpToTarget([ag1, ant1, ag2, ant2], fillerPool);
          }
        } else {
          // AVANZADO
          const useEspecializacionGigante =
            effectiveBloque === "ESPECIALIZACION" &&
            !conservative &&
            sIdx % 2 === 1;
          const useCompuesta =
            (effectiveBloque === "ESPECIALIZACION" && sIdx % 2 === 0) ||
            (effectiveBloque === "CONSOLIDACION" && sIdx % 2 === 1);

          if (useEspecializacionGigante) {
            nombreSesion = `Sesión ${sIdx + 1} - Bloque ${effectiveBloque} (Serie Gigante Hombros)`;
            const g1 = mapWithCatalog({
              ...MOCK_EXERCISES.pressMilitar,
              rpe: 8,
              sistemaEntrenamiento: "SERIE_GIGANTE",
              grupoMetodoId: "GIG-1",
            });
            const g2 = mapWithCatalog({
              ...MOCK_EXERCISES.elevacionesLaterales,
              rpe: 8,
              sistemaEntrenamiento: "SERIE_GIGANTE",
              grupoMetodoId: "GIG-1",
            });
            const g3 = mapWithCatalog({
              ...MOCK_EXERCISES.facePull,
              rpe: 7.5,
              sistemaEntrenamiento: "SERIE_GIGANTE",
              grupoMetodoId: "GIG-1",
            });

            sistemasUsados.add("SERIE_GIGANTE");
            agrupacionesMetodologicas.push({
              grupoId: "GIG-1",
              sistemaEntrenamiento: "SERIE_GIGANTE",
              grupoMuscularObjetivo: "Hombros (deltoides anterior, lateral y posterior)",
              rondasOSets: 3,
              descansoEntreEjerciciosSegundos: 15,
              descansoEntreRondasSegundos: 120,
              indicacionesTecnicas:
                "Tres ejercicios consecutivos de hombros con descanso mínimo entre estaciones.",
              ejerciciosGrupo: [
                { ejercicioId: g1.ejercicioId, nombre: g1.nombre, orden: 1, rol: "GIGANTE" },
                { ejercicioId: g2.ejercicioId, nombre: g2.nombre, orden: 2, rol: "GIGANTE" },
                { ejercicioId: g3.ejercicioId, nombre: g3.nombre, orden: 3, rol: "GIGANTE" },
              ],
            });
            ejercicios = fillUpToTarget([g1, g2, g3], fillerPool);
          } else if (useCompuesta) {
            nombreSesion = `Sesión ${sIdx + 1} - Bloque ${effectiveBloque} (Serie Compuesta)`;
            const c1 = mapWithCatalog({
              ...MOCK_EXERCISES.pressInclinado,
              rpe: 8,
              sistemaEntrenamiento: "SERIE_COMPUESTA",
              grupoMetodoId: "COMP-1",
            });
            const c2 = mapWithCatalog({
              ...MOCK_EXERCISES.aperturasPecho,
              rpe: 8,
              sistemaEntrenamiento: "SERIE_COMPUESTA",
              grupoMetodoId: "COMP-1",
            });

            sistemasUsados.add("SERIE_COMPUESTA");
            agrupacionesMetodologicas.push({
              grupoId: "COMP-1",
              sistemaEntrenamiento: "SERIE_COMPUESTA",
              grupoMuscularObjetivo: "Pecho (enfoque pectoral superior/medio)",
              rondasOSets: 3,
              descansoEntreEjerciciosSegundos: 15,
              descansoEntreRondasSegundos: 90,
              indicacionesTecnicas:
                "Dos ejercicios consecutivos sobre el mismo grupo pectoral con técnica controlada.",
              ejerciciosGrupo: [
                { ejercicioId: c1.ejercicioId, nombre: c1.nombre, orden: 1, rol: "COMPUESTA" },
                { ejercicioId: c2.ejercicioId, nombre: c2.nombre, orden: 2, rol: "COMPUESTA" },
              ],
            });
            ejercicios = fillUpToTarget([c1, c2], fillerPool);
          } else {
            nombreSesion = `Sesión ${sIdx + 1} - Bloque ${effectiveBloque} (Superseries)`;
            const s1 = mapWithCatalog({
              ...MOCK_EXERCISES.pressBanca,
              rpe: 8,
              sistemaEntrenamiento: "SUPERSERIE",
              grupoMetodoId: "SS-1",
            });
            const s2 = mapWithCatalog({
              ...MOCK_EXERCISES.remoBarra,
              rpe: 8,
              sistemaEntrenamiento: "SUPERSERIE",
              grupoMetodoId: "SS-1",
            });

            sistemasUsados.add("SUPERSERIE");
            agrupacionesMetodologicas.push({
              grupoId: "SS-1",
              sistemaEntrenamiento: "SUPERSERIE",
              grupoMuscularObjetivo: "Pecho y Espalda (antagonistas)",
              grupoAgonista: "Pecho",
              grupoAntagonista: "Espalda",
              rondasOSets: 3,
              descansoEntreEjerciciosSegundos: 20,
              descansoEntreRondasSegundos: 90,
              indicacionesTecnicas:
                "Ejecutar ambos ejercicios consecutivos manteniendo control técnico.",
              ejerciciosGrupo: [
                { ejercicioId: s1.ejercicioId, nombre: s1.nombre, orden: 1, rol: "SUPERSERIE" },
                { ejercicioId: s2.ejercicioId, nombre: s2.nombre, orden: 2, rol: "SUPERSERIE" },
              ],
            });
            ejercicios = fillUpToTarget([s1, s2], fillerPool);
          }
        }

        return {
          nombre: nombreSesion,
          dia,
          calentamiento: "Movilidad articular progresiva y activación dinámica (8-10 min)",
          ejercicios,
          agrupacionesMetodologicas,
          vueltaALaCalma: "Respiración diafragmática y elongación suave (5 min)",
        };
      });

      const sistemasAplicados = Array.from(sistemasUsados);
      const etapaLabel =
        nivelTipo === "AVANZADO"
          ? AVANZADO_BLOQUES[effectiveBloque!].titulo
          : nivelTipo === "INTERMEDIO"
          ? INTERMEDIO_TRIMESTRES[effectiveTrimestre!].titulo
          : INICIAL_TRIMESTRES[effectiveTrimestre!].titulo;

      return {
        nivelTipo,
        numeroNivel: nivelNum,
        nombreNivel: def.nombreOficial,
        ...(nivelTipo === "AVANZADO"
          ? { bloqueEspecializacion: effectiveBloque! }
          : { trimestre: effectiveTrimestre! }),
        objetivoEspecifico: etapaLabel,
        sistemasAplicados,
        justificacionMetodo: `${etapaLabel} — Selección metodológica ajustada a ${def.tipo} y evaluación del socio.`,
        metodologiaAdaptadaPorSeguridad: conservative ? true : false,
        ...(conservative
          ? {
              motivoAdaptacionSeguridad:
                "Metodología modulada por lesiones declaradas, capacidad física o inactividad reciente.",
            }
          : {}),
        duracionSugeridaSemanas: nivelTipo === "AVANZADO" ? 6 : 12,
        criteriosDeProgreso:
          "Dominio técnico consistente, buena recuperación entre sesiones y evaluación profesional.",
        criteriosDeRegresion:
          "Dolor articular, deterioro técnico o fatiga acumulada sin recuperación adecuada.",
        sesiones,
      };
    };

    const targetNum = targetMeta.nivelObjetivoGeneracion;
    let targetLevelsToEmit: Array<1 | 2 | 3> = [targetNum];
    if (this.behavior === "LESS_THAN_6_LEVELS") targetLevelsToEmit = [];
    if (this.behavior === "MORE_THAN_6_LEVELS" || this.behavior === "MULTIPLE_LEVELS") {
      const nextLevel = (((targetNum % 3) + 1) as 1 | 2 | 3);
      targetLevelsToEmit = [targetNum, nextLevel];
    }
    if (this.behavior === "WRONG_TARGET_LEVEL") {
      targetLevelsToEmit = [(((targetNum % 3) + 1) as 1 | 2 | 3)];
    }

    const niveles = targetLevelsToEmit.map((num) => buildLevelForTipo(num));

    // Recetas nutricionales completas (>= 20)
    let numRecetas = 20;
    if (this.behavior === "LESS_THAN_20_RECIPES") numRecetas = 12;

    const pesoSocio = input?.medidasActuales?.pesoKg || 70;
    const tallaSocio = input?.medidasActuales?.tallaCm || 170;
    const edadSocio = input?.socio?.edad || 25;
    const sexoSocio = input?.socio?.sexo || "M";
    const objetivoSocio = input?.objetivos?.principal || "HIPERTROFIA";

    const bmr =
      sexoSocio === "F"
        ? 10 * pesoSocio + 6.25 * tallaSocio - 5 * edadSocio - 161
        : 10 * pesoSocio + 6.25 * tallaSocio - 5 * edadSocio + 5;
    const tdee = Math.round(bmr * 1.45);

    let caloriasObjetivo = tdee;
    let factorProt = 1.8;
    if (objetivoSocio === "HIPERTROFIA" || objetivoSocio === "FUERZA") {
      caloriasObjetivo = Math.round(tdee + 300);
      factorProt = 2.0;
    } else if (objetivoSocio === "PERDIDA_GRASA" || objetivoSocio === "RECOMPOSICION") {
      caloriasObjetivo = Math.round(tdee - 350);
      factorProt = 2.2;
    }

    const proteinasObjetivo = Math.round(pesoSocio * factorProt);
    const grasasObjetivo = Math.round((caloriasObjetivo * 0.25) / 9);
    const carbohidratosObjetivo = Math.round(
      (caloriasObjetivo - proteinasObjetivo * 4 - grasasObjetivo * 9) / 4
    );

    const momentos = [
      "DESAYUNO",
      "ALMUERZO",
      "CENA",
      "SNACK_PRE",
      "SNACK_POST",
      "SNACK_MEDIA_MANANA",
      "SNACK_MEDIA_TARDE",
    ] as const;

    const recetasPlantillas = [
      {
        nombre: "Omelette de claras con avena y palta",
        minutos: 15,
        porcion: { cantidad: 1, unidad: "plato", descripcion: "1 porción completa (~320 g)" },
        ingredientesDetalle: [
          { nombre: "Claras de huevo pasteurizadas", cantidad: 150, unidad: "ml" },
          { nombre: "Huevo entero", cantidad: 1, unidad: "unidad" },
          { nombre: "Avena en hojuelas", cantidad: 45, unidad: "g" },
          { nombre: "Palta / Aguacate fresco", cantidad: 40, unidad: "g" },
          { nombre: "Espinacas baby", cantidad: 50, unidad: "g" },
        ],
        macros: { caloriasKcal: 410, proteinasG: 32, carbohidratosG: 34, grasasG: 16 },
      },
      {
        nombre: "Pechuga de pollo a la plancha con arroz integral y brócoli",
        minutos: 25,
        porcion: { cantidad: 1, unidad: "plato", descripcion: "1 plato balanceado (~420 g)" },
        ingredientesDetalle: [
          { nombre: "Pechuga de pollo magra", cantidad: 160, unidad: "g" },
          { nombre: "Arroz integral cocido", cantidad: 130, unidad: "g" },
          { nombre: "Brócoli al vapor", cantidad: 100, unidad: "g" },
          { nombre: "Aceite de oliva virgen extra", cantidad: 8, unidad: "ml" },
        ],
        macros: { caloriasKcal: 535, proteinasG: 46, carbohidratosG: 45, grasasG: 17 },
      },
      {
        nombre: "Filete de pescado blanco al horno con camote y ensalada",
        minutos: 25,
        porcion: { cantidad: 1, unidad: "plato", descripcion: "1 plato ligero (~380 g)" },
        ingredientesDetalle: [
          { nombre: "Filete de pescado blanco", cantidad: 170, unidad: "g" },
          { nombre: "Camote / Batata horneada", cantidad: 100, unidad: "g" },
          { nombre: "Ensalada verde mixta", cantidad: 80, unidad: "g" },
          { nombre: "Aceite de oliva", cantidad: 6, unidad: "ml" },
        ],
        macros: { caloriasKcal: 430, proteinasG: 40, carbohidratosG: 35, grasasG: 14 },
      },
      {
        nombre: "Batido proteico con plátano y semillas de chía",
        minutos: 5,
        porcion: { cantidad: 1, unidad: "vaso", descripcion: "1 vaso grande (~350 ml)" },
        ingredientesDetalle: [
          { nombre: "Proteína aislada vegetal/suero", cantidad: 30, unidad: "g" },
          { nombre: "Plátano maduro", cantidad: 1, unidad: "unidad" },
          { nombre: "Semillas de chía", cantidad: 10, unidad: "g" },
          { nombre: "Bebida vegetal de arroz", cantidad: 200, unidad: "ml" },
        ],
        macros: { caloriasKcal: 310, proteinasG: 27, carbohidratosG: 36, grasasG: 7 },
      },
      {
        nombre: "Bowl de quinua con huevo cocido y vegetales salteados",
        minutos: 15,
        porcion: { cantidad: 1, unidad: "bowl", descripcion: "1 bowl mediano (~300 g)" },
        ingredientesDetalle: [
          { nombre: "Quinua cocida", cantidad: 140, unidad: "g" },
          { nombre: "Huevos cocidos", cantidad: 2, unidad: "unidad" },
          { nombre: "Calabacín y pimientos", cantidad: 90, unidad: "g" },
        ],
        macros: { caloriasKcal: 360, proteinasG: 22, carbohidratosG: 38, grasasG: 13 },
      },
    ];

    const recetas = Array.from({ length: numRecetas }).map((_, idx) => {
      const id =
        this.behavior === "DUPLICATE_RECIPES" && idx > 5
          ? "REC-DUPLICADA"
          : `REC-${idx + 1}`;
      const plantilla = recetasPlantillas[idx % recetasPlantillas.length];
      const momento = momentos[idx % momentos.length];

      const ingredientesResumen = plantilla.ingredientesDetalle.map(
        (ing) => `${ing.nombre} ${ing.cantidad} ${ing.unidad}`
      );

      return {
        idReceta: id,
        nombre: `${plantilla.nombre} #${idx + 1}`,
        momentoSugerido: momento,
        tiempoPreparacionMinutos: plantilla.minutos,
        porcion: plantilla.porcion,
        ingredientesDetalle: plantilla.ingredientesDetalle,
        macrosPorcion: plantilla.macros,
        ingredientes: ingredientesResumen,
        instrucciones: [
          "Paso 1: Lavar y preparar los ingredientes frescos pesando las porciones exactas.",
          "Paso 2: Cocinar a la plancha, horno o vapor controlando los tiempos.",
          "Paso 3: Servir según la porción indicada.",
        ],
        porciones: plantilla.porcion.cantidad,
        opcionesSustitucion:
          "Puede sustituir la fuente proteica por otra opción equivalente respetando el gramaje.",
        beneficioClave:
          "Aporte balanceado de macronutrientes ajustado a los requerimientos del socio.",
      };
    });

    const mockOutput = {
      metadataGeneracion: {
        versionSchema: "3.0" as const,
        timestamp: new Date().toISOString(),
        resumenEstrategia: `Planificación ${targetMeta.nivelTipoObjetivo} para ${input?.objetivos?.principal || "HIPERTROFIA"}.`,
        nivelInicialRecomendado: targetNum,
        nivelTipoObjetivo: targetMeta.nivelTipoObjetivo,
        justificacionNivelInicial: `${THREE_LEVEL_DEFINITIONS[targetMeta.nivelTipoObjetivo].nombreOficial} determinado por experiencia y evaluación.`,
      },
      planEntrenamiento: {
        titulo: `Plan Personalizado (${targetMeta.nivelTipoObjetivo}) — ${input?.objetivos?.principal || "HIPERTROFIA"}`,
        descripcionGeneral: `Programa de nivel ${targetMeta.nivelTipoObjetivo} con frecuencia de ${diasPorSemana} días por semana.`,
        splitSugerido: diasPorSemana >= 4 ? "Torso / Pierna" : "Full Body",
        frecuenciaSemanal: diasPorSemana,
        niveles,
      },
      planAlimentacion: {
        titulo: `Plan Alimentario Sugerido — 20+ Recetas Personalizadas`,
        descripcionGeneral: `Guía alimentaria orientativa adaptada a preferencia ${input?.alimentacionDeclarada?.preferencia || "Omnívoro"} y objetivo ${objetivoSocio}.`,
        lineamientosGenerales: [
          "Priorizar alimentos enteros, magros y no ultraprocesados.",
          "Distribuir la ingesta proteica en 3 a 5 tomas diarias.",
          "Ajustar hidratación según intensidad y duración de cada sesión.",
        ],
        recomendacionHidratacion: `Consumir aproximadamente ${input?.alimentacionDeclarada?.consumoAguaLitrosPorDia || 2.5} litros de agua al día.`,
        objetivosNutricionalesDiarios: {
          caloriasObjetivoKcal: caloriasObjetivo,
          proteinasObjetivoG: proteinasObjetivo,
          carbohidratosObjetivoG: carbohidratosObjetivo,
          grasasObjetivoG: grasasObjetivo,
          distribucionCaloricaPorcentaje: {
            proteinas: Math.round(((proteinasObjetivo * 4) / caloriasObjetivo) * 100),
            carbohidratos: Math.round(((carbohidratosObjetivo * 4) / caloriasObjetivo) * 100),
            grasas: Math.round(((grasasObjetivo * 9) / caloriasObjetivo) * 100),
          },
          resumenEstrategiaNutricional: `Estrategia nutricional estimada para socio de ${pesoSocio} kg con meta de ${objetivoSocio}.`,
        },
        recetas,
      },
      evaluacionSeguridad: {
        requiresHumanReview: Boolean(
          input?.entrenamiento?.lesionesDeclaradas ||
            input?.alimentacionDeclarada?.alergiasIntolerancias ||
            targetMeta.requiereRevisionClasificacion
        ),
        banderasAdvertencia: input?.entrenamiento?.lesionesDeclaradas
          ? [`Lesión o molestia declarada: ${input.entrenamiento.lesionesDeclaradas}`]
          : [],
        observacionesMedicasDeclaradas:
          input?.entrenamiento?.lesionesDeclaradas || "Ninguna lesión declarada",
        alergiasDetectadasYMitigadas: input?.alimentacionDeclarada?.alergiasIntolerancias
          ? [input.alimentacionDeclarada.alergiasIntolerancias]
          : [],
      },
    };

    return {
      success: true,
      rawText: JSON.stringify(mockOutput, null, 2),
      metrics: {
        promptTokens: 1850,
        completionTokens: 2450,
        tiempoGeneracionMs: Date.now() - startTime,
      },
    };
  }
}
