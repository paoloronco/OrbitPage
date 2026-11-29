import { randomFillSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClientId } from './client-id';

afterEach(() => vi.unstubAllGlobals());

describe('client IDs', () => {
  it('uses native UUID generation when available', () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'native-id' });
    expect(createClientId()).toBe('native-id');
  });

  it('generates distinct UUID v4 IDs on HTTP where only getRandomValues is available', () => {
    vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => randomFillSync(bytes) });
    const ids = Array.from({ length: 100 }, createClientId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('keeps non-secret content IDs usable when crypto is absent', () => {
    vi.stubGlobal('crypto', undefined);
    expect(createClientId()).toMatch(/^[0-9a-f-]{36}$/);
    expect(createClientId()).not.toBe(createClientId());
  });
});
