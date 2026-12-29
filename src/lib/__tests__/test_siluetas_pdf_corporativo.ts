/**
 * Pruebas específicas de la biblioteca vectorial de siluetas MR. GYM,
 * mapeo estricto por UUID, UI responsive con ampliación "Ver movimiento"
 * y rediseño corporativo unificado de PDFs (Entrenamiento + Alimentación).
 *
 * IMPORTANTE: Solo lectura sobre BD local mr_gym_dev. Sin Gemini ni escrituras.
 */

import fs from "fs";
import path from "path";
import React from "react";
import ReactDOMServer from "react-dom/server";
import prisma from "@/lib/prisma";
import {
  buildCatalogIllustrationCoverageReport,
  EXERCISE_UUID_TO_SLUG,
  explainRpeScale,
  explainTempoCode,
  ILLUSTRATION_FALLBACK_LABEL,
  ILLUSTRATION_META_BY_SLUG,
  registerExerciseIllustrationUuid,
  resolveExerciseIllustrationByUuid,
} from "@/lib/exercise-illustrations";
import {
  generateCombinedPlanPDF,
  preloadTrainingIllustrationImages,
  renderNutritionPlanPDF,
  renderTrainingPlanPDF,
  type NutritionPlanPDFData,
  type TrainingPlanPDFData,
} from "@/lib/pdf-generator";
import { normalizeTrainingLevels } from "@/lib/proposal-presenter";
import ProposalTrainingSection from "@/app/components/planificacion/ProposalTrainingSection";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  console.log("=== TEST SUITE: SILUETAS DE EJERCICIOS Y PDF CORPORATIVO MR. GYM ===");

  // Snapshot inicial de integridad (solo lectura)
  const [snapCat, snapPlanEnt, snapPlanNut, snapGenIA, snapAudit] = await Promise.all([
    prisma.ejercicio.count({ where: { activo: true } }),
    prisma.planEntrenamiento.count(),
    prisma.planAlimentacion.count(),
    prisma.generacionIA.count(),
    prisma.auditLog.count(),
  ]);

  // --------------------------------------------------------------------------
  // 1. COBERTURA COMPLETA DEL CATÁLOGO ACTIVO (100/100) Y VALIDEZ VECTORIAL SVG
  // --------------------------------------------------------------------------
  const activeCatalog = await prisma.ejercicio.findMany({
    where: { activo: true },
    orderBy: { nombre: "asc" },
    select: {
      id: true,
      nombre: true,
      grupoMuscular: true,
      equipamientoRequerido: true,
      activo: true,
    },
  });

  assert(activeCatalog.length === 100, `Catálogo activo debe tener 100 ejercicios (obtenido: ${activeCatalog.length})`);

  const coverage = buildCatalogIllustrationCoverageReport(activeCatalog);
  assert(
    coverage.totalCatalogo === 100 && coverage.completas === 100 && coverage.pendientes === 0,
    `Cobertura esperada 100/100, obtenido ${coverage.completas}/${coverage.totalCatalogo} (pendientes: ${coverage.pendientes})`
  );
  assert(coverage.porcentajeCobertura === 100, "Porcentaje de cobertura debe ser 100%");

  for (const item of coverage.items) {
    assert(item.svgPath && item.svgPath.startsWith("/illustrations/ejercicios/"), `Ruta SVG inválida para ${item.nombre}`);
    const absSvg = path.join(process.cwd(), "public", item.svgPath.replace(/^\/+/, ""));
    assert(fs.existsSync(absSvg), `Archivo SVG faltante en disco: ${absSvg}`);
    const svgContent = fs.readFileSync(absSvg, "utf8");
    assert(svgContent.startsWith("<svg") && svgContent.includes("</svg>"), `SVG corrupto: ${absSvg}`);
    const cleanForUrlCheck = svgContent.replaceAll("http://www.w3.org/2000/svg", "");
    assert(!svgContent.includes("<image") && !cleanForUrlCheck.includes("http://") && !cleanForUrlCheck.includes("https://"), `SVG no debe contener fotografías ni enlaces externos: ${item.nombre}`);
    assert(svgContent.includes("#16325C") && svgContent.includes("#C2186A"), `SVG debe usar identidad azul oscuro + acentos magenta: ${item.nombre}`);
    assert(
      (svgContent.includes("1. INICIO") && svgContent.includes("2. FINAL")) ||
        (svgContent.includes("1.") && svgContent.includes("2.") && svgContent.includes("3.")),
      `SVG debe mostrar posiciones inicial y final (o secuencia de 3 fases): ${item.nombre}`
    );
  }
  console.log("OK 1. Cobertura 100/100 SVGs limpios, sin fotos ni enlaces externos y con posiciones claras");

  // --------------------------------------------------------------------------
  // 2. CORRESPONDENCIA ESTRICTA POR UUID Y AUSENCIA DE IMÁGENES INCORRECTAS
  // --------------------------------------------------------------------------
  const gobletEx = activeCatalog.find((e) => e.nombre === "Sentadilla Goblet con Mancuerna o Kettlebell")!;
  const backSquatEx = activeCatalog.find((e) => e.nombre === "Sentadilla Trasera con Barra (Back Squat)")!;
  const thrusterEx = activeCatalog.find((e) => e.nombre.includes("Thruster"))!;
  assert(Boolean(gobletEx && backSquatEx && thrusterEx), "Ejercicios de referencia existen en catálogo");

  const resGoblet = resolveExerciseIllustrationByUuid(gobletEx.id);
  const resBackSquat = resolveExerciseIllustrationByUuid(backSquatEx.id);
  const resThruster = resolveExerciseIllustrationByUuid(thrusterEx.id);

  assert(resGoblet.status === "validated" && resGoblet.entry.slug === "sentadilla-goblet-mancuerna-kettlebell", "Goblet Squat resuelve exclusivamente su propia ilustración");
  assert(resBackSquat.status === "validated" && resBackSquat.entry.slug === "sentadilla-trasera-barra", "Back Squat resuelve exclusivamente su propia ilustración");
  assert(resGoblet.entry.svgPath !== resBackSquat.entry.svgPath, "Goblet y sentadilla con barra nunca comparten imagen");
  assert(resThruster.status === "validated" && resThruster.entry.fases === 3, "Thruster expone secuencia de 3 fases");

  // Nunca resuelve por nombre aproximado ni por UUID inventado/vacío
  const byNameAttempt = resolveExerciseIllustrationByUuid("Sentadilla Goblet con Mancuerna o Kettlebell");
  const byUnknownUuid = resolveExerciseIllustrationByUuid("11111111-1111-4111-8111-111111111111");
  const byEmpty = resolveExerciseIllustrationByUuid("");
  const byNull = resolveExerciseIllustrationByUuid(null);

  for (const pendingRes of [byNameAttempt, byUnknownUuid, byEmpty, byNull]) {
    assert(
      pendingRes.status === "pending" &&
        pendingRes.entry === null &&
        pendingRes.fallbackLabel === ILLUSTRATION_FALLBACK_LABEL,
      "UUID ausente o desconocido debe devolver estado neutro sin adivinar por texto"
    );
  }

  // Registro extensible de nuevos UUIDs
  const tempUuid = "99999999-9999-4999-8999-999999999999";
  assert(registerExerciseIllustrationUuid(tempUuid, resGoblet.entry.slug) === true, "Permite registrar UUID futuro válido");
  assert(resolveExerciseIllustrationByUuid(tempUuid).status === "validated", "UUID recién registrado se resuelve");
  delete EXERCISE_UUID_TO_SLUG[tempUuid];
  assert(resolveExerciseIllustrationByUuid(tempUuid).status === "pending", "UUID limpiado vuelve a estado neutro");
  assert(Object.keys(ILLUSTRATION_META_BY_SLUG).length === 100, "100 plantillas únicas en biblioteca");
  console.log("OK 2. Correspondencia estricta por UUID, rechazo de coincidencia aproximada y estado neutro validado");

  // --------------------------------------------------------------------------
  // 3. EXPLICACIÓN DE RPE Y TEMPO + INTEGRIDAD DE PARÁMETROS
  // --------------------------------------------------------------------------
  const rpe55 = explainRpeScale(5.5);
  assert(rpe55?.formatted === "Esfuerzo: 5.5/10 — Moderado", `RPE 5.5 debe formatearse claro (obtenido: ${rpe55?.formatted})`);
  const tempoCompact = explainTempoCode("3010");
  assert(
    tempoCompact?.explanation === "3s bajada · 0s pausa abajo · 1s subida · 0s pausa arriba",
    `Tempo compacto '3010' debe explicarse claro (obtenido: ${tempoCompact?.explanation})`
  );
  const tempoDash = explainTempoCode("3-1-2-0");
  assert(
    tempoDash?.explanation === "3s bajada · 1s pausa abajo · 2s subida · 0s pausa arriba",
    `Tempo con guiones '3-1-2-0' debe explicarse claro`
  );
  assert(explainTempoCode("-") === null && explainTempoCode(null) === null, "Tempo vacío/guion retorna null sin imprimir guiones");
  console.log("OK 3. Traducción sencilla de RPE (5.5/10) y Tempo (3 o 4 dígitos) sin campos vacíos");

  // --------------------------------------------------------------------------
  // 4. INTEGRACIÓN UI EN ProposalTrainingSection (MÓVIL, ESCRITORIO Y AMPLIACIÓN)
  // --------------------------------------------------------------------------
  const unmappedExerciseId = "22222222-2222-4222-8222-222222222222";
  const normalizedLevels = normalizeTrainingLevels(
    [
      {
        numeroNivel: 1,
        nivelTipo: "INICIAL",
        nombreNivel: "INICIAL — Adaptación y desarrollo",
        trimestre: 1,
        objetivoEspecifico: "Control técnico y adaptación anatómica",
        duracionSugeridaSemanas: 4,
        criteriosDeProgreso: "Completar 85% de series con técnica limpia",
        criteriosDeRegresion: "Fatiga prematura o molestia articular",
        sesiones: [
          {
            nombre: "Sesión 1 — Full Body Técnico",
            dia: "Lunes",
            calentamiento: "Movilidad articular 8 min",
            vueltaALaCalma: "Estiramientos 5 min",
            ejercicios: [
              {
                ejercicioId: gobletEx.id,
                nombre: gobletEx.nombre,
                grupoMuscular: "PIERNAS",
                series: 3,
                repeticiones: "10-12",
                descansoSegundos: 90,
                rpe: 5.5,
                tempo: "3010",
                instrucciones: "Talones firmes y pecho erguido.",
              },
              {
                ejercicioId: thrusterEx.id,
                nombre: thrusterEx.nombre,
                grupoMuscular: "CUERPO_COMPLETO",
                series: 3,
                repeticiones: "8-10",
                descansoSegundos: 90,
                rpe: 7,
                tempo: "2-0-1-0",
                instrucciones: "Impulso fluido desde la cadera.",
              },
              {
                ejercicioId: unmappedExerciseId,
                nombre: "Ejercicio Futuro Sin Imagen",
                grupoMuscular: "CORE",
                series: 2,
                repeticiones: "12",
                descansoSegundos: 60,
                rpe: 6,
                tempo: null,
                instrucciones: "Respiración controlada.",
              },
            ],
          },
        ],
      },
    ],
    1,
    1,
    60,
    "TRES_NIVELES"
  );

  const markupSocio = ReactDOMServer.renderToStaticMarkup(
    React.createElement(ProposalTrainingSection, {
      viewerRole: "socio",
      training: {
        available: true,
        titulo: "Plan Inicial Técnico",
        descripcionGeneral: "Adaptación progresiva",
        splitSugerido: "Full Body",
        frecuenciaSemanal: 3,
        nivelInicialRecomendado: 1,
        nivelAsignadoSocio: 1,
        nivelOficialLabel: "INICIAL",
        escalaNiveles: "TRES_NIVELES",
        mesesExperiencia: 2,
        historicalReviewNotice: null,
        justificacionNivelInicial: null,
        totalNivelesPlanificados: 1,
        nivelesVisibles: normalizedLevels,
        defaultOpenLevel: 1,
        observacionesEntrenador: null,
      },
    })
  );

  assert(markupSocio.includes(resGoblet.entry.svgPath), "UI renderiza SVG exacto para Goblet Squat");
  assert(markupSocio.includes(resThruster.entry.svgPath), "UI renderiza SVG exacto de 3 fases para Thruster");
  assert(markupSocio.includes(ILLUSTRATION_FALLBACK_LABEL), "UI muestra estado neutro para ejercicio sin ilustración validada");
  assert(markupSocio.includes("Ver movimiento"), "UI incluye acción Ver movimiento");
  assert(markupSocio.includes("Esfuerzo: 5.5/10 — Moderado"), "UI muestra RPE explicado en tarjeta");
  assert(markupSocio.includes("3s bajada · 0s pausa abajo · 1s subida · 0s pausa arriba"), "UI muestra Tempo explicado");
  assert(markupSocio.includes("exercises-mobile-cards") && markupSocio.includes("exercises-desktop-list"), "UI mantiene vistas responsive móvil y escritorio");
  assert(!markupSocio.includes("<table"), "No usa tablas HTML rígidas en vista de entrenamiento");

  const componentSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/components/planificacion/ProposalTrainingSection.tsx"),
    "utf8"
  );
  assert(
    componentSrc.includes("exercise-illustration-modal") &&
      componentSrc.includes("1. Posición inicial") &&
      componentSrc.includes("2. Posición final") &&
      componentSrc.includes("Equipo utilizado:") &&
      componentSrc.includes("Dirección del movimiento:") &&
      componentSrc.includes("Escape"),
    "Modal ampliado de ejercicio incluye inicio/final, equipo, dirección, explicación y cierre Escape"
  );
  console.log("OK 4. UI responsive móvil/escritorio, ampliación modal, fallback neutro y parámetros intactos");

  // --------------------------------------------------------------------------
  // 5. PDFs CORPORATIVOS DE ENTRENAMIENTO Y ALIMENTACIÓN (LOGO, SVGs -> PNG, PAGINACIÓN)
  // --------------------------------------------------------------------------
  const trainPdfData: TrainingPlanPDFData = {
    titulo: "Programa Inicial de Adaptación",
    descripcionGeneral: "Programa ilustrado oficial adaptado a la condición inicial del socio.",
    version: 1,
    estado: "APROBADO",
    nivelActual: 1,
    nivelOficialLabel: "INICIAL — Adaptación y desarrollo",
    mesesExperiencia: 2,
    frecuenciaSemanal: 3,
    splitSugerido: "Full Body 3 días",
    fechaInicio: "2026-12-28",
    lesionesReportadas: "Tendinitis leve en hombro derecho",
    ejerciciosEvitados: "Press tras nuca",
    observaciones: "Priorizar recorrido controlado.",
    niveles: normalizedLevels.map((n) => ({
      numeroNivel: n.numeroNivel,
      nivelTipo: n.nivelTipo,
      nombreNivel: n.nombreNivel,
      trimestre: n.trimestre,
      bloqueEspecializacion: n.bloqueEspecializacion,
      sistemasAplicados: ["PIRAMIDAL_ASCENDENTE"],
      justificacionMetodo: "Adaptación técnica progresiva.",
      motivoAdaptacionSeguridad: "Carga conservadora por molestia previa en hombro.",
      objetivoEspecifico: n.objetivoEspecifico,
      duracionSugeridaSemanas: n.duracionSugeridaSemanas ?? 4,
      criteriosDeProgreso: n.criteriosDeProgreso ?? "Técnica sólida",
      criteriosDeRegresion: n.criteriosDeRegresion ?? "Dolor articular",
      sesiones: n.sesiones.map((s) => ({
        nombre: s.nombre,
        dia: s.dia,
        calentamiento: s.calentamiento ?? "Movilidad articular",
        vueltaALaCalma: s.vueltaALaCalma,
        ejercicios: s.ejercicios.map((e) => ({
          ejercicioId: e.ejercicioId,
          nombre: e.nombre,
          grupoMuscular: e.grupoMuscular,
          series: Number(e.series),
          repeticiones: e.repeticiones,
          descansoSegundos: e.descansoSegundos ?? 60,
          tempo: e.tempo,
          rpe: typeof e.rpe === "number" ? e.rpe : null,
          instrucciones: e.instrucciones,
        })),
      })),
    })),
  };

  const nutPdfData: NutritionPlanPDFData = {
    titulo: "Plan Alimentario Oficial MR. GYM",
    descripcionGeneral: "Distribución balanceada adaptada a hipertrofia limpia.",
    version: 1,
    estado: "APROBADO",
    lineamientosGenerales: [
      "Incluir proteína magra en cada comida principal.",
      "Priorizar alimentos frescos y fibra diaria.",
    ],
    recomendacionHidratacion: "Consumir 3.0 litros de agua distribuidos durante el día.",
    alergiasDeclaradas: "Intolerancia moderada a lactosa",
    alimentosEvitados: "Leche entera sin deslactosar",
    objetivosNutricionalesDiarios: {
      caloriasObjetivoKcal: 2650,
      proteinasObjetivoG: 160,
      carbohidratosObjetivoG: 320,
      grasasObjetivoG: 78,
      resumenEstrategiaNutricional: "Superávit ligero controlado.",
    },
    recetas: [
      {
        idReceta: "REC-01",
        nombre: "Bowl Proteico de Avena y Frutos Rojos",
        momentoSugerido: "DESAYUNO",
        tiempoPreparacionMinutos: 10,
        porcion: { cantidad: 1, unidad: "tazón" },
        ingredientesDetalle: [
          { nombre: "Avena en hojuelas", cantidad: 65, unidad: "g" },
          { nombre: "Claras de huevo", cantidad: 150, unidad: "ml" },
          { nombre: "Arándanos frescos", cantidad: 60, unidad: "g" },
        ],
        macrosPorcion: { caloriasKcal: 430, proteinasG: 28, carbohidratosG: 56, grasasG: 9 },
        ingredientes: ["Avena en hojuelas (65 g)", "Claras de huevo (150 ml)", "Arándanos (60 g)"],
        instrucciones: ["Cocinar la avena con agua e integrar claras.", "Servir con arándanos encima."],
        porciones: 1,
        opcionesSustitucion: "Sustituir arándanos por fresas.",
        beneficioClave: "Energía sostenida matutina.",
      },
      {
        idReceta: "REC-02",
        nombre: "Pollo a la Plancha con Quinoa",
        momentoSugerido: "ALMUERZO",
        tiempoPreparacionMinutos: 25,
        ingredientes: ["Pechuga de pollo (180 g)", "Quinoa cocida (170 g)", "Brócoli (120 g)"],
        instrucciones: ["Sazonar y dorar el pollo.", "Acompañar con quinoa y brócoli al vapor."],
        porciones: 1,
        macrosPorcion: { caloriasKcal: 560, proteinasG: 46, carbohidratosG: 52, grasasG: 16 },
        opcionesSustitucion: "Arroz integral cocido en lugar de quinoa.",
      },
    ],
  };

  const preloaded = await preloadTrainingIllustrationImages(trainPdfData);
  assert(preloaded.size === 2, `Solo deben precargarse las 2 ilustraciones validadas (obtenido: ${preloaded.size})`);
  const gobletImg = preloaded.get(gobletEx.id)!;
  const thrusterImg = preloaded.get(thrusterEx.id)!;
  assert(gobletImg.pixelWidth === 440 && gobletImg.pixelHeight === 220, "Aspect ratio 2:1 preservado para 2 fases");
  assert(thrusterImg.pixelWidth === 600 && thrusterImg.pixelHeight === 200, "Aspect ratio 3:1 preservado para 3 fases");

  const trainPdfBuf = await renderTrainingPlanPDF(trainPdfData, {
    socioNombre: "Socio Prueba",
    socioCodigo: "SOC-001",
    entrenadorNombre: "Coach Oficial",
    fechaEmision: "28/12/2026",
  });
  const nutPdfBuf = await renderNutritionPlanPDF(nutPdfData, {
    socioNombre: "Socio Prueba",
    socioCodigo: "SOC-001",
    entrenadorNombre: "Coach Oficial",
    fechaEmision: "28/12/2026",
  });
  const combined = generateCombinedPlanPDF(trainPdfData, nutPdfData, {
    socioNombre: "Socio Prueba",
    socioCodigo: "SOC-001",
  }, preloaded);

  assert(trainPdfBuf.subarray(0, 5).toString("ascii") === "%PDF-", "PDF de entrenamiento con cabecera válida");
  assert(nutPdfBuf.subarray(0, 5).toString("ascii") === "%PDF-", "PDF de alimentación con cabecera válida");
  assert(trainPdfBuf.byteLength > 20_000 && trainPdfBuf.byteLength < 3_500_000, `Tamaño PDF entrenamiento óptimo para serverless: ${trainPdfBuf.byteLength} bytes`);
  assert(nutPdfBuf.byteLength > 15_000 && nutPdfBuf.byteLength < 1_000_000, `Tamaño PDF alimentación óptimo: ${nutPdfBuf.byteLength} bytes`);
  assert(combined.trainingBuffer.byteLength > 20_000 && combined.nutritionBuffer.byteLength > 15_000, "generateCombinedPlanPDF retorna ambos buffers completos");

  const trainAscii = trainPdfBuf.toString("latin1");
  const nutAscii = nutPdfBuf.toString("latin1");
  const imgXObjectsTrain = (trainAscii.match(/\/Subtype\s*\/Image/g) || []).length;
  const imgXObjectsNut = (nutAscii.match(/\/Subtype\s*\/Image/g) || []).length;
  // 1 logo + 2 rasterized SVG illustrations = at least 3 Image XObjects in training PDF; 1 logo in nutrition PDF
  assert(imgXObjectsTrain >= 3, `PDF entrenamiento debe incrustar logo oficial e ilustraciones (XObjects: ${imgXObjectsTrain})`);
  assert(imgXObjectsNut >= 1, `PDF alimentación debe incrustar logo oficial MR. GYM (XObjects: ${imgXObjectsNut})`);
  console.log(`OK 5. PDFs generados correctamente (Train=${trainPdfBuf.byteLength}B / ${imgXObjectsTrain} imgs, Nut=${nutPdfBuf.byteLength}B / ${imgXObjectsNut} imgs)`);

  // Verificar exclusión estática en middleware.ts solo para illustrations/ejercicios/
  const mwSrc = fs.readFileSync(path.join(process.cwd(), "src/middleware.ts"), "utf8");
  const mwMatch = mwSrc.match(/"(\/\(\(\?!.*?\)\.\*\))"/);
  assert(Boolean(mwMatch), "src/middleware.ts conserva matcher estático");
  const mwRegex = new RegExp(`^${mwMatch![1].replace(/\\\\/g, "\\")}$`);
  assert(
    !mwRegex.test(resGoblet.entry.svgPath) &&
      mwRegex.test("/illustrations/otro/privado.svg") &&
      mwRegex.test("/socios") &&
      mwRegex.test("/admin/dashboard"),
    "middleware.ts permite SVG estáticos en /illustrations/ejercicios/ y mantiene protegidas todas las rutas privadas"
  );
  console.log("OK 5b. Middleware permite /illustrations/ejercicios/*.svg preservando rutas protegidas");

  // Verificar resolución real de Sharp + detect-libc y rastreo en .nft.json tras build
  const { createRequire } = await import("node:module");
  const sharpReq = createRequire(path.join(process.cwd(), "node_modules/sharp/lib/sharp.js"));
  const detectLibcPath = sharpReq.resolve("detect-libc");
  assert(fs.existsSync(detectLibcPath), `detect-libc debe resolverse desde Sharp: ${detectLibcPath}`);
  const sharpMod = await import("sharp");
  const sharpFn = sharpMod.default || (sharpMod as any);
  const sampleSvgBuf = fs.readFileSync(path.join(process.cwd(), "public", resGoblet.entry.svgPath.replace(/^\/+/, "")));
  const convertedMeta = await sharpFn(await sharpFn(sampleSvgBuf).resize(440, 220, { fit: "contain" }).png().toBuffer()).metadata();
  assert(convertedMeta.format === "png" && convertedMeta.width === 440 && convertedMeta.height === 220, "Sharp convierte SVG real del catálogo a PNG 440x220 conservando proporción");

  const nextCfgSrc = fs.readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
  const socioPageSrc = fs.readFileSync(path.join(process.cwd(), "src/app/socios/[id]/page.tsx"), "utf8");
  assert(
    nextCfgSrc.includes('serverExternalPackages') &&
      nextCfgSrc.includes('"detect-libc"') &&
      nextCfgSrc.includes('outputFileTracingIncludes') &&
      socioPageSrc.includes('runtime = "nodejs"'),
    "Configuración Serverless asegura runtime nodejs, serverExternalPackages y tracing completo de Sharp"
  );

  const nftSocioPath = path.join(process.cwd(), ".next/server/app/socios/[id]/page.js.nft.json");
  if (fs.existsSync(nftSocioPath)) {
    const nft = JSON.parse(fs.readFileSync(nftSocioPath, "utf8")) as { files: string[] };
    assert(nft.files.some((f) => f.endsWith("sharp/lib/sharp.js")), "NFT incluye sharp/lib/sharp.js");
    assert(nft.files.some((f) => f.includes("detect-libc/lib/detect-libc.js")), "NFT incluye detect-libc");
    assert(nft.files.some((f) => f.includes("@img/colour")), "NFT incluye @img/colour");
    assert(nft.files.some((f) => f.includes("semver")), "NFT incluye semver");
    assert(nft.files.some((f) => f.includes("icon-512x512.png")), "NFT incluye logo oficial");
    assert(nft.files.filter((f) => f.includes("illustrations/ejercicios/")).length === 100, "NFT incluye los 100 SVG");
  }
  console.log("OK 5c. Sharp, detect-libc, conversión SVG->PNG y bundle .nft.json de /socios/[id] verificados");

  // --------------------------------------------------------------------------
  // 6. INTEGRIDAD INMUTABLE DE BD LOCAL
  // --------------------------------------------------------------------------
  const [postCat, postPlanEnt, postPlanNut, postGenIA, postAudit] = await Promise.all([
    prisma.ejercicio.count({ where: { activo: true } }),
    prisma.planEntrenamiento.count(),
    prisma.planAlimentacion.count(),
    prisma.generacionIA.count(),
    prisma.auditLog.count(),
  ]);
  assert(
    snapCat === postCat &&
      snapPlanEnt === postPlanEnt &&
      snapPlanNut === postPlanNut &&
      snapGenIA === postGenIA &&
      snapAudit === postAudit,
    "Ninguna tabla de catálogo, planes, GeneracionIA o AuditLog sufrió modificaciones"
  );
  console.log("OK 6. Base de datos intacta sin escrituras");
  console.log("\nALL TESTS PASSED SUCCESSFULLY!");
}

run()
  .catch((err) => {
    console.error("FAIL:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
