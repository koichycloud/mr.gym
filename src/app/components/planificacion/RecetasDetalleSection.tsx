"use client";

import { useState, useEffect, useMemo } from "react";
import { Apple, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getDetallePlanAlimentacionActivo } from "@/app/actions/operaciones-planes";
import { exportarPlanAlimentacionPDF } from "@/app/actions/planes-export";
import {
  buildNutritionPresentation,
  buildSafetySummary,
  isProposalAuthorizedForSocio,
  type ProposalViewerRole,
} from "@/lib/proposal-presenter";
import ProposalNutritionSection from "./ProposalNutritionSection";

interface Props {
  socioId: string;
  onOpenGenerateIA?: () => void;
  generatingIA?: boolean;
  viewerRole?: ProposalViewerRole;
  canManage?: boolean;
  perfilActivo?: any | null;
}

export default function RecetasDetalleSection({
  socioId,
  onOpenGenerateIA,
  generatingIA = false,
  viewerRole = "trainer",
  canManage = false,
  perfilActivo = null,
}: Props) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await getDetallePlanAlimentacionActivo(socioId);
      if (res.success && res.plan) {
        setData(res.plan);
      } else {
        setData(null);
      }
    } catch {
      toast.error("Error al cargar plan de alimentación.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [socioId]);

  const handleExportPDF = async () => {
    if (!data?.id) return;
    toast.info("Generando PDF del plan alimenticio...");
    try {
      const res = await exportarPlanAlimentacionPDF({ planId: data.id });
      if (res.success && res.base64Pdf) {
        const link = document.createElement("a");
        link.href = `data:application/pdf;base64,${res.base64Pdf}`;
        link.download = `Nutricion_${data.titulo}_v${data.version}.pdf`;
        link.click();
        toast.success("PDF generado exitosamente.");
      } else {
        toast.error(res.error || "Error al exportar PDF.");
      }
    } catch {
      toast.error("Error al procesar exportación PDF.");
    }
  };

  const nutritionPresentation = useMemo(() => {
    if (!data) return null;
    if (viewerRole === "socio" && !isProposalAuthorizedForSocio(data)) {
      return null;
    }

    const contenido = data.contenido || {};
    return buildNutritionPresentation({
      titulo: data.titulo,
      descripcionGeneral: contenido.descripcionGeneral || data.descripcion || null,
      objetivosNutricionalesDiarios: contenido.objetivosNutricionalesDiarios || null,
      lineamientosGenerales: contenido.lineamientosGenerales || data.lineamientosGenerales || [],
      recomendacionHidratacion:
        data.recomendacionHidratacion || contenido.recomendacionHidratacion || null,
      recetas: contenido.recetas || contenido.recetasSugeridas || [],
    });
  }, [data, viewerRole]);

  const safetySummary = useMemo(() => {
    if (!perfilActivo && !data) return undefined;
    return buildSafetySummary({
      perfilPlanificacion: perfilActivo || data?.perfil || {},
      banderasAdvertencia: [],
      requiresHumanReview: false,
    });
  }, [perfilActivo, data]);

  if (loading) {
    return (
      <div className="card bg-base-100 p-8 text-center rounded-2xl border border-base-200 shadow-sm">
        <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
        <span className="text-xs opacity-70">Cargando recetas y plan nutricional...</span>
      </div>
    );
  }

  if (!data || !nutritionPresentation) {
    return (
      <div className="card bg-base-100 shadow-sm border border-base-200 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-success/10 text-success flex items-center justify-center shrink-0">
              <Apple className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base text-base-content break-words">
                Plan de Alimentación
              </h3>
              <p className="text-xs text-base-content/70 break-words">
                {viewerRole === "socio"
                  ? "Aún no tienes una guía alimentaria vigente autorizada por tu entrenador."
                  : "El socio no cuenta con un plan de alimentación activo. Genere y apruebe una propuesta con IA para activarlo."}
              </p>
            </div>
          </div>
          {canManage && viewerRole === "trainer" && onOpenGenerateIA && (
            <button
              type="button"
              onClick={onOpenGenerateIA}
              disabled={generatingIA}
              className="btn btn-success text-white btn-sm min-h-[44px] gap-2 shadow-sm font-bold w-full sm:w-auto"
            >
              {generatingIA ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Generando...
                </>
              ) : (
                <>
                  <Apple className="w-4 h-4" /> Generar Propuesta IA
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="card bg-base-100 shadow-sm border border-base-200 overflow-hidden min-w-0">
      {/* Cabecera adaptable del Plan Nutricional */}
      <div className="p-4 sm:p-5 bg-base-200/40 border-b border-base-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-black text-base sm:text-lg text-base-content flex items-center gap-2 break-words">
              <Apple className="w-5 h-5 text-success shrink-0" />
              <span className="break-words">{data.titulo || "Plan de Alimentación"}</span>
            </h3>
            <span className="badge badge-primary font-bold text-xs">v{data.version}</span>
            <span className="badge badge-success text-white font-bold text-xs">VIGENTE</span>
          </div>
          <p className="text-xs text-base-content/75 mt-1 break-words">
            Vigencia desde: <strong>{data.fechaInicio}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {canManage && viewerRole === "trainer" && onOpenGenerateIA && (
            <button
              type="button"
              onClick={onOpenGenerateIA}
              disabled={generatingIA}
              className="btn btn-success text-white btn-sm min-h-[40px] gap-1.5 font-bold shadow-sm flex-1 sm:flex-initial"
              title="Generar nueva propuesta de alimentación con IA"
            >
              {generatingIA ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Apple className="w-3.5 h-3.5" />
              )}
              Nueva Propuesta IA
            </button>
          )}
          <button
            type="button"
            onClick={handleExportPDF}
            className="btn btn-outline btn-sm min-h-[40px] gap-1.5 flex-1 sm:flex-initial"
          >
            <FileText className="w-4 h-4 text-error" />
            Exportar PDF
          </button>
        </div>
      </div>

      <div className="p-3.5 sm:p-5 min-w-0">
        <ProposalNutritionSection
          nutrition={nutritionPresentation}
          safety={safetySummary}
          viewerRole={viewerRole}
        />
      </div>
    </div>
  );
}
