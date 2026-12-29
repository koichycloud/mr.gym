"use client";

import { useState, useEffect } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Edit3,
  Eye,
  Info,
  Layers,
  X,
} from "lucide-react";
import {
  explainRpeScale,
  explainTempoCode,
  ILLUSTRATION_FALLBACK_LABEL,
  resolveExerciseIllustrationByUuid,
  type ExerciseIllustrationResolution,
} from "@/lib/exercise-illustrations";
import type {
  NormalizedExercise,
  NormalizedSession,
  NormalizedTrainingLevel,
  ProposalTrainingPresentation,
  ProposalViewerRole,
} from "@/lib/proposal-presenter";

interface Props {
  viewerRole: ProposalViewerRole;
  training: ProposalTrainingPresentation;
  onEditExercise?: (params: {
    nivelIdx: number;
    rutinaIdx: number;
    ejercicioIdx: number;
    ejercicio: NormalizedExercise;
  }) => void;
}

export default function ProposalTrainingSection({
  viewerRole,
  training,
  onEditExercise,
}: Props) {
  const [openLevel, setOpenLevel] = useState<number | null>(training.defaultOpenLevel);
  const [openSessions, setOpenSessions] = useState<Record<string, boolean>>(() => {
    const firstLevel =
      training.nivelesVisibles.find((n) => n.numeroNivel === training.defaultOpenLevel) ||
      training.nivelesVisibles[0];
    const firstSession = firstLevel?.sesiones[0];
    return firstSession ? { [firstSession.id]: true } : {};
  });
  const [openExerciseDetails, setOpenExerciseDetails] = useState<Record<string, boolean>>({});
  const [zoomedExercise, setZoomedExercise] = useState<{
    ejercicio: NormalizedExercise;
    illustration: ExerciseIllustrationResolution;
  } | null>(null);

  useEffect(() => {
    if (!zoomedExercise) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        setZoomedExercise(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [zoomedExercise]);

  useEffect(() => {
    setOpenLevel(training.defaultOpenLevel);
    const firstLevel =
      training.nivelesVisibles.find((n) => n.numeroNivel === training.defaultOpenLevel) ||
      training.nivelesVisibles[0];
    const firstSession = firstLevel?.sesiones[0];
    setOpenSessions(firstSession ? { [firstSession.id]: true } : {});
  }, [training.defaultOpenLevel, training.nivelesVisibles.length]);

  const toggleLevel = (numeroNivel: number) => {
    const nextOpen = openLevel === numeroNivel ? null : numeroNivel;
    setOpenLevel(nextOpen);
    if (nextOpen !== null) {
      const targetLevel = training.nivelesVisibles.find((n) => n.numeroNivel === nextOpen);
      const firstSess = targetLevel?.sesiones[0];
      if (firstSess) {
        setOpenSessions((prev) => ({ ...prev, [firstSess.id]: true }));
      }
    }
  };

  const toggleSession = (sessionId: string) => {
    setOpenSessions((prev) => ({ ...prev, [sessionId]: !prev[sessionId] }));
  };

  const toggleExerciseDetail = (exKey: string) => {
    setOpenExerciseDetails((prev) => ({ ...prev, [exKey]: !prev[exKey] }));
  };

  if (!training.available || training.nivelesVisibles.length === 0) {
    return (
      <div className="rounded-2xl border border-base-200 bg-base-200/30 p-6 text-center text-xs text-base-content/70">
        No hay contenido de entrenamiento disponible para esta visualización.
      </div>
    );
  }

  const activeSocioLevel =
    viewerRole === "socio" ? training.nivelesVisibles[0] : null;

  const recommendedLevelObj = training.nivelesVisibles.find(
    (n) => n.numeroNivel === training.nivelInicialRecomendado
  );

  const renderExerciseCardsAndTable = (
    sesion: NormalizedSession,
    nivelIdxInArray: number
  ) => {
    if (sesion.ejercicios.length === 0) {
      return (
        <p className="text-xs text-base-content/60 py-2">
          Sin ejercicios registrados en esta sesión.
        </p>
      );
    }

    return (
      <div className="space-y-2.5">
        {/* Vista móvil y tablet pequeña: tarjetas adaptables sin tablas horizontales */}
        <div className="space-y-2.5 md:hidden" data-testid="exercises-mobile-cards">
          {sesion.ejercicios.map((ej) => {
            const exKey = `${sesion.id}-ex-${ej.index}`;
            const hasSecondary = Boolean(
              ej.observaciones || ej.variante
            );
            const isDetailOpen = Boolean(openExerciseDetails[exKey]);
            const illustration = resolveExerciseIllustrationByUuid(ej.ejercicioId);
            const rpeInfo = explainRpeScale(ej.rpe);
            const tempoInfo = explainTempoCode(ej.tempo);

            return (
              <div
                key={exKey}
                className="rounded-xl border border-base-200 bg-base-100 p-3 space-y-2.5 shadow-xs min-w-0"
                data-testid={`exercise-card-mobile-${ej.index}`}
              >
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-bold text-sm text-base-content leading-snug break-words">
                        {ej.nombre}
                      </span>
                    </div>
                    <span className="inline-block text-[11px] font-medium text-base-content/70 break-words">
                      {ej.grupoMuscular}
                    </span>
                  </div>
                  {viewerRole === "trainer" && onEditExercise && (
                    <button
                      type="button"
                      onClick={() =>
                        onEditExercise({
                          nivelIdx: nivelIdxInArray,
                          rutinaIdx: sesion.index,
                          ejercicioIdx: ej.index,
                          ejercicio: ej,
                        })
                      }
                      className="btn btn-ghost btn-xs min-h-[36px] min-w-[36px] text-primary shrink-0"
                      aria-label={`Ajustar ${ej.nombre}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Ilustración vectorial proporcional */}
                {illustration.status === "validated" ? (
                  <button
                    type="button"
                    onClick={() => setZoomedExercise({ ejercicio: ej, illustration })}
                    className="w-full rounded-xl border border-base-200 bg-white p-2 text-left transition hover:border-primary/40 focus:outline-none focus:ring-2 focus:ring-primary/30"
                    aria-label={`Ver movimiento de ${ej.nombre}`}
                  >
                    <img
                      src={illustration.entry.svgPath}
                      alt={`${ej.nombre} — Posición inicial y final`}
                      className="w-full h-auto max-h-36 object-contain mx-auto"
                      loading="lazy"
                    />
                    <span className="mt-1 flex items-center justify-between text-[10px] font-semibold text-base-content/70">
                      <span className="truncate">{illustration.entry.equipoUtilizado}</span>
                      <span className="text-primary flex items-center gap-1 shrink-0 ml-2">
                        <Eye className="w-3 h-3" /> Ver movimiento
                      </span>
                    </span>
                  </button>
                ) : (
                  <div className="rounded-xl border border-dashed border-base-300 bg-base-200/35 px-3 py-2 text-[11px] font-medium text-base-content/70 flex items-center justify-between gap-2">
                    <span>{ILLUSTRATION_FALLBACK_LABEL}</span>
                    <button
                      type="button"
                      onClick={() => setZoomedExercise({ ejercicio: ej, illustration })}
                      className="btn btn-ghost btn-xs text-primary font-semibold gap-1"
                    >
                      <Eye className="w-3 h-3" /> Ver movimiento
                    </button>
                  </div>
                )}

                {/* Parámetros prescritos: Series, Repeticiones, Descanso, RPE explicado y Tempo */}
                <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                  <div className="rounded-lg bg-primary/10 px-2 py-1.5 min-w-0">
                    <span className="block text-[10px] opacity-70">Series</span>
                    <strong className="font-black text-primary break-words">{ej.series}</strong>
                  </div>
                  <div className="rounded-lg bg-base-200/70 px-2 py-1.5 min-w-0">
                    <span className="block text-[10px] opacity-70">Reps</span>
                    <strong className="font-bold text-base-content break-words">
                      {ej.repeticiones}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-base-200/70 px-2 py-1.5 min-w-0">
                    <span className="block text-[10px] opacity-70">Descanso</span>
                    <strong className="font-bold text-base-content">
                      {ej.descansoSegundos !== null ? `${ej.descansoSegundos}s` : "60s"}
                    </strong>
                  </div>
                </div>

                {(rpeInfo || tempoInfo) && (
                  <div className="flex flex-col gap-1 text-[11px]">
                    {rpeInfo && (
                      <span className="badge badge-ghost badge-xs font-semibold py-2.5 h-auto text-left whitespace-normal justify-start">
                        RPE {rpeInfo.value} · {rpeInfo.formatted}
                      </span>
                    )}
                    {tempoInfo && (
                      <span className="badge badge-outline badge-xs font-medium py-2.5 h-auto text-left whitespace-normal justify-start">
                        Tempo: {tempoInfo.raw} · {tempoInfo.explanation}
                      </span>
                    )}
                  </div>
                )}

                {ej.instrucciones && (
                  <p className="rounded-lg bg-base-200/40 px-2.5 py-2 text-[11px] text-base-content/85 break-words">
                    <strong className="text-primary">Técnica:</strong> {ej.instrucciones}
                  </p>
                )}

                {/* Indicadores metodológicos del ejercicio (solo si existen en datos persistidos) */}
                {(ej.sistemaLabel || ej.esTrabajoComplementario) && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {ej.sistemaLabel && (
                      <span className="badge badge-secondary badge-outline badge-xs font-semibold">
                        {ej.sistemaLabel}
                        {ej.grupoMetodoId ? ` (${ej.grupoMetodoId})` : ""}
                      </span>
                    )}
                    {ej.esTrabajoComplementario && (
                      <span className="badge badge-ghost badge-xs text-[10px]">
                        Trabajo complementario
                      </span>
                    )}
                  </div>
                )}

                {ej.seriesProgresion.length > 0 && (
                  <div className="rounded-lg bg-base-200/45 border border-base-200 p-2 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-primary block">
                      Progresión por serie
                    </span>
                    <div className="space-y-1">
                      {ej.seriesProgresion.map((sp) => (
                        <div
                          key={`${exKey}-sp-${sp.numeroSerie}`}
                          className="flex flex-wrap items-center justify-between gap-1 text-[10px] bg-base-100 rounded px-2 py-1"
                        >
                          <strong className="text-primary">S{sp.numeroSerie}:</strong>
                          <span>{sp.repeticiones} reps</span>
                          <span className="text-base-content/75">{sp.cargaRelativa}</span>
                          <span>{sp.descansoSegundos}s</span>
                          {sp.intensidadRpe !== null && (
                            <span className="font-semibold">RPE {sp.intensidadRpe}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setZoomedExercise({ ejercicio: ej, illustration })}
                    className="btn btn-outline btn-primary btn-xs min-h-[36px] flex-1 font-bold gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Ver movimiento
                  </button>
                  {hasSecondary && (
                    <button
                      type="button"
                      onClick={() => toggleExerciseDetail(exKey)}
                      className="btn btn-ghost btn-xs px-2 min-h-[36px] text-primary font-semibold gap-1"
                    >
                      <span>{isDetailOpen ? "Ocultar notas" : "Notas"}</span>
                      {isDetailOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {isDetailOpen && hasSecondary && (
                  <div className="rounded-lg bg-base-200/50 p-2.5 text-xs text-base-content/85 space-y-1 break-words">
                    {ej.observaciones && (
                      <p className="break-words">
                        <strong>Notas:</strong> {ej.observaciones}
                      </p>
                    )}
                    {ej.variante && (
                      <p className="break-words">
                        <strong>Variante:</strong> {ej.variante}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Vista escritorio (>= md): lista estructurada con ilustración proporcional sin recortes */}
        <div className="hidden md:block rounded-xl border border-base-200 bg-base-100 overflow-hidden" data-testid="exercises-desktop-list">
          <div className="divide-y divide-base-200">
            <div className="grid grid-cols-12 gap-3 px-3.5 py-2 bg-base-200/60 text-[11px] font-bold uppercase tracking-wider text-base-content/70">
              <div className="col-span-3">Ilustración</div>
              <div className="col-span-4">Ejercicio y técnica</div>
              <div className="col-span-3">Prescripción y esfuerzo</div>
              <div className="col-span-2 text-right">Acciones</div>
            </div>

            {sesion.ejercicios.map((ej) => {
              const exKey = `${sesion.id}-ex-${ej.index}`;
              const hasSecondary = Boolean(
                ej.instrucciones || ej.observaciones || ej.variante
              );
              const isDetailOpen = Boolean(openExerciseDetails[exKey]);
              const illustration = resolveExerciseIllustrationByUuid(ej.ejercicioId);
              const rpeInfo = explainRpeScale(ej.rpe);
              const tempoInfo = explainTempoCode(ej.tempo);

              return (
                <div
                  key={exKey}
                  className="px-3.5 py-3 hover:bg-base-200/20 transition-colors"
                  data-testid={`exercise-card-desktop-${ej.index}`}
                >
                  <div className="grid grid-cols-12 gap-3 items-center text-xs">
                    <div className="col-span-3 min-w-0">
                      {illustration.status === "validated" ? (
                        <button
                          type="button"
                          onClick={() => setZoomedExercise({ ejercicio: ej, illustration })}
                          className="w-full rounded-lg border border-base-200 bg-white p-1 hover:border-primary/50 transition block"
                          aria-label={`Ampliar ilustración de ${ej.nombre}`}
                        >
                          <img
                            src={illustration.entry.svgPath}
                            alt={`${ej.nombre} — Posición inicial y final`}
                            className="w-full h-24 object-contain mx-auto"
                            loading="lazy"
                          />
                        </button>
                      ) : (
                        <div className="w-full h-24 rounded-lg border border-dashed border-base-300 bg-base-200/40 flex items-center justify-center px-2 text-center text-[11px] font-medium text-base-content/65">
                          {ILLUSTRATION_FALLBACK_LABEL}
                        </div>
                      )}
                    </div>

                    <div className="col-span-4 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-sm text-base-content break-words">
                          {ej.nombre}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-base-content/70 block break-words">
                        {ej.grupoMuscular}
                        {illustration.status === "validated"
                          ? ` · ${illustration.entry.equipoUtilizado}`
                          : ""}
                      </span>
                      {ej.instrucciones && (
                        <p className="text-[11px] text-base-content/80 line-clamp-2 break-words">
                          {ej.instrucciones}
                        </p>
                      )}
                      {(ej.sistemaLabel || ej.esTrabajoComplementario) && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {ej.sistemaLabel && (
                            <span className="badge badge-secondary badge-outline badge-xs text-[10px]">
                              {ej.sistemaLabel}
                              {ej.grupoMetodoId ? ` · ${ej.grupoMetodoId}` : ""}
                            </span>
                          )}
                          {ej.esTrabajoComplementario && (
                            <span className="badge badge-ghost badge-xs text-[10px]">
                              Complementario
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="col-span-3 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="badge badge-primary badge-outline badge-xs font-bold py-2">
                          {ej.series} series
                        </span>
                        <span className="badge badge-ghost badge-xs font-semibold py-2">
                          {ej.repeticiones} reps
                        </span>
                        <span className="badge badge-ghost badge-xs font-semibold py-2">
                          {ej.descansoSegundos !== null ? `${ej.descansoSegundos}s` : "60s"} desc.
                        </span>
                      </div>
                      {rpeInfo && (
                        <p className="text-[11px] font-semibold text-base-content/85 break-words">
                          RPE {rpeInfo.value} · {rpeInfo.formatted}
                        </p>
                      )}
                      {tempoInfo && (
                        <p className="text-[11px] text-base-content/75 break-words">
                          Tempo: {tempoInfo.raw} · {tempoInfo.explanation}
                        </p>
                      )}
                    </div>

                    <div className="col-span-2 flex flex-col items-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setZoomedExercise({ ejercicio: ej, illustration })}
                        className="btn btn-outline btn-primary btn-xs min-h-[32px] font-bold gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver movimiento
                      </button>
                      <div className="flex items-center gap-1">
                        {hasSecondary && (
                          <button
                            type="button"
                            onClick={() => toggleExerciseDetail(exKey)}
                            className="btn btn-ghost btn-xs min-h-[32px] text-primary font-semibold gap-1"
                          >
                            <Info className="w-3.5 h-3.5" />
                            {isDetailOpen ? "Ocultar" : "Detalle"}
                          </button>
                        )}
                        {viewerRole === "trainer" && onEditExercise && (
                          <button
                            type="button"
                            onClick={() =>
                              onEditExercise({
                                nivelIdx: nivelIdxInArray,
                                rutinaIdx: sesion.index,
                                ejercicioIdx: ej.index,
                                ejercicio: ej,
                              })
                            }
                            className="btn btn-ghost btn-xs min-h-[32px] min-w-[32px] text-primary"
                            title="Ajustar ejercicio"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {ej.seriesProgresion.length > 0 && (
                    <div className="mt-2 rounded-lg bg-base-200/35 border border-base-200 p-2 text-[11px] space-y-1">
                      <span className="text-[10px] font-bold uppercase text-primary block">
                        Progresión piramidal por serie
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                        {ej.seriesProgresion.map((sp) => (
                          <div
                            key={`${exKey}-dsp-${sp.numeroSerie}`}
                            className="bg-base-100 rounded px-2 py-1 border border-base-200 flex items-center justify-between gap-1 text-[10px]"
                          >
                            <strong className="text-primary">S{sp.numeroSerie}</strong>
                            <span>{sp.repeticiones} reps</span>
                            <span className="text-base-content/75 truncate">{sp.cargaRelativa}</span>
                            <span>{sp.descansoSegundos}s</span>
                            {sp.intensidadRpe !== null && <span>RPE {sp.intensidadRpe}</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isDetailOpen && hasSecondary && (
                    <div className="mt-2 rounded-lg bg-base-200/45 p-2.5 text-[11px] text-base-content/85 space-y-1 break-words">
                      {ej.instrucciones && (
                        <p className="break-words">
                          <strong>Indicaciones técnicas:</strong> {ej.instrucciones}
                        </p>
                      )}
                      {ej.observaciones && (
                        <p className="break-words">
                          <strong>Observaciones:</strong> {ej.observaciones}
                        </p>
                      )}
                      {ej.variante && (
                        <p className="break-words">
                          <strong>Variante sugerida:</strong> {ej.variante}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderLevelSessions = (nivel: NormalizedTrainingLevel, nivelIdxInArray: number) => {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h6 className="font-bold uppercase tracking-wider text-[11px] text-primary">
            Sesiones de Entrenamiento ({nivel.sesiones.length})
          </h6>
          {nivel.duracionSugeridaSemanas && viewerRole === "trainer" && (
            <span className="badge badge-outline badge-xs font-medium">
              Duración prevista: {nivel.duracionSugeridaSemanas} semanas
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          {nivel.sesiones.map((sesion) => {
            const isSessOpen = Boolean(openSessions[sesion.id]);
            return (
              <div
                key={sesion.id}
                data-testid="training-session-card"
                className="rounded-xl border border-base-200 bg-base-100 shadow-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleSession(sesion.id)}
                  className="w-full p-3.5 min-h-[52px] flex items-start sm:items-center justify-between gap-3 text-left hover:bg-base-200/40 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="badge badge-primary badge-sm font-bold shrink-0">
                        {sesion.dia}
                      </span>
                      <span className="font-bold text-sm text-base-content break-words">
                        {sesion.nombre}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-base-content/75">
                      <span className="break-words">
                        <strong>Enfoque:</strong> {sesion.enfoque}
                      </span>
                      <span>• {sesion.numeroEjercicios} ejercicios</span>
                      {sesion.duracionEstimadaMinutos !== null && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {sesion.duracionEstimadaMinutos} min
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 pt-0.5 sm:pt-0">
                    {isSessOpen ? (
                      <ChevronUp className="w-5 h-5 text-primary" />
                    ) : (
                      <ChevronDown className="w-5 h-5 opacity-60" />
                    )}
                  </div>
                </button>

                {isSessOpen && (
                  <div className="p-3.5 pt-2 border-t border-base-200 bg-base-200/20 space-y-3">
                    {sesion.calentamiento && (
                      <div className="rounded-xl bg-base-100 border border-base-200 p-2.5 text-xs">
                        <span className="font-bold text-warning uppercase text-[10px] block">
                          Calentamiento
                        </span>
                        <p className="text-base-content/85 mt-0.5 break-words">
                          {sesion.calentamiento}
                        </p>
                      </div>
                    )}

                    {renderExerciseCardsAndTable(sesion, nivelIdxInArray)}

                    {sesion.agrupacionesMetodologicas.length > 0 && (
                      <div className="rounded-xl bg-base-100 border border-secondary/25 p-3 space-y-2 text-xs">
                        <span className="font-bold text-secondary uppercase text-[10px] block">
                          Estructura metodológica de la sesión
                        </span>
                        <div className="space-y-2">
                          {sesion.agrupacionesMetodologicas.map((grp) => (
                            <div
                              key={`${sesion.id}-grp-${grp.grupoId}`}
                              className="rounded-lg bg-base-200/45 border border-base-200 p-2.5 space-y-1 text-[11px]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="badge badge-secondary badge-xs font-bold">
                                    {grp.sistemaLabel}
                                  </span>
                                  <strong className="text-base-content">
                                    {grp.grupoMuscularObjetivo}
                                  </strong>
                                </div>
                                <span className="font-mono text-[10px] opacity-70">
                                  {grp.grupoId}
                                </span>
                              </div>
                              {(grp.grupoAgonista || grp.grupoAntagonista) && (
                                <p className="text-base-content/80">
                                  Agonista: <strong>{grp.grupoAgonista || "-"}</strong> · Antagonista:{" "}
                                  <strong>{grp.grupoAntagonista || "-"}</strong>
                                </p>
                              )}
                              {grp.ejerciciosGrupo.length > 0 && (
                                <p className="text-base-content/85 break-words">
                                  <strong>Orden:</strong>{" "}
                                  {grp.ejerciciosGrupo
                                    .map((m) => `${m.orden}. ${m.nombre}`)
                                    .join(" → ")}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-2 text-[10px] text-base-content/75">
                                {grp.protocolo && <span>Protocolo: {grp.protocolo}</span>}
                                {grp.rondasOSets !== null && <span>Rondas/Series: {grp.rondasOSets}</span>}
                                {grp.descansoEntreEjerciciosSegundos !== null && (
                                  <span>Descanso entre ejercicios: {grp.descansoEntreEjerciciosSegundos}s</span>
                                )}
                                {grp.descansoEntreRondasSegundos !== null && (
                                  <span>Descanso entre rondas: {grp.descansoEntreRondasSegundos}s</span>
                                )}
                              </div>
                              {grp.cargaConservadora && (
                                <p className="text-[10px] text-base-content/80">
                                  <strong>Carga:</strong> {grp.cargaConservadora}
                                </p>
                              )}
                              {grp.criteriosSuspension && (
                                <p className="text-[10px] text-warning font-medium">
                                  <strong>Criterio de ajuste/suspensión:</strong> {grp.criteriosSuspension}
                                </p>
                              )}
                              {grp.indicacionesTecnicas && (
                                <p className="text-[10px] text-base-content/75">
                                  {grp.indicacionesTecnicas}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {sesion.vueltaALaCalma && (
                      <div className="rounded-xl bg-base-100 border border-base-200 p-2.5 text-xs">
                        <span className="font-bold text-info uppercase text-[10px] block">
                          Vuelta a la calma / Estiramientos
                        </span>
                        <p className="text-base-content/85 mt-0.5 break-words">
                          {sesion.vueltaALaCalma}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 min-w-0" data-testid={`training-section-${viewerRole}`}>
      {/* 1. Resumen de Entrenamiento */}
      <div className="rounded-2xl border border-base-200 bg-base-200/30 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h4 className="font-black text-sm sm:text-base text-base-content flex items-center gap-2 break-words">
              <Dumbbell className="w-4 h-4 text-primary shrink-0" />
              <span className="break-words">{training.titulo}</span>
            </h4>
            {training.descripcionGeneral && (
              <p className="text-xs text-base-content/75 break-words">
                {training.descripcionGeneral}
              </p>
            )}
          </div>
          {training.splitSugerido && (
            <span className="badge badge-outline badge-sm font-semibold shrink-0">
              {training.splitSugerido}
              {training.frecuenciaSemanal ? ` • ${training.frecuenciaSemanal} días/sem` : ""}
            </span>
          )}
        </div>

        {/* 2. Nivel asignado (Socio) vs Nivel objetivo vigente (Entrenador) */}
        {viewerRole === "socio" && activeSocioLevel ? (
          <div className="rounded-xl border border-primary/25 bg-base-100 p-3 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-primary badge-sm font-bold">
                Nivel actual asignado: {activeSocioLevel.displayBadge}
              </span>
              {activeSocioLevel.trimestre && (
                <span className="badge badge-outline badge-sm font-semibold">
                  Trimestre {activeSocioLevel.trimestre}
                </span>
              )}
              {activeSocioLevel.bloqueLabel && (
                <span className="badge badge-outline badge-sm font-semibold">
                  {activeSocioLevel.bloqueLabel}
                </span>
              )}
              <span className="font-bold text-xs sm:text-sm text-base-content break-words">
                {activeSocioLevel.nombreNivel}
              </span>
            </div>
            <p className="text-xs text-base-content/80 break-words">
              {activeSocioLevel.objetivoEspecifico}
            </p>
            {activeSocioLevel.sistemasLabels.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {activeSocioLevel.sistemasLabels.map((lbl) => (
                  <span key={lbl} className="badge badge-secondary badge-outline badge-xs font-semibold">
                    {lbl}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-primary/25 bg-base-100 p-3 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-primary badge-sm font-bold">
                  {training.nivelesVisibles.length > 1
                    ? `Nivel inicial recomendado: ${training.nivelOficialLabel}`
                    : `Nivel objetivo vigente: ${training.nivelOficialLabel}`}
                </span>
                {recommendedLevelObj?.trimestre && (
                  <span className="badge badge-outline badge-sm font-semibold">
                    Trimestre {recommendedLevelObj.trimestre}
                  </span>
                )}
                {recommendedLevelObj?.bloqueLabel && (
                  <span className="badge badge-outline badge-sm font-semibold">
                    {recommendedLevelObj.bloqueLabel}
                  </span>
                )}
                {recommendedLevelObj && (
                  <span className="font-bold text-xs text-base-content break-words">
                    {recommendedLevelObj.nombreNivel}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-semibold text-base-content/70">
                {training.totalNivelesPlanificados > 1
                  ? `${training.totalNivelesPlanificados} niveles históricos`
                  : "Programa de nivel único vigente"}
              </span>
            </div>
            {training.mesesExperiencia !== null && (
              <p className="text-[11px] font-medium text-base-content/75">
                Experiencia considerada: <strong>{training.mesesExperiencia} meses</strong> de entrenamiento real.
              </p>
            )}
            {training.justificacionNivelInicial && (
              <p className="text-xs text-base-content/80 break-words">
                {training.justificacionNivelInicial}
              </p>
            )}
            {recommendedLevelObj?.sistemasLabels && recommendedLevelObj.sistemasLabels.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] font-semibold text-base-content/70">Sistemas:</span>
                {recommendedLevelObj.sistemasLabels.map((lbl) => (
                  <span key={lbl} className="badge badge-secondary badge-xs font-bold">
                    {lbl}
                  </span>
                ))}
              </div>
            )}
            {recommendedLevelObj?.justificacionMetodo && (
              <p className="text-xs text-base-content/80 break-words">
                <strong>Metodología aplicada:</strong> {recommendedLevelObj.justificacionMetodo}
              </p>
            )}
            {recommendedLevelObj?.motivoAdaptacionSeguridad && (
              <p className="text-[11px] text-warning font-semibold break-words">
                Adaptación conservadora: {recommendedLevelObj.motivoAdaptacionSeguridad}
              </p>
            )}
            {training.historicalReviewNotice && (
              <div className="rounded-lg bg-warning/10 border border-warning/30 p-2 text-[11px] text-warning-content">
                {training.historicalReviewNotice}
              </div>
            )}
            <p className="text-[11px] text-base-content/65 break-words">
              Evaluación para progresión: cualquier cambio de nivel se realiza únicamente tras evaluación y autorización del entrenador.
            </p>
          </div>
        )}

        {training.observacionesEntrenador && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-base-content/90 break-words">
            <strong className="text-primary block text-[11px] uppercase">
              Indicaciones del entrenador
            </strong>
            <p className="mt-0.5 break-words">{training.observacionesEntrenador}</p>
          </div>
        )}
      </div>

      {/* 3. Contenido según rol */}
      {viewerRole === "socio" && activeSocioLevel ? (
        <div data-testid="socio-assigned-level-view">
          {renderLevelSessions(activeSocioLevel, 0)}
        </div>
      ) : (
        <div className="space-y-3" data-testid="trainer-progression-levels">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="font-bold text-xs sm:text-sm uppercase tracking-wider text-base-content/80 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-primary shrink-0" />
              <span>
                {training.nivelesVisibles.length > 1
                  ? "Planificación de progresión — Niveles previstos"
                  : "Rutina del nivel objetivo vigente"}
              </span>
            </h5>
          </div>

          <div className="space-y-2.5">
            {training.nivelesVisibles.map((nivel, idx) => {
              const isOpen = openLevel === nivel.numeroNivel;
              return (
                <div
                  key={nivel.numeroNivel}
                  data-testid={`trainer-level-${nivel.numeroNivel}`}
                  className={`border rounded-2xl transition-all overflow-hidden ${
                    isOpen
                      ? "border-primary/40 bg-base-100 shadow-sm ring-1 ring-primary/15"
                      : "border-base-200 bg-base-200/30 hover:bg-base-200/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleLevel(nivel.numeroNivel)}
                    aria-expanded={isOpen}
                    className="w-full p-3.5 sm:p-4 min-h-[56px] flex items-start sm:items-center justify-between text-left gap-3"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                          isOpen
                            ? "bg-primary text-primary-content"
                            : "bg-base-200 text-base-content"
                        }`}
                      >
                        N{nivel.numeroNivel}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <h6 className="font-bold text-sm text-base-content break-words">
                            {nivel.escala === "TRES_NIVELES"
                              ? `${nivel.displayBadge}: ${nivel.nombreNivel}`
                              : `Nivel ${nivel.numeroNivel}: ${nivel.nombreNivel}`}
                          </h6>
                          {nivel.trimestre && (
                            <span className="badge badge-outline badge-xs font-semibold">
                              Trimestre {nivel.trimestre}
                            </span>
                          )}
                          {nivel.bloqueLabel && (
                            <span className="badge badge-outline badge-xs font-semibold">
                              {nivel.bloqueLabel}
                            </span>
                          )}
                          {nivel.isRecommendedInitial && (
                            <span className="badge badge-primary badge-xs font-bold">
                              Nivel objetivo recomendado
                            </span>
                          )}
                          {nivel.isAssignedCurrent && !nivel.isRecommendedInitial && (
                            <span className="badge badge-success badge-xs text-white font-bold">
                              Nivel asignado vigente
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-base-content/75 break-words">
                          {nivel.objetivoEspecifico}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-primary font-semibold">
                          <span>{nivel.sesiones.length} sesiones</span>
                          {nivel.duracionSugeridaSemanas && (
                            <span className="text-base-content/65 font-normal">
                              • {nivel.duracionSugeridaSemanas} semanas previstas
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 pt-1 sm:pt-0">
                      {isOpen ? (
                        <ChevronUp className="w-5 h-5 text-primary" />
                      ) : (
                        <ChevronDown className="w-5 h-5 opacity-55" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="p-3.5 sm:p-4 pt-3 border-t border-base-200/70 space-y-4">
                      {(nivel.criteriosDeProgreso || nivel.criteriosDeRegresion) && (
                        <div className="rounded-xl bg-base-200/45 p-3 space-y-2 border border-base-200">
                          <span className="text-[11px] font-black uppercase tracking-wider text-base-content/80 block">
                            Evaluación para progresión
                          </span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            {nivel.criteriosDeProgreso && (
                              <div className="min-w-0">
                                <span className="font-bold text-success flex items-center gap-1 text-[11px]">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  Criterios técnicos para progresión
                                </span>
                                <p className="text-base-content/80 mt-0.5 break-words">
                                  {nivel.criteriosDeProgreso}
                                </p>
                              </div>
                            )}
                            {nivel.criteriosDeRegresion && (
                              <div className="min-w-0">
                                <span className="font-bold text-warning flex items-center gap-1 text-[11px]">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  Criterios de ajuste o regresión
                                </span>
                                <p className="text-base-content/80 mt-0.5 break-words">
                                  {nivel.criteriosDeRegresion}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {renderLevelSessions(nivel, idx)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal de detalle ampliado del ejercicio ("Ver movimiento") */}
      {zoomedExercise && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalle de movimiento: ${zoomedExercise.ejercicio.nombre}`}
          data-testid="exercise-illustration-modal"
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setZoomedExercise(null);
          }}
        >
          <div
            className="bg-base-100 border border-base-200 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl p-4 sm:p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="badge badge-primary badge-xs font-bold mb-1">
                  {zoomedExercise.ejercicio.grupoMuscular}
                </span>
                <h4 className="font-black text-base sm:text-lg text-base-content break-words">
                  {zoomedExercise.ejercicio.nombre}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setZoomedExercise(null)}
                className="btn btn-ghost btn-sm btn-circle shrink-0"
                aria-label="Cerrar vista ampliada"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {zoomedExercise.illustration.status === "validated" ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-base-200 bg-white p-2.5 sm:p-4">
                  <img
                    src={zoomedExercise.illustration.entry.svgPath}
                    alt={`${zoomedExercise.ejercicio.nombre} — Posición inicial y final`}
                    className="w-full h-auto max-h-[42vh] object-contain mx-auto"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-base-200 bg-base-200/35 p-3">
                    <span className="font-bold text-warning-content uppercase text-[10px] block mb-1">
                      1. Posición inicial
                    </span>
                    <p className="text-base-content/90 break-words">
                      {zoomedExercise.illustration.entry.posicionInicial}
                    </p>
                  </div>
                  <div className="rounded-xl border border-base-200 bg-base-200/35 p-3">
                    <span className="font-bold text-primary uppercase text-[10px] block mb-1">
                      2. Posición final
                    </span>
                    <p className="text-base-content/90 break-words">
                      {zoomedExercise.illustration.entry.posicionFinal}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-base-200 bg-base-200/25 p-3 space-y-1.5 text-xs">
                  <p className="break-words">
                    <strong>Equipo utilizado:</strong>{" "}
                    {zoomedExercise.illustration.entry.equipoUtilizado}
                  </p>
                  <p className="break-words flex items-start gap-1.5">
                    <ArrowRight className="w-3.5 h-3.5 text-secondary shrink-0 mt-0.5" />
                    <span>
                      <strong>Dirección del movimiento:</strong>{" "}
                      {zoomedExercise.illustration.entry.direccionMovimiento}
                    </span>
                  </p>
                  <p className="break-words text-base-content/85">
                    <strong>Explicación sencilla:</strong>{" "}
                    {zoomedExercise.illustration.entry.indicacionesVisuales}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-base-300 bg-base-200/40 p-6 text-center space-y-1.5">
                <p className="font-bold text-sm text-base-content">
                  {ILLUSTRATION_FALLBACK_LABEL}
                </p>
                <p className="text-xs text-base-content/70">
                  Seguimos preparando la guía gráfica específica para este movimiento.
                </p>
              </div>
            )}

            <div className="rounded-xl border border-base-200 bg-base-100 p-3 space-y-1.5 text-xs">
              <div className="flex flex-wrap gap-2 font-semibold">
                <span className="badge badge-primary badge-outline badge-sm">
                  {zoomedExercise.ejercicio.series} series
                </span>
                <span className="badge badge-ghost badge-sm">
                  {zoomedExercise.ejercicio.repeticiones} repeticiones
                </span>
                <span className="badge badge-ghost badge-sm">
                  Descanso: {zoomedExercise.ejercicio.descansoSegundos ?? 60} s
                </span>
              </div>
              {(() => {
                const rpe = explainRpeScale(zoomedExercise.ejercicio.rpe);
                const tempo = explainTempoCode(zoomedExercise.ejercicio.tempo);
                return (
                  <>
                    {rpe && (
                      <p className="text-base-content/85">
                        <strong>{rpe.formatted}:</strong> {rpe.shortNote}
                      </p>
                    )}
                    {tempo && (
                      <p className="text-base-content/80">
                        <strong>Tempo ({tempo.raw}):</strong> {tempo.explanation}
                      </p>
                    )}
                    {zoomedExercise.ejercicio.instrucciones && (
                      <p className="text-base-content/85 break-words">
                        <strong>Indicaciones técnicas:</strong>{" "}
                        {zoomedExercise.ejercicio.instrucciones}
                      </p>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setZoomedExercise(null)}
                className="btn btn-primary btn-sm min-h-[40px] px-5 font-bold"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

