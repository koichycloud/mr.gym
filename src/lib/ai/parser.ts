import {
  PlanningAIInput,
  PlanningAIOutput,
  planningAIOutputSchema,
  TrainingAIOutput,
  trainingAIOutputSchema,
  NutritionAIOutput,
  nutritionAIOutputSchema,
  PlanEntrenamientoJSON,
  PlanAlimentacionJSON,
} from "../validations";
import { calcularRangoEjerciciosPorDuracion } from "./volume-rules";
import { CatalogExerciseItem, normalizeExerciseName } from "./catalog-helper";
import { resolveTargetMethodologyFromInput } from "./target-level";
import {
  areExercisesCompatibleAntagonists,
  areExercisesSameMuscleOrRegion,
  containsUnfoundedAbsoluteLoad,
  NivelOficialTipo,
  SistemaEntrenamientoTipo,
  THREE_LEVEL_DEFINITIONS,
  validatePyramidProgression,
} from "../training-methodology";
import { z } from "zod";

export interface ParseResult {
  success: boolean;
  data?: PlanningAIOutput;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
}

export interface TrainingParseResult {
  success: boolean;
  data?: TrainingAIOutput;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
}

export interface NutritionParseResult {
  success: boolean;
  data?: NutritionAIOutput;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
}

export interface IntegralValidationResult {
  valid: boolean;
  error?: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Limpia y extrae un bloque JSON de una respuesta de texto generada por IA.
 */
export function extractJsonFromResponse(rawText: string): string {
  if (!rawText || rawText.trim().length === 0) {
    throw new Error("La respuesta del proveedor IA está vacía.");
  }

  let text = rawText.trim();

  // Remover bloques markdown ```json ... ``` o ``` ... ```
  if (text.startsWith("```")) {
    const lines = text.split("\n");
    lines.shift();
    if (lines.length > 0 && lines[lines.length - 1].trim().startsWith("```")) {
      lines.pop();
    }
    text = lines.join("\n").trim();
  }

  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    text = text.substring(firstBrace, lastBrace + 1);
  }

  return text;
}

function parseJsonWithZodSchema<T>(
  rawText: string,
  schema: z.ZodType<T>,
  contextLabel: string
): {
  success: boolean;
  data?: T;
  rawJson?: any;
  error?: string;
  validationDetails?: any;
} {
  let cleanedJsonString: string;
  let parsedObject: any;

  try {
    cleanedJsonString = extractJsonFromResponse(rawText);
  } catch (err: any) {
    return {
      success: false,
      error: `Error al extraer JSON${contextLabel ? ` de ${contextLabel}` : ""}: ${err.message}`,
    };
  }

  try {
    parsedObject = JSON.parse(cleanedJsonString);
  } catch (err: any) {
    return {
      success: false,
      error: `JSON sintácticamente inválido${contextLabel ? ` en respuesta de ${contextLabel}` : " devuelto por el proveedor"}: ${err.message}`,
    };
  }

  const zodValidation = schema.safeParse(parsedObject);
  if (!zodValidation.success) {
    const errorMessages = zodValidation.error.issues.map(
      (issue) => `[${issue.path.join(".") || contextLabel || "root"}]: ${issue.message}`
    );
    return {
      success: false,
      rawJson: parsedObject,
      error: `La respuesta IA${contextLabel ? ` (${contextLabel})` : ""} no cumple con la estructura requerida:\n- ${errorMessages.slice(0, 5).join("\n- ")}`,
      validationDetails: zodValidation.error.format(),
    };
  }

  return {
    success: true,
    data: zodValidation.data,
    rawJson: parsedObject,
  };
}

/**
 * Parsea el texto del proveedor y lo valida exhaustivamente contra planningAIOutputSchema (exactamente 1 nivel).
 */
export function parseAndValidateAIOutput(rawText: string): ParseResult {
  return parseJsonWithZodSchema(rawText, planningAIOutputSchema, "");
}

/**
 * Parsea y valida exclusivamente la respuesta de Entrenamiento (exactamente 1 nivel objetivo vigente).
 */
export function parseAndValidateTrainingAIOutput(rawText: string): TrainingParseResult {
  return parseJsonWithZodSchema(
    rawText,
    trainingAIOutputSchema,
    "entrenamiento (nivel vigente)"
  );
}

/**
 * Parsea y valida exclusivamente la respuesta de Alimentación (>= 20 recetas).
 */
export function parseAndValidateNutritionAIOutput(rawText: string): NutritionParseResult {
  return parseJsonWithZodSchema(rawText, nutritionAIOutputSchema, "alimentación");
}

function validateTrainingStructureAgainstTarget(params: {
  planEntrenamiento: PlanEntrenamientoJSON;
  metadataNivel: number;
  metadataNivelTipo?: NivelOficialTipo;
  input: PlanningAIInput;
  nivelObjetivoGeneracion: number;
  nivelTipoObjetivo?: NivelOficialTipo;
  catalog?: CatalogExerciseItem[];
}): IntegralValidationResult {
  const {
    planEntrenamiento,
    metadataNivel,
    metadataNivelTipo,
    input,
    nivelObjetivoGeneracion,
    catalog,
  } = params;

  const targetMeta = resolveTargetMethodologyFromInput(input);
  const expectedTipo = params.nivelTipoObjetivo || targetMeta.nivelTipoObjetivo;

  if (!Array.isArray(planEntrenamiento.niveles) || planEntrenamiento.niveles.length !== 1) {
    return {
      valid: false,
      error: `El plan de entrenamiento debe contener exactamente 1 nivel (recibidos: ${planEntrenamiento.niveles?.length || 0}).`,
    };
  }

  const nivel = planEntrenamiento.niveles[0];
  if (nivel.numeroNivel !== nivelObjetivoGeneracion) {
    return {
      valid: false,
      error: `El nivel generado (Nivel ${nivel.numeroNivel}) no coincide con nivelObjetivoGeneracion (${nivelObjetivoGeneracion}).`,
    };
  }

  if (nivel.nivelTipo !== expectedTipo) {
    return {
      valid: false,
      error: `El nivelTipo generado (${nivel.nivelTipo}) no coincide con el nivel oficial objetivo (${expectedTipo}).`,
    };
  }

  if (metadataNivel !== nivelObjetivoGeneracion) {
    return {
      valid: false,
      error: `metadataGeneracion.nivelInicialRecomendado (${metadataNivel}) no coincide con nivelObjetivoGeneracion (${nivelObjetivoGeneracion}).`,
    };
  }

  if (metadataNivelTipo && metadataNivelTipo !== expectedTipo) {
    return {
      valid: false,
      error: `metadataGeneracion.nivelTipoObjetivo (${metadataNivelTipo}) no coincide con ${expectedTipo}.`,
    };
  }

  // Validar etapa correspondiente (trimestre para INICIAL/INTERMEDIO, bloque para AVANZADO) con coincidencia exacta contra backend
  if (expectedTipo === "INICIAL" || expectedTipo === "INTERMEDIO") {
    if (
      typeof nivel.trimestre !== "number" ||
      !Number.isInteger(nivel.trimestre) ||
      ![1, 2, 3, 4].includes(nivel.trimestre)
    ) {
      return {
        valid: false,
        error: `El nivel ${expectedTipo} debe especificar trimestre válido (1 a 4).`,
      };
    }
    if (
      !targetMeta.trimestreObjetivo ||
      nivel.trimestre !== targetMeta.trimestreObjetivo
    ) {
      return {
        valid: false,
        error: `El trimestre generado (${nivel.trimestre}) no coincide con el trimestre resuelto por backend (${targetMeta.trimestreObjetivo}).`,
      };
    }
    if (nivel.bloqueEspecializacion !== undefined && nivel.bloqueEspecializacion !== null) {
      return {
        valid: false,
        error: `El nivel ${expectedTipo} no debe incluir bloqueEspecializacion (${nivel.bloqueEspecializacion}).`,
      };
    }
  } else if (expectedTipo === "AVANZADO") {
    if (nivel.trimestre !== undefined && nivel.trimestre !== null) {
      return {
        valid: false,
        error: `El nivel AVANZADO no debe incluir trimestre (${nivel.trimestre}).`,
      };
    }
    if (!nivel.bloqueEspecializacion) {
      return {
        valid: false,
        error: "El nivel AVANZADO requiere bloqueEspecializacion válido.",
      };
    }
    if (
      !targetMeta.bloqueEspecializacion ||
      nivel.bloqueEspecializacion !== targetMeta.bloqueEspecializacion
    ) {
      return {
        valid: false,
        error: `El bloque de especialización generado (${nivel.bloqueEspecializacion}) no coincide con el bloque resuelto por backend (${targetMeta.bloqueEspecializacion}).`,
      };
    }
  }

  // Verificar que los sistemas declarados pertenezcan al nivel oficial
  const levelDef = THREE_LEVEL_DEFINITIONS[expectedTipo];
  const allowedSystems = new Set<string>(
    nivel.metodologiaAdaptadaPorSeguridad
      ? [...levelDef.sistemasPermitidos, ...levelDef.sistemasConservadoresRespaldo]
      : [...levelDef.sistemasPermitidos]
  );

  for (const sys of nivel.sistemasAplicados) {
    if (!allowedSystems.has(sys)) {
      return {
        valid: false,
        error: `Sistema de entrenamiento incompatible con ${expectedTipo}: ${sys}.`,
      };
    }
  }

  // Regla de trimestre para GVT en INTERMEDIO (no en Q1/Q2)
  if (
    expectedTipo === "INTERMEDIO" &&
    (nivel.trimestre === 1 || nivel.trimestre === 2) &&
    nivel.sistemasAplicados.includes("GVT_10X10")
  ) {
    return {
      valid: false,
      error: `El sistema GVT_10X10 corresponde a bloques de especialización de volumen (Trimestre 3-4), no al Trimestre ${nivel.trimestre}.`,
    };
  }

  const diasEsperados = input.disponibilidad?.diasPorSemana;
  if (typeof diasEsperados === "number" && planEntrenamiento.frecuenciaSemanal !== diasEsperados) {
    return {
      valid: false,
      error: `frecuenciaSemanal (${planEntrenamiento.frecuenciaSemanal}) no coincide con la disponibilidad acordada (${diasEsperados} días/semana).`,
    };
  }

  if (nivel.sesiones.length !== planEntrenamiento.frecuenciaSemanal) {
    return {
      valid: false,
      error: `Número de sesiones (${nivel.sesiones.length}) inconsistente con frecuenciaSemanal (${planEntrenamiento.frecuenciaSemanal}).`,
    };
  }

  const seenSessionNames = new Set<string>();
  const seenSessionDays = new Set<string>();
  const duracionMinutos = input.disponibilidad?.duracionMinutosPorSesion || 60;
  const rangoVolumen = calcularRangoEjerciciosPorDuracion(duracionMinutos);

  const catalogById = new Map<string, CatalogExerciseItem>();
  if (catalog && catalog.length > 0) {
    for (const item of catalog) {
      catalogById.set(item.id, item);
    }
  }

  let totalGvtExercisesInPlan = 0;
  const detectedSystemsInSessions = new Set<SistemaEntrenamientoTipo>();
  let totalPyramidsValidated = 0;

  for (const sesion of nivel.sesiones) {
    const normNombre = sesion.nombre.trim().toLowerCase();
    if (seenSessionNames.has(normNombre)) {
      return {
        valid: false,
        error: `Sesión duplicada detectada en ${expectedTipo}: "${sesion.nombre}".`,
      };
    }
    seenSessionNames.add(normNombre);

    const diaNorm = sesion.dia?.trim().toLowerCase();
    if (diaNorm) {
      if (seenSessionDays.has(diaNorm)) {
        return {
          valid: false,
          error: `Día de sesión duplicado detectado en ${expectedTipo}: "${sesion.dia}".`,
        };
      }
      seenSessionDays.add(diaNorm);
    }

    const totalEj = sesion.ejercicios.length;
    if (totalEj < rangoVolumen.min || totalEj > rangoVolumen.max) {
      return {
        valid: false,
        error: `Volumen fuera de rango en "${sesion.nombre}": ${totalEj} ejercicios (requerido ${rangoVolumen.min}–${rangoVolumen.max} para ${duracionMinutos} min).`,
      };
    }

    const seenExKeys = new Set<string>();
    const sessionById = new Map<string, (typeof sesion.ejercicios)[number]>();
    const sessionByNormName = new Map<string, (typeof sesion.ejercicios)[number]>();

    let gvtExercisesInSession = 0;
    const sessionAdvancedSystems = new Set<string>();

    for (const ej of sesion.ejercicios) {
      const hasTempo = typeof ej.tempo === "string" && ej.tempo.trim().length > 0;
      const hasRpe = typeof ej.rpe === "number" && Number.isFinite(ej.rpe) && ej.rpe >= 1 && ej.rpe <= 10;
      if (!hasTempo || !hasRpe) {
        return {
          valid: false,
          error: `Parámetros de prescripción incompletos en "${ej.nombre}" (${sesion.nombre}): se requiere tempo y RPE válidos.`,
        };
      }

      const exKey = `${ej.ejercicioId || ""}::${normalizeExerciseName(ej.nombre)}`;
      const nameKey = normalizeExerciseName(ej.nombre);
      if (seenExKeys.has(nameKey) || (ej.ejercicioId && seenExKeys.has(ej.ejercicioId))) {
        return {
          valid: false,
          error: `Ejercicio repetido dentro de la sesión "${sesion.nombre}": "${ej.nombre}".`,
        };
      }
      seenExKeys.add(nameKey);
      if (ej.ejercicioId) seenExKeys.add(ej.ejercicioId);
      seenExKeys.add(exKey);

      if (ej.ejercicioId) sessionById.set(ej.ejercicioId, ej);
      sessionByNormName.set(nameKey, ej);

      if (catalog && catalog.length > 0) {
        if (!ej.ejercicioId || !UUID_REGEX.test(ej.ejercicioId)) {
          return {
            valid: false,
            error: `El ejercicio "${ej.nombre}" en "${sesion.nombre}" no contiene un UUID válido del catálogo activo.`,
          };
        }
        const catItem = catalogById.get(ej.ejercicioId);
        if (!catItem) {
          return {
            valid: false,
            error: `Ejercicio inexistente en catálogo: "${ej.nombre}" (${ej.ejercicioId}).`,
          };
        }
        if (!catItem.activo) {
          return {
            valid: false,
            error: `Ejercicio inactivo prescrito en "${sesion.nombre}": "${catItem.nombre}".`,
          };
        }
        const catNorm = normalizeExerciseName(catItem.nombre);
        if (catNorm !== nameKey && !nameKey.includes(catNorm) && !catNorm.includes(nameKey)) {
          return {
            valid: false,
            error: `Discrepancia de catálogo en "${sesion.nombre}": UUID ${ej.ejercicioId} corresponde a "${catItem.nombre}", no a "${ej.nombre}".`,
          };
        }
      }

      // Validación metodológica por ejercicio
      if (ej.sistemaEntrenamiento) {
        if (!allowedSystems.has(ej.sistemaEntrenamiento)) {
          return {
            valid: false,
            error: `El ejercicio "${ej.nombre}" usa sistema ${ej.sistemaEntrenamiento} no permitido para ${expectedTipo}.`,
          };
        }
        detectedSystemsInSessions.add(ej.sistemaEntrenamiento);

        if (
          ej.sistemaEntrenamiento === "PIRAMIDAL_ASCENDENTE" ||
          ej.sistemaEntrenamiento === "PIRAMIDAL_DESCENDENTE"
        ) {
          const pyrCheck = validatePyramidProgression({
            sistema: ej.sistemaEntrenamiento,
            seriesProgresion: ej.seriesProgresion,
          });
          if (!pyrCheck.valid) {
            return { valid: false, error: `${pyrCheck.error} (${ej.nombre})` };
          }
          totalPyramidsValidated++;
        }

        if (ej.sistemaEntrenamiento === "GVT_10X10") {
          if (expectedTipo !== "INTERMEDIO" || nivel.trimestre === 1 || nivel.trimestre === 2) {
            return {
              valid: false,
              error: `GVT_10X10 no está autorizado en ${expectedTipo} Trimestre ${nivel.trimestre || "-"} (${ej.nombre}).`,
            };
          }
          if (targetMeta.usarVarianteConservadora) {
            return {
              valid: false,
              error: `GVT 10x10 rechazado por restricciones de seguridad, capacidad física baja o inactividad reciente (${ej.nombre}).`,
            };
          }
          if (ej.esTrabajoComplementario) {
            return {
              valid: false,
              error: `Un ejercicio complementario ("${ej.nombre}") no debe etiquetarse como GVT_10X10; utilice volumen separado.`,
            };
          }
          if (ej.series < 8 || ej.series > 10) {
            return {
              valid: false,
              error: `El bloque GVT_10X10 en "${ej.nombre}" debe prescribir protocolo 10x10 (recibido series=${ej.series}).`,
            };
          }
          gvtExercisesInSession++;
          totalGvtExercisesInPlan++;
        }

        if (
          ej.sistemaEntrenamiento === "SUPERSERIE" ||
          ej.sistemaEntrenamiento === "SERIE_COMPUESTA" ||
          ej.sistemaEntrenamiento === "SERIE_GIGANTE"
        ) {
          sessionAdvancedSystems.add(ej.sistemaEntrenamiento);
        }
      }
    }

    // Reglas GVT a nivel de sesión
    if (gvtExercisesInSession > 1) {
      return {
        valid: false,
        error: `No se debe aplicar GVT 10x10 de forma indiscriminada en "${sesion.nombre}" (${gvtExercisesInSession} ejercicios marcados con GVT). Máximo 1 ejercicio principal GVT por sesión.`,
      };
    }
    if (gvtExercisesInSession >= totalEj) {
      return {
        valid: false,
        error: `GVT 10x10 aplicado a todos los ejercicios de "${sesion.nombre}"; se requiere trabajo complementario con volumen separado.`,
      };
    }

    // Regla Avanzado: no aplicar los tres sistemas avanzados simultáneamente en una misma sesión
    if (expectedTipo === "AVANZADO" && sessionAdvancedSystems.size >= 3) {
      return {
        valid: false,
        error: `No se deben mezclar simultáneamente SUPERSERIE, SERIE_COMPUESTA y SERIE_GIGANTE en "${sesion.nombre}".`,
      };
    }

    // Validación estructural de agrupacionesMetodologicas en sesión
    for (const grp of sesion.agrupacionesMetodologicas || []) {
      const sys = grp.sistemaEntrenamiento;
      if (!allowedSystems.has(sys)) {
        return {
          valid: false,
          error: `Agrupación "${grp.grupoId}" usa sistema ${sys} no autorizado para ${expectedTipo}.`,
        };
      }
      detectedSystemsInSessions.add(sys);

      const resolvedGroupExercises: Array<(typeof sesion.ejercicios)[number]> = [];
      for (const member of grp.ejerciciosGrupo) {
        const found =
          (member.ejercicioId && sessionById.get(member.ejercicioId)) ||
          sessionByNormName.get(normalizeExerciseName(member.nombre));
        if (!found) {
          return {
            valid: false,
            error: `La agrupación "${grp.grupoId}" (${sesion.nombre}) referencia el ejercicio "${member.nombre}" que no pertenece a la sesión.`,
          };
        }
        resolvedGroupExercises.push(found);
      }

      if (sys === "ANTAGONISTA") {
        if (resolvedGroupExercises.length !== 2) {
          return {
            valid: false,
            error: `El sistema ANTAGONISTA "${grp.grupoId}" requiere una pareja de exactamente 2 ejercicios (recibidos: ${resolvedGroupExercises.length}).`,
          };
        }
        if (
          !areExercisesCompatibleAntagonists(
            resolvedGroupExercises[0],
            resolvedGroupExercises[1]
          )
        ) {
          return {
            valid: false,
            error: `Pareja antagonista incoherente en "${grp.grupoId}" (${sesion.nombre}): "${resolvedGroupExercises[0].nombre}" y "${resolvedGroupExercises[1].nombre}" no representan grupos opuestos.`,
          };
        }
      } else if (sys === "GVT_10X10") {
        if (targetMeta.usarVarianteConservadora) {
          return {
            valid: false,
            error: `Agrupación GVT_10X10 no permitida por restricciones físicas o inactividad prolongada (${grp.grupoId}).`,
          };
        }
        if (containsUnfoundedAbsoluteLoad(grp.cargaConservadora)) {
          return {
            valid: false,
            error: `La cargaConservadora GVT no debe inventar pesos absolutos o %1RM ("${grp.cargaConservadora}").`,
          };
        }
      } else if (sys === "SUPERSERIE") {
        if (resolvedGroupExercises.length !== 2) {
          return {
            valid: false,
            error: `La SUPERSERIE "${grp.grupoId}" requiere exactamente 2 ejercicios consecutivos.`,
          };
        }
        if (
          !areExercisesCompatibleAntagonists(
            resolvedGroupExercises[0],
            resolvedGroupExercises[1]
          )
        ) {
          return {
            valid: false,
            error: `No confundir SUPERSERIE con SERIE_COMPUESTA en "${grp.grupoId}" (${sesion.nombre}): ambos ejercicios trabajan el mismo patrón muscular.`,
          };
        }
      } else if (sys === "SERIE_COMPUESTA") {
        if (resolvedGroupExercises.length !== 2) {
          return {
            valid: false,
            error: `La SERIE_COMPUESTA "${grp.grupoId}" requiere exactamente 2 ejercicios consecutivos del mismo grupo o región muscular.`,
          };
        }
        if (!areExercisesSameMuscleOrRegion(resolvedGroupExercises)) {
          return {
            valid: false,
            error: `SERIE_COMPUESTA inválida en "${grp.grupoId}": "${resolvedGroupExercises[0].nombre}" y "${resolvedGroupExercises[1].nombre}" no pertenecen al mismo grupo o región muscular.`,
          };
        }
      } else if (sys === "SERIE_GIGANTE") {
        if (resolvedGroupExercises.length < 3) {
          return {
            valid: false,
            error: `La SERIE_GIGANTE "${grp.grupoId}" requiere al menos 3 ejercicios consecutivos (recibidos: ${resolvedGroupExercises.length}).`,
          };
        }
        if (targetMeta.usarVarianteConservadora) {
          return {
            valid: false,
            error: `SERIE_GIGANTE rechazada por restricciones físicas, capacidad baja o inactividad reciente (${grp.grupoId}).`,
          };
        }
        if (!areExercisesSameMuscleOrRegion(resolvedGroupExercises)) {
          return {
            valid: false,
            error: `SERIE_GIGANTE inválida en "${grp.grupoId}": sus ejercicios deben enfocarse en el mismo grupo muscular o región relacionada.`,
          };
        }
        if (
          typeof grp.descansoEntreEjerciciosSegundos === "number" &&
          grp.descansoEntreEjerciciosSegundos > 30
        ) {
          return {
            valid: false,
            error: `SERIE_GIGANTE "${grp.grupoId}" requiere descansos mínimos entre ejercicios (<= 30s, recibido ${grp.descansoEntreEjerciciosSegundos}s).`,
          };
        }
      } else if (
        sys === "PIRAMIDAL_ASCENDENTE" ||
        sys === "PIRAMIDAL_DESCENDENTE"
      ) {
        for (const ex of resolvedGroupExercises) {
          if (ex.seriesProgresion) {
            const check = validatePyramidProgression({
              sistema: sys,
              seriesProgresion: ex.seriesProgresion,
            });
            if (!check.valid) {
              return { valid: false, error: `${check.error} (${grp.grupoId})` };
            }
            totalPyramidsValidated++;
          }
        }
      }
    }
  }

  if (totalGvtExercisesInPlan > 2) {
    return {
      valid: false,
      error: `Uso excesivo de GVT_10X10 en el microciclo (${totalGvtExercisesInPlan} bloques GVT). El sistema alemán debe aplicarse selectivamente en grupos prioritarios.`,
    };
  }

  if (expectedTipo === "INICIAL" && totalPyramidsValidated === 0) {
    return {
      valid: false,
      error:
        "El nivel INICIAL debe incluir prescripción piramidal estructurada serie por serie (seriesProgresion en pirámide ascendente/descendente).",
    };
  }

  for (const declaredSys of nivel.sistemasAplicados) {
    if (!detectedSystemsInSessions.has(declaredSys)) {
      return {
        valid: false,
        error: `El nivel declara "${declaredSys}" en sistemasAplicados pero ninguna sesión o agrupación lo ejecuta estructuralmente.`,
      };
    }
  }

  return { valid: true };
}

function validateNutritionCompleteness(
  planAlimentacion: PlanAlimentacionJSON
): IntegralValidationResult {
  if (!Array.isArray(planAlimentacion.recetas) || planAlimentacion.recetas.length < 20) {
    return {
      valid: false,
      error: `El plan nutricional debe contener al menos 20 recetas completas (recibidas: ${planAlimentacion.recetas?.length || 0}).`,
    };
  }

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  for (const receta of planAlimentacion.recetas) {
    const idNorm = receta.idReceta.trim().toLowerCase();
    const nameNorm = receta.nombre.trim().toLowerCase();
    if (seenIds.has(idNorm)) {
      return { valid: false, error: `ID de receta duplicado: ${receta.idReceta}.` };
    }
    if (seenNames.has(nameNorm)) {
      return { valid: false, error: `Nombre de receta duplicado: ${receta.nombre}.` };
    }
    seenIds.add(idNorm);
    seenNames.add(nameNorm);

    const hasIngredientes =
      (Array.isArray(receta.ingredientesDetalle) && receta.ingredientesDetalle.length > 0) ||
      (Array.isArray(receta.ingredientes) && receta.ingredientes.length > 0);
    if (
      !hasIngredientes ||
      !receta.macrosPorcion ||
      !Array.isArray(receta.instrucciones) ||
      receta.instrucciones.length === 0
    ) {
      return {
        valid: false,
        error: `Receta incompleta detectada ("${receta.nombre}"): faltan ingredientes, macronutrientes o instrucciones.`,
      };
    }
  }

  return { valid: true };
}

/**
 * Validación temprana por rama en flujo paralelo (`training_current_level` o `nutrition`).
 */
export function validateTrainingBranchForTarget(
  rawText: string,
  input: PlanningAIInput,
  catalog?: CatalogExerciseItem[]
): { valid: boolean; data?: TrainingAIOutput; error?: string; rawJson?: any } {
  const parsed = parseAndValidateTrainingAIOutput(rawText);
  if (!parsed.success || !parsed.data) {
    return { valid: false, error: parsed.error, rawJson: parsed.rawJson };
  }

  const targetMeta = resolveTargetMethodologyFromInput(input);
  const check = validateTrainingStructureAgainstTarget({
    planEntrenamiento: parsed.data.planEntrenamiento,
    metadataNivel: parsed.data.metadataGeneracion.nivelInicialRecomendado,
    metadataNivelTipo: parsed.data.metadataGeneracion.nivelTipoObjetivo,
    input,
    nivelObjetivoGeneracion: targetMeta.nivelObjetivoGeneracion,
    nivelTipoObjetivo: targetMeta.nivelTipoObjetivo,
    catalog,
  });

  if (!check.valid) {
    return { valid: false, error: check.error, rawJson: parsed.rawJson };
  }

  return { valid: true, data: parsed.data, rawJson: parsed.rawJson };
}

export function validateNutritionBranchCompleteness(
  rawText: string
): { valid: boolean; data?: NutritionAIOutput; error?: string; rawJson?: any } {
  const parsed = parseAndValidateNutritionAIOutput(rawText);
  if (!parsed.success || !parsed.data) {
    return { valid: false, error: parsed.error, rawJson: parsed.rawJson };
  }

  const check = validateNutritionCompleteness(parsed.data.planAlimentacion);
  if (!check.valid) {
    return { valid: false, error: check.error, rawJson: parsed.rawJson };
  }

  return { valid: true, data: parsed.data, rawJson: parsed.rawJson };
}

/**
 * Unifica las salidas validadas de `training_current_level` y `nutrition` en PlanningAIOutput
 * sin conservar niveles adicionales y ejecutando validación Zod integral.
 */
export function unifyAndValidateSplitAIOutput(
  trainingData: TrainingAIOutput,
  nutritionData: NutritionAIOutput
): ParseResult {
  const combinedCandidate = {
    metadataGeneracion: trainingData.metadataGeneracion,
    planEntrenamiento: {
      ...trainingData.planEntrenamiento,
      niveles: trainingData.planEntrenamiento.niveles.slice(0, 1),
    },
    planAlimentacion: nutritionData.planAlimentacion,
    evaluacionSeguridad: {
      requiresHumanReview:
        Boolean(trainingData.evaluacionSeguridad.requiresHumanReview) ||
        Boolean(nutritionData.evaluacionSeguridad.requiresHumanReview),
      banderasAdvertencia: Array.from(
        new Set([
          ...(trainingData.evaluacionSeguridad.banderasAdvertencia || []),
          ...(nutritionData.evaluacionSeguridad.banderasAdvertencia || []),
        ])
      ),
      observacionesMedicasDeclaradas:
        trainingData.evaluacionSeguridad.observacionesMedicasDeclaradas || "",
      alergiasDetectadasYMitigadas: Array.from(
        new Set(nutritionData.evaluacionSeguridad.alergiasDetectadasYMitigadas || [])
      ),
    },
  };

  const integralValidation = planningAIOutputSchema.safeParse(combinedCandidate);
  if (!integralValidation.success) {
    const errorMessages = integralValidation.error.issues.map(
      (issue) => `[${issue.path.join(".") || "root"}]: ${issue.message}`
    );
    return {
      success: false,
      rawJson: combinedCandidate,
      error: `La respuesta IA unificada no cumple con la estructura requerida:\n- ${errorMessages.slice(0, 5).join("\n- ")}`,
      validationDetails: integralValidation.error.format(),
    };
  }

  return {
    success: true,
    data: integralValidation.data,
    rawJson: combinedCandidate,
  };
}

/**
 * Validación integral estricta posterior a la unificación y reconciliación del catálogo.
 */
export function validateIntegralSingleLevelOutput(params: {
  output: PlanningAIOutput;
  input: PlanningAIInput;
  nivelObjetivoGeneracion: number;
  catalog?: CatalogExerciseItem[];
  reconciliationStats?: {
    sinReconocer: number;
    inactivosDetectados: number;
    discrepanciasDetectadas: number;
  };
}): IntegralValidationResult {
  const { output, input, nivelObjetivoGeneracion, catalog, reconciliationStats } = params;

  const schemaCheck = planningAIOutputSchema.safeParse(output);
  if (!schemaCheck.success) {
    const issue = schemaCheck.error.issues[0];
    return {
      valid: false,
      error: issue ? `[${issue.path.join(".") || "root"}]: ${issue.message}` : "Contrato Zod inválido.",
    };
  }

  if (reconciliationStats) {
    if (reconciliationStats.discrepanciasDetectadas > 0) {
      return {
        valid: false,
        error: `Reconciliación fallida: se detectaron ${reconciliationStats.discrepanciasDetectadas} discrepancia(s) entre UUID y nombre de ejercicio.`,
      };
    }
    if (reconciliationStats.inactivosDetectados > 0) {
      return {
        valid: false,
        error: `Catálogo inválido: se prescribieron ${reconciliationStats.inactivosDetectados} ejercicio(s) inactivo(s).`,
      };
    }
    if (catalog && catalog.length > 0 && reconciliationStats.sinReconocer > 0) {
      return {
        valid: false,
        error: `Catálogo inválido: ${reconciliationStats.sinReconocer} ejercicio(s) no existen en el catálogo activo.`,
      };
    }
  }

  const targetMeta = resolveTargetMethodologyFromInput(input);
  const trainCheck = validateTrainingStructureAgainstTarget({
    planEntrenamiento: output.planEntrenamiento,
    metadataNivel: output.metadataGeneracion.nivelInicialRecomendado,
    metadataNivelTipo: output.metadataGeneracion.nivelTipoObjetivo,
    input,
    nivelObjetivoGeneracion,
    nivelTipoObjetivo: targetMeta.nivelTipoObjetivo,
    catalog,
  });
  if (!trainCheck.valid) return trainCheck;

  const nutCheck = validateNutritionCompleteness(output.planAlimentacion);
  if (!nutCheck.valid) return nutCheck;

  return { valid: true };
}
