import { expect, test, type Locator } from '@playwright/test';
import { E2E_ADMIN_PASSWORD, openAuthenticatedAdmin, preservePageData, saveEditorChanges } from './helpers';

const positions = (canvas: Locator) => canvas.locator('[data-card-layout-item]').evaluateAll(items => Object.fromEntries(items.map(item => [item.getAttribute('data-card-layout-item')!, item.getAttribute('data-card-layout-position')!.split(',').map(Number)])));
const separated = (canvas: Locator) => canvas.locator('[data-card-layout-item]').evaluateAll(items => {
  const rects = items.map(item => item.getBoundingClientRect());
  return rects.every((a, i) => rects.every((b, j) => i === j || a.right <= b.left + .1 || a.left >= b.right - .1 || a.bottom <= b.top + .1 || a.top >= b.bottom - .1));
});

test('touching saved cards keep their surfaces and editing handles separated after resize and save', async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(10_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 980 });
  await openAuthenticatedAdmin(page);
  const restore = await preservePageData(page);
  const ids = ['first', 'second', 'third'];
  const clearGutters = (canvas: Locator, controls = false) => canvas.evaluate((root, { ids, controls }) => {
    const scale = root.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(root).width);
    return ids.slice(1).every((id, index) => {
      const previous = root.querySelector(`[data-card-layout-item="${ids[index]}"] .glass-card`)!.getBoundingClientRect();
      const current = root.querySelector(`[data-card-layout-item="${id}"]`)!;
      const surface = current.querySelector('.glass-card')!.getBoundingClientRect();
      const handle = current.querySelector('.page-card-layout__grip')?.getBoundingClientRect();
      return (surface.top - previous.bottom) / scale >= 23.9
        && (!controls || Boolean(handle && handle.top >= previous.bottom - .1));
    });
  }, { ids, controls });
  try {
    const { token } = await (await page.request.post('/api/auth/login', { data: { password: E2E_ADMIN_PASSWORD } })).json();
    const headers = { Authorization: `Bearer ${token}` };
    const profile = await (await page.request.get('/api/profile', { headers })).json();
    const layout = { positions: {
      first: { x: 0, y: 0, width: 100, height: 100 },
      second: { x: 0, y: 100, width: 100, height: 80 },
      third: { x: 0, y: 180, width: 100, height: 80 },
    }, height: 260 };
    expect((await page.request.put('/api/profile', { headers, data: { ...profile, name: '', bio: '', avatar: '', showAvatar: false, socialLinks: {}, social_links: {},
      appearance: { cardLayouts: { desktop: layout, mobile: layout } },
    } })).ok()).toBeTruthy();
    expect((await page.request.put('/api/links', { headers, data: ids.map((id, index) => ({
      id, type: 'link', title: index ? 'Example resource' : 'Example browser extension session helper',
      icon: index ? '📁' : '/brand/orbitpage-mark-192.png', iconType: index ? 'emoji' : 'image',
      url: 'https://example.invalid', isActive: true,
    })) })).ok()).toBeTruthy();
    await page.reload();
    const canvas = page.locator('.visual-site-editor__canvas .public-card-stack--layout');
    for (const device of ['Desktop', 'Mobile']) {
      await page.getByRole('button', { name: `${device} preview`, exact: true }).click();
      await page.getByRole('button', { name: 'Arrange', exact: true }).click();
      await expect.poll(() => clearGutters(canvas, true)).toBe(true);
      const unchanged = await (await page.request.get('/api/profile', { headers })).json();
      expect(unchanged.appearance.cardLayouts[device.toLowerCase()].positions.second.y).toBe(100);
      await canvas.getByRole('button', { name: /^Resize card Example browser/ }).press('Shift+ArrowDown');
      await expect.poll(() => clearGutters(canvas, true)).toBe(true);
      await saveEditorChanges(page);
      const saved = await (await page.request.get('/api/profile', { headers })).json();
      const positions = saved.appearance.cardLayouts[device.toLowerCase()].positions;
      for (let i = 1; i < ids.length; i++) expect(positions[ids[i]].y - positions[ids[i - 1]].y - positions[ids[i - 1]].height).toBeGreaterThanOrEqual(24);
      await page.reload();
      await page.getByRole('button', { name: `${device} preview`, exact: true }).click();
      await expect.poll(() => clearGutters(canvas)).toBe(true);
    }
    await page.goto('/');
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => clearGutters(page.locator('.public-card-stack--layout'))).toBe(true);
    }
  } finally { await restore(); }
});

for (const wrapping of [false, true]) test(`Arrange ${wrapping ? 'narrows descriptions and makes room' : 'reorders occupied rows and cancels atomically'}`, async ({ page, browserName }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(10_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 980 });
  await openAuthenticatedAdmin(page);
  const restore = await preservePageData(page);
  try {
    const { token } = await (await page.request.post('/api/auth/login', { data: { password: E2E_ADMIN_PASSWORD } })).json();
    const headers = { Authorization: 'Bearer ' + token };
    const profile = await (await page.request.get('/api/profile', { headers })).json();
    const ids = ['first', 'second', 'third'];
    const layout = { positions: Object.fromEntries(ids.map((id, i) => [id, { x: 0, y: i * 124, width: 100, height: 100 }])), height: 348 };
    expect((await page.request.put('/api/profile', { headers, data: { ...profile, name: '', bio: '', avatar: '', showAvatar: false, socialLinks: {}, social_links: {},
      appearance: { cardLayouts: { desktop: layout, mobile: layout } } } })).ok()).toBeTruthy();
    expect((await page.request.put('/api/links', { headers, data: ids.map(id => ({ id, type: 'link', title: id,
      description: wrapping && id === 'first' ? 'Wrapping text needs more vertical space. '.repeat(8) : '', url: 'https://example.com', isActive: true })) })).ok()).toBeTruthy();
    await page.reload();
    const canvas = page.locator('.visual-site-editor__canvas .public-card-stack--layout');
    for (const device of ['Desktop', 'Mobile']) {
      await page.getByRole('button', { name: device + ' preview', exact: true }).click();
      await page.getByRole('button', { name: 'Arrange', exact: true }).click();
      const handle = canvas.getByRole('button', { name: wrapping ? 'Resize card first' : 'Move card third', exact: true });
      await handle.evaluate(element => element.scrollIntoView({ block: 'center' }));
      const initial = await positions(canvas);
      const scale = await canvas.evaluate(element => element.getBoundingClientRect().width / (element as HTMLElement).offsetWidth);
      const width = (await canvas.boundingBox())!.width;
      const start = async () => {
        const box = (await handle.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 - (wrapping ? width / 2 : 0), box.y + box.height / 2 - (wrapping ? 0 : 248 * scale), { steps: 10 });
      };
      await start();
      await expect.poll(() => separated(canvas)).toBe(true);
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await expect.poll(() => positions(canvas)).toEqual(initial);
      await start();
      await page.mouse.up();
      if (wrapping) {
        await expect.poll(async () => (await positions(canvas)).first[2]).toBeLessThan(55);
        await expect.poll(async () => (await positions(canvas)).first[3]).toBeGreaterThan(initial.first[3]);
        expect(await canvas.locator('[data-card-content-layout-item="description"]').evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
      } else {
        await expect.poll(async () => (await positions(canvas)).third[1]).toBe(0);
        const reordered = await positions(canvas);
        expect(reordered.first[1]).toBe(reordered.third[1] + reordered.third[3] + 24);
        expect(reordered.second[1]).toBe(reordered.first[1] + reordered.first[3] + 24);
        for (let i = 0; i < 3; i++) await canvas.getByRole('button', { name: 'Resize card third', exact: true }).press('Shift+ArrowDown');
        const resized = await positions(canvas);
        expect(resized.first[1]).toBe(resized.third[1] + resized.third[3] + 24);
        if (device === 'Mobile' && browserName === 'chromium') {
          const cdp = await page.context().newCDPSession(page);
          const box = (await handle.boundingBox())!;
          const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, y: point.y + 170 * scale }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await expect.poll(async () => (await positions(canvas)).first[1]).toBe(0);
          await cdp.detach();
        }
      }
      await expect.poll(() => separated(canvas)).toBe(true);
      await expect(page.locator('.page-layout-overlap-warning')).toBeHidden();
      const expected = await positions(canvas);
      await saveEditorChanges(page);
      await page.reload();
      await page.getByRole('button', { name: device + ' preview', exact: true }).click();
      await expect.poll(() => positions(canvas)).toEqual(expected);
    }
    await page.goto('/');
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => separated(page.locator('.public-card-stack--layout'))).toBe(true);
    }
  } finally { await page.mouse.up(); await restore(); }
});

test('legacy overlaps and growing profile elements stay separated at every public width', async ({ page }) => {
  await page.addInitScript(() => {
    const layout = { positions: {
      'orbitpage-profile': { x: 0, y: 0, width: 100, height: 200 },
      first: { x: 0, y: 40, width: 100, height: 100 },
      second: { x: 0, y: 80, width: 100, height: 100 },
    }, height: 200 };
    (window as unknown as { __ORBITPAGE_STATIC_SNAPSHOT__: unknown }).__ORBITPAGE_STATIC_SNAPSHOT__ = {
      page: { profile: { name: 'Legacy profile', bio: 'A long description needs room to remain readable. '.repeat(20), avatar: '', showAvatar: false,
        footerText: 'Footer follows the complete page',
        appearance: { profileDetails: { primary: 'Unbroken'.repeat(30), secondary: 'City'.repeat(15) }, layout: { positions: {
          name: { x: 0, y: 0, width: 100, height: 64 },
          work: { x: 0, y: 24, width: 48, height: 300 },
          location: { x: 52, y: 24, width: 48, height: 40 },
          bio: { x: 0, y: 24, width: 100, height: 80 },
        }, height: 104 }, cardLayouts: { desktop: layout, mobile: layout } },
      }, links: ['first', 'second'].map(id => ({ id, type: 'link', title: id, url: 'https://example.com', isActive: true })), theme: {}, branding: { showOrbitPageBadge: false } },
      consentConfig: { mode: 'disabled', enabled: false },
    };
  });
  await page.goto('/');
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const selector of ['[data-card-layout-item]', '[data-profile-layout-item], [data-profile-layout-fixed]']) {
      await expect.poll(() => page.locator(selector).evaluateAll(items => {
        const rects = items.map(item => item.getBoundingClientRect());
        return rects.length >= 2 && items.every(item => item.scrollWidth <= item.clientWidth + 1 && item.scrollHeight <= item.clientHeight + 1)
          && rects.every((a, i) => rects.every((b, j) =>
          i === j || a.right <= b.left + .1 || a.left >= b.right - .1 || a.bottom <= b.top + .1 || a.top >= b.bottom - .1));
      })).toBe(true);
    }
    expect(await page.locator('.public-page-footer').evaluate(footer => footer.getBoundingClientRect().top >= document.querySelector('.public-page-content')!.getBoundingClientRect().bottom)).toBe(true);
    expect(await page.locator('.profile-card').evaluate(card => {
      const work = card.querySelector('.profile-card__layout-item--work .profile-card__detail')!.getBoundingClientRect();
      const location = card.querySelector('.profile-card__layout-item--location .profile-card__detail')!.getBoundingClientRect();
      const workIcon = card.querySelector('.profile-card__layout-item--work .profile-card__detail svg')!.getBoundingClientRect();
      const locationIcon = card.querySelector('.profile-card__layout-item--location .profile-card__detail svg')!.getBoundingClientRect();
      // The unspaced location uses a full row when its whole word cannot fit beside work.
      return location.top >= work.bottom - .1 || (Math.abs(work.top - location.top) < .1 && Math.abs(workIcon.top - locationIcon.top) < .1);
    })).toBe(true);
  }
});
