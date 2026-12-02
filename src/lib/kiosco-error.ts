export type KioskCommunicationErrorType =
  | "VERSION_MISMATCH"
  | "NETWORK_ERROR"
  | "SERVER_ERROR";

export interface ClassifiedKioskError {
  type: KioskCommunicationErrorType;
  userTitle: string;
  userMessage: string;
}

export const KIOSK_VERSION_RELOAD_STORAGE_KEY = "mr_gym_kiosco_version_reload_ts";
export const KIOSK_VERSION_RELOAD_COOLDOWN_MS = 60_000;

/**
 * Clasifica errores al invocar la Server Action del kiosco para diferenciar:
 * - VERSION_MISMATCH: cliente con bundle de un despliegue anterior (Server Action 404 / ChunkLoadError).
 * - NETWORK_ERROR: caída real de red / sin internet / fetch fallido.
 * - SERVER_ERROR: fallo temporal interno del servidor distinto a una caída de red.
 */
export function classifyKioskCommunicationError(
  error: unknown,
  isOnline: boolean = true
): ClassifiedKioskError {
  const errObj = error as {
    name?: string;
    message?: string;
    digest?: string;
    status?: number;
    statusCode?: number;
  } | null;

  const name = String(errObj?.name || "");
  const message = String(errObj?.message || (typeof error === "string" ? error : ""));
  const digest = String(errObj?.digest || "");
  const combined = `${name} ${message} ${digest}`;
  const status = errObj?.status ?? errObj?.statusCode;

  // 1. Desajuste de versión / despliegue (Server Action inexistente o chunk obsoleto)
  const isVersionMismatch =
    status === 404 ||
    /failed to find server action/i.test(combined) ||
    /unrecognizedactionerror/i.test(combined) ||
    /older or newer deployment/i.test(combined) ||
    /invalid server actions? request/i.test(combined) ||
    /chunkloaderror/i.test(combined) ||
    /loading chunk \S+ failed/i.test(combined) ||
    /failed to fetch dynamically imported module/i.test(combined) ||
    /importing a module script failed/i.test(combined);

  if (isVersionMismatch) {
    return {
      type: "VERSION_MISMATCH",
      userTitle: "ACTUALIZANDO KIOSCO",
      userMessage:
        "Se detectó una nueva versión del sistema en el servidor. Actualizando pantalla...",
    };
  }

  // 2. Caída real de red / sin conectividad / timeout de transporte
  const isNetworkError =
    !isOnline ||
    name === "AbortError" ||
    /failed to fetch/i.test(combined) ||
    /networkerror/i.test(combined) ||
    /network request failed/i.test(combined) ||
    /load failed/i.test(combined) ||
    /err_network|err_internet_disconnected|econnrefused|econnreset|enotfound|etimedout/i.test(
      combined
    );

  if (isNetworkError) {
    return {
      type: "NETWORK_ERROR",
      userTitle: "SIN CONEXIÓN",
      userMessage:
        "No se pudo conectar con el servidor. Verifica la conexión de red y escanea nuevamente.",
    };
  }

  // 3. Error interno del servidor u otro error inesperado (no disfrazado de caída de red)
  return {
    type: "SERVER_ERROR",
    userTitle: "ERROR DEL SERVIDOR",
    userMessage:
      "El servidor devolvió un error temporal al validar el acceso. Intenta escanear nuevamente.",
  };
}

export type MinimalSessionStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Permite como máximo 1 recarga completa automática dentro de la ventana de enfriamiento
 * para evitar bucles infinitos de recarga. Usa exclusivamente sessionStorage.
 */
export function canTriggerAutoReload(
  storage: MinimalSessionStorage | null | undefined,
  now: number = Date.now(),
  cooldownMs: number = KIOSK_VERSION_RELOAD_COOLDOWN_MS
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(KIOSK_VERSION_RELOAD_STORAGE_KEY);
    if (!raw) return true;
    const lastTs = Number(raw);
    if (!Number.isFinite(lastTs)) return true;
    return now - lastTs >= cooldownMs;
  } catch {
    return false;
  }
}

export function markAutoReloadAttempt(
  storage: MinimalSessionStorage | null | undefined,
  now: number = Date.now()
): void {
  if (!storage) return;
  try {
    storage.setItem(KIOSK_VERSION_RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Ignorar si sessionStorage no está disponible en modo privado/restringido
  }
}

export function clearAutoReloadGuard(
  storage: MinimalSessionStorage | null | undefined
): void {
  if (!storage) return;
  try {
    storage.removeItem(KIOSK_VERSION_RELOAD_STORAGE_KEY);
  } catch {
    // Ignorar silenciosamente
  }
}

