// Configuración del servidor. El proveedor de LLM se elige en llm.config.json y las claves
// salen de server/.env: cambiar de proveedor no toca la interfaz de usuario (RF-09, CA-08.1).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LLMProviderId } from '@chef/shared';

const ENV_FILE = fileURLToPath(new URL('../.env', import.meta.url));
const DEFAULT_COMMUNITY_FILE = fileURLToPath(new URL('../.data/community.json', import.meta.url));
const LLM_CONFIG_FILE = fileURLToPath(new URL('../llm.config.json', import.meta.url));

export interface LlmConfig {
  primary: LLMProviderId;
  fallback: LLMProviderId | null;
  /** Límite de cada intento si ningún proveedor tiene uno propio. */
  timeoutMs: number;
  /** Límite propio de un proveedor, para los que son más lentos que el resto (Ollama en CPU). */
  providerTimeoutMs: Partial<Record<LLMProviderId, number>>;
}

export interface ServerConfig {
  llm: LlmConfig;
  deepseek: { apiKey: string | undefined; model: string; baseUrl: string };
  ollama: { url: string; model: string };
  /** Archivo JSON donde la Comunidad guarda sus publicaciones. */
  communityFile: string;
}

interface RawLlmConfig {
  llm: {
    principal: LLMProviderId;
    alterno?: LLMProviderId | null;
    tiempo_limite_ms?: number;
    tiempos_limite_ms?: Partial<Record<LLMProviderId, number>>;
  };
}

export function loadEnvFile(): void {
  try {
    process.loadEnvFile(ENV_FILE);
  } catch {
    // Sin server/.env el servidor arranca igual; el asistente responderá "no disponible".
  }
}

export function loadConfig(): ServerConfig {
  const raw = JSON.parse(readFileSync(LLM_CONFIG_FILE, 'utf8')) as RawLlmConfig;
  return {
    llm: {
      primary: raw.llm.principal,
      fallback: raw.llm.alterno ?? null,
      timeoutMs: raw.llm.tiempo_limite_ms ?? 8000,
      providerTimeoutMs: raw.llm.tiempos_limite_ms ?? {},
    },
    deepseek: {
      apiKey: process.env.DEEPSEEK_API_KEY || undefined,
      model: process.env.DEEPSEEK_MODEL || 'deepseek-flash',
      baseUrl: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    },
    ollama: {
      url: process.env.OLLAMA_URL || 'http://localhost:11434',
      model: process.env.OLLAMA_MODEL || 'llama3.1',
    },
    communityFile: process.env.COMMUNITY_FILE
      ? resolve(process.env.COMMUNITY_FILE)
      : DEFAULT_COMMUNITY_FILE,
  };
}
