import fs from "node:fs";
import path from "node:path";
import {
  createInitialKioskActionState,
  selectKioskActionMode,
  beginKioskActionProcessing,
  finishKioskActionSuccess,
  resetKioskActionToIdle,
  resolveKioskActionError,
} from "../kiosco-action-mode";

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

function runKioscoSalidaFeedbackTests() {
  console.log("══════════════════════════════════════════════════════════════════");
  console.log("PRUEBAS DE FEEDBACK INMEDIATO BOTÓN SALIDA Y FLUJO QR KIOSCO");
  console.log("══════════════════════════════════════════════════════════════════\n");

  // 1. Estado inicial y respuesta inmediata al pulsar Salida
  const initial = createInitialKioskActionState();
  assert(
    initial.selectedMode === "AUTO" && initial.isProcessing === false,
    "Estado inicial inicia en AUTO sin operación en curso"
  );

  const selectedSalida = selectKioskActionMode(initial, "SALIDA");
  assert(
    selectedSalida.selectedMode === "SALIDA" && selectedSalida.isProcessing === false,
    "Pulsar SALIDA resalta inmediatamente el modo SALIDA sin esperar al servidor"
  );

  // Idempotencia si pointerdown + click disparan consecutivamente
  const afterClick = selectKioskActionMode(selectedSalida, "SALIDA");
  assert(
    afterClick === selectedSalida && afterClick.selectedMode === "SALIDA",
    "Confirmación posterior de click preserva selección SALIDA sin parpadeo ni reseteo"
  );

  // 2. Mantener selección durante procesamiento y evitar doble envío
  const processing = beginKioskActionProcessing(selectedSalida);
  assert(
    processing !== null &&
      processing.selectedMode === "SALIDA" &&
      processing.isProcessing === true,
    "Durante procesamiento mantiene SALIDA seleccionada y marca isProcessing=true"
  );

  const doubleSubmit = beginKioskActionProcessing(processing!);
  assert(
    doubleSubmit === null,
    "Bloquea segundo envío simultáneo mientras una operación está en curso"
  );

  const attemptedModeChangeWhileBusy = selectKioskActionMode(processing!, "ENTRADA");
  assert(
    attemptedModeChangeWhileBusy.selectedMode === "SALIDA" &&
      attemptedModeChangeWhileBusy.isProcessing === true,
    "Ignora cambios de botón mientras se procesa la operación"
  );

  // 3. Finalización exitosa: mantiene flujo de resultado y restablece IDLE/AUTO
  const onSuccess = finishKioskActionSuccess(processing!);
  assert(
    onSuccess.selectedMode === "SALIDA" && onSuccess.isProcessing === false,
    "Al finalizar éxito desbloquea procesamiento permitiendo mostrar resultado existente"
  );
  const backToIdle = resetKioskActionToIdle();
  assert(
    backToIdle.selectedMode === "AUTO" && backToIdle.isProcessing === false,
    "Tras cerrar resultado, restablece el estado por defecto a AUTO e inactivo"
  );

  // 4. Error (lógico o de red/servidor): retira selección y conserva mensaje de error
  const selectedBeforeErr = selectKioskActionMode(initial, "SALIDA");
  const processingBeforeErr = beginKioskActionProcessing(selectedBeforeErr)!;
  const onError = resolveKioskActionError();
  assert(
    onError.selectedMode === "AUTO" && onError.isProcessing === false,
    "Ante error retira inmediatamente la selección SALIDA y libera bloqueo"
  );

  // Verificar que tras error se puede volver a seleccionar y escanear sin bloqueo residual
  const recoveredSelect = selectKioskActionMode(onError, "SALIDA");
  assert(
    recoveredSelect.selectedMode === "SALIDA" &&
      beginKioskActionProcessing(recoveredSelect)?.selectedMode === "SALIDA",
    "El kiosco recupera inmediatamente la capacidad de seleccionar y escanear tras un error"
  );

  // 5. Contrato DOM/eventos de KioscoClient.tsx (pointerdown, contraste, bloqueo, error, QR, salvapantallas)
  const kioscoClientSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/kiosco/KioscoClient.tsx"),
    "utf8"
  );

  assert(
    kioscoClientSrc.includes('data-testid="kiosco-btn-salida"') &&
      kioscoClientSrc.includes("onPointerDown={(e) => handleModePointerDown('SALIDA', e)}") &&
      kioscoClientSrc.includes("onClick={(e) => handleModeClick('SALIDA', e)}") &&
      kioscoClientSrc.includes("data-selected={selectedMode === 'SALIDA'}") &&
      kioscoClientSrc.includes("aria-pressed={selectedMode === 'SALIDA'}") &&
      kioscoClientSrc.includes("disabled={isProcessingAction}"),
    "Botón SALIDA responde en pointerdown y click con atributos de selección y bloqueo"
  );

  assert(
    kioscoClientSrc.includes("transition-none") &&
      kioscoClientSrc.includes("touch-manipulation") &&
      kioscoClientSrc.includes("bg-zinc-950/65 border-green-500/45") &&
      kioscoClientSrc.includes("bg-green-900/40 border-green-400/90") &&
      kioscoClientSrc.includes("bg-zinc-950/65 border-blue-500/45") &&
      kioscoClientSrc.includes("bg-blue-900/40 border-blue-400/90") &&
      !kioscoClientSrc.includes("bg-green-600") &&
      !kioscoClientSrc.includes("bg-blue-600") &&
      kioscoClientSrc.includes("selectedMode === 'SALIDA' ? 'text-white' : 'text-white/95'"),
    "Botones ENTRADA (verde) y SALIDA (azul) mantienen fondo oscuro translúcido sin rellenos sólidos intensos y respuesta inmediata"
  );

  assert(
    kioscoClientSrc.includes('data-testid="kiosco-processing-panel"') &&
      kioscoClientSrc.includes('data-testid="kiosco-processing-mode-badge"') &&
      kioscoClientSrc.includes("Registrando {activeModeLabel}") &&
      kioscoClientSrc.includes("validateKioskAccess(code, modeToProcess)"),
    "Vista LOADING muestra un panel oscuro translúcido sobrio con acento discreto sin apariencia de botón y envía modeToProcess al servidor"
  );

  assert(
    kioscoClientSrc.includes('data-testid="kiosco-btn-entrada"') &&
      kioscoClientSrc.includes("data-selected={selectedMode === 'ENTRADA'}") &&
      kioscoClientSrc.includes("isProcessingRef") &&
      kioscoClientSrc.includes("selectedModeRef") &&
      kioscoClientSrc.includes("beginKioskActionProcessing") &&
      kioscoClientSrc.includes("finishKioskActionSuccess"),
    "ENTRADA y SALIDA conservan refs, bloqueo anti doble envío y diferenciación estricta verde/azul"
  );

  assert(
    kioscoClientSrc.includes("applyActionSelectionState(resolveKioskActionError())"),
    "Rutas de error lógico y red/servidor retiran la selección manteniendo el mensaje de error"
  );

  assert(
    kioscoClientSrc.includes('data-testid="kiosco-screensaver-overlay"') &&
      kioscoClientSrc.includes("handleInputKeyDown") &&
      kioscoClientSrc.includes("if (e.key === 'Enter')") &&
      kioscoClientSrc.includes("fondoNavidadKiosco.src"),
    "Salvapantallas MP4, flujo QR con hardware y fondo navideño permanecen intactos"
  );

  console.log(`\n══════════════════════════════════════════════════════════════════`);
  console.log(`RESULTADO: ${passed}/${total} pruebas de feedback Salida superadas.`);
  console.log("══════════════════════════════════════════════════════════════════");
}

runKioscoSalidaFeedbackTests();

