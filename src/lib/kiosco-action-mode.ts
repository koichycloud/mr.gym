export type KioskActionMode = "AUTO" | "ENTRADA" | "SALIDA";

export interface KioskActionSelectionState {
  selectedMode: KioskActionMode;
  isProcessing: boolean;
}

export function createInitialKioskActionState(): KioskActionSelectionState {
  return {
    selectedMode: "AUTO",
    isProcessing: false,
  };
}

/**
 * Selecciona inmediatamente el modo de acción (ENTRADA / SALIDA) al pulsar,
 * bloqueando cambios mientras exista una operación en curso.
 */
export function selectKioskActionMode(
  current: KioskActionSelectionState,
  mode: "ENTRADA" | "SALIDA"
): KioskActionSelectionState {
  if (current.isProcessing) {
    return current;
  }
  if (current.selectedMode === mode) {
    return current;
  }
  return {
    selectedMode: mode,
    isProcessing: false,
  };
}

/**
 * Inicia el procesamiento de escaneo evitando doble envío si ya hay uno activo.
 * Conserva `selectedMode` activo durante toda la operación.
 */
export function beginKioskActionProcessing(
  current: KioskActionSelectionState
): KioskActionSelectionState | null {
  if (current.isProcessing) {
    return null;
  }
  return {
    selectedMode: current.selectedMode,
    isProcessing: true,
  };
}

/**
 * Libera el bloqueo al completar exitosamente (el regreso a IDLE restablece AUTO).
 */
export function finishKioskActionSuccess(
  current: KioskActionSelectionState
): KioskActionSelectionState {
  return {
    selectedMode: current.selectedMode,
    isProcessing: false,
  };
}

/**
 * Restablece el estado por defecto tras finalizar el resultado en pantalla.
 */
export function resetKioskActionToIdle(): KioskActionSelectionState {
  return {
    selectedMode: "AUTO",
    isProcessing: false,
  };
}

/**
 * Ante error, retira inmediatamente la selección activa y libera el bloqueo,
 * manteniendo visible el estado de error y su mensaje en pantalla.
 */
export function resolveKioskActionError(): KioskActionSelectionState {
  return {
    selectedMode: "AUTO",
    isProcessing: false,
  };
}

