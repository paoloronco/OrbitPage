import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_ORBITPAGE_THEME } from '../../packages/page-schema/src/theme.ts';
import { readThemeCatalog } from './theme-library.js';

const enabled = async () => ({ value: '1' });
const item = {
  id: 'sunrise', name: 'Sunrise', author: '@artist',
  theme: { ...DEFAULT_ORBITPAGE_THEME, content: { profileName: 'External name' }, customCSS: 'body {}' },
};
const catalog = { version: 1, templates: [item], next: null };

describe('read-only public template library', () => {
  it('requires an opt-in and sends only the cursor to the official endpoint', async () => {
    const request = vi.fn(async () => Response.json(catalog));
    for (const setting of [null, { value: '0' }]) {
      expect((await readThemeCatalog(async () => setting, undefined, request)).enabled).toBe(false);
    }
    expect(request).not.toHaveBeenCalled();
    const after = '1234567890123abcdefghijklmnopqrst';
    const result = await readThemeCatalog(enabled, after, request);
    expect(String(request.mock.calls[0][0])).toBe('https://orbitpage.com/en-US/templates/json?after=' + after);
    expect(request.mock.calls[0][1]).toMatchObject({ credentials: 'omit', redirect: 'error' });
    expect(result.templates[0].theme.primary).toBe(item.theme.primary);
    expect(result.templates[0].theme.content.profileName).toBe('');
    expect(result.templates[0].theme).not.toHaveProperty('customCSS');
  });

  it('keeps disconnection available for invalid, unavailable or oversized feeds', async () => {
    for (const response of [
      Response.json({ ...catalog, version: 2 }),
      Response.json({ ...catalog, templates: [{ ...item, theme: { ...item.theme, fontFamily: 'url(example)' } }] }),
      Response.json({ ...catalog, next: 'https://other.invalid' }),
      new Response('', { status: 503 }),
      new Response(' '.repeat(524289)),
    ]) {
      expect(await readThemeCatalog(enabled, undefined, async () => response))
        .toMatchObject({ enabled: true, unavailable: true, templates: [] });
    }
  });
});
