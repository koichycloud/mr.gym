"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Dumbbell,
  FileText,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import {
  getDetallePlanEntrenamientoActivo,
  ajustarOperativamentePlanEntrenamiento,
} from "@/app/actions/operaciones-planes";
import { exportarPlanEntrenamientoPDF } from "@/app/actions/planes-export";
import {
  buildSafetySummary,
  isProposalAuthorizedForSocio,
  normalizeTrainingLevels,
  type NormalizedExercise,
  type ProposalTrainingPresentation,
  type ProposalViewerRole,
} from "@/lib/proposal-presenter";
import ProposalTrainingSection from "./ProposalTrainingSection";
import { SafetyAlertBanner } from "./ProposalSafetySection";
import {
  inspectHistoricalTrainingPlan,
  parseProfileMethodologyMeta,
} from "@/lib/training-methodology";

interface Props {
  socioId: string;
  onOpenGenerateIA?: () => void;
  generatingIA?: boolean;
  viewerRole?: ProposalViewerRole;
  canManage?: boolean;
  perfilActivo?: any | null;
}

export default function RutinasDetalleSection({
  socioId,
  onOpenGenerateIA,
  generatingIA = false,
  viewerRole = "trainer",
  canManage = false,
  perfilActivo = null,
}: Props) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editingExercise, setEditingExercise] = useState<{
    nivelIdx: number;
    rutinaIdx: number;
    ejercicioIdx: number;
    nombre: string;
    series: number;
    repeticiones: string;
    descansoSegundos: number;
    observaciones: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await getDetallePlanEntrenamientoActivo(socioId);
      if (res.success && res.plan) {
        setData(res.plan);
      } else {
        setData(null);
      }
    } catch {
      toast.error("Error al cargar detalles de la rutina.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [socioId]);

  const handleExportPDF = async () => {
    if (!data?.id) return;
    toast.info("Generando PDF de la rutina...");
    try {
      const res = await exportarPlanEntrenamientoPDF({ planId: data.id });
      if (res.success && res.base64Pdf) {
        const link = document.createElement("a");
        link.href = `data:application/pdf;base64,${res.base64Pdf}`;
        link.download = `Rutina_${data.titulo}_v${data.version}.pdf`;
        link.click();
        toast.success("PDF generado exitosamente.");
      } else {
        toast.error(res.error || "Error al exportar PDF.");
      }
    } catch {
      toast.error("Error al procesar exportación PDF.");
    }
  };

  const handleSaveAdjustment = async () => {
    if (!editingExercise || !data || !canManage) return;
    setSaving(true);
    try {
      const res = await ajustarOperativamentePlanEntrenamiento({
        socioId,
        planId: data.id,
        nivelIdx: editingExercise.nivelIdx,
        rutinaIdx: editingExercise.rutinaIdx,
        ejercicioIdx: editingExercise.ejercicioIdx,
        nombre: editingExercise.nombre,
        series: editingExercise.series,
        repeticiones: editingExercise.repeticiones,
        descansoSegundos: editingExercise.descansoSegundos,
        observaciones: editingExercise.observaciones,
      });

      if (res.success) {
        toast.success("Ajuste operativo guardado.");
        setEditingExercise(null);
        await loadData();
      } else {
        toast.error(res.error || "Error al guardar ajuste.");
      }
    } catch (err: any) {
      toast.error(err.message || "Error de ajuste operativo.");
    } finally {
      setSaving(false);
    }
  };

  const trainingPresentation = useMemo<ProposalTrainingPresentation | null>(() => {
    if (!data) return null;

    if (viewerRole === "socio" && !isProposalAuthorizedForSocio(data)) {
      return null;
    }

    const compat = inspectHistoricalTrainingPlan(data);
    const assignedLevel =
      compat.nivelActualNumero || Math.max(1, Math.min(6, Number(data.nivelActual || 1)));
    const rawLevels = data.contenido?.niveles || data.contenido?.nivelesProgresivos || [];
    const normalizedLevels = normalizeTrainingLevels(
      rawLevels,
      assignedLevel,
      assignedLevel,
      data.perfil?.duracionMinutos ?? perfilActivo?.duracionMinutos ?? null,
      compat.escala
    );
    const profileMeta = parseProfileMethodologyMeta(perfilActivo || data.perfil || null);

    const nivelesVisibles =
      viewerRole === "socio"
        ? normalizedLevels
            .filter((n) => n.numeroNivel === assignedLevel)
            .slice(0, 1)
            .map((n) => ({
              ...n,
              criteriosDeProgreso: null,
              criteriosDeRegresion: null,
            }))
        : normalizedLevels;

    const finalLevels =
      viewerRole === "socio" && nivelesVisibles.length === 0 && normalizedLevels[0]
        ? [
            {
              ...normalizedLevels[0],
              criteriosDeProgreso: null,
              criteriosDeRegresion: null,
            },
          ]
        : nivelesVisibles;

    return {
      available: finalLevels.length > 0,
      titulo: data.titulo || "Plan de Entrenamiento Personalizado",
      descripcionGeneral: data.contenido?.descripcionGeneral || data.descripcion || null,
      splitSugerido: data.splitSugerido || data.contenido?.splitSugerido || null,
      frecuenciaSemanal: data.frecuenciaSemanal || null,
      nivelInicialRecomendado: assignedLevel,
      nivelAsignadoSocio: assignedLevel,
      nivelOficialLabel: compat.displayLabel,
      escalaNiveles: compat.escala,
      mesesExperiencia: profileMeta.mesesExperiencia,
      historicalReviewNotice:
        viewerRole === "trainer" && compat.isHistoricalSixLevel
          ? compat.reviewNotice
          : null,
      justificacionNivelInicial:
        viewerRole === "trainer"
          ? `Nivel vigente asignado en el plan activo (v${data.version}).`
          : null,
      totalNivelesPlanificados: finalLevels.length,
      nivelesVisibles: finalLevels,
      defaultOpenLevel: finalLevels[0]?.numeroNivel ?? assignedLevel,
      observacionesEntrenador: data.observaciones || null,
    };
  }, [data, viewerRole, perfilActivo]);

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
        <span className="text-xs opacity-70">Cargando plan de entrenamiento...</span>
      </div>
    );
  }

  if (!data || !trainingPresentation) {
    return (
      <div className="card bg-base-100 shadow-sm border border-base-200 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base text-base-content break-words">
                Plan de Entrenamiento
              </h3>
              <p className="text-xs text-base-content/70 break-words">
                {viewerRole === "socio"
                  ? "Aún no tienes un programa de entrenamiento vigente autorizado por un entrenador."
                  : "El socio no cuenta con un plan de entrenamiento activo. Genere y apruebe una propuesta con IA para activarlo."}
              </p>
            </div>
          </div>
          {canManage && viewerRole === "trainer" && onOpenGenerateIA && (
            <button
              type="button"
              onClick={onOpenGenerateIA}
              disabled={generatingIA}
              className="btn btn-primary btn-sm min-h-[44px] gap-2 shadow-sm font-bold w-full sm:w-auto"
            >
              {generatingIA ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Generando...
                </>
              ) : (
                <>
                  <Dumbbell className="w-4 h-4" /> Generar Propuesta IA
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleOpenEditExercise = ({
    nivelIdx,
    rutinaIdx,
    ejercicioIdx,
    ejercicio,
  }: {
    nivelIdx: number;
    rutinaIdx: number;
    ejercicioIdx: number;
    ejercicio: NormalizedExercise;
  }) => {
    if (!canManage || viewerRole !== "trainer") return;
    setEditingExercise({
      nivelIdx,
      rutinaIdx,
      ejercicioIdx,
      nombre: ejercicio.nombre,
      series: Number(ejercicio.series) || 3,
      repeticiones: String(ejercicio.repeticiones || "10-12"),
      descansoSegundos: ejercicio.descansoSegundos ?? 60,
      observaciones: ejercicio.instrucciones || ejercicio.observaciones || "",
    });
  };

  return (
    <div className="card bg-base-100 shadow-sm border border-base-200 overflow-hidden min-w-0">
      {/* Cabecera adaptable del Plan Activo */}
      <div className="p-4 sm:p-5 bg-base-200/40 border-b border-base-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-black text-base sm:text-lg text-base-content flex items-center gap-2 break-words">
              <Dumbbell className="w-5 h-5 text-primary shrink-0" />
              <span className="break-words">{data.titulo || "Plan Personalizado"}</span>
            </h3>
            <span className="badge badge-primary font-bold text-xs">v{data.version}</span>
            <span className="badge badge-success text-white font-bold text-xs">VIGENTE</span>
          </div>
          <p className="text-xs text-base-content/75 mt-1 break-words">
            Enfoque: <strong>{data.splitSugerido || "General"}</strong> • Frecuencia:{" "}
            <strong>{data.frecuenciaSemanal} días/sem</strong> • Vigencia desde: {data.fechaInicio}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {canManage && viewerRole === "trainer" && onOpenGenerateIA && (
            <button
              type="button"
              onClick={onOpenGenerateIA}
              disabled={generatingIA}
              className="btn btn-primary btn-sm min-h-[40px] gap-1.5 font-bold shadow-sm flex-1 sm:flex-initial"
              title="Generar nueva propuesta de entrenamiento con IA"
            >
              {generatingIA ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Dumbbell className="w-3.5 h-3.5" />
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

      <div className="p-3.5 sm:p-5 space-y-4 min-w-0">
        {safetySummary && (
          <SafetyAlertBanner safety={safetySummary} viewerRole={viewerRole} />
        )}

        <ProposalTrainingSection
          viewerRole={viewerRole}
          training={trainingPresentation}
          onEditExercise={
            canManage && viewerRole === "trainer" ? handleOpenEditExercise : undefined
          }
        />
      </div>

      {/* Modal Ajuste Operativo (solo entrenador autorizado) */}
      {editingExercise && canManage && viewerRole === "trainer" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/70 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setEditingExercise(null);
          }}
        >
          <div
            className="bg-base-100 border border-base-200 max-w-md w-full rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-bold text-sm text-base-content break-words">
              Ajuste Operativo: {editingExercise.nombre}
            </h4>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Nombre del Ejercicio</label>
                <input
                  type="text"
                  value={editingExercise.nombre}
                  onChange={(e) =>
                    setEditingExercise({ ...editingExercise, nombre: e.target.value })
                  }
                  className="input input-sm input-bordered w-full font-semibold"
                  placeholder="Ej. Press de Banca Plano"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold mb-1">Series</label>
                  <input
                    type="number"
                    value={editingExercise.series}
                    onChange={(e) =>
                      setEditingExercise({
                        ...editingExercise,
                        series: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className="input input-sm input-bordered w-full"
                    min={1}
                    max={20}
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Repeticiones</label>
                  <input
                    type="text"
                    value={editingExercise.repeticiones}
                    onChange={(e) =>
                      setEditingExercise({ ...editingExercise, repeticiones: e.target.value })
                    }
                    className="input input-sm input-bordered w-full"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Descanso (s)</label>
                  <input
                    type="number"
                    value={editingExercise.descansoSegundos}
                    onChange={(e) =>
                      setEditingExercise({
                        ...editingExercise,
                        descansoSegundos: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="input input-sm input-bordered w-full"
                    min={0}
                    max={600}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Instrucciones / Observaciones</label>
                <textarea
                  value={editingExercise.observaciones}
                  onChange={(e) =>
                    setEditingExercise({ ...editingExercise, observaciones: e.target.value })
                  }
                  className="textarea textarea-bordered w-full text-xs"
                  rows={3}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-base-200">
              <button
                type="button"
                onClick={() => setEditingExercise(null)}
                disabled={saving}
                className="btn btn-ghost btn-sm min-h-[40px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveAdjustment}
                disabled={saving}
                className="btn btn-primary btn-sm min-h-[40px]"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Guardar Ajuste"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
