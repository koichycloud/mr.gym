/**
 * PRUEBAS AUTOMATIZADAS — REDISEÑO RESPONSIVE DE PROPUESTAS IA (VISTA SOCIO VS VISTA ENTRENADOR)
 *
 * Verifica contra base local mr_gym_dev + SSR real de componentes React:
 * 1. Acceso y roles: socio ve solo su programa autorizado y su nivel actual asignado;
 *    nunca ve niveles futuros ni propuestas GENERADO; no hay candados/medallas/gamificación;
 *    entrenador autorizado ve los 6 niveles con nivelInicialRecomendado abierto inicialmente;
 *    acceso no autorizado bloqueado en server actions.
 * 2. Presentación: resumen compacto, tarjetas de sesión, ejercicios completos (series/reps/descanso/tempo/RPE),
 *    recetas completas agrupadas con detalle desplegable, evaluación de seguridad visible inmediatamente.
 * 3. Contrato responsive: tarjetas móviles sin tabla rígida horizontal, títulos con break-words,
 *    modal sin alturas fijas que oculten contenido ni pie flotante superpuesto.
 * 4. Integridad: consultar propuestas/secciones no escribe en GeneracionIA, AuditLog ni materializa planes; HITL intacto.
 */

process.env.AUTH_BYPASS_FOR_TEST = "true";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import prisma from "@/lib/prisma";
import { setTestAuthContext } from "@/lib/auth-utils";
import {
  buildProposalPresentation,
  canManagePlanning,
  isProposalAuthorizedForSocio,
  resolveProposalViewerRole,
} from "@/lib/proposal-presenter";
import {
  obtenerGeneracionesSocio,
  obtenerGeneracionPorId,
  aprobarGeneracionIA,
} from "@/app/actions/planes-ia";
import {
  getDetallePlanEntrenamientoActivo,
  getDetallePlanAlimentacionActivo,
} from "@/app/actions/operaciones-planes";
import ProposalViewerModal from "@/app/components/planificacion/ProposalViewerModal";

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function buildSampleRawOutput() {
  const niveles = [1, 2, 3, 4, 5, 6].map((num) => ({
    numeroNivel: num,
    nombreNivel: `Fase Técnica Nivel ${num} con Control Biomecánico Prolongado`,
    objetivoEspecifico: `Consolidación motriz y tolerancia progresiva correspondiente al Nivel ${num}.`,
    duracionSugeridaSemanas: 4,
    criteriosDeProgreso: `RPE estable 7-8 y técnica limpia durante 3 semanas en Nivel ${num}.`,
    criteriosDeRegresion: `Fatiga persistente o molestia articular al ejecutar sesiones del Nivel ${num}.`,
    sesiones: [1, 2, 3].map((sNum) => ({
      dia: `Día ${sNum}`,
      nombre: `Sesión ${sNum} Nivel ${num} - Enfoque Integral`,
      enfoque: sNum === 1 ? "Tren Inferior y Core" : sNum === 2 ? "Empuje y Estabilidad" : "Tracción y Postura",
      duracionEstimadaMinutos: 55,
      calentamiento: "8 min de movilidad escapular y activación progresiva sin carga axial.",
      vueltaALaCalma: "5 min de respiración diafragmática y estiramiento suave.",
      ejercicios: [
        {
          nombre: `Sentadilla Goblet Controlada N${num}-S${sNum}`,
          grupoMuscular: "Cuádriceps / Glúteo",
          series: 4,
          repeticiones: "10-12",
          descansoSegundos: 75,
          tempo: "3-1-1-0",
          rpe: 7.5,
          instrucciones: "Mantener el torso erguido, rodillas alineadas con la punta de los pies y pausa de 1 segundo abajo.",
        },
        {
          nombre: `Remo con Mancuerna Unilateral N${num}-S${sNum}`,
          grupoMuscular: "Espalda / Dorsal",
          series: 3,
          repeticiones: "12 por lado",
          descansoSegundos: 60,
          tempo: "2-1-2",
          rpe: 8,
          instrucciones: "Evitar rotación lumbar, llevar el codo hacia la cadera de forma controlada.",
        },
      ],
    })),
  }));

  return {
    metadataGeneracion: {
      resumenEstrategia:
        "Planificación progresiva orientada a recomposición corporal protegiendo zona lumbar L5-S1 y excluyendo lácteos.",
      nivelInicialRecomendado: 2,
      justificacionNivelInicial:
        "Socio con experiencia previa moderada (8 meses); inicia en Nivel 2 manteniendo control técnico.",
      versionSchema: "2.0",
    },
    evaluacionSeguridad: {
      requiresHumanReview: true,
      nivelRiesgo: "MODERADO",
      banderasAdvertencia: [
        "Protusión lumbar L5-S1: evitar carga axial elevada sobre columna.",
        "Intolerancia severa a lactosa y maní declarada en evaluación.",
      ],
      alergiasDetectadasYMitigadas: [
        "Lactosa sustituida por bebidas vegetales fortificadas",
        "Maní excluido completamente del recetario",
      ],
    },
    planEntrenamiento: {
      titulo: "Programa Personalizado de Recomposición Segura",
      descripcionGeneral: "Progresión estructurada de fuerza funcional e hipertrofia controlada.",
      splitSugerido: "Full Body Balanceado",
      frecuenciaSemanal: 3,
      niveles,
    },
    planAlimentacion: {
      titulo: "Pauta Nutricional Alta en Fibra Sin Lácteos",
      descripcionGeneral: "Distribución práctica equilibrada sin maní ni derivados lácteos.",
      objetivosNutricionalesDiarios: {
        caloriasObjetivoKcal: 2150,
        proteinasObjetivoG: 155,
        carbohidratosObjetivoG: 225,
        grasasObjetivoG: 65,
        resumenEstrategiaNutricional: "Déficit ligero sostenible preservando masa magra.",
      },
      lineamientosGenerales: [
        "Priorizar proteínas magras en cada comida principal.",
        "Acompañar almuerzo y cena con vegetales fibrosos.",
        "Evitar estrictamente lácteos y maní en preparaciones.",
      ],
      recomendacionHidratacion: "Consumir entre 2.5 y 3.0 litros diarios distribuidos durante el día.",
      recetas: [
        {
          idReceta: "REC-01",
          nombre: "Bowl Energético de Avena con Leche de Almendras y Chía",
          momentoSugerido: "DESAYUNO",
          tiempoPreparacionMinutos: 10,
          porcion: { descripcion: "1 bowl grande (380g)" },
          macrosPorcion: { caloriasKcal: 420, proteinasG: 22, carbohidratosG: 54, grasasG: 12 },
          ingredientesDetalle: [
            { nombre: "Avena tradicional", cantidad: 60, unidad: "g" },
            { nombre: "Bebida vegetal de almendras sin azúcar", cantidad: 250, unidad: "ml" },
            { nombre: "Semillas de chía", cantidad: 15, unidad: "g" },
          ],
          instrucciones: [
            "Cocinar la avena con la bebida de almendras durante 5 minutos.",
            "Incorporar las semillas de chía y dejar reposar 3 minutos antes de servir.",
          ],
          opcionesSustitucion: "Cambiar almendras por bebida de soya sin azúcar.",
          beneficioClave: "Aporte sostenido de energía sin lactosa.",
        },
        {
          idReceta: "REC-02",
          nombre: "Pechuga a la Plancha con Quinua y Brócoli al Vapor",
          momentoSugerido: "ALMUERZO",
          tiempoPreparacionMinutos: 25,
          porcion: { descripcion: "1 plato completo (450g)" },
          macrosPorcion: { caloriasKcal: 580, proteinasG: 48, carbohidratosG: 56, grasasG: 16 },
          ingredientesDetalle: [
            { nombre: "Pechuga de pollo", cantidad: 180, unidad: "g" },
            { nombre: "Quinua cocida", cantidad: 150, unidad: "g" },
            { nombre: "Brócoli", cantidad: 120, unidad: "g" },
          ],
          instrucciones: [
            "Sazonar el pollo con hierbas finas y cocinar a la plancha 6 min por lado.",
            "Servir junto a la quinua cocida y el brócoli al vapor.",
          ],
          opcionesSustitucion: "Reemplazar quinua por camote cocido.",
          beneficioClave: "Alta saciedad y perfil completo de aminoácidos.",
        },
        {
          idReceta: "REC-03",
          nombre: "Salmón al Horno con Espárragos y Puré de Coliflor",
          momentoSugerido: "CENA",
          tiempoPreparacionMinutos: 20,
          porcion: { descripcion: "1 plato principal (360g)" },
          macrosPorcion: { caloriasKcal: 490, proteinasG: 38, carbohidratosG: 20, grasasG: 28 },
          ingredientesDetalle: [
            { nombre: "Filete de salmón", cantidad: 160, unidad: "g" },
            { nombre: "Espárragos frescos", cantidad: 120, unidad: "g" },
          ],
          instrucciones: ["Hornear a 190°C por 15 minutos con limón y pimienta."],
          opcionesSustitucion: "Sustituir salmón por filete de trucha.",
          beneficioClave: "Ácidos grasos omega-3 para recuperación.",
        },
        {
          idReceta: "REC-04",
          nombre: "Batido Post-Entreno de Soya con Plátano",
          momentoSugerido: "SNACK_POST",
          tiempoPreparacionMinutos: 5,
          porcion: { descripcion: "1 vaso (350ml)" },
          macrosPorcion: { caloriasKcal: 260, proteinasG: 24, carbohidratosG: 34, grasasG: 3 },
          ingredientesDetalle: [
            { nombre: "Proteína aislada vegetal sin lactosa", cantidad: 30, unidad: "g" },
            { nombre: "Plátano maduro", cantidad: 1, unidad: "unidad" },
          ],
          instrucciones: ["Licuar todo con agua fría hasta obtener mezcla homogénea."],
          opcionesSustitucion: "Cambiar plátano por frutos rojos.",
          beneficioClave: "Rápida absorción post entrenamiento sin derivados lácteos.",
        },
      ],
    },
  };
}

async function runTests() {
  let passed = 0;
  const ok = (label: string) => {
    passed += 1;
    console.log(`  ✓ ${label}`);
  };

  // Verificar entorno BD local estrictamente
  const dbUrl = process.env.DATABASE_URL || "";
  assert(
    dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1") || dbUrl.includes("mr_gym_dev"),
    "La prueba solo puede ejecutarse contra base local mr_gym_dev."
  );
  ok("Entorno verificado contra BD local (mr_gym_dev)");

  const rawOutput = buildSampleRawOutput();
  const baseGeneracion = {
    id: "gen-test-ui-001",
    socioId: "soc-test-001",
    numeroGeneracion: 11,
    estado: "GENERADO",
    modeloUtilizado: "gemini-3.6-flash",
    requiresHumanReview: true,
    banderasAdvertencia: rawOutput.evaluacionSeguridad.banderasAdvertencia,
    createdAt: new Date("2026-12-07T21:30:00Z"),
    inputSnapshot: {
      objetivos: {
        objetivoPrincipal: "RECOMPOSICION",
        nivel: "INTERMEDIO",
        diasPorSemana: 3,
        duracionMinutos: 55,
      },
      entrenamiento: {
        lesionesDeclaradas: "Protusión lumbar L5-S1 sin carga axial",
        ejerciciosEvitados: "Peso muerto convencional pesado",
      },
      alimentacion: {
        alergiasDeclaradas: "Lactosa y maní",
        alimentosEvitados: "Leche entera, maní",
      },
    },
    rawOutput,
  };

  const socioInfo = {
    id: "soc-test-001",
    nombres: "Lucía",
    apellidos: "Mendoza",
    codigo: "000901",
  };

  // --------------------------------------------------------------------------
  // GRUPO 1: ROLES Y CONTROL DE ACCESO EN PRESENTADOR Y COMPONENTES
  // --------------------------------------------------------------------------
  assert(
    canManagePlanning({ userRole: "RECEPCION", permissions: [] }) === false,
    "permissions vacíos sin admin ya NO concede gestión"
  );
  assert(
    canManagePlanning({ userRole: "SOCIO", permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"], isAdmin: true }) === false,
    "Rol SOCIO jamás puede escalar a canManage"
  );
  assert(
    canManagePlanning({ userRole: "ENTRENADOR", permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"] }) === true,
    "Entrenador con PLANES_PERSONALIZADOS_GESTIONAR tiene permiso de gestión"
  );
  assert(
    resolveProposalViewerRole({ userRole: "SOCIO", permissions: ["ADMIN"], isAuthorizedStaff: true }) === "socio",
    "resolveProposalViewerRole bloquea siempre al rol SOCIO en vista socio"
  );
  assert(
    resolveProposalViewerRole({ userRole: "ADMIN", permissions: [], isAdmin: true }) === "trainer",
    "Administrador autorizado resuelve a vista trainer"
  );
  ok("1a. Resolución estricta de roles sin asumir permisos visuales ni escalar privilegios");

  assert(!isProposalAuthorizedForSocio(baseGeneracion), "GENERADO no está autorizado como programa vigente");
  assert(
    isProposalAuthorizedForSocio({ ...baseGeneracion, estado: "APROBADO", activo: true }),
    "APROBADO activo sí es programa vigente"
  );
  assert(
    !isProposalAuthorizedForSocio({ ...baseGeneracion, estado: "APROBADO", activo: false }),
    "APROBADO archivado/inactivo (activo=false) no es programa vigente"
  );

  const socioDraftView = buildProposalPresentation({
    generacion: baseGeneracion,
    authContext: { userRole: "SOCIO", permissions: [] },
    socioInfo,
  });
  assert(
    socioDraftView.socioPendingNotice !== null &&
      socioDraftView.training.nivelesVisibles.length === 0 &&
      socioDraftView.nutrition.recetas.length === 0,
    "Propuesta GENERADO vista como socio no expone niveles, rutinas ni recetas y muestra aviso pendiente"
  );
  ok("1b. Propuesta GENERADO no se confunde con programa aprobado para el socio");

  const socioApprovedView = buildProposalPresentation({
    generacion: {
      ...baseGeneracion,
      estado: "APROBADO",
      activo: true,
      nivelActual: 2,
    },
    authContext: { userRole: "SOCIO", permissions: [] },
    socioInfo,
  });
  assert(
    socioApprovedView.viewerRole === "socio" &&
      socioApprovedView.training.nivelesVisibles.length === 1 &&
      socioApprovedView.training.nivelesVisibles[0].numeroNivel === 2 &&
      socioApprovedView.training.nivelesVisibles[0].criteriosDeProgreso === null &&
      socioApprovedView.training.nivelesVisibles[0].criteriosDeRegresion === null,
    "Socio autorizado visualiza EXCLUSIVAMENTE su nivel asignado (Nivel 2), sin niveles futuros"
  );

  const socioApprovedHtml = renderToStaticMarkup(
    React.createElement(ProposalViewerModal, {
      generacion: {
        ...baseGeneracion,
        estado: "APROBADO",
        activo: true,
        nivelActual: 2,
      },
      onClose: () => {},
      canManage: true, // aunque alguien pase canManage=true erróneamente, userRole="SOCIO" domina
      userRole: "SOCIO",
      socioInfo,
      initialTab: "entrenamiento",
    })
  );

  const socioDefaultHtml = renderToStaticMarkup(
    React.createElement(ProposalViewerModal, {
      generacion: {
        ...baseGeneracion,
        estado: "APROBADO",
        activo: true,
        nivelActual: 2,
      },
      onClose: () => {},
      canManage: true,
      userRole: "SOCIO",
      socioInfo,
    })
  );
  assert(
    socioDefaultHtml.includes('data-testid="safety-panel-socio"') &&
      socioDefaultHtml.indexOf('data-testid="tab-proposal-seguridad"') <
        socioDefaultHtml.indexOf('data-testid="tab-proposal-entrenamiento"') &&
      socioDefaultHtml.indexOf('data-testid="tab-proposal-entrenamiento"') <
        socioDefaultHtml.indexOf('data-testid="tab-proposal-alimentacion"'),
    "En vista de socio al abrir sin initialTab predomina Seguridad en orden Seguridad -> Entrenamiento -> Alimentación"
  );

  const forbiddenSocioPatterns = [
    "Fase Técnica Nivel 1",
    "Fase Técnica Nivel 3",
    "Fase Técnica Nivel 4",
    "Fase Técnica Nivel 5",
    "Fase Técnica Nivel 6",
    "Sentadilla Goblet Controlada N3",
    "Niveles previstos",
    "desbloqu",
    "candado",
    "medalla",
    "Aprobar Propuesta",
    "Rechazar",
  ];
  for (const pat of forbiddenSocioPatterns) {
    assert(
      !socioApprovedHtml.toLowerCase().includes(pat.toLowerCase()),
      `HTML del socio no debe contener '${pat}'`
    );
  }
  assert(
    socioApprovedHtml.includes("Sentadilla Goblet Controlada N2-S1") &&
      socioApprovedHtml.includes("Nivel actual asignado: Nivel 2"),
    "HTML del socio sí muestra su nivel asignado vigente y sus ejercicios"
  );
  ok("1c. Render SSR de socio oculta niveles futuros, botones staff y toda metáfora de videojuego");

  // --------------------------------------------------------------------------
  // GRUPO 2: VISTA DEL ENTRENADOR (6 NIVELES, RESUMEN, SEGURIDAD, RECETAS)
  // --------------------------------------------------------------------------
  const trainerView = buildProposalPresentation({
    generacion: baseGeneracion,
    authContext: { userRole: "ENTRENADOR", permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"] },
    socioInfo,
  });
  assert(
    trainerView.viewerRole === "trainer" &&
      trainerView.training.nivelesVisibles.length === 6 &&
      trainerView.training.nivelInicialRecomendado === 2 &&
      trainerView.training.defaultOpenLevel === 2 &&
      trainerView.nutrition.recetas.length === 4 &&
      trainerView.safety.requiresHumanReview === true &&
      trainerView.safety.banderasAdvertencia.length === 2 &&
      trainerView.safety.alergiasDetectadasYMitigadas.length === 2,
    "Vista entrenador conserva los 6 niveles, nivelInicialRecomendado=2 abierto por defecto, 4 recetas y seguridad completa"
  );

  // Pestaña inicial por defecto: Seguridad (orden Seguridad -> Entrenamiento -> Alimentación)
  const trainerDefaultHtml = renderToStaticMarkup(
    React.createElement(ProposalViewerModal, {
      generacion: baseGeneracion,
      onClose: () => {},
      onApprove: () => {},
      onReject: () => {},
      onArchive: () => {},
      canManage: true,
      userRole: "ENTRENADOR",
      permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
      socioInfo,
    })
  );
  const segTabPos = trainerDefaultHtml.indexOf('data-testid="tab-proposal-seguridad"');
  const entTabPos = trainerDefaultHtml.indexOf('data-testid="tab-proposal-entrenamiento"');
  const aliTabPos = trainerDefaultHtml.indexOf('data-testid="tab-proposal-alimentacion"');
  assert(
    segTabPos !== -1 && entTabPos > segTabPos && aliTabPos > entTabPos,
    "Orden de pestañas exacto: Seguridad -> Entrenamiento -> Alimentación"
  );
  assert(
    trainerDefaultHtml.includes('aria-selected="true" data-testid="tab-proposal-seguridad"') &&
      trainerDefaultHtml.includes('aria-selected="false" data-testid="tab-proposal-entrenamiento"') &&
      trainerDefaultHtml.includes('aria-selected="false" data-testid="tab-proposal-alimentacion"') &&
      trainerDefaultHtml.includes('data-testid="safety-panel-trainer"'),
    "La pestaña Seguridad aparece seleccionada por defecto al abrir una propuesta"
  );
  assert(
    trainerDefaultHtml.includes('data-testid="header-requires-review-badge"') &&
      trainerDefaultHtml.includes("Revisión Requerida") &&
      trainerDefaultHtml.includes('data-testid="seguridad-alert-counter"') &&
      trainerDefaultHtml.includes(">2<"),
    "Encabezado conserva distintivo compacto Revisión Requerida y contador de alertas (2) asociado a Seguridad"
  );
  assert(
    trainerDefaultHtml.includes("Evaluación de Seguridad: Revisión Humana Requerida") &&
      trainerDefaultHtml.includes("HITL Obligatorio") &&
      trainerDefaultHtml.includes("Riesgo: MODERADO") &&
      trainerDefaultHtml.includes("Protusión lumbar L5-S1") &&
      trainerDefaultHtml.includes("Lactosa y maní") &&
      trainerDefaultHtml.includes("Lactosa sustituida por bebidas vegetales") &&
      trainerDefaultHtml.includes("Peso muerto convencional pesado"),
    "Pestaña Seguridad conserva todas las advertencias, lesiones, alergias, mitigaciones, nivelRiesgo y HITL"
  );
  assert(
    !trainerDefaultHtml.includes('data-testid="training-section-trainer"') &&
      !trainerDefaultHtml.includes('data-testid="nutrition-section-trainer"'),
    "Al abrir en Seguridad no se expanden las secciones de Entrenamiento ni Alimentación"
  );

  // Pestaña Entrenamiento: inicia directo con Objetivo/Frecuencia/Nivel/Resumen/Sesiones sin paneles repetidos de seguridad
  const trainerHtml = renderToStaticMarkup(
    React.createElement(ProposalViewerModal, {
      generacion: baseGeneracion,
      onClose: () => {},
      onApprove: () => {},
      onReject: () => {},
      onArchive: () => {},
      canManage: true,
      userRole: "ENTRENADOR",
      permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
      socioInfo,
      initialTab: "entrenamiento",
    })
  );
  assert(
    trainerHtml.includes("Lucía Mendoza") &&
      trainerHtml.includes("000901") &&
      trainerHtml.includes("Objetivo") &&
      trainerHtml.includes("Frecuencia Semanal") &&
      trainerHtml.includes("Nivel inicial recomendado: Nivel 2") &&
      trainerHtml.includes("Planificación de progresión") &&
      trainerHtml.includes("Evaluación para progresión") &&
      trainerHtml.includes("Sentadilla Goblet Controlada N2-S1") &&
      trainerHtml.includes("Tempo: 3-1-1-0") &&
      trainerHtml.includes("RPE") &&
      trainerHtml.includes("Aprobar Propuesta") &&
      trainerHtml.includes("Rechazar"),
    "Pestaña Entrenamiento inicia directamente con objetivo, frecuencia, nivel, resumen, sesiones, tempo/RPE y acciones HITL"
  );
  assert(
    trainerHtml.includes('data-testid="header-requires-review-badge"') &&
      !trainerHtml.includes('data-testid="safety-alert-banner-trainer"') &&
      !trainerHtml.includes('data-testid="safety-panel-trainer"') &&
      !trainerHtml.includes("Protusión lumbar L5-S1") &&
      !trainerHtml.includes("Lactosa y maní") &&
      !trainerHtml.includes("Banderas de Advertencia"),
    "Pestaña Entrenamiento NO duplica paneles de lesiones, alergias, banderas ni Safety Evaluator"
  );
  assert(
    !trainerHtml.includes("Sentadilla Goblet Controlada N4-S1"),
    "En render inicial del entrenador solo el nivel inicial recomendado (N2) está expandido; N4 permanece colapsado"
  );
  assert(
    !trainerHtml.toLowerCase().includes("desbloqu") &&
      !trainerHtml.toLowerCase().includes("candado") &&
      !trainerHtml.toLowerCase().includes("medalla"),
    "Vista entrenador tampoco utiliza terminología de videojuego"
  );

  // Pestaña Alimentación: inicia directo con Objetivos diarios, lineamientos, hidratación y recetas sin paneles repetidos de seguridad
  const trainerNutritionHtml = renderToStaticMarkup(
    React.createElement(ProposalViewerModal, {
      generacion: baseGeneracion,
      onClose: () => {},
      canManage: true,
      viewerRole: "trainer",
      initialTab: "alimentacion",
      socioInfo,
    })
  );
  assert(
    trainerNutritionHtml.includes("Objetivos Nutricionales Diarios") &&
      trainerNutritionHtml.includes("Lineamientos Generales") &&
      trainerNutritionHtml.includes("Hidratación Recomendada") &&
      trainerNutritionHtml.includes("2150 kcal") &&
      trainerNutritionHtml.includes("Bowl Energético de Avena") &&
      trainerNutritionHtml.includes("Ver ingredientes y preparación") &&
      !trainerNutritionHtml.includes("Bebida vegetal de almendras sin azúcar"),
    "Vista nutrición inicia directo con macros diarios, lineamientos, hidratación y recetas colapsables"
  );
  assert(
    !trainerNutritionHtml.includes("Control de alergias e intolerancias") &&
      !trainerNutritionHtml.includes('data-testid="safety-alert-banner-trainer"') &&
      !trainerNutritionHtml.includes('data-testid="safety-panel-trainer"') &&
      !trainerNutritionHtml.includes("Protusión lumbar L5-S1") &&
      !trainerNutritionHtml.includes("Banderas de Advertencia") &&
      !trainerNutritionHtml.includes("Frecuencia Semanal"),
    "Pestaña Alimentación NO duplica paneles de alergias/seguridad ni tarjetas de entrenamiento en móvil/escritorio"
  );

  const trainerObservabilityHtml = renderToStaticMarkup(
    React.createElement(ProposalViewerModal, {
      generacion: baseGeneracion,
      onClose: () => {},
      canManage: false,
      viewerRole: "trainer",
      initialTab: "entrenamiento",
      socioInfo,
    })
  );
  assert(
    trainerObservabilityHtml.includes("Planificación de progresión") &&
      !trainerObservabilityHtml.includes("Aprobar Propuesta"),
    "Auditoría solo lectura (/admin/ia) muestra entrenamiento al personal autorizado sin botones de mutación"
  );
  ok("2. Seguridad por defecto, orden de pestañas, eliminación de duplicados y vistas validadas");

  // --------------------------------------------------------------------------
  // GRUPO 3: CONTRATO RESPONSIVE E INTEGRIDAD DE CÓDIGO
  // --------------------------------------------------------------------------
  const trainingSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/components/planificacion/ProposalTrainingSection.tsx"),
    "utf8"
  );
  const modalSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/components/planificacion/ProposalViewerModal.tsx"),
    "utf8"
  );
  const rutinasSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/components/planificacion/RutinasDetalleSection.tsx"),
    "utf8"
  );
  const recetasSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/components/planificacion/RecetasDetalleSection.tsx"),
    "utf8"
  );

  assert(
    trainingSrc.includes("md:hidden") &&
      trainingSrc.includes("hidden md:block") &&
      !trainingSrc.includes("table className") &&
      modalSrc.includes("grid-cols-3") &&
      modalSrc.includes("min-h-[44px]") &&
      modalSrc.includes("overflow-x-hidden") &&
      modalSrc.includes("flex-1 min-h-0 overflow-y-auto") &&
      rutinasSrc.includes("ProposalTrainingSection") &&
      recetasSrc.includes("ProposalNutritionSection"),
    "Componentes adaptan ejercicios en tarjetas móviles sin tablas rígidas, conservan pestañas 3x44px en móvil/escritorio y reutilizan visor unificado"
  );
  ok("3. Contrato responsive y navegación móvil/escritorio sin vistas duplicadas verificado");

  // --------------------------------------------------------------------------
  // GRUPO 4: CONTROL DE ACCESO SERVER-SIDE E INTEGRIDAD DE DATOS EN BD LOCAL
  // --------------------------------------------------------------------------
  const uniqueSuffix = Date.now().toString().slice(-6);
  const tempTrainer = await prisma.personal.create({
    data: {
      codigo: `ENT-UI-${uniqueSuffix}`,
      nombres: "Entrenador",
      apellidos: "Prueba UI",
      dni: `77${uniqueSuffix}`,
      rol: "Instructor",
      metodoPago: "MENSUAL",
      montoPago: 1500,
      horasObjetivo: 40,
      telefono: "999000111",
      activo: true,
    },
  });
  const tempSocio = await prisma.socio.create({
    data: {
      codigo: `SOC-UI-${uniqueSuffix}`,
      nombres: "Socio",
      apellidos: "Prueba UI",
      numeroDocumento: `88${uniqueSuffix}`,
      fechaNacimiento: new Date("1995-03-15"),
      sexo: "M",
      telefono: "999111222",
    },
  });
  const tempPerfil = await prisma.perfilPlanificacion.create({
    data: {
      socioId: tempSocio.id,
      entrenadorId: tempTrainer.id,
      fechaInicio: new Date(),
      objetivoPrincipal: "RECOMPOSICION",
      nivel: "INTERMEDIO",
      diasPorSemana: 3,
      duracionMinutos: 55,
      preferenciaAlimenticia: "OMNIVORO",
      lesionesReportadas: "Protusión lumbar L5-S1",
      alergiasDeclaradas: "Lactosa",
      activo: true,
      version: 1,
    },
  });
  const tempGen = await prisma.generacionIA.create({
    data: {
      socioId: tempSocio.id,
      perfilPlanificacionId: tempPerfil.id,
      entrenadorId: tempTrainer.id,
      numeroGeneracion: 1,
      modeloUtilizado: "gemini-3.6-flash",
      versionSchema: "2.0",
      estado: "GENERADO",
      requiresHumanReview: true,
      banderasAdvertencia: rawOutput.evaluacionSeguridad.banderasAdvertencia as any,
      inputSnapshot: baseGeneracion.inputSnapshot as any,
      rawOutput: rawOutput as any,
    },
  });

  try {
    // 4a. Bloqueo estricto para rol SOCIO y RECEPCION sin permisos en server actions
    setTestAuthContext({
      userId: tempSocio.id,
      name: tempSocio.codigo,
      role: "SOCIO",
      permissions: [],
    });
    const denyGens = await obtenerGeneracionesSocio(tempSocio.id);
    const denyGenDetail = await obtenerGeneracionPorId(tempGen.id);
    const denyApprove = await aprobarGeneracionIA({
      generacionId: tempGen.id,
      confirmacionRevisionHumana: true,
      observacionesEntrenador: "Intento indebido",
    });
    const denyActiveTrain = await getDetallePlanEntrenamientoActivo(tempSocio.id);
    const denyActiveNutri = await getDetallePlanAlimentacionActivo(tempSocio.id);

    assert(!denyGens.success && denyGens.error?.includes("Forbidden"), "SOCIO bloqueado en obtenerGeneracionesSocio");
    assert(!denyGenDetail.success && denyGenDetail.error?.includes("Forbidden"), "SOCIO bloqueado en obtenerGeneracionPorId");
    assert(!denyApprove.success && denyApprove.error?.includes("Forbidden"), "SOCIO bloqueado en aprobarGeneracionIA");
    assert(!denyActiveTrain.success && denyActiveTrain.error?.includes("Forbidden"), "SOCIO bloqueado en detalle entrenamiento");
    assert(!denyActiveNutri.success && denyActiveNutri.error?.includes("Forbidden"), "SOCIO bloqueado en detalle alimentación");
    ok("4a. Acceso no autorizado del rol SOCIO bloqueado en todas las server actions");

    // 4b. Entrenador autorizado consulta la propuesta en modo lectura sin mutar estado ni materializar planes
    setTestAuthContext({
      userId: "trainer-test-ui",
      name: "Entrenador Prueba",
      role: "ENTRENADOR",
      permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
    });
    const auditBefore = await prisma.auditLog.count({
      where: { detalles: { contains: tempGen.id } },
    });
    const genFetched = await obtenerGeneracionPorId(tempGen.id);
    assert(genFetched.success && genFetched.data?.id === tempGen.id, "Entrenador autorizado puede consultar la propuesta");

    // Construir vistas repetidamente (simulando abrir/cerrar secciones)
    buildProposalPresentation({
      generacion: genFetched.data,
      authContext: { userRole: "ENTRENADOR", permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"] },
      socioInfo: tempSocio,
    });

    const genAfter = await prisma.generacionIA.findUnique({ where: { id: tempGen.id } });
    const planEntCount = await prisma.planEntrenamiento.count({ where: { socioId: tempSocio.id } });
    const planAliCount = await prisma.planAlimentacion.count({ where: { socioId: tempSocio.id } });
    const auditAfter = await prisma.auditLog.count({
      where: { detalles: { contains: tempGen.id } },
    });

    assert(genAfter?.estado === "GENERADO", "Consultar propuesta no cambia su estado GENERADO");
    assert(planEntCount === 0 && planAliCount === 0, "Consultar propuesta no materializa planes");
    assert(auditAfter === auditBefore, "Consultar/desplegar UI de propuesta no genera escrituras en AuditLog");

    // 4c. HITL obligatorio intacto: intentar aprobar sin confirmacionRevisionHumana debe fallar
    const hitlReject = await aprobarGeneracionIA({
      generacionId: tempGen.id,
      confirmacionRevisionHumana: false,
      observacionesEntrenador: "",
    });
    assert(!hitlReject.success, "Regla HITL bloquea aprobación sin confirmación explícita cuando requiresHumanReview=true");
    ok("4b. Integridad confirmada: cero mutaciones al consultar y reglas HITL intactas");

    // 4d. Propuesta nueva de nivel único (1 nivel vigente): presentador y HTML del entrenador sin plurales falsos ni etapas futuras
    const singleLevelRaw = {
      ...rawOutput,
      planEntrenamiento: {
        ...rawOutput.planEntrenamiento,
        niveles: [rawOutput.planEntrenamiento.niveles[1]],
      },
    };
    const singleTrainerView = buildProposalPresentation({
      generacion: { ...baseGeneracion, rawOutput: singleLevelRaw },
      authContext: { userRole: "ENTRENADOR", permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"] },
      socioInfo,
    });
    assert(
      singleTrainerView.training.nivelesVisibles.length === 1 &&
        singleTrainerView.header.totalNiveles === 1 &&
        singleTrainerView.header.totalSesionesNivelPrincipal === 3,
      "Propuesta de nivel único conserva 1 nivel visible y 3 sesiones principales para el entrenador"
    );
    const singleTrainerHtml = renderToStaticMarkup(
      React.createElement(ProposalViewerModal, {
        generacion: { ...baseGeneracion, rawOutput: singleLevelRaw },
        onClose: () => {},
        onApprove: () => {},
        canManage: true,
        userRole: "ENTRENADOR",
        permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
        socioInfo,
        initialTab: "entrenamiento",
      })
    );
    assert(
      singleTrainerHtml.includes("Nivel objetivo vigente: Nivel 2") &&
        singleTrainerHtml.includes("Programa de nivel único vigente") &&
        singleTrainerHtml.includes("Rutina del nivel objetivo vigente") &&
        !singleTrainerHtml.includes("1 niveles"),
      "HTML de propuesta nueva muestra etiquetas de nivel único sin decir '1 niveles' ni etapas futuras"
    );
    ok("4c. Vista de propuesta de nivel único validada manteniendo compatibilidad histórica multi-nivel");
  } finally {
    await prisma.generacionIA.deleteMany({ where: { id: tempGen.id } });
    await prisma.perfilPlanificacion.deleteMany({ where: { id: tempPerfil.id } });
    await prisma.socio.deleteMany({ where: { id: tempSocio.id } });
    await prisma.personal.deleteMany({ where: { id: tempTrainer.id } });
    await prisma.$disconnect();
  }

  console.log("\n══════════════════════════════════════════════════════════════════");
  console.log(`RESULTADO: ${passed}/${passed} pruebas de propuestas IA y vistas superadas.`);
  console.log("══════════════════════════════════════════════════════════════════");
}

runTests().catch(async (err) => {
  console.error("\n❌ TEST FAILURE:", err);
  await prisma.$disconnect();
  process.exit(1);
});

