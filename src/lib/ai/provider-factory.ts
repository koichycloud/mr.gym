import { AIPlanningProvider } from "./types";
import { MockAIPlanningProvider } from "./mock-provider";
import { GeminiAIPlanningProvider } from "./gemini-provider";
import { getAIConfig } from "./config";

/**
 * Retorna la instancia del proveedor IA configurado para el entorno.
 * Por defecto retorna MockAIPlanningProvider a menos que AI_PROVIDER esté explícitamente configurado como 'gemini'.
 *
 * IMPORTANTE: Cuando AI_PROVIDER === 'gemini', nunca realiza fallback silencioso a MockAIPlanningProvider.
 * Cualquier bloqueo de entorno, ausencia de GEMINI_API_KEY o fallo del servicio de Google se propaga
 * como error controlado y trazable desde GeminiAIPlanningProvider.
 */
export function getAIPlanningProvider(): AIPlanningProvider {
  const config = getAIConfig();

  if (config.provider === "gemini") {
    return new GeminiAIPlanningProvider(undefined, config.timeoutMs, config.model);
  }

  // Proveedor por defecto: Mock seguro y controlado para desarrollo y testing
  return new MockAIPlanningProvider("VALID");
}
