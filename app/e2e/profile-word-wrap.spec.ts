import { expect, test, type Locator } from '@playwright/test';
import { E2E_ADMIN_PASSWORD, openAuthenticatedAdmin, preservePageData, saveEditorChanges } from './helpers';

const completeWords = (card: Locator) => card.evaluate(card => {
  const canvas = card.querySelector('.profile-card__layout') || card;
  const bounds = canvas.getBoundingClientRect();
  return [...card.querySelectorAll<HTMLElement>('.profile-card__word')].every(word => {
    const range = document.createRange();
    range.selectNodeContents(word);
    const lines = [...range.getClientRects()];
    const box = word.getBoundingClientRect();
    return lines.length > 0 && lines.every(line => Math.abs(line.top - lines[0].top) < .2)
      && box.left >= bounds.left - .5 && box.right <= bounds.right + .5;
  }) && card.scrollWidth <= card.clientWidth + 1;
});

test('name and location resize to complete words, wrap at spaces and persist in both previews', async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(10_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 980 });
  await openAuthenticatedAdmin(page);
  const restore = await preservePageData(page);
  try {
    const { token } = await (await page.request.post('/api/auth/login', { data: { password: E2E_ADMIN_PASSWORD } })).json();
    const headers = { Authorization: `Bearer ${token}` };
    const profile = await (await page.request.get('/api/profile', { headers })).json();
    const layout = { positions: {
      name: { x: 45, y: 0, width: 55, height: 128 },
      location: { x: 0, y: 180, width: 80, height: 72 },
    }, height: 252 };
    expect((await page.request.put('/api/profile', { headers, data: { ...profile,
      name: 'Alexandra Wintersmith', nameFontSize: '2rem', bio: '', avatar: '', showAvatar: false, social_links: {}, socialLinks: {},
      appearance: { profileDetails: { secondary: 'Auckland Wellington' }, layouts: { desktop: layout, mobile: layout } },
    } })).ok()).toBeTruthy();
    expect((await page.request.put('/api/links', { headers, data: [] })).ok()).toBeTruthy();
    await page.goto('/admin');
    const card = page.locator('.visual-site-editor__canvas .profile-card');
    const item = (id: string) => card.locator(`[data-profile-layout-item="${id}"]`);
    for (const device of ['Desktop', 'Mobile']) {
      await page.getByRole('button', { name: `${device} preview`, exact: true }).click();
      await expect(page.locator('.visual-site-editor__canvas .admin-preview-device__viewport')).toHaveAttribute('data-preview-viewport-ready', 'true');
      await page.getByRole('button', { name: 'Arrange', exact: true }).click();
      await page.evaluate(() => document.fonts.ready);
      await item('name').click();
      const handle = card.getByRole('button', { name: 'Resize Name', exact: true });
      await handle.scrollIntoViewIfNeeded();
      await handle.hover();
      const box = (await handle.boundingBox())!;
      const width = (await card.boundingBox())!.width;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      // Isolate the word limit from nearby edge snapping; free resize still keeps words whole.
      await page.keyboard.down('Alt');
      await page.mouse.down();
      await page.mouse.move(box.x - width * 2, box.y + box.height / 2, { steps: 10 });
      await page.mouse.up();
      await page.keyboard.up('Alt');
      await expect.poll(() => item('name').evaluate(element => {
        const canvas = element.closest('.profile-card__layout')!;
        const scale = canvas.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(canvas).width);
        const longest = Math.max(...[...element.querySelectorAll('.profile-card__word')].map(word => word.getBoundingClientRect().width));
        return element.getBoundingClientRect().width <= Math.max(longest, canvas.getBoundingClientRect().width * .12) + 2 * scale;
      })).toBe(true);
      for (let i = 0; i < 12; i++) await handle.press('Shift+ArrowLeft');
      const position = await item('name').getAttribute('data-profile-layout-position');
      await handle.press('Shift+ArrowLeft');
      await expect(item('name')).toHaveAttribute('data-profile-layout-position', position!);
      for (let i = 0; i < 40; i++) await card.getByRole('button', { name: 'Resize Location', exact: true }).press('Shift+ArrowLeft');
      await expect.poll(() => completeWords(card)).toBe(true);
      for (const id of ['name', 'location']) {
        const words = item(id).locator('.profile-card__word');
        expect((await words.nth(1).boundingBox())!.y).toBeGreaterThan((await words.first().boundingBox())!.y + 5);
        expect(await item(id).locator('.profile-card__layout-content').evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
      }
      await saveEditorChanges(page);
      await expect.poll(() => completeWords(card)).toBe(true);
    }
    await page.goto('/');
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => completeWords(page.locator('.profile-card'))).toBe(true);
    }
  } finally { await restore(); }
});

for (const custom of [true, false]) test(`unspaced and hyphenated profile words stay whole in ${custom ? 'old narrow' : 'default'} layouts`, async ({ page }) => {
  await page.addInitScript(custom => {
    (window as unknown as { __ORBITPAGE_STATIC_SNAPSHOT__: unknown }).__ORBITPAGE_STATIC_SNAPSHOT__ = {
      page: { profile: { name: 'Extraordinary'.repeat(5), bio: '', avatar: '', showAvatar: false,
        appearance: { profileDetails: { secondary: 'Clermont-Ferrand' }, ...(custom ? { layout: { positions: {
          name: { x: 88, y: 0, width: 12, height: 64 }, location: { x: 88, y: 120, width: 12, height: 40 },
        }, height: 160 } } : {}) },
      }, links: [], theme: {}, branding: { showOrbitPageBadge: false } },
      consentConfig: { mode: 'disabled', enabled: false },
    };
  }, custom);
  await page.goto('/');
  for (const width of [1440, 390, 320, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => completeWords(page.locator('.profile-card'))).toBe(true);
    expect(await page.locator('[data-profile-nowrap="location"] .profile-card__word').count()).toBe(1);
  }
});
