import fs from "fs";
import path from "path";
import { jsPDF } from "jspdf";
import {
  BloqueEspecializacionAvanzado,
  BLOQUE_AVANZADO_LABELS,
  NivelOficialTipo,
  SistemaEntrenamientoTipo,
  TRAINING_SYSTEM_LABELS,
} from "./training-methodology";
import {
  explainRpeScale,
  explainTempoCode,
  ILLUSTRATION_FALLBACK_LABEL,
  resolveExerciseIllustrationByUuid,
} from "./exercise-illustrations";

export interface PDFExportOptions {
  socioNombre: string;
  socioCodigo: string;
  entrenadorNombre?: string;
  fechaEmision?: string;
  isHistorico?: boolean;
}

export interface RasterizedExerciseImage {
  dataUri: string;
  pixelWidth: number;
  pixelHeight: number;
  equipoUtilizado: string;
  fases: 2 | 3;
  alias: string;
}

export interface TrainingPlanPDFData {
  titulo: string;
  descripcionGeneral: string;
  version: number;
  estado: string;
  nivelActual: number;
  nivelOficialLabel?: string | null;
  mesesExperiencia?: number | null;
  frecuenciaSemanal: number;
  splitSugerido?: string | null;
  fechaInicio?: string;
  fechaFin?: string | null;
  observaciones?: string | null;
  lesionesReportadas?: string | null;
  ejerciciosEvitados?: string | null;
  niveles: Array<{
    numeroNivel: number;
    nivelTipo?: NivelOficialTipo | null;
    nombreNivel: string;
    trimestre?: number | null;
    bloqueEspecializacion?: BloqueEspecializacionAvanzado | null;
    sistemasAplicados?: SistemaEntrenamientoTipo[] | null;
    justificacionMetodo?: string | null;
    motivoAdaptacionSeguridad?: string | null;
    objetivoEspecifico: string;
    duracionSugeridaSemanas: number;
    criteriosDeProgreso: string;
    criteriosDeRegresion: string;
    sesiones: Array<{
      nombre: string;
      dia?: string | null;
      calentamiento: string;
      vueltaALaCalma?: string | null;
      agrupacionesMetodologicas?: Array<{
        grupoId: string;
        sistemaEntrenamiento: SistemaEntrenamientoTipo;
        grupoMuscularObjetivo: string;
        grupoAgonista?: string | null;
        grupoAntagonista?: string | null;
        descansoEntreEjerciciosSegundos?: number | null;
        descansoEntreRondasSegundos?: number | null;
        protocolo?: string | null;
        cargaConservadora?: string | null;
        criteriosSuspension?: string | null;
        ejerciciosGrupo: Array<{
          nombre: string;
          orden: number;
        }>;
      }> | null;
      ejercicios: Array<{
        ejercicioId?: string | null;
        nombre: string;
        grupoMuscular: string;
        series: number;
        repeticiones: string;
        descansoSegundos: number;
        tempo?: string | null;
        rpe?: number | null;
        sistemaEntrenamiento?: SistemaEntrenamientoTipo | null;
        grupoMetodoId?: string | null;
        esTrabajoComplementario?: boolean | null;
        indicacionMetodo?: string | null;
        seriesProgresion?: Array<{
          numeroSerie: number;
          repeticiones: string;
          cargaRelativa: string;
          descansoSegundos: number;
          intensidadRpe?: number | null;
        }> | null;
        instrucciones?: string | null;
      }>;
    }>;
  }>;
}

export interface NutritionPlanPDFData {
  titulo: string;
  descripcionGeneral: string;
  version: number;
  estado: string;
  fechaInicio?: string;
  fechaFin?: string | null;
  lineamientosGenerales: string[];
  recomendacionHidratacion: string;
  observaciones?: string | null;
  alergiasDeclaradas?: string | null;
  alimentosEvitados?: string | null;
  preferenciaAlimenticia?: string | null;
  objetivosNutricionalesDiarios?: {
    caloriasObjetivoKcal: number;
    proteinasObjetivoG: number;
    carbohidratosObjetivoG: number;
    grasasObjetivoG: number;
    resumenEstrategiaNutricional?: string | null;
  } | null;
  recetas: Array<{
    idReceta: string;
    nombre: string;
    momentoSugerido: string;
    tiempoPreparacionMinutos: number;
    porcion?: {
      cantidad: number;
      unidad: string;
      descripcion?: string | null;
    } | null;
    ingredientesDetalle?: Array<{
      nombre: string;
      cantidad: number;
      unidad: string;
    }> | null;
    macrosPorcion?: {
      caloriasKcal: number;
      proteinasG: number;
      carbohidratosG: number;
      grasasG: number;
    } | null;
    ingredientes: string[];
    instrucciones: string[];
    porciones: number;
    opcionesSustitucion?: string | null;
    beneficioClave?: string | null;
  }>;
}

// Paleta corporativa oficial derivada del logo MR. GYM
const BRAND = {
  navy: [22, 50, 92] as const, // #16325C
  blueDeep: [27, 73, 101] as const, // #1B4965
  magenta: [168, 28, 91] as const, // #A81C5B
  magentaSoft: [253, 242, 248] as const,
  bronze: [154, 107, 50] as const, // #9A6B32
  bronzeBorder: [214, 195, 165] as const,
  ivory: [250, 248, 245] as const, // #FAF8F5
  cardCool: [244, 247, 250] as const, // #F4F7FA
  white: [255, 255, 255] as const,
  ink: [30, 41, 59] as const, // #1E293B
  muted: [71, 85, 105] as const, // #475569
  border: [203, 213, 225] as const, // #CBD5E1
  amberBg: [255, 251, 235] as const,
  amberBorder: [217, 119, 6] as const,
};

const A4_W = 210;
const A4_H = 297;
const MARGIN_X = 14;
const CONTENT_W = A4_W - MARGIN_X * 2; // 182 mm
const PAGE_TOP_CONT = 23;
const PAGE_BOTTOM = 276;

let cachedLogoDataUri: string | null | undefined;
const svgPngCache = new Map<string, RasterizedExerciseImage>();

export function sanitizeFilename(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9_\-.]/g, "_").slice(0, 100);
}

function getOfficialLogoDataUri(): string | null {
  if (cachedLogoDataUri !== undefined) return cachedLogoDataUri;
  try {
    const logoPath = path.resolve(process.cwd(), "public", "icons", "icon-512x512.png");
    if (fs.existsSync(logoPath)) {
      const buf = fs.readFileSync(logoPath);
      cachedLogoDataUri = `data:image/png;base64,${buf.toString("base64")}`;
      return cachedLogoDataUri;
    }
  } catch {
    // fallback graceful si el entorno no tiene fs accesible
  }
  cachedLogoDataUri = null;
  return null;
}

function cleanText(val?: string | number | null): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).replace(/\s+/g, " ").trim();
  if (!s || s === "-" || s === "—" || s === "null" || s === "undefined") return null;
  return s;
}

let cachedSharp: any;
async function loadSharpFn(): Promise<any> {
  if (!cachedSharp) {
    // Evita que Turbopack en Windows cree junction points duplicados hacia node_modules/sharp
    const runtimeImport = new Function("m", "return import(m)") as (m: string) => Promise<any>;
    const mod = await runtimeImport("sharp");
    cachedSharp = mod.default || mod;
  }
  return cachedSharp;
}

async function ensureOptimizedLogoDataUri(): Promise<void> {
  if (cachedLogoDataUri && cachedLogoDataUri.length <= 40_000) return;
  try {
    const logoPath = path.resolve(process.cwd(), "public", "icons", "icon-512x512.png");
    if (fs.existsSync(logoPath)) {
      const sharpFn = await loadSharpFn();
      const logoPng: Buffer = await sharpFn(fs.readFileSync(logoPath))
        .resize(200, 200, { fit: "contain", background: { r: 250, g: 248, b: 245, alpha: 1 } })
        .flatten({ background: "#FAF8F5" })
        .png({ palette: true, colors: 128, compressionLevel: 9 })
        .toBuffer();
      cachedLogoDataUri = `data:image/png;base64,${logoPng.toString("base64")}`;
    }
  } catch {
    // mantener fallback síncrono si sharp no está disponible
  }
}

/**
 * Convierte de forma asíncrona todas las ilustraciones SVG validadas del plan
 * a imágenes PNG de alta resolución para incrustación vectorial nítida en jsPDF.
 */
export async function preloadTrainingIllustrationImages(
  data: TrainingPlanPDFData
): Promise<Map<string, RasterizedExerciseImage>> {
  const result = new Map<string, RasterizedExerciseImage>();
  await ensureOptimizedLogoDataUri();

  const uniqueIds = new Set<string>();
  for (const niv of data.niveles || []) {
    for (const ses of niv.sesiones || []) {
      for (const ej of ses.ejercicios || []) {
        if (ej.ejercicioId) uniqueIds.add(ej.ejercicioId.trim().toLowerCase());
      }
    }
  }

  if (uniqueIds.size === 0) return result;
  const sharpFn = await loadSharpFn();

  await Promise.all(
    [...uniqueIds].map(async (id) => {
      const resolved = resolveExerciseIllustrationByUuid(id);
      if (resolved.status !== "validated") return;

      const cacheKey = resolved.entry.slug;
      const existing = svgPngCache.get(cacheKey);
      if (existing) {
        result.set(id, existing);
        return;
      }

      try {
        const rel = resolved.entry.svgPath.replace(/^\/+/, "");
        const absSvg = path.resolve(process.cwd(), "public", rel);
        if (!fs.existsSync(absSvg)) return;

        const svgBuf = fs.readFileSync(absSvg);
        const isThree = resolved.entry.fases === 3;
        const targetW = isThree ? 600 : 440;
        const targetH = isThree ? 200 : 220;

        const pngBuf: Buffer = await sharpFn(svgBuf)
          .resize(targetW, targetH, { fit: "contain", background: "#FFFFFF" })
          .flatten({ background: "#FFFFFF" })
          .png({ palette: true, colors: 64, compressionLevel: 9 })
          .toBuffer();

        const imgObj: RasterizedExerciseImage = {
          dataUri: `data:image/png;base64,${pngBuf.toString("base64")}`,
          pixelWidth: targetW,
          pixelHeight: targetH,
          equipoUtilizado: resolved.entry.equipoUtilizado,
          fases: resolved.entry.fases,
          alias: `illus-${resolved.entry.slug}`,
        };
        svgPngCache.set(cacheKey, imgObj);
        result.set(id, imgObj);
      } catch {
        // Si falla la lectura de una imagen, no interrumpe la generación del PDF
      }
    })
  );

  return result;
}

function drawTopAccentTribar(doc: jsPDF, y = 0, height = 2.6) {
  const seg1 = A4_W * 0.54;
  const seg2 = A4_W * 0.28;
  const seg3 = A4_W - seg1 - seg2;
  doc.setFillColor(...BRAND.navy);
  doc.rect(0, y, seg1, height, "F");
  doc.setFillColor(...BRAND.magenta);
  doc.rect(seg1, y, seg2, height, "F");
  doc.setFillColor(...BRAND.bronze);
  doc.rect(seg1 + seg2, y, seg3, height, "F");
}

function drawPageOneHeroHeader(
  doc: jsPDF,
  config: {
    title: string;
    subtitle: string;
    version: number;
    estado: string;
    options: PDFExportOptions;
  }
): number {
  const headerH = 38;
  doc.setFillColor(...BRAND.ivory);
  doc.rect(0, 0, A4_W, headerH, "F");
  drawTopAccentTribar(doc, 0, 3);

  doc.setDrawColor(...BRAND.bronzeBorder);
  doc.setLineWidth(0.35);
  doc.line(0, headerH, A4_W, headerH);

  // Logo oficial MR. GYM (sin deformar, 1:1)
  const logoUri = getOfficialLogoDataUri();
  const textX = logoUri ? MARGIN_X + 26 : MARGIN_X;
  if (logoUri) {
    doc.addImage(logoUri, "PNG", MARGIN_X, 7.5, 22, 22, "mrgym-official-logo", "FAST");
  }

  // Bloques de texto izquierdos (ancho controlado <= 104mm para evitar solapes con ficha derecha)
  const leftMaxW = logoUri ? 104 : 130;
  doc.setTextColor(...BRAND.navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15.5);
  doc.text(config.title, textX, 13.5, { maxWidth: leftMaxW });

  doc.setTextColor(...BRAND.magenta);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(config.subtitle, textX, 19.5, { maxWidth: leftMaxW });

  doc.setTextColor(...BRAND.ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.8);
  const socioLines = doc.splitTextToSize(
    `Socio: ${config.options.socioNombre} (${config.options.socioCodigo})`,
    leftMaxW
  );
  doc.text(socioLines.slice(0, 2), textX, 25.5);

  // Ficha derecha institucional
  const boxW = 49;
  const boxX = A4_W - MARGIN_X - boxW;
  doc.setFillColor(...BRAND.white);
  doc.setDrawColor(...BRAND.bronzeBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(boxX, 6.5, boxW, 27, 2.2, 2.2, "FD");

  const statusTag = config.options.isHistorico ? `${config.estado} (HIST.)` : config.estado;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...BRAND.bronze);
  doc.text("DOCUMENTO OFICIAL", boxX + 3, 11.2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...BRAND.navy);
  doc.text(`Versión ${config.version} · ${statusTag}`, boxX + 3, 16.5, { maxWidth: boxW - 6 });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND.muted);
  const fechaStr = cleanText(config.options.fechaEmision) || new Date().toLocaleDateString();
  doc.text(`Emisión: ${fechaStr}`, boxX + 3, 21.8, { maxWidth: boxW - 6 });

  const profStr = cleanText(config.options.entrenadorNombre) || "Supervisado MR. GYM";
  const profLines = doc.splitTextToSize(`Entrenador: ${profStr}`, boxW - 6);
  doc.text(profLines.slice(0, 2), boxX + 3, 26.8);

  return headerH + 6;
}

function stampRunningHeadersAndFooters(
  doc: jsPDF,
  title: string,
  options: PDFExportOptions
) {
  const totalPages = doc.getNumberOfPages();
  const logoUri = getOfficialLogoDataUri();

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    // Cabecera compacta en páginas 2+
    if (p >= 2) {
      doc.setFillColor(...BRAND.ivory);
      doc.rect(0, 0, A4_W, 17, "F");
      drawTopAccentTribar(doc, 0, 2);

      if (logoUri) {
        doc.addImage(logoUri, "PNG", MARGIN_X, 4.2, 10, 10, "mrgym-official-logo", "FAST");
      }
      const headerTextX = logoUri ? MARGIN_X + 12.5 : MARGIN_X;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...BRAND.navy);
      doc.text(title, headerTextX, 10.6);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...BRAND.muted);
      doc.text(`${options.socioNombre} · ${options.socioCodigo}`, A4_W - MARGIN_X, 10.6, {
        align: "right",
      });

      doc.setDrawColor(...BRAND.bronzeBorder);
      doc.setLineWidth(0.25);
      doc.line(MARGIN_X, 17, A4_W - MARGIN_X, 17);
    }

    // Pie de página unificado en todas las páginas
    doc.setDrawColor(...BRAND.border);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, 283, A4_W - MARGIN_X, 283);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND.muted);
    doc.text(
      "MR. GYM · Guía oficial supervisada · Respeta la técnica y consulta dudas con tu entrenador.",
      MARGIN_X,
      288.2
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.navy);
    doc.text(`Página ${p} de ${totalPages}`, A4_W - MARGIN_X, 288.2, { align: "right" });
  }
}

function drawSectionHeading(doc: jsPDF, y: number, title: string, accentRgb: readonly [number, number, number] = BRAND.navy): number {
  doc.setFillColor(...accentRgb);
  doc.rect(MARGIN_X, y, 2.2, 5.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...BRAND.navy);
  doc.text(title, MARGIN_X + 4.5, y + 4.1);
  return y + 7.5;
}

function buildWeeklyCalendarRows(
  sesiones: TrainingPlanPDFData["niveles"][number]["sesiones"],
  frecuenciaSemanal: number
): Array<{ diaLabel: string; enfoque: string }> {
  if (!sesiones || sesiones.length === 0) {
    return Array.from({ length: Math.max(1, frecuenciaSemanal) }, (_, idx) => ({
      diaLabel: `Día ${idx + 1}`,
      enfoque: "Sesión programada",
    }));
  }
  return sesiones.map((s, idx) => ({
    diaLabel: cleanText(s.dia) || `Día ${idx + 1}`,
    enfoque: s.nombre,
  }));
}

/**
 * Genera el PDF corporativo ilustrado de Entrenamiento ("TU PLAN DE ENTRENAMIENTO").
 * Versión síncrona compatible con tests y flujos existentes; usar `renderTrainingPlanPDF`
 * en Server Actions para incrustar automáticamente las ilustraciones PNG rasterizadas.
 */
export function generateTrainingPlanPDF(
  data: TrainingPlanPDFData,
  options: PDFExportOptions,
  preloadedIllustrations?: Map<string, RasterizedExerciseImage>
): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const TITLE = "TU PLAN DE ENTRENAMIENTO";
  const SUBTITLE = "Guía personal MR. GYM";

  let y = drawPageOneHeroHeader(doc, {
    title: TITLE,
    subtitle: SUBTITLE,
    version: data.version,
    estado: data.estado,
    options,
  });

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > PAGE_BOTTOM) {
      doc.addPage();
      y = PAGE_TOP_CONT;
    }
  };

  // Nivel oficial y nivel activo
  const primaryLevel = data.niveles[0];
  const nivelDisplay =
    cleanText(data.nivelOficialLabel) ||
    (primaryLevel?.nivelTipo ? `${primaryLevel.nivelTipo} — ${primaryLevel.nombreNivel}` : primaryLevel?.nombreNivel) ||
    `Nivel ${data.nivelActual}`;

  // 1. Resumen del programa (compacto)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const descLines = cleanText(data.descripcionGeneral)
    ? doc.splitTextToSize(cleanText(data.descripcionGeneral)!, CONTENT_W - 10)
    : [];

  const metaParts: string[] = [
    `Nivel asignado: ${nivelDisplay}`,
    `Frecuencia: ${data.frecuenciaSemanal} días/semana`,
  ];
  const splitClean = cleanText(data.splitSugerido);
  if (splitClean) metaParts.push(`Enfoque: ${splitClean}`);
  if (typeof data.mesesExperiencia === "number" && Number.isFinite(data.mesesExperiencia)) {
    metaParts.push(`Experiencia registrada: ${data.mesesExperiencia} meses`);
  }
  if (primaryLevel?.trimestre) {
    metaParts.push(`Etapa: Trimestre ${primaryLevel.trimestre} de 4`);
  } else if (primaryLevel?.bloqueEspecializacion) {
    metaParts.push(
      `Bloque: ${BLOQUE_AVANZADO_LABELS[primaryLevel.bloqueEspecializacion] || primaryLevel.bloqueEspecializacion}`
    );
  }
  if (cleanText(data.fechaInicio)) {
    const finPart = cleanText(data.fechaFin) ? ` al ${data.fechaFin}` : "";
    metaParts.push(`Vigencia: Desde ${data.fechaInicio}${finPart}`);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.1);
  const metaJoined = metaParts.join("  ·  ");
  const metaLines = doc.splitTextToSize(metaJoined, CONTENT_W - 10);
  const summaryH = 12 + descLines.length * 4.2 + metaLines.length * 4.2 + 5;

  ensureSpace(summaryH);
  doc.setFillColor(...BRAND.cardCool);
  doc.setDrawColor(...BRAND.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, summaryH, 2.2, 2.2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...BRAND.navy);
  doc.text(data.titulo, MARGIN_X + 4, y + 6.5, { maxWidth: CONTENT_W - 8 });

  let sy = y + 11.5;
  if (descLines.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...BRAND.ink);
    doc.text(descLines, MARGIN_X + 4, sy);
    sy += descLines.length * 4.2 + 1.5;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.1);
  doc.setTextColor(...BRAND.blueDeep);
  doc.text(metaLines, MARGIN_X + 4, sy);
  y += summaryH + 5;

  // 2. Cuidados y restricciones (cuando existan — visibilidad inmediata)
  const safetyItems: string[] = [];
  const lesionesClean = cleanText(data.lesionesReportadas);
  if (lesionesClean) safetyItems.push(`Lesiones / molestias reportadas: ${lesionesClean}`);
  const evitadosClean = cleanText(data.ejerciciosEvitados);
  if (evitadosClean) safetyItems.push(`Ejercicios evitados por seguridad: ${evitadosClean}`);
  const obsClean = cleanText(data.observaciones);
  if (obsClean) safetyItems.push(`Indicaciones del entrenador: ${obsClean}`);
  if (primaryLevel && cleanText(primaryLevel.motivoAdaptacionSeguridad)) {
    safetyItems.push(`Adaptación de seguridad: ${cleanText(primaryLevel.motivoAdaptacionSeguridad)!}`);
  }

  if (safetyItems.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    const wrappedSafety = safetyItems.flatMap((item) =>
      doc.splitTextToSize(`• ${item}`, CONTENT_W - 10)
    );
    const safetyH = 10 + wrappedSafety.length * 4.1;
    ensureSpace(safetyH);

    doc.setFillColor(...BRAND.magentaSoft);
    doc.setDrawColor(...BRAND.magenta);
    doc.setLineWidth(0.35);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, safetyH, 2, 2, "FD");
    doc.setFillColor(...BRAND.magenta);
    doc.rect(MARGIN_X, y, 2.2, safetyH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...BRAND.magenta);
    doc.text("CUIDADOS, RESTRICCIONES Y SEGURIDAD", MARGIN_X + 5, y + 5.8);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...BRAND.ink);
    doc.text(wrappedSafety, MARGIN_X + 5, y + 10.6);
    y += safetyH + 5;
  }

  // 3. Calendario semanal de sesiones
  const calItems = buildWeeklyCalendarRows(primaryLevel?.sesiones || [], data.frecuenciaSemanal);
  const cols = Math.min(4, Math.max(1, calItems.length));
  const cellGap = 3;
  const cellW = (CONTENT_W - cellGap * (cols - 1)) / cols;
  const rowsCount = Math.ceil(calItems.length / cols);
  const calRowH = 16;
  const calH = 9 + rowsCount * calRowH;

  ensureSpace(calH + 4);
  y = drawSectionHeading(doc, y, "Calendario Semanal", BRAND.bronze);

  for (let idx = 0; idx < calItems.length; idx++) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = MARGIN_X + col * (cellW + cellGap);
    const cy = y + row * calRowH;

    doc.setFillColor(...BRAND.white);
    doc.setDrawColor(...BRAND.bronzeBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(cx, cy, cellW, 14, 1.6, 1.6, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.4);
    doc.setTextColor(...BRAND.bronze);
    doc.text(calItems[idx].diaLabel.toUpperCase(), cx + 2.5, cy + 4.3, { maxWidth: cellW - 5 });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.3);
    doc.setTextColor(...BRAND.ink);
    const wrappedFocus = doc.splitTextToSize(calItems[idx].enfoque, cellW - 5);
    const linesToDraw =
      wrappedFocus.length > 2
        ? [wrappedFocus[0], `${wrappedFocus[1].slice(0, Math.max(0, wrappedFocus[1].length - 2))}…`]
        : wrappedFocus;
    doc.text(linesToDraw, cx + 2.5, cy + 8.3);
  }
  y += rowsCount * calRowH + 3.5;

  // 4. Guía para interpretar la rutina (explicada una sola vez al comienzo)
  const hasAnyTempo = (data.niveles || []).some((n) =>
    (n.sesiones || []).some((s) => (s.ejercicios || []).some((e) => Boolean(cleanText(e.tempo))))
  );
  const guideItems = [
    "• Series: cuántas rondas completas realizas de un mismo ejercicio.",
    "• Repeticiones: cuántas veces haces el movimiento dentro de cada serie.",
    "• Descanso: segundos de pausa entre series para recuperar la técnica.",
    "• Esfuerzo (RPE del 1 al 10): qué tan exigente debe sentirse la serie al acabar (p. ej., Esfuerzo: 5.5/10 — Moderado significa reto firme conservando 3–4 repeticiones en reserva).",
  ];
  if (hasAnyTempo) {
    guideItems.push(
      "• Tempo (4 números, p. ej. 3-1-1-0): segundos para cada fase del movimiento (bajada · pausa abajo · subida · pausa arriba)."
    );
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.1);
  const wrappedGuide = guideItems.flatMap((line) => doc.splitTextToSize(line, CONTENT_W - 10));
  const guideH = 11 + wrappedGuide.length * 4.0;

  ensureSpace(guideH + 5);
  doc.setFillColor(...BRAND.ivory);
  doc.setDrawColor(...BRAND.bronzeBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, guideH, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.2);
  doc.setTextColor(...BRAND.navy);
  doc.text("Guía rápida para leer tu rutina", MARGIN_X + 4.5, y + 5.8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...BRAND.ink);
  doc.text(wrappedGuide, MARGIN_X + 4.5, y + 10.6);
  y += guideH + 6;

  // 5. Sesiones por día y ejercicios ilustrados
  for (let nIdx = 0; nIdx < (data.niveles || []).length; nIdx++) {
    const nivel = data.niveles[nIdx];

    if (data.niveles.length > 1 || nIdx === 0) {
      const nivBadge = nivel.nivelTipo
        ? `${nivel.nivelTipo}${nivel.trimestre ? ` · Trimestre ${nivel.trimestre}/4` : ""}${nivel.bloqueEspecializacion ? ` · ${BLOQUE_AVANZADO_LABELS[nivel.bloqueEspecializacion] || nivel.bloqueEspecializacion}` : ""}`
        : `Nivel ${nivel.numeroNivel} — ${nivel.nombreNivel}`;
      const objLines = doc.splitTextToSize(`Objetivo de la etapa: ${nivel.objetivoEspecifico}`, CONTENT_W - 8);
      const nivBoxH = 10 + objLines.length * 4.1;
      ensureSpace(nivBoxH + 22);

      y = drawSectionHeading(doc, y, `${nivBadge} (${nivel.duracionSugeridaSemanas} semanas)`, BRAND.navy);
      doc.setFillColor(...BRAND.white);
      doc.setDrawColor(...BRAND.border);
      doc.roundedRect(MARGIN_X, y, CONTENT_W, objLines.length * 4.1 + 5.5, 1.8, 1.8, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.setTextColor(...BRAND.ink);
      doc.text(objLines, MARGIN_X + 4, y + 4.8);
      y += objLines.length * 4.1 + 9;
    }

    for (let sIdx = 0; sIdx < (nivel.sesiones || []).length; sIdx++) {
      const sesion = nivel.sesiones[sIdx];
      const diaStr = cleanText(sesion.dia) || `Día ${sIdx + 1}`;
      const calStr = cleanText(sesion.calentamiento) || "Movilidad articular guiada de 5 a 8 minutos";

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.9);
      const calLines = doc.splitTextToSize(`Calentamiento: ${calStr}`, CONTENT_W - 10);
      const sesHeaderH = 10 + calLines.length * 3.8;

      // Nunca dejar cabecera de sesión huérfana sin su primer ejercicio
      ensureSpace(sesHeaderH + 40);

      doc.setFillColor(...BRAND.navy);
      doc.roundedRect(MARGIN_X, y, CONTENT_W, 8.2, 1.6, 1.6, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...BRAND.white);
      doc.text(
        `${diaStr.toUpperCase()} · ${sesion.nombre} (${sesion.ejercicios.length} ejercicios)`,
        MARGIN_X + 4,
        y + 5.4,
        { maxWidth: CONTENT_W - 8 }
      );
      y += 9.2;

      doc.setFillColor(...BRAND.cardCool);
      doc.roundedRect(MARGIN_X, y, CONTENT_W, calLines.length * 3.8 + 3.6, 1.4, 1.4, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.8);
      doc.setTextColor(...BRAND.muted);
      doc.text(calLines, MARGIN_X + 4, y + 4.1);
      y += calLines.length * 3.8 + 6.2;

      // Agrupaciones metodológicas (si aplican)
      if (Array.isArray(sesion.agrupacionesMetodologicas) && sesion.agrupacionesMetodologicas.length > 0) {
        const grpText = sesion.agrupacionesMetodologicas
          .map((g) => {
            const label = TRAINING_SYSTEM_LABELS[g.sistemaEntrenamiento] || g.sistemaEntrenamiento;
            const eNames = (g.ejerciciosGrupo || []).map((eg) => eg.nombre).join(" + ");
            const proto = cleanText(g.protocolo) ? ` · ${g.protocolo}` : "";
            return `${g.grupoId} (${label}): ${eNames}${proto}`;
          })
          .join(" | ");
        const grpLines = doc.splitTextToSize(`Organización metodológica: ${grpText}`, CONTENT_W - 8);
        const grpH = grpLines.length * 3.8 + 4;
        ensureSpace(grpH + 34);
        doc.setFillColor(...BRAND.ivory);
        doc.setDrawColor(...BRAND.bronzeBorder);
        doc.roundedRect(MARGIN_X, y, CONTENT_W, grpH, 1.4, 1.4, "FD");
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.6);
        doc.setTextColor(...BRAND.bronze);
        doc.text(grpLines, MARGIN_X + 4, y + 4.2);
        y += grpH + 3;
      }

      // Ejercicios ilustrados individuales
      for (let eIdx = 0; eIdx < (sesion.ejercicios || []).length; eIdx++) {
        const ej = sesion.ejercicios[eIdx];
        const imgAsset = ej.ejercicioId
          ? preloadedIllustrations?.get(ej.ejercicioId.trim().toLowerCase()) || null
          : null;
        const resolvedUuid = resolveExerciseIllustrationByUuid(ej.ejercicioId);
        const hasImage = Boolean(imgAsset);

        const imgBoxW = 60;
        const leftTextW = hasImage ? CONTENT_W - imgBoxW - 11 : CONTENT_W - 9;

        const rpeInfo = explainRpeScale(ej.rpe);
        const tempoInfo = explainTempoCode(ej.tempo);
        const instrClean = cleanText(ej.instrucciones);
        const indMetodoClean = cleanText(ej.indicacionMetodo);
        const sysLabel = ej.sistemaEntrenamiento
          ? TRAINING_SYSTEM_LABELS[ej.sistemaEntrenamiento] || ej.sistemaEntrenamiento
          : null;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        const nameLines = doc.splitTextToSize(`${eIdx + 1}. ${ej.nombre}`, leftTextW);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.9);
        const metricParts = [
          `Series: ${ej.series}`,
          `Repeticiones: ${ej.repeticiones}`,
          `Descanso: ${ej.descansoSegundos} s`,
        ];
        const metricLine = metricParts.join("   ·   ");

        const extraLines: string[] = [];
        if (rpeInfo) extraLines.push(rpeInfo.formatted);
        if (tempoInfo) {
          extraLines.push(
            /^\d/.test(tempoInfo.raw)
              ? `Tempo (${tempoInfo.raw}): ${tempoInfo.explanation}`
              : `Ritmo: ${tempoInfo.raw}`
          );
        }
        if (sysLabel) {
          extraLines.push(
            `Sistema: ${sysLabel}${ej.grupoMetodoId ? ` (${ej.grupoMetodoId})` : ""}${indMetodoClean ? ` — ${indMetodoClean}` : ""}`
          );
        }
        if (Array.isArray(ej.seriesProgresion) && ej.seriesProgresion.length > 0) {
          const prog = ej.seriesProgresion
            .map((sp) => `S${sp.numeroSerie}: ${sp.repeticiones} (${sp.cargaRelativa})`)
            .join(" · ");
          extraLines.push(`Progresión: ${prog}`);
        }
        if (instrClean) extraLines.push(`Técnica: ${instrClean}`);

        const wrappedExtras = extraLines.flatMap((line) => doc.splitTextToSize(line, leftTextW));

        const prettyMuscle = String(ej.grupoMuscular || "General").replace(/_/g, " ");
        const subTagLine = `${prettyMuscle}${!hasImage ? ` · ${ILLUSTRATION_FALLBACK_LABEL}` : ""}`;
        const textNeededH =
          5.5 +
          nameLines.length * 4.3 +
          5 + // subTag
          5.5 + // metricLine
          wrappedExtras.length * 3.8 +
          4;

        let imgRenderW = imgBoxW - 2;
        let imgRenderH = 29;
        if (imgAsset) {
          const ratio = imgAsset.pixelHeight / imgAsset.pixelWidth;
          imgRenderH = Math.min(31, imgRenderW * ratio);
          imgRenderW = imgRenderH / ratio;
        }
        const imgNeededH = hasImage ? imgRenderH + 12 : 0;
        const cardH = Math.max(textNeededH, imgNeededH);

        // Tarjeta atómica: nunca partir un ejercicio entre dos páginas
        ensureSpace(cardH + 2.8);

        doc.setFillColor(...BRAND.white);
        doc.setDrawColor(...BRAND.border);
        doc.setLineWidth(0.3);
        doc.roundedRect(MARGIN_X, y, CONTENT_W, cardH, 2, 2, "FD");
        doc.setFillColor(...BRAND.navy);
        doc.rect(MARGIN_X, y, 1.8, cardH, "F");

        const tx = MARGIN_X + 4.8;
        let ty = y + 5.2;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.4);
        doc.setTextColor(...BRAND.navy);
        doc.text(nameLines, tx, ty);
        ty += nameLines.length * 4.2 + 0.8;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.4);
        doc.setTextColor(...BRAND.magenta);
        doc.text(subTagLine, tx, ty, { maxWidth: leftTextW });
        ty += 4.3;

        // Cinta de métricas principales
        doc.setFillColor(...BRAND.ivory);
        doc.roundedRect(tx, ty - 3.1, leftTextW, 5.4, 1.1, 1.1, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.1);
        doc.setTextColor(...BRAND.ink);
        doc.text(metricLine, tx + 2, ty + 0.6, { maxWidth: leftTextW - 3 });
        ty += 5.4;

        if (wrappedExtras.length > 0) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.8);
          doc.setTextColor(...BRAND.muted);
          doc.text(wrappedExtras, tx, ty);
        }

        // Ilustración derecha validada estrictamente por UUID
        if (imgAsset) {
          const ix = MARGIN_X + CONTENT_W - imgBoxW - 2.5 + (imgBoxW - imgRenderW) / 2;
          const iy = y + 3;
          doc.addImage(imgAsset.dataUri, "PNG", ix, iy, imgRenderW, imgRenderH, imgAsset.alias, "FAST");

          const equipCaption =
            resolvedUuid.status === "validated"
              ? `Equipo: ${resolvedUuid.entry.equipoUtilizado}`
              : `Equipo: ${imgAsset.equipoUtilizado}`;
          doc.setFont("helvetica", "normal");
          doc.setFontSize(6.6);
          doc.setTextColor(...BRAND.muted);
          const capLines = doc.splitTextToSize(equipCaption, imgBoxW - 2);
          doc.text(capLines.slice(0, 2), MARGIN_X + CONTENT_W - imgBoxW / 2 - 2.5, iy + imgRenderH + 3.2, {
            align: "center",
          });
        }

        y += cardH + 2.8;
      }

      if (cleanText(sesion.vueltaALaCalma)) {
        const calmLines = doc.splitTextToSize(`Vuelta a la calma: ${cleanText(sesion.vueltaALaCalma)!}`, CONTENT_W - 8);
        const calmH = calmLines.length * 3.8 + 3.4;
        ensureSpace(calmH + 3);
        doc.setFillColor(...BRAND.ivory);
        doc.roundedRect(MARGIN_X, y, CONTENT_W, calmH, 1.4, 1.4, "F");
        doc.setFont("helvetica", "italic");
        doc.setFontSize(7.7);
        doc.setTextColor(...BRAND.muted);
        doc.text(calmLines, MARGIN_X + 4, y + 3.9);
        y += calmH + 4.5;
      } else {
        y += 2;
      }
    }

    // 6. Criterios de seguimiento del nivel
    if (nIdx === data.niveles.length - 1 || data.niveles.length > 1) {
      const critItems = [
        cleanText(nivel.criteriosDeProgreso) ? `• Avance y progresión: ${cleanText(nivel.criteriosDeProgreso)}` : null,
        cleanText(nivel.criteriosDeRegresion) ? `• Señales para ajustar carga: ${cleanText(nivel.criteriosDeRegresion)}` : null,
        cleanText(nivel.justificacionMetodo) ? `• Criterio metodológico: ${cleanText(nivel.justificacionMetodo)}` : null,
      ].filter((x): x is string => Boolean(x));

      if (critItems.length > 0) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        const critLines = critItems.flatMap((c) => doc.splitTextToSize(c, CONTENT_W - 10));
        const critH = 10 + critLines.length * 4;
        ensureSpace(critH + 4);
        doc.setFillColor(...BRAND.cardCool);
        doc.setDrawColor(...BRAND.border);
        doc.roundedRect(MARGIN_X, y, CONTENT_W, critH, 2, 2, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(...BRAND.navy);
        doc.text("Criterios de seguimiento y evolución", MARGIN_X + 4.5, y + 5.6);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.9);
        doc.setTextColor(...BRAND.ink);
        doc.text(critLines, MARGIN_X + 4.5, y + 10.2);
        y += critH + 5;
      }
    }
  }

  stampRunningHeadersAndFooters(doc, TITLE, options);
  return Buffer.from(doc.output("arraybuffer"));
}

/**
 * Renderizador recomendado para entorno servidor (Next.js Server Actions):
 * pre-convierte SVG -> PNG con Sharp conservando proporciones exactas.
 */
export async function renderTrainingPlanPDF(
  data: TrainingPlanPDFData,
  options: PDFExportOptions
): Promise<Buffer> {
  const images = await preloadTrainingIllustrationImages(data);
  return generateTrainingPlanPDF(data, options, images);
}

/**
 * Genera el PDF corporativo unificado de Alimentación ("TU PLAN DE ALIMENTACIÓN").
 * Comparte exactamente la misma cabecera, logo, paleta, márgenes, tipografía y pie de página.
 */
export function generateNutritionPlanPDF(
  data: NutritionPlanPDFData,
  options: PDFExportOptions
): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const TITLE = "TU PLAN DE ALIMENTACIÓN";
  const SUBTITLE = "Guía nutricional personalizada MR. GYM";

  let y = drawPageOneHeroHeader(doc, {
    title: TITLE,
    subtitle: SUBTITLE,
    version: data.version,
    estado: data.estado,
    options,
  });

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > PAGE_BOTTOM) {
      doc.addPage();
      y = PAGE_TOP_CONT;
    }
  };

  // 1. Resumen nutricional diario (calorías y macronutrientes)
  const descClean = cleanText(data.descripcionGeneral);
  const stratClean = cleanText(data.objetivosNutricionalesDiarios?.resumenEstrategiaNutricional);
  const descText = [descClean, stratClean].filter(Boolean).join(" ");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const descLines = descText ? doc.splitTextToSize(descText, CONTENT_W - 8) : [];

  const hasMacros = Boolean(data.objetivosNutricionalesDiarios);
  const summaryH = 12 + descLines.length * 4.1 + (hasMacros ? 18 : 2);
  ensureSpace(summaryH + 4);

  doc.setFillColor(...BRAND.cardCool);
  doc.setDrawColor(...BRAND.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, summaryH, 2.2, 2.2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...BRAND.navy);
  doc.text(data.titulo, MARGIN_X + 4, y + 6.5, { maxWidth: CONTENT_W - 8 });

  let ny = y + 11.2;
  if (descLines.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.4);
    doc.setTextColor(...BRAND.ink);
    doc.text(descLines, MARGIN_X + 4, ny);
    ny += descLines.length * 4.1 + 2;
  }

  if (data.objetivosNutricionalesDiarios) {
    const o = data.objetivosNutricionalesDiarios;
    const boxes = [
      { label: "Calorías diarias", val: `${o.caloriasObjetivoKcal} kcal`, accent: BRAND.navy },
      { label: "Proteínas", val: `${o.proteinasObjetivoG} g`, accent: BRAND.magenta },
      { label: "Carbohidratos", val: `${o.carbohidratosObjetivoG} g`, accent: BRAND.bronze },
      { label: "Grasas", val: `${o.grasasObjetivoG} g`, accent: BRAND.blueDeep },
    ];
    const gap = 3;
    const bw = (CONTENT_W - 8 - gap * 3) / 4;
    boxes.forEach((b, i) => {
      const bx = MARGIN_X + 4 + i * (bw + gap);
      doc.setFillColor(...BRAND.white);
      doc.setDrawColor(...BRAND.bronzeBorder);
      doc.roundedRect(bx, ny, bw, 12.5, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.2);
      doc.setTextColor(...BRAND.muted);
      doc.text(b.label, bx + bw / 2, ny + 4.3, { align: "center" });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(b.accent[0], b.accent[1], b.accent[2]);
      doc.text(b.val, bx + bw / 2, ny + 9.8, { align: "center" });
    });
  }
  y += summaryH + 5;

  // 2. Restricciones alimentarias y alergias (si existen)
  const allergyItems = [
    cleanText(data.alergiasDeclaradas) ? `Alergias o intolerancias declaradas: ${cleanText(data.alergiasDeclaradas)}` : null,
    cleanText(data.alimentosEvitados) ? `Alimentos a evitar: ${cleanText(data.alimentosEvitados)}` : null,
    cleanText(data.preferenciaAlimenticia) ? `Preferencia alimenticia: ${cleanText(data.preferenciaAlimenticia)}` : null,
    cleanText(data.observaciones) ? `Observaciones del profesional: ${cleanText(data.observaciones)}` : null,
  ].filter((x): x is string => Boolean(x));

  if (allergyItems.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    const wrappedAllergies = allergyItems.flatMap((a) => doc.splitTextToSize(`• ${a}`, CONTENT_W - 10));
    const allergyH = 10 + wrappedAllergies.length * 4.1;
    ensureSpace(allergyH + 4);

    doc.setFillColor(...BRAND.magentaSoft);
    doc.setDrawColor(...BRAND.magenta);
    doc.setLineWidth(0.35);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, allergyH, 2, 2, "FD");
    doc.setFillColor(...BRAND.magenta);
    doc.rect(MARGIN_X, y, 2.2, allergyH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...BRAND.magenta);
    doc.text("RESTRICCIONES ALIMENTARIAS Y ALERGIAS", MARGIN_X + 5, y + 5.8);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.1);
    doc.setTextColor(...BRAND.ink);
    doc.text(wrappedAllergies, MARGIN_X + 5, y + 10.6);
    y += allergyH + 5;
  }

  // 3. Lineamientos generales e Hidratación (juntos en bloque limpio)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.0);
  const guidelineLines = (data.lineamientosGenerales || [])
    .map((l) => cleanText(l))
    .filter((l): l is string => Boolean(l))
    .flatMap((l) => doc.splitTextToSize(`• ${l}`, CONTENT_W - 10));
  const hydrationClean = cleanText(data.recomendacionHidratacion);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.0);
  const hydrationLines = hydrationClean
    ? doc.splitTextToSize(`Hidratación diaria recomendada: ${hydrationClean}`, CONTENT_W - 12)
    : [];

  if (guidelineLines.length > 0 || hydrationLines.length > 0) {
    const gBoxH =
      9 +
      (guidelineLines.length > 0 ? guidelineLines.length * 4 + 3 : 0) +
      (hydrationLines.length > 0 ? hydrationLines.length * 4 + 5 : 0);

    ensureSpace(gBoxH + 5);
    doc.setFillColor(...BRAND.ivory);
    doc.setDrawColor(...BRAND.bronzeBorder);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, gBoxH, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.2);
    doc.setTextColor(...BRAND.navy);
    doc.text("Lineamientos generales e hidratación", MARGIN_X + 4.5, y + 5.8);

    let gy = y + 10.4;
    if (guidelineLines.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...BRAND.ink);
      doc.text(guidelineLines, MARGIN_X + 4.5, gy);
      gy += guidelineLines.length * 4 + 2.5;
    }
    if (hydrationLines.length > 0) {
      doc.setFillColor(...BRAND.white);
      doc.setDrawColor(...BRAND.border);
      doc.roundedRect(MARGIN_X + 3.5, gy - 3, CONTENT_W - 7, hydrationLines.length * 4 + 3.5, 1.4, 1.4, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...BRAND.blueDeep);
      doc.text(hydrationLines, MARGIN_X + 5.5, gy + 0.8);
    }
    y += gBoxH + 6;
  }

  // 4. Recetas agrupadas por categoría (tarjetas atómicas sin corte de receta)
  const MOMENT_LABELS: Record<string, string> = {
    DESAYUNO: "Desayunos",
    MEDIA_MANANA: "Media Mañana",
    SNACK_MEDIA_MANANA: "Media Mañana",
    ALMUERZO: "Almuerzos",
    MEDIA_TARDE: "Media Tarde / Merienda",
    SNACK_MEDIA_TARDE: "Media Tarde / Merienda",
    SNACK_PRE: "Pre-Entrenamiento",
    PRE_ENTRENO: "Pre-Entrenamiento",
    SNACK_POST: "Post-Entrenamiento",
    POST_ENTRENO: "Post-Entrenamiento",
    CENA: "Cenas",
    SNACK: "Snacks y Colaciones",
    GENERAL: "Opciones Generales",
  };
  const momentOrder = [
    "DESAYUNO",
    "MEDIA_MANANA",
    "SNACK_MEDIA_MANANA",
    "ALMUERZO",
    "MEDIA_TARDE",
    "SNACK_MEDIA_TARDE",
    "SNACK_PRE",
    "PRE_ENTRENO",
    "SNACK_POST",
    "POST_ENTRENO",
    "CENA",
    "SNACK",
    "GENERAL",
  ];

  const grouped = new Map<string, NutritionPlanPDFData["recetas"]>();
  for (const r of data.recetas || []) {
    const key = (r.momentoSugerido || "GENERAL").toUpperCase();
    const arr = grouped.get(key) || [];
    arr.push(r);
    grouped.set(key, arr);
  }

  const orderedCategories = [
    ...momentOrder.filter((k) => grouped.has(k)),
    ...[...grouped.keys()].filter((k) => !momentOrder.includes(k)),
  ];

  for (const catKey of orderedCategories) {
    const list = grouped.get(catKey) || [];
    if (list.length === 0) continue;
    const readableCat =
      MOMENT_LABELS[catKey] ||
      catKey
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
    const catTitle = `${readableCat} (${list.length})`;

    for (let rIdx = 0; rIdx < list.length; rIdx++) {
      const r = list[rIdx];

      const ingTextList =
        Array.isArray(r.ingredientesDetalle) && r.ingredientesDetalle.length > 0
          ? r.ingredientesDetalle.map((d) => `• ${d.nombre} (${d.cantidad} ${d.unidad})`)
          : (r.ingredientes || []).map((i) => `• ${i}`);

      const stepLines = (r.instrucciones || []).map((step, i) => `${i + 1}. ${step}`);
      const substClean = cleanText(r.opcionesSustitucion);
      const benefClean = cleanText(r.beneficioClave);

      const colGap = 5;
      const colLeftW = 68;
      const colRightW = CONTENT_W - 10 - colGap - colLeftW;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      const rNameLines = doc.splitTextToSize(`${r.idReceta} · ${r.nombre}`, CONTENT_W - 58);

      const portionLabel = r.porcion
        ? `${r.porcion.cantidad} ${r.porcion.unidad}`
        : `${r.porciones} porción${r.porciones === 1 ? "" : "es"}`;
      const macroChip = r.macrosPorcion
        ? `${r.macrosPorcion.caloriasKcal} kcal · P: ${r.macrosPorcion.proteinasG}g · C: ${r.macrosPorcion.carbohidratosG}g · G: ${r.macrosPorcion.grasasG}g`
        : null;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.8);
      const wrappedIngs = ingTextList.flatMap((line) => doc.splitTextToSize(line, colLeftW));
      const wrappedSteps = stepLines.flatMap((line) => doc.splitTextToSize(line, colRightW));
      const wrappedSubst = substClean
        ? doc.splitTextToSize(`Sustituciones: ${substClean}`, colRightW)
        : [];
      const wrappedBenef = benefClean
        ? doc.splitTextToSize(`Beneficio: ${benefClean}`, colRightW)
        : [];

      const headerBandH = Math.max(10.5, rNameLines.length * 4.3 + (macroChip ? 6.8 : 2.5));
      const leftBodyH = 6 + wrappedIngs.length * 3.75;
      const rightBodyH =
        6 +
        wrappedSteps.length * 3.75 +
        (wrappedSubst.length ? wrappedSubst.length * 3.75 + 2 : 0) +
        (wrappedBenef.length ? wrappedBenef.length * 3.75 + 1.5 : 0);

      const cardH = headerBandH + Math.max(leftBodyH, rightBodyH) + 5;

      // Si es la primera receta de la categoría, asegurar espacio para título de categoría + primera tarjeta
      if (rIdx === 0) {
        ensureSpace(9 + cardH + 3);
        y = drawSectionHeading(doc, y, catTitle, BRAND.magenta);
      } else {
        ensureSpace(cardH + 3);
      }

      // Tarjeta limpia sin división entre páginas
      doc.setFillColor(...BRAND.white);
      doc.setDrawColor(...BRAND.border);
      doc.setLineWidth(0.3);
      doc.roundedRect(MARGIN_X, y, CONTENT_W, cardH, 2, 2, "FD");

      // Franja superior de la tarjeta
      doc.setFillColor(...BRAND.ivory);
      doc.roundedRect(MARGIN_X + 0.3, y + 0.3, CONTENT_W - 0.6, headerBandH, 1.8, 1.8, "F");
      doc.setFillColor(...BRAND.navy);
      doc.rect(MARGIN_X, y, 1.8, cardH, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.4);
      doc.setTextColor(...BRAND.navy);
      doc.text(rNameLines, MARGIN_X + 4.5, y + 5.2);

      // Tiempo y porción arriba a la derecha
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.6);
      doc.setTextColor(...BRAND.bronze);
      doc.text(`${r.tiempoPreparacionMinutos} min · ${portionLabel}`, A4_W - MARGIN_X - 4, y + 5.2, {
        align: "right",
      });

      if (macroChip) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.7);
        doc.setTextColor(...BRAND.magenta);
        doc.text(macroChip, MARGIN_X + 4.5, y + rNameLines.length * 4.3 + 4.5);
      }

      // Cuerpo en dos columnas equilibradas
      const bodyTopY = y + headerBandH + 4.8;
      const colLeftX = MARGIN_X + 4.5;
      const colRightX = colLeftX + colLeftW + colGap;

      doc.setDrawColor(...BRAND.border);
      doc.setLineWidth(0.2);
      doc.line(colLeftX + colLeftW + colGap / 2, bodyTopY - 2, colLeftX + colLeftW + colGap / 2, y + cardH - 3);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.setTextColor(...BRAND.navy);
      doc.text("INGREDIENTES", colLeftX, bodyTopY);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.7);
      doc.setTextColor(...BRAND.ink);
      doc.text(wrappedIngs, colLeftX, bodyTopY + 4.2);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.setTextColor(...BRAND.navy);
      doc.text("PREPARACIÓN PASO A PASO", colRightX, bodyTopY);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.7);
      doc.setTextColor(...BRAND.ink);
      doc.text(wrappedSteps, colRightX, bodyTopY + 4.2);

      let ry = bodyTopY + 4.2 + wrappedSteps.length * 3.75 + 1.5;
      if (wrappedSubst.length > 0) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(...BRAND.bronze);
        doc.text(wrappedSubst, colRightX, ry);
        ry += wrappedSubst.length * 3.75 + 1.5;
      }
      if (wrappedBenef.length > 0) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(7.4);
        doc.setTextColor(...BRAND.blueDeep);
        doc.text(wrappedBenef, colRightX, ry);
      }

      y += cardH + 3.2;
    }
    y += 1.5;
  }

  stampRunningHeadersAndFooters(doc, TITLE, options);
  return Buffer.from(doc.output("arraybuffer"));
}

export async function renderNutritionPlanPDF(
  data: NutritionPlanPDFData,
  options: PDFExportOptions
): Promise<Buffer> {
  await ensureOptimizedLogoDataUri();
  return generateNutritionPlanPDF(data, options);
}

/**
 * Devuelve ambos PDFs oficiales generados bajo el mismo sistema corporativo.
 */
export function generateCombinedPlanPDF(
  trainingData: TrainingPlanPDFData,
  nutritionData: NutritionPlanPDFData,
  options: PDFExportOptions,
  preloadedIllustrations?: Map<string, RasterizedExerciseImage>
): { trainingBuffer: Buffer; nutritionBuffer: Buffer } {
  return {
    trainingBuffer: generateTrainingPlanPDF(trainingData, options, preloadedIllustrations),
    nutritionBuffer: generateNutritionPlanPDF(nutritionData, options),
  };
}
