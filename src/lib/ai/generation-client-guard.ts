export interface GuardedGenerationResult<T> {
  skipped: boolean;
  timedOut: boolean;
  data?: T;
  error?: string;
}

export interface GuardedGenerationOptions<T> {
  inFlightRef: { current: boolean };
  execute: () => Promise<T>;
  timeoutMs?: number;
  onStart?: () => void;
  onFinish?: () => void;
}

export const DEFAULT_CLIENT_GENERATION_TIMEOUT_MS = 110_000;

/**
 * Controla el ciclo de vida de una solicitud de generación IA en la interfaz:
 * - Evita dobles envíos mediante bloqueo síncrono en ref antes del siguiente render.
 * - Garantiza un timeout de seguridad en cliente si el stream HTTP se corta o queda colgado.
 * - Asegura la liberación del indicador de carga y temporizadores en `finally` ante cualquier resultado.
 */
export async function runGuardedAIGeneration<T>(
  options: GuardedGenerationOptions<T>
): Promise<GuardedGenerationResult<T>> {
  const {
    inFlightRef,
    execute,
    timeoutMs = DEFAULT_CLIENT_GENERATION_TIMEOUT_MS,
    onStart,
    onFinish,
  } = options;

  if (inFlightRef.current) {
    return { skipped: true, timedOut: false };
  }

  inFlightRef.current = true;
  onStart?.();

  let timerId: ReturnType<typeof setTimeout> | null = null;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => {
        const err = new Error(
          `Tiempo de espera excedido en la aplicación (${Math.round(
            timeoutMs / 1000
          )}s) sin respuesta del servidor. Verifique el historial de propuestas antes de reintentar.`
        );
        err.name = "ClientGenerationTimeoutError";
        reject(err);
      }, timeoutMs);
    });

    const execPromise = Promise.resolve().then(() => execute());
    execPromise.catch(() => {});

    const data = await Promise.race([execPromise, timeoutPromise]);
    return {
      skipped: false,
      timedOut: false,
      data,
    };
  } catch (err: any) {
    const timedOut = err?.name === "ClientGenerationTimeoutError";
    return {
      skipped: false,
      timedOut,
      error:
        err?.message ||
        "Ocurrió un error inesperado al comunicarse con el servidor de generación IA.",
    };
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
    inFlightRef.current = false;
    onFinish?.();
  }
}

