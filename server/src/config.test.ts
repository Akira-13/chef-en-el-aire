import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('Ollama tiene un límite de tiempo propio mayor que el general (RF-10)', () => {
    const { llm } = loadConfig();
    // Un modelo local en CPU tarda más que el remoto; con el general quedaba fallando (RNF-03).
    expect(llm.providerTimeoutMs.ollama).toBeGreaterThan(llm.timeoutMs);
    expect(llm.providerTimeoutMs.remoto).toBeUndefined();
  });
});
