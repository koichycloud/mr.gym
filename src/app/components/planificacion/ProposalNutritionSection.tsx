"use client";

import { useState } from "react";
import {
  Apple,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplet,
  Flame,
  ShieldAlert,
  Utensils,
} from "lucide-react";
import type {
  ProposalNutritionPresentation,
  ProposalSafetySummary,
  ProposalViewerRole,
} from "@/lib/proposal-presenter";

interface Props {
  nutrition: ProposalNutritionPresentation;
  safety?: ProposalSafetySummary;
  viewerRole: ProposalViewerRole;
}

export default function ProposalNutritionSection({
  nutrition,
  safety,
  viewerRole,
}: Props) {
  const [selectedCategory, setSelectedCategory] = useState<string>("TODAS");
  const [expandedRecipes, setExpandedRecipes] = useState<Record<string, boolean>>({});
  const [showAllGuidelines, setShowAllGuidelines] = useState<boolean>(false);

  if (!nutrition.available) {
    return (
      <div className="rounded-2xl border border-base-200 bg-base-200/30 p-6 text-center text-xs text-base-content/70">
        No hay información nutricional registrada para esta consulta.
      </div>
    );
  }

  const toggleRecipe = (key: string) => {
    setExpandedRecipes((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredRecipes =
    selectedCategory === "TODAS"
      ? nutrition.recetas
      : nutrition.recetas.filter((r) => r.categoriaGrupo === selectedCategory);

  const visibleGuidelines = showAllGuidelines
    ? nutrition.lineamientosGenerales
    : nutrition.lineamientosGenerales.slice(0, 3);
  const hasMoreGuidelines = nutrition.lineamientosGenerales.length > 3;

  return (
    <div className="space-y-4 min-w-0" data-testid={`nutrition-section-${viewerRole}`}>
      {/* Encabezado nutricional compacto */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h4 className="font-black text-sm sm:text-base text-base-content flex items-center gap-2 break-words">
            <Apple className="w-4 h-4 text-success shrink-0" />
            <span className="break-words">{nutrition.titulo}</span>
          </h4>
          {nutrition.descripcionGeneral && (
            <p className="text-xs text-base-content/75 break-words">
              {nutrition.descripcionGeneral}
            </p>
          )}
        </div>
        <span className="badge badge-success badge-outline badge-sm font-bold shrink-0">
          {nutrition.recetas.length} recetas disponibles
        </span>
      </div>

      {/* Recordatorio inmediato de alergias si aplica */}
      {(safety?.alergiasDeclaradas ||
        (safety?.alergiasDetectadasYMitigadas &&
          safety.alergiasDetectadasYMitigadas.length > 0)) && (
        <div className="rounded-2xl border border-error/30 bg-error/10 p-3 text-xs flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-error shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <strong className="text-error block text-[11px] uppercase">
              Control de alergias e intolerancias
            </strong>
            {safety.alergiasDeclaradas && (
              <p className="text-base-content/90 break-words">
                <strong>Declaradas:</strong> {safety.alergiasDeclaradas}
              </p>
            )}
            {safety.alergiasDetectadasYMitigadas.length > 0 && viewerRole === "trainer" && (
              <p className="text-base-content/85 break-words">
                <strong>Mitigadas en propuesta:</strong>{" "}
                {safety.alergiasDetectadasYMitigadas.join(", ")}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 1. Objetivos nutricionales diarios */}
      {nutrition.objetivosDiarios && (
        <div className="rounded-2xl border border-success/30 bg-success/10 p-3.5 sm:p-4 space-y-2.5 text-xs">
          <span className="font-black text-success uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <Flame className="w-4 h-4 shrink-0" />
            Objetivos Nutricionales Diarios
          </span>
          {nutrition.objetivosDiarios.resumenEstrategiaNutricional && (
            <p className="text-base-content/85 break-words">
              {nutrition.objetivosDiarios.resumenEstrategiaNutricional}
            </p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {nutrition.objetivosDiarios.caloriasObjetivoKcal !== undefined && (
              <div className="bg-base-100 p-2.5 rounded-xl text-center border border-base-200 min-w-0">
                <span className="text-[10px] text-amber-600 font-bold block">Calorías</span>
                <span className="font-black text-sm break-words">
                  {nutrition.objetivosDiarios.caloriasObjetivoKcal} kcal
                </span>
              </div>
            )}
            {nutrition.objetivosDiarios.proteinasObjetivoG !== undefined && (
              <div className="bg-base-100 p-2.5 rounded-xl text-center border border-base-200 min-w-0">
                <span className="text-[10px] text-error font-bold block">Proteína</span>
                <span className="font-black text-sm break-words">
                  {nutrition.objetivosDiarios.proteinasObjetivoG}g
                </span>
              </div>
            )}
            {nutrition.objetivosDiarios.carbohidratosObjetivoG !== undefined && (
              <div className="bg-base-100 p-2.5 rounded-xl text-center border border-base-200 min-w-0">
                <span className="text-[10px] text-primary font-bold block">Carbohidratos</span>
                <span className="font-black text-sm break-words">
                  {nutrition.objetivosDiarios.carbohidratosObjetivoG}g
                </span>
              </div>
            )}
            {nutrition.objetivosDiarios.grasasObjetivoG !== undefined && (
              <div className="bg-base-100 p-2.5 rounded-xl text-center border border-base-200 min-w-0">
                <span className="text-[10px] text-success font-bold block">Grasas</span>
                <span className="font-black text-sm break-words">
                  {nutrition.objetivosDiarios.grasasObjetivoG}g
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Lineamientos generales y 3. Hidratación */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="bg-base-200/40 p-3.5 rounded-2xl border border-base-200 space-y-2 min-w-0">
          <span className="font-bold text-success flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
            <Utensils className="w-3.5 h-3.5 shrink-0" /> Lineamientos Generales
          </span>
          {visibleGuidelines.length > 0 ? (
            <ul className="space-y-1 list-disc list-inside text-base-content/85 break-words">
              {visibleGuidelines.map((lin, idx) => (
                <li key={idx} className="break-words">
                  {lin}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-base-content/75">
              Priorizar alimentos naturales y distribución equilibrada durante el día.
            </p>
          )}
          {hasMoreGuidelines && (
            <button
              type="button"
              onClick={() => setShowAllGuidelines((v) => !v)}
              className="btn btn-ghost btn-xs px-1 min-h-[36px] text-success font-semibold"
            >
              {showAllGuidelines
                ? "Ver menos lineamientos"
                : `Ver los ${nutrition.lineamientosGenerales.length} lineamientos completos`}
            </button>
          )}
        </div>

        <div className="bg-base-200/40 p-3.5 rounded-2xl border border-base-200 space-y-2 min-w-0">
          <span className="font-bold text-info flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
            <Droplet className="w-3.5 h-3.5 shrink-0" /> Hidratación Recomendada
          </span>
          <p className="text-base-content/85 break-words">
            {nutrition.recomendacionHidratacion ||
              "Mantener hidratación regular durante el día y reponer líquidos en torno a las sesiones de entrenamiento."}
          </p>
        </div>
      </div>

      {/* 4. Recetas agrupadas por categoría */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {nutrition.categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedCategory(cat.key)}
              className={`btn btn-xs min-h-[36px] rounded-xl gap-1.5 px-3 ${
                selectedCategory === cat.key
                  ? "btn-success text-white font-bold shadow-xs"
                  : "btn-ghost bg-base-200/50 text-base-content/80"
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`badge badge-xs border-0 font-bold ${
                  selectedCategory === cat.key
                    ? "bg-white/25 text-white"
                    : "bg-base-100 text-base-content/75"
                }`}
              >
                {cat.count}
              </span>
            </button>
          ))}
        </div>

        {filteredRecipes.length === 0 ? (
          <p className="text-xs text-base-content/60 text-center py-6">
            No se encontraron recetas en esta categoría.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="recipes-list">
            {filteredRecipes.map((receta) => {
              const isExpanded = Boolean(expandedRecipes[receta.key]);
              const macros = receta.macrosPorcion;
              const hasMacros =
                macros &&
                (macros.caloriasKcal !== undefined ||
                  macros.proteinasG !== undefined ||
                  macros.carbohidratosG !== undefined ||
                  macros.grasasG !== undefined);

              return (
                <div
                  key={receta.key}
                  data-testid="recipe-card"
                  className="rounded-2xl border border-base-200 bg-base-100 p-3.5 sm:p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0"
                >
                  <div className="space-y-2.5 min-w-0">
                    {/* Resumen inicial visible: Nombre, Tipo de comida, Calorías y macros */}
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 space-y-1">
                        <span className="badge badge-success/15 text-success font-bold badge-xs">
                          {receta.momentoLabel}
                        </span>
                        <h5 className="font-bold text-sm text-base-content leading-snug break-words">
                          {receta.nombre}
                        </h5>
                      </div>
                      <div className="text-right shrink-0 text-[11px] text-base-content/70 space-y-0.5">
                        {receta.tiempoPreparacionMinutos !== null && (
                          <span className="inline-flex items-center gap-1 justify-end">
                            <Clock className="w-3 h-3" /> {receta.tiempoPreparacionMinutos} min
                          </span>
                        )}
                        <span className="block text-[10px] font-medium">
                          {receta.porcionTexto}
                        </span>
                      </div>
                    </div>

                    {hasMacros && macros && (
                      <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                        <div className="bg-amber-500/10 p-1.5 rounded-lg min-w-0">
                          <span className="text-amber-600 block font-bold break-words">
                            {macros.caloriasKcal ?? "—"}
                          </span>
                          <span className="text-[9px] opacity-65">kcal</span>
                        </div>
                        <div className="bg-error/10 p-1.5 rounded-lg min-w-0">
                          <span className="text-error block font-bold break-words">
                            {macros.proteinasG !== undefined ? `${macros.proteinasG}g` : "—"}
                          </span>
                          <span className="text-[9px] opacity-65">prot</span>
                        </div>
                        <div className="bg-primary/10 p-1.5 rounded-lg min-w-0">
                          <span className="text-primary block font-bold break-words">
                            {macros.carbohidratosG !== undefined
                              ? `${macros.carbohidratosG}g`
                              : "—"}
                          </span>
                          <span className="text-[9px] opacity-65">carbs</span>
                        </div>
                        <div className="bg-success/10 p-1.5 rounded-lg min-w-0">
                          <span className="text-success block font-bold break-words">
                            {macros.grasasG !== undefined ? `${macros.grasasG}g` : "—"}
                          </span>
                          <span className="text-[9px] opacity-65">grasas</span>
                        </div>
                      </div>
                    )}

                    {/* Detalle completo solo al desplegar la receta */}
                    {isExpanded && (
                      <div
                        data-testid="recipe-expanded-detail"
                        className="space-y-3 pt-2 border-t border-base-200 text-xs min-w-0"
                      >
                        {/* Ingredientes y cantidades completos */}
                        <div className="rounded-xl bg-base-200/40 p-3 space-y-1.5 min-w-0">
                          <span className="font-bold text-[10px] uppercase text-success block">
                            Ingredientes y cantidades
                          </span>
                          {receta.ingredientesDetalle.length > 0 ? (
                            <ul className="space-y-1 text-[11px] divide-y divide-base-200/70">
                              {receta.ingredientesDetalle.map((ing, iIdx) => (
                                <li
                                  key={iIdx}
                                  className="pt-1 first:pt-0 flex items-start justify-between gap-2 min-w-0"
                                >
                                  <span className="break-words text-base-content/90">
                                    • {ing.nombre}
                                  </span>
                                  <span className="font-bold text-primary shrink-0">
                                    {ing.cantidad} {ing.unidad}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : receta.ingredientes.length > 0 ? (
                            <ul className="space-y-1 list-disc list-inside text-[11px] text-base-content/85">
                              {receta.ingredientes.map((ing, iIdx) => (
                                <li key={iIdx} className="break-words">
                                  {ing}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-[11px] text-base-content/65">
                              Ingredientes no especificados.
                            </p>
                          )}
                        </div>

                        {/* Preparación completa */}
                        <div className="space-y-1 min-w-0">
                          <span className="font-bold text-[10px] uppercase text-primary block">
                            Preparación
                          </span>
                          {receta.instrucciones.length > 1 ? (
                            <ol className="space-y-1 list-decimal list-inside text-[11px] text-base-content/85">
                              {receta.instrucciones.map((paso, pIdx) => (
                                <li key={pIdx} className="break-words">
                                  {paso}
                                </li>
                              ))}
                            </ol>
                          ) : (
                            <p className="text-[11px] text-base-content/85 break-words">
                              {receta.instrucciones[0] || "Preparación según guía estándar."}
                            </p>
                          )}
                        </div>

                        {receta.opcionesSustitucion && (
                          <div className="bg-info/10 p-2.5 rounded-xl text-info text-[11px] border border-info/20 break-words">
                            <strong>Sustituciones:</strong> {receta.opcionesSustitucion}
                          </div>
                        )}
                        {receta.beneficioClave && (
                          <div className="bg-success/10 p-2.5 rounded-xl text-success text-[11px] border border-success/20 break-words">
                            <strong>Beneficio clave:</strong> {receta.beneficioClave}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid="btn-toggle-recipe"
                    onClick={() => toggleRecipe(receta.key)}
                    aria-expanded={isExpanded}
                    className="btn btn-ghost btn-xs min-h-[40px] w-full text-primary font-semibold gap-1.5 border border-base-200 hover:border-primary/30"
                  >
                    {isExpanded ? (
                      <>
                        Ocultar ingredientes y preparación
                        <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        Ver ingredientes y preparación
                        <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

