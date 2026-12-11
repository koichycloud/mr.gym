"use client";

import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import type { ProposalSafetySummary, ProposalViewerRole } from "@/lib/proposal-presenter";

/**
 * Banda superior de visibilidad inmediata para advertencias de seguridad,
 * lesiones declaradas y alergias/intolerancias. Nunca oculta alertas críticas.
 */
export function SafetyAlertBanner({
  safety,
  viewerRole,
  onOpenSafetyTab,
}: {
  safety: ProposalSafetySummary;
  viewerRole: ProposalViewerRole;
  onOpenSafetyTab?: () => void;
}) {
  if (!safety.hasCriticalWarnings) {
    return null;
  }

  const hasMedicalConstraints = Boolean(
    safety.lesionesDeclaradas || safety.alergiasDeclaradas || safety.ejerciciosEvitados
  );

  if (viewerRole === "socio") {
    if (!hasMedicalConstraints && safety.banderasAdvertencia.length === 0) {
      return null;
    }

    return (
      <div
        data-testid="safety-alert-banner-socio"
        className="rounded-2xl border border-warning/40 bg-warning/10 p-3.5 sm:p-4 text-xs space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <ShieldAlert className="w-5 h-5 text-warning shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-1">
              <h4 className="font-bold text-base-content text-xs sm:text-sm break-words">
                Cuidados y recomendaciones para tu entrenamiento y alimentación
              </h4>
              {safety.lesionesDeclaradas && (
                <p className="text-base-content/85 break-words">
                  <strong>Condición física considerada:</strong> {safety.lesionesDeclaradas}
                </p>
              )}
              {safety.ejerciciosEvitados && (
                <p className="text-base-content/85 break-words">
                  <strong>Movimientos a evitar:</strong> {safety.ejerciciosEvitados}
                </p>
              )}
              {safety.alergiasDeclaradas && (
                <p className="text-base-content/85 break-words">
                  <strong>Alergias / intolerancias consideradas:</strong> {safety.alergiasDeclaradas}
                </p>
              )}
            </div>
          </div>
          {onOpenSafetyTab && (
            <button
              type="button"
              onClick={onOpenSafetyTab}
              className="btn btn-ghost btn-xs min-h-[36px] shrink-0 text-warning-content font-semibold"
            >
              Ver detalle
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="safety-alert-banner-trainer"
      className="rounded-2xl border border-error/35 bg-error/10 p-3.5 sm:p-4 text-xs space-y-2.5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <ShieldAlert className="w-5 h-5 text-error shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="font-black text-error uppercase tracking-wide text-xs break-words">
                {safety.requiresHumanReview
                  ? "Revisión Humana Obligatoria Antes de Aprobar"
                  : "Condiciones de Seguridad y Salud Declaradas"}
              </h4>
              {safety.nivelRiesgo && (
                <span className="badge badge-error badge-xs text-white font-bold">
                  Riesgo: {safety.nivelRiesgo}
                </span>
              )}
            </div>
            <p className="text-base-content/85 break-words">
              {safety.requiresHumanReview
                ? "El evaluador de seguridad detectó alertas clínicas, lesiones, alergias o restricciones que requieren validación profesional presencial antes de aprobar o materializar."
                : "Considere las restricciones declaradas del socio al revisar sesiones, cargas y recetas."}
            </p>
          </div>
        </div>
        {onOpenSafetyTab && (
          <button
            type="button"
            onClick={onOpenSafetyTab}
            className="btn btn-error btn-outline btn-xs min-h-[36px] shrink-0 self-start font-bold"
          >
            Evaluación de seguridad
          </button>
        )}
      </div>

      {(safety.lesionesDeclaradas || safety.alergiasDeclaradas || safety.ejerciciosEvitados) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {safety.lesionesDeclaradas && (
            <div className="bg-base-100/90 border border-error/25 rounded-xl p-2.5 min-w-0">
              <span className="text-[10px] font-bold uppercase text-error block">
                Lesiones / Restricciones físicas
              </span>
              <p className="text-base-content font-medium mt-0.5 break-words">
                {safety.lesionesDeclaradas}
              </p>
            </div>
          )}
          {safety.alergiasDeclaradas && (
            <div className="bg-base-100/90 border border-error/25 rounded-xl p-2.5 min-w-0">
              <span className="text-[10px] font-bold uppercase text-error block">
                Alergias / Intolerancias
              </span>
              <p className="text-base-content font-medium mt-0.5 break-words">
                {safety.alergiasDeclaradas}
              </p>
            </div>
          )}
          {safety.ejerciciosEvitados && (
            <div className="bg-base-100/90 border border-warning/30 rounded-xl p-2.5 min-w-0 sm:col-span-2">
              <span className="text-[10px] font-bold uppercase text-warning block">
                Ejercicios excluidos en perfil
              </span>
              <p className="text-base-content font-medium mt-0.5 break-words">
                {safety.ejerciciosEvitados}
              </p>
            </div>
          )}
        </div>
      )}

      {safety.banderasAdvertencia.length > 0 && (
        <div className="bg-base-100/90 border border-error/25 rounded-xl p-2.5 space-y-1">
          <span className="text-[10px] font-bold uppercase text-error block">
            Banderas de advertencia ({safety.banderasAdvertencia.length})
          </span>
          <ul className="space-y-1 list-disc list-inside text-error font-medium break-words">
            {safety.banderasAdvertencia.map((flag, idx) => (
              <li key={idx} className="break-words">
                {flag}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/**
 * Pestaña / sección completa de Evaluación de Seguridad.
 */
export function ProposalSafetyPanel({
  safety,
  viewerRole,
}: {
  safety: ProposalSafetySummary;
  viewerRole: ProposalViewerRole;
}) {
  if (viewerRole === "socio") {
    const hasReminders =
      safety.lesionesDeclaradas ||
      safety.ejerciciosEvitados ||
      safety.alergiasDeclaradas ||
      safety.alimentosEvitados ||
      safety.banderasAdvertencia.length > 0;

    return (
      <div className="space-y-4 text-xs" data-testid="safety-panel-socio">
        <div className="rounded-2xl border border-base-200 bg-base-200/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <h4>Recomendaciones de seguridad y ejecución</h4>
          </div>
          <p className="text-base-content/80 break-words">
            Sigue las series, repeticiones y tiempos de descanso indicados por tu entrenador. Ante cualquier molestia articular o duda técnica durante la sesión, consulta directamente al personal de sala.
          </p>
        </div>

        {hasReminders ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {safety.lesionesDeclaradas && (
              <div className="rounded-xl border border-warning/30 bg-warning/10 p-3.5 space-y-1 min-w-0">
                <span className="font-bold uppercase text-[10px] text-warning block">
                  Lesiones / Restricciones declaradas
                </span>
                <p className="text-base-content break-words">{safety.lesionesDeclaradas}</p>
              </div>
            )}
            {safety.ejerciciosEvitados && (
              <div className="rounded-xl border border-warning/30 bg-warning/10 p-3.5 space-y-1 min-w-0">
                <span className="font-bold uppercase text-[10px] text-warning block">
                  Ejercicios excluidos
                </span>
                <p className="text-base-content break-words">{safety.ejerciciosEvitados}</p>
              </div>
            )}
            {safety.alergiasDeclaradas && (
              <div className="rounded-xl border border-error/30 bg-error/10 p-3.5 space-y-1 min-w-0">
                <span className="font-bold uppercase text-[10px] text-error block">
                  Alergias / Intolerancias alimentarias
                </span>
                <p className="text-base-content break-words">{safety.alergiasDeclaradas}</p>
              </div>
            )}
            {safety.alimentosEvitados && (
              <div className="rounded-xl border border-base-200 bg-base-100 p-3.5 space-y-1 min-w-0">
                <span className="font-bold uppercase text-[10px] opacity-70 block">
                  Alimentos evitados por preferencia
                </span>
                <p className="text-base-content break-words">{safety.alimentosEvitados}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-success/30 bg-success/10 p-4 flex items-center gap-2.5 text-success font-semibold">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>Sin restricciones adicionales declaradas en tu perfil vigente.</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs" data-testid="safety-panel-trainer">
      {/* Estado HITL */}
      <div
        className={`rounded-2xl border p-4 space-y-2 ${
          safety.requiresHumanReview
            ? "border-error/40 bg-error/10"
            : "border-success/30 bg-success/10"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-black text-sm">
            {safety.requiresHumanReview ? (
              <ShieldAlert className="w-5 h-5 text-error shrink-0" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-success shrink-0" />
            )}
            <span className={safety.requiresHumanReview ? "text-error" : "text-success"}>
              {safety.requiresHumanReview
                ? "Evaluación de Seguridad: Revisión Humana Requerida"
                : "Evaluación de Seguridad: Sin Banderas Críticas Automáticas"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {safety.nivelRiesgo && (
              <span className="badge badge-sm badge-outline border-error/40 text-error font-bold">
                Riesgo: {safety.nivelRiesgo}
              </span>
            )}
            <span
              className={`badge badge-sm font-bold ${
                safety.requiresHumanReview ? "badge-error text-white" : "badge-success text-white"
              }`}
            >
              HITL Obligatorio
            </span>
          </div>
        </div>
        <p className="text-base-content/85 break-words">
          Toda propuesta generada requiere revisión y autorización explícita de un entrenador o administrador autorizado antes de materializarse en un plan activo. No existe aprobación automática.
        </p>
        {safety.notasSeguridad && (
          <p className="text-base-content/90 bg-base-100/80 p-2.5 rounded-xl border border-base-200 break-words">
            <strong>Nota del evaluador:</strong> {safety.notasSeguridad}
          </p>
        )}
      </div>

      {/* Banderas y alergias mitigadas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-base-200 bg-base-100 p-4 space-y-2 min-w-0">
          <h5 className="font-bold text-xs uppercase tracking-wider text-error flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Banderas de Advertencia ({safety.banderasAdvertencia.length})
          </h5>
          {safety.banderasAdvertencia.length > 0 ? (
            <ul className="space-y-1.5 list-disc list-inside text-error font-medium break-words">
              {safety.banderasAdvertencia.map((flag, idx) => (
                <li key={idx} className="break-words">
                  {flag}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-base-content/65">No se registraron banderas de advertencia.</p>
          )}
        </div>

        <div className="rounded-2xl border border-base-200 bg-base-100 p-4 space-y-2 min-w-0">
          <h5 className="font-bold text-xs uppercase tracking-wider text-warning flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            Alergias Detectadas y Mitigadas ({safety.alergiasDetectadasYMitigadas.length})
          </h5>
          {safety.alergiasDetectadasYMitigadas.length > 0 ? (
            <ul className="space-y-1.5 list-disc list-inside text-base-content/90 font-medium break-words">
              {safety.alergiasDetectadasYMitigadas.map((item, idx) => (
                <li key={idx} className="break-words">
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-base-content/65">
              {safety.alergiasDeclaradas
                ? `Alergias declaradas en ficha: ${safety.alergiasDeclaradas}`
                : "Sin alérgenos reportados en el perfil."}
            </p>
          )}
        </div>
      </div>

      {/* Restricciones del perfil de evaluación */}
      <div className="rounded-2xl border border-base-200 bg-base-200/30 p-4 space-y-3">
        <h5 className="font-bold text-xs uppercase tracking-wider text-base-content/80">
          Restricciones y Antecedentes del Perfil
        </h5>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-base-100 p-3 rounded-xl border border-base-200 min-w-0">
            <span className="text-[10px] font-bold uppercase text-warning block">
              Lesiones o Restricciones Físicas
            </span>
            <p className="mt-1 text-base-content break-words">
              {safety.lesionesDeclaradas || "Ninguna lesión declarada."}
            </p>
          </div>
          <div className="bg-base-100 p-3 rounded-xl border border-base-200 min-w-0">
            <span className="text-[10px] font-bold uppercase text-warning block">
              Ejercicios Excluidos / Evitados
            </span>
            <p className="mt-1 text-base-content break-words">
              {safety.ejerciciosEvitados || "Ninguno especificado."}
            </p>
          </div>
          <div className="bg-base-100 p-3 rounded-xl border border-base-200 min-w-0">
            <span className="text-[10px] font-bold uppercase text-error block">
              Alergias o Intolerancias Alimentarias
            </span>
            <p className="mt-1 text-base-content break-words">
              {safety.alergiasDeclaradas || "Ninguna alergia declarada."}
            </p>
          </div>
          <div className="bg-base-100 p-3 rounded-xl border border-base-200 min-w-0">
            <span className="text-[10px] font-bold uppercase opacity-70 block">
              Alimentos Evitados por Gusto
            </span>
            <p className="mt-1 text-base-content break-words">
              {safety.alimentosEvitados || "Ninguno especificado."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

