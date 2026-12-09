"use client";

import { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  X,
  ShieldAlert,
  Loader2,
  Dumbbell,
  Apple,
} from "lucide-react";

interface Props {
  generacion: any;
  onClose: () => void;
  onConfirm: (data: { confirmacionRevisionHumana: boolean; observacionesEntrenador: string }) => Promise<void>;
  loading?: boolean;
}

export default function ApprovalModal({
  generacion,
  onClose,
  onConfirm,
  loading = false,
}: Props) {
  const [confirmedReview, setConfirmedReview] = useState(false);
  const [observaciones, setObservaciones] = useState("");

  if (!generacion) return null;

  const output = generacion.rawOutput || {};
  const requiresReview = generacion.requiresHumanReview ?? output.evaluacionSeguridad?.requiresHumanReview;
  const banderas = generacion.banderasAdvertencia || output.evaluacionSeguridad?.banderasAdvertencia || [];

  const handleApprove = async () => {
    if (requiresReview && !confirmedReview) return;
    await onConfirm({
      confirmacionRevisionHumana: confirmedReview,
      observacionesEntrenador: observaciones.trim(),
    });
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-base-100 rounded-t-2xl sm:rounded-2xl shadow-2xl border border-base-200 w-full sm:max-w-lg max-h-[92dvh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="shrink-0 p-4 sm:p-5 border-b border-base-200 bg-success/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-success text-white rounded-xl shadow-sm shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-lg font-black text-success break-words">
                Aprobar y Materializar Plan
              </h3>
              <p className="text-xs opacity-70">
                Propuesta IA #{generacion.numeroGeneracion}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="btn btn-ghost btn-circle btn-sm min-h-[40px] min-w-[40px] shrink-0"
            aria-label="Cerrar confirmación de aprobación"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
          <div className="bg-base-200/50 p-3.5 rounded-xl space-y-2 border border-base-200">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary">
              Consecuencias de la aprobación:
            </h4>
            <ul className="space-y-1.5 list-disc list-inside text-base-content/80 text-xs">
              <li>Se materializará un <strong>Plan de Entrenamiento</strong> para el nivel objetivo vigente asignado al socio.</li>
              <li>Se materializará un <strong>Plan de Alimentación</strong> (recetario sugerido).</li>
              <li>Los planes activos anteriores del socio pasarán a estado <strong>ARCHIVADO</strong>.</li>
              <li>La generación IA quedará registrada permanentemente como <strong>APROBADO</strong>.</li>
            </ul>
          </div>

          {/* Advertencia obligatoria si requiresHumanReview */}
          {requiresReview && (
            <div className="bg-error/10 border border-error/30 p-4 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-error font-bold text-xs uppercase tracking-wider">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>Advertencias de Seguridad Detectadas</span>
              </div>
              <p className="text-xs text-base-content/80">
                Esta propuesta contiene banderas de advertencia que deben ser confirmadas manualmente por el entrenador:
              </p>
              {banderas.length > 0 && (
                <ul className="text-xs list-disc list-inside text-error font-medium space-y-1">
                  {banderas.map((flag: string, idx: number) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              )}

              <label className="flex items-start gap-2.5 pt-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmedReview}
                  onChange={(e) => setConfirmedReview(e.target.checked)}
                  className="checkbox checkbox-error checkbox-sm mt-0.5"
                />
                <span className="text-xs font-bold text-error">
                  He revisado las advertencias y confirmo la revisión humana.
                </span>
              </label>
            </div>
          )}

          {/* Observaciones opcionales del entrenador */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-base-content/80 block">
              Observaciones del Entrenador (Opcional):
            </label>
            <textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Instrucciones adicionales, ajustes biomecánicos acordados o metas de inicio..."
              rows={3}
              className="textarea textarea-bordered w-full text-xs"
              maxLength={1000}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 p-3 sm:p-4 border-t border-base-200 bg-base-200/50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="btn btn-ghost btn-sm min-h-[44px] w-full sm:w-auto"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleApprove}
            disabled={loading || (requiresReview && !confirmedReview)}
            className="btn btn-success btn-sm min-h-[44px] w-full sm:w-auto text-white font-bold gap-1.5 shadow-md shadow-success/20"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Materializando...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Confirmar y Materializar
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
