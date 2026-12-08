export type KioskScreenState =
  | "IDLE"
  | "LOADING"
  | "SUCCESS"
  | "SUCCESS_EXIT"
  | "ERROR_NOT_FOUND"
  | "ERROR_EXPIRED"
  | "ERROR_PASSBACK"
  | "ERROR_CONNECTION"
  | "ERROR_SERVER"
  | "ERROR_VERSION_MISMATCH"
  | "SCREENSAVER";

/**
 * Tiempo oficial de inactividad para activar el protector de pantalla del kiosco:
 * exactamente 5 minutos (300,000 ms).
 */
export const KIOSK_IDLE_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * Ruta pública oficial del video MP4 aprobado para el salvapantallas del kiosco.
 */
export const KIOSK_SCREENSAVER_VIDEO_PATH =
  "/videos/kiosco/mr_gym_protector_pantalla_espera_logo_actualizado.mp4";

export interface TimerAdapter {
  setTimeout: (callback: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeout: (handle: ReturnType<typeof setTimeout>) => void;
}

const DEFAULT_TIMER_ADAPTER: TimerAdapter = {
  setTimeout: (cb, ms) => globalThis.setTimeout(cb, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle),
};

export function canActivateScreensaver(state: KioskScreenState): boolean {
  return state === "IDLE";
}

export function reduceScreensaverStateOnActivity(
  state: KioskScreenState
): KioskScreenState {
  return state === "SCREENSAVER" ? "IDLE" : state;
}

export function reduceScreensaverStateOnMediaError(
  state: KioskScreenState
): KioskScreenState {
  return state === "SCREENSAVER" ? "IDLE" : state;
}

export interface KioskInactivityControllerOptions {
  timeoutMs?: number;
  timers?: TimerAdapter;
  getState: () => KioskScreenState;
  onEnterScreensaver: () => void;
  onExitScreensaver: () => void;
}

export interface KioskInactivityController {
  start: () => void;
  resetTimer: () => void;
  notifyActivity: () => boolean;
  notifyMediaError: () => boolean;
  hasActiveTimer: () => boolean;
  dispose: () => void;
}

/**
 * Controlador único y sin temporizadores duplicados para el ciclo de inactividad del kiosco:
 * - Activa el salvapantallas únicamente tras transcurrir exactamente `timeoutMs` (5 min) en espera (`IDLE`).
 * - Cualquier actividad reinicia el contador y sale inmediatamente de `SCREENSAVER` sin interferir eventos QR.
 * - Si vuelve a quedar inactivo otros 5 minutos tras regresar, vuelve a mostrar el salvapantallas.
 * - Ante fallo multimedia del video, regresa inmediatamente a `IDLE` y reinicia el contador.
 */
export function createKioskInactivityController(
  options: KioskInactivityControllerOptions
): KioskInactivityController {
  const timeoutMs = options.timeoutMs ?? KIOSK_IDLE_TIMEOUT_MS;
  const timers = options.timers ?? DEFAULT_TIMER_ADAPTER;
  let timerHandle: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const clearExistingTimer = () => {
    if (timerHandle !== null) {
      timers.clearTimeout(timerHandle);
      timerHandle = null;
    }
  };

  const resetTimer = () => {
    if (disposed) return;
    clearExistingTimer();
    timerHandle = timers.setTimeout(() => {
      timerHandle = null;
      if (disposed) return;
      const currentState = options.getState();
      if (canActivateScreensaver(currentState)) {
        options.onEnterScreensaver();
        return;
      }
      if (currentState !== "SCREENSAVER") {
        // Si hay una operación transitoria en pantalla (p.ej. LOADING), reprogramar sin interrumpirla
        resetTimer();
      }
    }, timeoutMs);
  };

  const notifyActivity = (): boolean => {
    if (disposed) return false;
    const wasScreensaver = options.getState() === "SCREENSAVER";
    if (wasScreensaver) {
      options.onExitScreensaver();
    }
    resetTimer();
    return wasScreensaver;
  };

  const notifyMediaError = (): boolean => {
    if (disposed) return false;
    const wasScreensaver = options.getState() === "SCREENSAVER";
    if (wasScreensaver) {
      options.onExitScreensaver();
    }
    resetTimer();
    return wasScreensaver;
  };

  const dispose = () => {
    disposed = true;
    clearExistingTimer();
  };

  return {
    start: resetTimer,
    resetTimer,
    notifyActivity,
    notifyMediaError,
    hasActiveTimer: () => timerHandle !== null,
    dispose,
  };
}

