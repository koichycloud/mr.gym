"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Apple,
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  Dumbbell,
  ShieldAlert,
  ShieldCheck,
  Target,
  User,
  X,
  XCircle,
} from "lucide-react";
import {
  buildProposalPresentation,
  type ProposalViewerRole,
  type SocioIdentityInfo,
} from "@/lib/proposal-presenter";
import ProposalTrainingSection from "./ProposalTrainingSection";
import ProposalNutritionSection from "./ProposalNutritionSection";
import { ProposalSafetyPanel } from "./ProposalSafetySection";

interface Props {
  generacion: any;
  onClose: () => void;
  onApprove?: (generacion: any) => void;
  onReject?: (generacion: any) => void;
  onArchive?: (generacionId: string) => void;
  canManage?: boolean;
  viewerRole?: ProposalViewerRole;
  userRole?: string | null;
  permissions?: string[] | null;
  isAdmin?: boolean;
  socioInfo?: SocioIdentityInfo | null;
  initialTab?: "entrenamiento" | "alimentacion" | "seguridad";
}

function resolveModalInitialTab(
  initialTab?: "entrenamiento" | "alimentacion" | "seguridad"
): "seguridad" | "entrenamiento" | "alimentacion" {
  if (initialTab === "entrenamiento") return "entrenamiento";
  if (initialTab === "alimentacion") return "alimentacion";
  return "seguridad";
}

export default function ProposalViewerModal({
  generacion,
  onClose,
  onApprove,
  onReject,
  onArchive,
  canManage = false,
  viewerRole: explicitViewerRole,
  userRole = null,
  permissions = null,
  isAdmin = false,
  socioInfo = null,
  initialTab = "seguridad",
}: Props) {
  const [activeTab, setActiveTab] = useState<"seguridad" | "entrenamiento" | "alimentacion">(
    resolveModalInitialTab(initialTab)
  );
  const [strategyExpanded, setStrategyExpanded] = useState(false);

  useEffect(() => {
    setActiveTab(resolveModalInitialTab(initialTab));
  }, [generacion?.id, initialTab]);

  useEffect(() => {
    if (!generacion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [generacion, onClose]);

  const presentation = useMemo(() => {
    if (!generacion) return null;

    const isSocioExplicit =
      String(userRole || "").toUpperCase() === "SOCIO" || explicitViewerRole === "socio";

    return buildProposalPresentation({
      generacion,
      socioInfo,
      authContext: {
        userRole: isSocioExplicit && !userRole ? "SOCIO" : userRole,
        permissions,
        isAdmin: isSocioExplicit ? false : isAdmin,
        isAuthorizedStaff: isSocioExplicit
          ? false
          : explicitViewerRole === "trainer" || (canManage && !userRole && !permissions),
      },
    });
  }, [generacion, socioInfo, userRole, permissions, isAdmin, canManage, explicitViewerRole]);

  if (!generacion || !presentation) return null;

  const { viewerRole, socioPendingNotice, header, safety, training, nutrition } = presentation;
  const showTrainerActions =
    viewerRole === "trainer" &&
    canManage &&
    (header.estado === "GENERADO" || header.estado === "EN_REVISION");

  const strategyText = header.resumenEstrategia || "";
  const isLongStrategy = strategyText.length > 140;
  const securityAlertCount =
    safety.banderasAdvertencia.length > 0
      ? safety.banderasAdvertencia.length
      : safety.hasCriticalWarnings
      ? [
          safety.lesionesDeclaradas,
          safety.alergiasDeclaradas,
          safety.ejerciciosEvitados,
        ].filter(Boolean).length || 1
      : 0;

  return (
    <div
      data-testid="proposal-viewer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={header.numeroLabel}
        data-testid="proposal-viewer-dialog"
        data-viewer-role={viewerRole}
        onClick={(e) => e.stopPropagation()}
        className="bg-base-100 w-full h-[100dvh] sm:h-auto sm:max-h-[92vh] sm:max-w-5xl rounded-none sm:rounded-2xl shadow-2xl border border-base-200 flex flex-col overflow-hidden min-w-0"
      >
        {/* Cabecera fija compacta */}
        <div className="shrink-0 px-3.5 py-3 sm:px-5 sm:py-4 border-b border-base-200 bg-base-200/50 flex items-start justify-between gap-2 min-w-0">
          <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="p-2 bg-primary/10 text-primary rounded-xl shrink-0 hidden xs:flex sm:flex">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <h3 className="text-sm sm:text-base font-black tracking-tight text-base-content break-words">
                  {header.numeroLabel}
                </h3>
                <span className={`badge badge-xs sm:badge-sm font-bold ${header.estadoBadgeClass}`}>
                  {header.estadoLabel}
                </span>
                {viewerRole === "trainer" && safety.requiresHumanReview && (
                  <span
                    data-testid="header-requires-review-badge"
                    className="badge badge-error badge-xs sm:badge-sm text-white font-bold gap-1"
                  >
                    <ShieldAlert className="w-3 h-3" /> Revisión Requerida
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-base-content/75 min-w-0">
                <span className="inline-flex items-center gap-1 font-semibold text-base-content break-words">
                  <User className="w-3 h-3 text-primary shrink-0" />
                  {header.socioNombre}
                  {header.socioCodigo ? ` (${header.socioCodigo})` : ""}
                </span>
                {header.fechaLabel && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 shrink-0" />
                    {header.fechaLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="btn-close-proposal-modal"
            className="btn btn-ghost btn-circle btn-sm min-h-[44px] min-w-[44px] shrink-0"
            aria-label="Cerrar visor de propuesta"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navegación simple en orden fijo: Seguridad, Entrenamiento, Alimentación */}
        {!socioPendingNotice && (
          <div
            role="tablist"
            aria-label="Secciones de la propuesta"
            className="shrink-0 grid grid-cols-3 border-b border-base-200 bg-base-100 px-2 sm:px-4"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "seguridad"}
              data-testid="tab-proposal-seguridad"
              onClick={() => setActiveTab("seguridad")}
              className={`min-h-[44px] px-1.5 sm:px-3 py-2 flex items-center justify-center gap-1.5 border-b-2 font-bold text-[11px] sm:text-xs transition-colors min-w-0 ${
                activeTab === "seguridad"
                  ? safety.hasCriticalWarnings
                    ? "border-error text-error bg-error/5"
                    : "border-info text-info bg-info/5"
                  : "border-transparent text-base-content/65 hover:text-base-content"
              }`}
            >
              {safety.hasCriticalWarnings ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-error" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">Seguridad</span>
              {securityAlertCount > 0 && (
                <span
                  data-testid="seguridad-alert-counter"
                  className={`badge badge-xs font-bold px-1.5 shrink-0 ${
                    viewerRole === "trainer" ? "badge-error text-white" : "badge-warning"
                  }`}
                >
                  {securityAlertCount}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "entrenamiento"}
              data-testid="tab-proposal-entrenamiento"
              onClick={() => setActiveTab("entrenamiento")}
              className={`min-h-[44px] px-1.5 sm:px-3 py-2 flex items-center justify-center gap-1.5 border-b-2 font-bold text-[11px] sm:text-xs transition-colors min-w-0 ${
                activeTab === "entrenamiento"
                  ? "border-primary text-primary bg-primary/5"
                  : "border-transparent text-base-content/65 hover:text-base-content"
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Entrenamiento</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "alimentacion"}
              data-testid="tab-proposal-alimentacion"
              onClick={() => setActiveTab("alimentacion")}
              className={`min-h-[44px] px-1.5 sm:px-3 py-2 flex items-center justify-center gap-1.5 border-b-2 font-bold text-[11px] sm:text-xs transition-colors min-w-0 ${
                activeTab === "alimentacion"
                  ? "border-success text-success bg-success/5"
                  : "border-transparent text-base-content/65 hover:text-base-content"
              }`}
            >
              <Apple className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Alimentación</span>
            </button>
          </div>
        )}

        {/* Área scrolleable natural (cada pestaña muestra directamente su contenido específico sin repetir seguridad) */}
        <div
          data-testid="proposal-scroll-body"
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5 space-y-4"
        >
          {socioPendingNotice ? (
            <div
              data-testid="socio-pending-proposal-notice"
              className="rounded-2xl border border-warning/40 bg-warning/10 p-5 space-y-3 text-xs sm:text-sm"
            >
              <div className="flex items-start gap-3">
                <Clock className="w-6 h-6 text-warning shrink-0 mt-0.5" />
                <div className="space-y-1.5 min-w-0">
                  <span className={`badge badge-sm font-bold ${header.estadoBadgeClass}`}>
                    {header.estadoLabel}
                  </span>
                  <h4 className="font-black text-base text-base-content break-words">
                    {socioPendingNotice.title}
                  </h4>
                  <p className="text-base-content/85 break-words">{socioPendingNotice.message}</p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {activeTab === "seguridad" && (
                <ProposalSafetyPanel safety={safety} viewerRole={viewerRole} />
              )}

              {activeTab === "entrenamiento" && (
                <div className="space-y-4 min-w-0">
                  {/* Resumen directo de Entrenamiento: Objetivo, Frecuencia, Nivel y Programa */}
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                      <div className="rounded-xl border border-base-200 bg-base-200/35 p-2.5 min-w-0">
                        <span className="text-[10px] font-bold uppercase text-primary flex items-center gap-1">
                          <Target className="w-3 h-3 shrink-0" /> Objetivo
                        </span>
                        <p className="font-bold text-base-content mt-0.5 break-words">
                          {header.objetivoPrincipal}
                        </p>
                      </div>

                      <div className="rounded-xl border border-base-200 bg-base-200/35 p-2.5 min-w-0">
                        <span className="text-[10px] font-bold uppercase text-primary block">
                          Frecuencia Semanal
                        </span>
                        <p className="font-bold text-base-content mt-0.5 break-words">
                          {header.frecuenciaSemanal
                            ? `${header.frecuenciaSemanal} días / semana`
                            : "Según planificación"}
                        </p>
                      </div>

                      <div className="rounded-xl border border-base-200 bg-base-200/35 p-2.5 min-w-0">
                        <span className="text-[10px] font-bold uppercase text-primary block">
                          {viewerRole === "trainer"
                            ? header.totalNiveles > 1
                              ? "Nivel Inicial (Histórico)"
                              : "Nivel Objetivo Vigente"
                            : "Nivel Asignado"}
                        </span>
                        <p className="font-black text-primary mt-0.5 break-words">
                          {header.nivelOficialLabel}
                          {header.trimestreActual ? ` • T${header.trimestreActual}` : ""}
                          {header.bloqueEspecializacion ? ` • ${header.bloqueEspecializacion}` : ""}
                        </p>
                      </div>

                      <div className="rounded-xl border border-base-200 bg-base-200/35 p-2.5 min-w-0">
                        <span className="text-[10px] font-bold uppercase text-success block">
                          Resumen del Plan
                        </span>
                        <p className="font-bold text-base-content mt-0.5 break-words">
                          {viewerRole === "trainer"
                            ? header.totalNiveles > 1
                              ? `${header.totalNiveles} niveles • ${header.totalRecetas} recetas`
                              : `${header.totalSesionesNivelPrincipal} sesiones • ${header.totalRecetas} recetas`
                            : `${header.totalSesionesNivelPrincipal} sesiones • ${header.totalRecetas} recetas`}
                          {header.caloriasObjetivoKcal
                            ? ` • ${header.caloriasObjetivoKcal} kcal`
                            : ""}
                        </p>
                      </div>
                    </div>

                    {strategyText && (
                      <div className="rounded-xl border border-base-200 bg-base-100 px-3 py-2 text-xs text-base-content/80">
                        <p className={!strategyExpanded && isLongStrategy ? "line-clamp-2 break-words" : "break-words"}>
                          <strong className="text-base-content">Enfoque: </strong>
                          {strategyText}
                        </p>
                        {isLongStrategy && (
                          <button
                            type="button"
                            onClick={() => setStrategyExpanded((v) => !v)}
                            className="text-[11px] font-bold text-primary mt-1 min-h-[32px]"
                          >
                            {strategyExpanded ? "Ver menos" : "Leer enfoque completo"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <ProposalTrainingSection viewerRole={viewerRole} training={training} />
                </div>
              )}

              {activeTab === "alimentacion" && (
                <ProposalNutritionSection nutrition={nutrition} viewerRole={viewerRole} />
              )}
            </>
          )}
        </div>

        {/* Pie fijo no superpuesto y adaptable en móvil */}
        <div
          data-testid="proposal-modal-footer"
          className="shrink-0 p-3 sm:px-5 sm:py-3.5 border-t border-base-200 bg-base-200/50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm min-h-[44px] flex-1 sm:flex-initial"
            >
              Cerrar
            </button>
            {showTrainerActions && header.estado === "GENERADO" && onArchive && (
              <button
                type="button"
                onClick={() => onArchive(generacion.id)}
                className="btn btn-outline btn-sm min-h-[44px] gap-1.5 flex-1 sm:flex-initial"
              >
                <Archive className="w-4 h-4" />
                Archivar
              </button>
            )}
          </div>

          {showTrainerActions && (
            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              {onReject && (
                <button
                  type="button"
                  onClick={() => onReject(generacion)}
                  className="btn btn-error btn-outline btn-sm min-h-[44px] gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  Rechazar
                </button>
              )}
              {onApprove && (
                <button
                  type="button"
                  onClick={() => onApprove(generacion)}
                  className="btn btn-success btn-sm min-h-[44px] gap-1.5 text-white font-bold shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Aprobar Propuesta
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
