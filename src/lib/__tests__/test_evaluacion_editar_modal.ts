import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import prisma from "../prisma";
import { setTestAuthContext } from "../auth-utils";
import {
  getActivePlanningProfile,
  updatePlanningProfile,
} from "../../app/actions/perfil-planificacion";
import {
  toDateInputValue,
  buildProfileFormDataFromActiveProfile,
  validateProfileEditDraft,
  createClosedEvaluacionModalState,
  openEvaluacionModalView,
  enterEvaluacionEditMode,
  cancelEvaluacionEditMode,
  failEvaluacionEditValidation,
  completeEvaluacionEditSave,
  closeEvaluacionModalState,
} from "../evaluacion-modal";

let total = 0;
let passed = 0;

function assert(condition: boolean, message: string) {
  total++;
  if (condition) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ❌ FALLÓ: ${message}`);
    throw new Error(`Aserción fallida: ${message}`);
  }
}

async function runEvaluationEditModalTests() {
  console.log("══════════════════════════════════════════════════════════════════");
  console.log("PRUEBAS DEL MODAL DE EVALUACIÓN Y EDICIÓN (PRISMA + CONTRATO UI)");
  console.log("══════════════════════════════════════════════════════════════════\n");

  const dbCheck = await prisma.$queryRawUnsafe<Array<{ db: string }>>(
    "SELECT current_database() AS db"
  );
  assert(
    dbCheck[0]?.db === "mr_gym_dev",
    `BD verificada como local (${dbCheck[0]?.db})`
  );

  // 0. Validación específica de toDateInputValue frente a Date real de Prisma (causa original del cierre)
  const sampleDateObj = new Date("2026-08-17T00:00:00.000Z");
  assert(
    toDateInputValue(sampleDateObj) === "2026-08-17" &&
      toDateInputValue("2026-08-17T05:00:00.000Z") === "2026-08-17" &&
      toDateInputValue("2026-08-17") === "2026-08-17" &&
      /^\d{4}-\d{2}-\d{2}$/.test(toDateInputValue(null)),
    "toDateInputValue maneja instancias Date de Prisma, ISO strings y null sin lanzar TypeError (.split)"
  );

  const env = process.env as Record<string, string | undefined>;
  const prevAuthBypass = env.AUTH_BYPASS_FOR_TEST;
  env.AUTH_BYPASS_FOR_TEST = "true";
  setTestAuthContext({
    userId: "test-admin-eval-modal",
    name: "Admin Evaluación Test",
    role: "ADMIN",
    permissions: ["PLANES_PERSONALIZADOS_GESTIONAR"],
  });

  const testSocioId = randomUUID();
  const testPerfilId = randomUUID();
  const testCodigo = "EV-" + Math.floor(1000 + Math.random() * 9000);

  try {
    const trainer = await prisma.personal.findFirst();
    assert(Boolean(trainer), "Entrenador encontrado en BD local para fixture temporal");

    await prisma.socio.create({
      data: {
        id: testSocioId,
        codigo: testCodigo,
        nombres: "TestEval",
        apellidos: "ModalEdit",
        tipoDocumento: "DNI",
        numeroDocumento: "981" + Math.floor(10000 + Math.random() * 90000),
        sexo: "M",
        fechaNacimiento: new Date("1994-06-15"),
        estado: "ACTIVO",
      },
    });

    await prisma.perfilPlanificacion.create({
      data: {
        id: testPerfilId,
        socioId: testSocioId,
        entrenadorId: trainer!.id,
        version: 1,
        activo: true,
        fechaInicio: new Date("2026-08-17T00:00:00.000Z"),
        objetivoPrincipal: "HIPERTROFIA",
        objetivoSecundario: "Ganar fuerza base",
        nivel: "INTERMEDIO",
        tiempoEntrenando: "1 año",
        experienciaPrevia: "Fútbol",
        capacidadCardiovascular: "MEDIA",
        capacidadFuerza: "MEDIA",
        equipamientoDisponible: "GIMNASIO_COMPLETO",
        diasPorSemana: 4,
        diasPreferidos: ["LUNES", "MARTES", "JUEVES", "VIERNES"],
        duracionMinutos: 60,
        horarioPreferido: "TARDE",
        tipoEntrenamiento: "Pesas",
        ejerciciosEvitados: "Press trasnuca",
        lesionesReportadas: "Molestia leve en hombro derecho",
        preferenciaAlimenticia: "OMNIVORO",
        alergiasDeclaradas: "Mariscos",
        alimentosEvitados: "Brócoli",
        numeroComidasDia: 4,
        consumoAguaLitros: 2.5,
        observaciones: "Valor inicial persistido",
      },
    });

    // 1. Abrir una evaluación (getActivePlanningProfile devuelve fechaInicio como Date)
    const activeRes = await getActivePlanningProfile(testSocioId);
    assert(
      activeRes.success === true &&
        Boolean(activeRes.perfil) &&
        activeRes.perfil!.fechaInicio instanceof Date,
      "1. Evaluación cargada desde Server Action con fechaInicio como instancia Date real de Prisma"
    );

    let modalState = createClosedEvaluacionModalState(activeRes.perfil);
    modalState = openEvaluacionModalView(activeRes.perfil);
    assert(
      modalState.open === true && modalState.mode === "view",
      "1b. Modal de evaluación se abre en modo visualización"
    );

    // 2 y 3. Pulsar "Editar Evaluación": no lanza TypeError y el modal permanece abierto
    modalState = enterEvaluacionEditMode(modalState, testSocioId);
    assert(
      modalState.open === true && modalState.mode === "edit" && modalState.formDraft !== null,
      "2-3. Al pulsar Editar Evaluación, permanece open=true y transiciona a modo edición sin cerrar"
    );

    // 4. Confirmar que aparecen los valores actuales precargados en todos los campos
    const draft = modalState.formDraft!;
    assert(
      draft.fechaInicio === "2026-08-17" &&
        draft.objetivoPrincipal === "HIPERTROFIA" &&
        draft.objetivoSecundario === "Ganar fuerza base" &&
        draft.nivel === "INTERMEDIO" &&
        draft.diasPorSemana === 4 &&
        draft.duracionMinutos === 60 &&
        draft.lesionesReportadas === "Molestia leve en hombro derecho" &&
        draft.observaciones === "Valor inicial persistido",
      "4. Todos los campos actuales quedan precargados correctamente al entrar en edición"
    );

    // 5 y 6. Modificar campo sin guardar, cancelar y verificar que NO hubo cambios persistidos
    modalState = {
      ...modalState,
      formDraft: {
        ...modalState.formDraft!,
        observaciones: "CAMBIO NO GUARDADO TEMPORAL",
        diasPorSemana: 6,
      },
    };
    modalState = cancelEvaluacionEditMode(modalState);
    assert(
      modalState.open === true && modalState.mode === "view" && modalState.formDraft === null,
      "6a. Cancelar mantiene abierto el modal y vuelve a la vista de evaluación"
    );
    const afterCancelDb = await prisma.perfilPlanificacion.findUnique({
      where: { id: testPerfilId },
    });
    assert(
      afterCancelDb?.observaciones === "Valor inicial persistido" &&
        afterCancelDb?.diasPorSemana === 4,
      "5-6b. Cancelar sin guardar deja intactos los datos persistidos en BD"
    );

    // 7 y 8. Volver a edición, provocar error de validación (el modal sigue abierto), luego corregir y guardar
    modalState = enterEvaluacionEditMode(modalState, testSocioId);
    assert(
      modalState.open === true &&
        modalState.mode === "edit" &&
        modalState.formDraft?.observaciones === "Valor inicial persistido",
      "7a. Al volver a entrar en edición, carga nuevamente el estado persistido vigente"
    );

    const invalidDraft = { ...modalState.formDraft!, diasPorSemana: 12 };
    const badCheck = validateProfileEditDraft(testPerfilId, invalidDraft);
    assert(badCheck.valid === false, "8a. Detecta error de validación para díasPorSemana=12");
    if (!badCheck.valid) {
      modalState = failEvaluacionEditValidation(
        { ...modalState, formDraft: invalidDraft },
        badCheck.error
      );
    }
    assert(
      modalState.open === true &&
        modalState.mode === "edit" &&
        Boolean(modalState.validationError) &&
        modalState.formDraft?.diasPorSemana === 12,
      "8b. Error de validación muestra alerta dentro del formulario SIN cerrar el modal ni perder lo editado"
    );

    // Corregir y guardar explícitamente vía updatePlanningProfile
    const validDraft = {
      ...modalState.formDraft!,
      diasPorSemana: 5,
      observaciones: "Actualización confirmada por el entrenador",
    };
    const goodCheck = validateProfileEditDraft(testPerfilId, validDraft);
    assert(goodCheck.valid === true, "7b. Draft corregido pasa validación Zod");

    const updateRes = await updatePlanningProfile({
      id: testPerfilId,
      objetivoPrincipal: validDraft.objetivoPrincipal as any,
      objetivoSecundario: validDraft.objetivoSecundario,
      nivel: validDraft.nivel as any,
      tiempoEntrenando: validDraft.tiempoEntrenando,
      experienciaPrevia: validDraft.experienciaPrevia,
      capacidadCardiovascular: validDraft.capacidadCardiovascular,
      capacidadFuerza: validDraft.capacidadFuerza,
      equipamientoDisponible: validDraft.equipamientoDisponible,
      diasPorSemana: validDraft.diasPorSemana,
      diasPreferidos: validDraft.diasPreferidos as any,
      duracionMinutos: validDraft.duracionMinutos,
      horarioPreferido: validDraft.horarioPreferido,
      tipoEntrenamiento: validDraft.tipoEntrenamiento,
      ejerciciosEvitados: validDraft.ejerciciosEvitados,
      lesionesReportadas: validDraft.lesionesReportadas,
      preferenciaAlimenticia: validDraft.preferenciaAlimenticia,
      alergiasDeclaradas: validDraft.alergiasDeclaradas,
      alimentosEvitados: validDraft.alimentosEvitados,
      numeroComidasDia: validDraft.numeroComidasDia,
      consumoAguaLitros: validDraft.consumoAguaLitros,
      observaciones: validDraft.observaciones,
    });
    assert(updateRes.success === true, "7c. Guardado explícito persiste los cambios correctamente");

    modalState = completeEvaluacionEditSave(modalState, updateRes.perfil);
    assert(
      modalState.open === true &&
        modalState.mode === "view" &&
        modalState.activeProfile?.observaciones === "Actualización confirmada por el entrenador" &&
        modalState.activeProfile?.diasPorSemana === 5,
      "7d. Tras guardar regresa a la vista de evaluación con datos actualizados"
    );

    // 9. Comprobar Escape / botón de cierre en estado y contratos reales del componente UI
    modalState = closeEvaluacionModalState(modalState);
    assert(
      modalState.open === false && modalState.mode === "view",
      "9a. Escape o botón de cierre cierra limpiamente el modal y restablece el modo vista"
    );

    const evalSectionSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/components/planificacion/EvaluacionPerfilSection.tsx"),
      "utf8"
    );
    const planTabSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/components/planificacion/PlanificacionTab.tsx"),
      "utf8"
    );

    assert(
      evalSectionSrc.includes('type="button"') &&
        evalSectionSrc.includes('data-testid="btn-editar-evaluacion"') &&
        evalSectionSrc.includes("e.stopPropagation();") &&
        evalSectionSrc.includes("onOpenEdit();"),
      "9b. Botón 'Editar Evaluación' usa type='button' y e.stopPropagation() sin propagar cierre al padre"
    );

    assert(
      !planTabSrc.includes("activeProfile.fechaInicio.split") &&
        planTabSrc.includes("buildProfileFormDataFromActiveProfile") &&
        planTabSrc.includes('className={evaluacionModalMode === "edit" ? "hidden" : ""}') &&
        planTabSrc.includes("onOpenEdit={handleOpenEdit}") &&
        planTabSrc.includes('data-testid="evaluacion-edit-error"') &&
        planTabSrc.includes('if (e.key !== "Escape") return;') &&
        planTabSrc.includes('data-testid="btn-close-evaluacion-modal"'),
      "9c. PlanificacionTab elimina .split inseguro, no desmonta EvaluacionPerfilSection al editar, muestra errores inline y soporta Escape y cierre"
    );
  } finally {
    await prisma.auditLog.deleteMany({
      where: { detalles: { contains: "TestEval" } },
    });
    await prisma.perfilPlanificacion.deleteMany({ where: { id: testPerfilId } });
    await prisma.socio.deleteMany({ where: { id: testSocioId } });
    if (prevAuthBypass === undefined) delete env.AUTH_BYPASS_FOR_TEST;
    else env.AUTH_BYPASS_FOR_TEST = prevAuthBypass;
  }

  console.log(`\n══════════════════════════════════════════════════════════════════`);
  console.log(`RESULTADO: ${passed}/${total} pruebas de evaluación/edición superadas.`);
  console.log("══════════════════════════════════════════════════════════════════");
}

runEvaluationEditModalTests()
  .catch((err) => {
    console.error("\n❌ ERROR EN SUITE EVALUACIÓN MODAL:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

