import { getAIConfig } from "./config";

const WINDOW_MS = 60_000;

export interface RateLimiterOptions {
  maxRpm?: number;
  maxConcurrentGenerations?: number;
  enforceInTest?: boolean;
}

export interface RateLimitReservationResult {
  allowed: boolean;
  remainingRpm: number;
  maxRpm: number;
  activeGenerations: number;
  maxConcurrentGenerations: number;
  reason?: string;
}

/**
 * Controlador de cuota (AI_MAX_RPM) y concurrencia para generaciones paralelas.
 * - Contabiliza las 2 llamadas simultáneas (training + nutrition) como parte de una
 *   misma generación lógica (generationKey), impidiendo sobrepasar AI_MAX_RPM.
 * - No aumenta automáticamente AI_MAX_RPM.
 * - Acota la concurrencia simultánea entre socios distintos para evitar ráfagas ilimitadas.
 */
export class ParallelAIRateLimiter {
  private globalTimestamps: number[] = [];
  private socioTimestamps = new Map<string, number[]>();
  private activeGenerationKeys = new Set<string>();
  private readonly options: RateLimiterOptions;

  constructor(options: RateLimiterOptions = {}) {
    this.options = options;
  }

  private resolveLimits(requestedCallCount = 2): { maxRpm: number; maxConcurrentGenerations: number } {
    const cfgMaxRpm = this.options.maxRpm ?? getAIConfig().maxRequestsPerMinutePerSocio;
    const maxRpm = Math.max(2, cfgMaxRpm);
    // Acotar generaciones concurrentes de acuerdo al costo real de llamadas por generación lógica (sin subir AI_MAX_RPM)
    const defaultMaxConcurrent = Math.max(1, Math.floor(maxRpm / Math.max(2, requestedCallCount)));
    const maxConcurrentGenerations = Math.max(
      1,
      this.options.maxConcurrentGenerations ?? defaultMaxConcurrent
    );
    return { maxRpm, maxConcurrentGenerations };
  }

  private isBypassedForAutomatedTests(): boolean {
    if (this.options.enforceInTest) return false;
    return (
      process.env.AUTH_BYPASS_FOR_TEST === "true" &&
      process.env.ENABLE_TEST_RPM_LIMIT !== "true"
    );
  }

  private prune(now: number): void {
    const cutoff = now - WINDOW_MS;
    this.globalTimestamps = this.globalTimestamps.filter((t) => t > cutoff);
    for (const [socioId, list] of this.socioTimestamps.entries()) {
      const filtered = list.filter((t) => t > cutoff);
      if (filtered.length === 0) {
        this.socioTimestamps.delete(socioId);
      } else {
        this.socioTimestamps.set(socioId, filtered);
      }
    }
  }

  /**
   * Reserva atómicamente las llamadas iniciales (cost=2: training + nutrition)
   * asociadas a una única generación lógica.
   */
  public tryReserveGenerationCalls(params: {
    generationKey: string;
    socioId?: string;
    callCount?: number;
    now?: number;
  }): RateLimitReservationResult {
    const now = params.now ?? Date.now();
    const callCount = Math.max(1, params.callCount ?? 2);
    const { maxRpm, maxConcurrentGenerations } = this.resolveLimits(callCount);

    if (this.isBypassedForAutomatedTests()) {
      this.activeGenerationKeys.add(params.generationKey);
      return {
        allowed: true,
        remainingRpm: maxRpm,
        maxRpm,
        activeGenerations: this.activeGenerationKeys.size,
        maxConcurrentGenerations,
      };
    }

    this.prune(now);

    const isNewGeneration = !this.activeGenerationKeys.has(params.generationKey);
    if (isNewGeneration && this.activeGenerationKeys.size >= maxConcurrentGenerations) {
      return {
        allowed: false,
        remainingRpm: Math.max(0, maxRpm - this.globalTimestamps.length),
        maxRpm,
        activeGenerations: this.activeGenerationKeys.size,
        maxConcurrentGenerations,
        reason: `Límite de generaciones simultáneas alcanzado (${maxConcurrentGenerations}). Espere unos segundos e intente nuevamente.`,
      };
    }

    const socioList = params.socioId ? this.socioTimestamps.get(params.socioId) || [] : [];

    if (
      this.globalTimestamps.length + callCount > maxRpm ||
      (params.socioId && socioList.length + callCount > maxRpm)
    ) {
      return {
        allowed: false,
        remainingRpm: Math.max(0, maxRpm - this.globalTimestamps.length),
        maxRpm,
        activeGenerations: this.activeGenerationKeys.size,
        maxConcurrentGenerations,
        reason: `Límite de solicitudes por minuto alcanzado (${maxRpm} RPM configuradas). Espere unos segundos antes de generar nuevamente.`,
      };
    }

    this.activeGenerationKeys.add(params.generationKey);
    for (let i = 0; i < callCount; i++) {
      this.globalTimestamps.push(now);
      if (params.socioId) {
        socioList.push(now);
      }
    }
    if (params.socioId) {
      this.socioTimestamps.set(params.socioId, socioList);
    }

    return {
      allowed: true,
      remainingRpm: Math.max(0, maxRpm - this.globalTimestamps.length),
      maxRpm,
      activeGenerations: this.activeGenerationKeys.size,
      maxConcurrentGenerations,
    };
  }

  /**
   * Reserva 1 llamada adicional cuando una de las ramas ejecuta un reintento 503 autorizado,
   * garantizando que los reintentos tampoco excedan AI_MAX_RPM.
   */
  public tryReserveRetryCall(params: {
    generationKey: string;
    socioId?: string;
    now?: number;
  }): boolean {
    const now = params.now ?? Date.now();
    const { maxRpm } = this.resolveLimits();

    if (this.isBypassedForAutomatedTests()) {
      return true;
    }

    this.prune(now);
    const socioList = params.socioId ? this.socioTimestamps.get(params.socioId) || [] : [];

    if (
      this.globalTimestamps.length + 1 > maxRpm ||
      (params.socioId && socioList.length + 1 > maxRpm)
    ) {
      return false;
    }

    this.globalTimestamps.push(now);
    if (params.socioId) {
      socioList.push(now);
      this.socioTimestamps.set(params.socioId, socioList);
    }
    return true;
  }

  public releaseGeneration(generationKey: string): void {
    this.activeGenerationKeys.delete(generationKey);
  }

  public reset(): void {
    this.globalTimestamps = [];
    this.socioTimestamps.clear();
    this.activeGenerationKeys.clear();
  }
}

export const defaultParallelAIRateLimiter = new ParallelAIRateLimiter();

