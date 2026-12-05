import { expect, test } from '@playwright/test';
import { E2E_ADMIN_PASSWORD, openAuthenticatedAdmin, preservePageData, saveEditorChanges } from './helpers';

for (const legacyGrid of [false, true]) test(`profile details align on narrow screens with ${legacyGrid ? 'legacy grid' : 'default'} layouts`, async ({ page }) => {
  await page.addInitScript(legacyGrid => {
    (window as unknown as { __ORBITPAGE_STATIC_SNAPSHOT__: unknown }).__ORBITPAGE_STATIC_SNAPSHOT__ = {
      page: { profile: {
        name: 'Fictional professional with a long name', bio: 'Description beneath all elements', avatar: '', show_avatar: true,
        appearance: { profileDetails: { primary: 'A long professional description including Unbroken'.repeat(3), secondary: 'Roma' },
          ...(legacyGrid ? { layout: { order: ['avatar', 'name', 'location', 'work', 'socials'], spans: { avatar: 1, name: 1, location: 1, work: 1 }, gap: 20 } } : {}),
        },
      }, links: [], theme: {}, branding: { showOrbitPageBadge: false } },
      consentConfig: { mode: 'disabled', enabled: false },
    };
  }, legacyGrid);
  await page.goto('/');
  for (const width of [1440, 390, 320, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.locator('.profile-card').evaluate(card => {
      const details = [...card.querySelectorAll('.profile-card__detail')];
      const boxes = details.map(detail => detail.getBoundingClientRect());
      const icons = details.map(detail => detail.querySelector('svg')!.getBoundingClientRect());
      return boxes.length === 2 && Math.abs(boxes[0].top - boxes[1].top) < .1 && Math.abs(icons[0].top - icons[1].top) < .1
        && details.every(detail => detail.scrollWidth <= detail.clientWidth + 1) && card.scrollWidth <= card.clientWidth + 1;
    })).toBe(true);
    if (legacyGrid) expect(await page.locator('.profile-card').evaluate(card => {
      const avatar = card.querySelector('[data-profile-layout-item="avatar"]')!.getBoundingClientRect();
      const name = card.querySelector('[data-profile-layout-item="name"]')!.getBoundingClientRect();
      // Keep paired rows when words fit; a wider name may use the next row intact.
      return Math.abs(avatar.top - name.top) < .1 || name.top >= avatar.bottom;
    })).toBe(true);
  }
});

test('existing profile detail rows repair themselves without saving and adapt together to content and width', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __ORBITPAGE_STATIC_SNAPSHOT__: unknown }).__ORBITPAGE_STATIC_SNAPSHOT__ = {
      page: { profile: {
        name: 'A fictional long name that needs several lines in the right column', bio: 'The description follows all profile details.', avatar: '', showAvatar: false,
        social_links: { github: 'fictional-profile' },
        appearance: { profileDetails: { primary: 'Designer', secondary: 'A fictional long location that wraps across several lines' }, layout: { positions: {
          name: { x: 55, y: 0, width: 45, height: 64 },
          work: { x: 0, y: 80, width: 45, height: 40 },
          location: { x: 55, y: 80, width: 45, height: 72 },
          socials: { x: 0, y: 168, width: 45, height: 48 },
        }, height: 216 } },
      }, links: [{ id: 'following', type: 'link', title: 'Following card', url: 'https://example.invalid', isActive: true }], theme: {}, branding: { showOrbitPageBadge: false } },
      consentConfig: { mode: 'disabled', enabled: false },
    };
  });
  const mutations: string[] = [];
  page.on('request', request => { if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && request.url().includes('/api/profile')) mutations.push(request.method()); });
  await page.goto('/');
  for (const width of [1440, 768, 390, 320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.locator('.profile-card').evaluate(card => {
      const work = card.querySelector('.profile-card__layout-item--work .profile-card__detail')!.getBoundingClientRect();
      const location = card.querySelector('.profile-card__layout-item--location .profile-card__detail')!.getBoundingClientRect();
      const icons = ['work', 'location'].map(id => card.querySelector(`.profile-card__layout-item--${id} svg`)!.getBoundingClientRect());
      const elements = [...card.querySelectorAll('[data-profile-layout-item], [data-profile-layout-fixed]')];
      const rects = elements.map(element => element.getBoundingClientRect());
      return Math.abs(work.top - location.top) < .1 && Math.abs(icons[0].top - icons[1].top) < .1
        && elements.every(element => element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1)
        && rects.every((a, i) => rects.every((b, j) => i === j || a.right <= b.left + .1 || a.left >= b.right - .1 || a.bottom <= b.top + .1 || a.top >= b.bottom - .1));
    })).toBe(true);
    expect(await page.getByRole('heading', { name: 'Following card', exact: true }).evaluate(next => next.closest('.glass-card')!.getBoundingClientRect().top >= document.querySelector('.profile-card')!.getBoundingClientRect().bottom)).toBe(true);
  }
  expect(mutations).toEqual([]);
});

test('Arrange freely places profile elements, locks the bio and saves independent layouts without overlaps', async ({ page }) => {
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
      avatar: { x: 0, y: 0, width: 32, height: 112 }, name: { x: 40, y: 0, width: 60, height: 64 },
      work: { x: 0, y: 144, width: 45, height: 40 }, location: { x: 55, y: 144, width: 45, height: 40 },
      socials: { x: 0, y: 208, width: 100, height: 48 }, bio: { x: 0, y: 0, width: 12, height: 36 },
    }, height: 256 };
    expect((await page.request.put('/api/profile', { headers, data: { ...profile, name: 'Alex', bio: 'This description always follows the arranged profile elements.', avatar: '/brand/orbitpage-mark-192.png', showAvatar: true,
      social_links: { github: 'fictional-profile' }, appearance: { profileDetails: { primary: 'Software designer', secondary: 'Turin (Italy)' }, layouts: { desktop: layout, mobile: layout } },
    } })).ok()).toBeTruthy();
    expect((await page.request.put('/api/links', { headers, data: [{ id: 'following', type: 'link', title: 'Following card', url: 'https://example.invalid', isActive: true }] })).ok()).toBeTruthy();
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Arrange', exact: true }).click();
    const card = page.locator('.visual-site-editor__canvas .profile-card');
    const position = async (item: string) => (await card.locator(`[data-profile-layout-item="${item}"]`).getAttribute('data-profile-layout-position'))!.split(',').map(Number);
    for (const label of ['Profile image', 'Name', 'Work', 'Location', 'Social links']) await expect(card.getByRole('button', { name: `Move ${label}`, exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: /^(Move|Resize|Align).*Description/ })).toHaveCount(0);
    await expect(card.locator('[data-profile-layout-item="bio"]')).toHaveCount(0);
    await expect(card.locator('[data-profile-layout-fixed="bio"]')).toBeVisible();
    expect(await card.evaluate(card => Math.abs(card.querySelector('.profile-card__layout-item--work .profile-card__detail')!.getBoundingClientRect().top - card.querySelector('.profile-card__layout-item--location .profile-card__detail')!.getBoundingClientRect().top))).toBeLessThan(.1);

    await card.getByRole('button', { name: 'Reset profile arrangement', exact: true }).click();
    await expect.poll(async () => (await position('work'))[1]).toBe(208);
    expect((await position('location'))[1]).toBe(208);
    await page.reload();
    await page.getByRole('button', { name: 'Arrange', exact: true }).click();

    const nameHandle = card.getByRole('button', { name: 'Move Name', exact: true });
    const dragName = async (dy: number, alt = false, cancel = false) => {
      await nameHandle.scrollIntoViewIfNeeded();
      await card.locator('[data-profile-layout-item="name"]').hover();
      const bounds = (await nameHandle.boundingBox())!;
      const scale = await card.locator('.profile-card__layout').evaluate(element => element.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(element).width));
      if (alt) await page.keyboard.down('Alt');
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await page.mouse.down();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2 + dy * scale, { steps: 4 });
      if (cancel) await page.keyboard.press('Escape');
      await page.mouse.up();
      if (alt) await page.keyboard.up('Alt');
    };
    await dragName(71);
    const snappedY = (await position('name'))[1];
    expect(snappedY).toBeGreaterThan(0);
    expect(Math.abs(snappedY - 71)).toBeLessThanOrEqual(8);
    await dragName(-5, true);
    const freeY = (await position('name'))[1];
    expect(Math.abs(freeY - (snappedY - 5))).toBeLessThanOrEqual(2);
    expect(freeY % 8).not.toBe(0);
    await dragName(5, false, true);
    await expect.poll(async () => (await position('name'))[1]).toBe(freeY);

    await card.getByRole('button', { name: 'Move Profile image', exact: true }).press('ArrowRight');
    expect((await position('avatar'))[0]).toBeGreaterThan(0);
    const nameWidth = (await position('name'))[2];
    await card.getByRole('button', { name: 'Resize Name', exact: true }).press('ArrowLeft');
    expect((await position('name'))[2]).toBeLessThan(nameWidth);

    const moveWork = card.getByRole('button', { name: 'Move Work', exact: true });
    await moveWork.press('ArrowDown');
    await expect.poll(async () => (await position('work'))[1]).toBe(145);
    await moveWork.press('Shift+ArrowDown');
    await moveWork.press('Shift+ArrowDown');
    await expect.poll(async () => (await position('work'))[1]).toBe(161);
    await moveWork.press('Shift+ArrowDown');
    expect((await position('work'))[1]).toBe(169);
    await expect(page.locator('.page-layout-overlap-warning')).toBeHidden();
    const workHeight = (await position('work'))[3];
    await card.getByRole('button', { name: 'Resize Work', exact: true }).press('ArrowDown');
    expect((await position('work'))[3]).toBe(workHeight + 1);
    const socialsY = (await position('socials'))[1];
    await card.getByRole('button', { name: 'Move Social links', exact: true }).press('Shift+ArrowDown');
    await expect.poll(async () => (await position('socials'))[1]).toBe(socialsY + 8);
    await expect.poll(() => page.locator('.visual-site-editor__canvas').getByRole('heading', { name: 'Following card', exact: true }).evaluate(next => next.closest('.glass-card')!.getBoundingClientRect().top >= document.querySelector('.visual-site-editor__canvas .profile-card')!.getBoundingClientRect().bottom)).toBe(true);
    await card.locator('[data-profile-layout-item="location"]').hover();
    await card.locator('[data-profile-layout-item="location"]').click();
    await card.getByRole('button', { name: 'Align left Location', exact: true }).click();
    await expect(card.locator('[data-profile-layout-item="location"]')).toHaveAttribute('data-profile-layout-align', 'left');
    const compactHeight = await card.evaluate(card => card.getBoundingClientRect().height);
    await page.locator('#profile-bio').fill('A longer description needs more room. '.repeat(25));
    await expect.poll(() => card.evaluate(card => card.getBoundingClientRect().height)).toBeGreaterThan(compactHeight);
    await page.locator('#profile-bio').fill('This description always follows the arranged profile elements.');
    await expect.poll(() => card.evaluate(card => card.getBoundingClientRect().height)).toBeCloseTo(compactHeight, 1);
    await saveEditorChanges(page);
    await page.getByRole('button', { name: 'Mobile preview', exact: true }).click();
    await page.getByRole('button', { name: 'Arrange', exact: true }).click();
    expect((await position('work'))[1]).toBe(144);
    await card.getByRole('button', { name: 'Move Location', exact: true }).press('ArrowDown');
    await expect.poll(async () => (await position('location'))[1]).toBe(145);
    await saveEditorChanges(page);

    await page.goto('/');
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const publicCard = page.locator('.profile-card');
      await expect.poll(async () => (await publicCard.locator('[data-profile-layout-item="work"]').getAttribute('data-profile-layout-position'))!.split(',').map(Number)[1]).toBe(width === 1440 ? 169 : 144);
      await expect.poll(() => publicCard.evaluate(card => {
        const rects = [...card.querySelectorAll('[data-profile-layout-item], [data-profile-layout-fixed]')].map(item => item.getBoundingClientRect());
        return rects.every((a, i) => rects.every((b, j) => i === j || a.right <= b.left + .1 || a.left >= b.right - .1 || a.bottom <= b.top + .1 || a.top >= b.bottom - .1));
      })).toBe(true);
      expect(await publicCard.evaluate(card => card.scrollWidth <= card.clientWidth + 1 && card.querySelector('.profile-card__fixed-bio')!.getBoundingClientRect().bottom <= card.getBoundingClientRect().bottom)).toBe(true);
      expect(await publicCard.locator('[data-profile-layout-item]').evaluateAll(items => items.every(item => item.scrollWidth <= item.clientWidth + 1))).toBe(true);
      expect(await page.getByRole('heading', { name: 'Following card', exact: true }).evaluate(next => next.closest('.glass-card')!.getBoundingClientRect().top >= document.querySelector('.profile-card')!.getBoundingClientRect().bottom)).toBe(true);
      if (width === 1440) {
        expect(await publicCard.evaluate(card => {
          const element = card as HTMLElement;
          element.style.minHeight = '800px';
          const style = getComputedStyle(element), bio = element.querySelector('.profile-card__fixed-bio')!.getBoundingClientRect();
          const error = Math.abs(element.getBoundingClientRect().bottom - bio.bottom - Number.parseFloat(style.paddingBottom) - Number.parseFloat(style.borderBottomWidth));
          element.style.minHeight = '';
          return error;
        })).toBeLessThanOrEqual(.1);
      }
    }
  } finally { await restore(); }
});

test('profile arrangement closes visual gaps without pushing the name and keeps controls available after selection', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 980 });
  await openAuthenticatedAdmin(page);
  const restore = await preservePageData(page);
  try {
    const { token } = await (await page.request.post('/api/auth/login', { data: { password: E2E_ADMIN_PASSWORD } })).json();
    const headers = { Authorization: `Bearer ${token}` };
    const profile = await (await page.request.get('/api/profile', { headers })).json();
    const layout = { positions: {
      avatar: { x: 0, y: 0, width: 36, height: 192 }, name: { x: 42, y: 0, width: 58, height: 120 },
      work: { x: 42, y: 160, width: 28, height: 80 }, location: { x: 74, y: 160, width: 26, height: 80 },
      socials: { x: 42, y: 280, width: 58, height: 100 },
    }, height: 380 };
    expect((await page.request.put('/api/profile', { headers, data: { ...profile, name: 'Alex Example', bio: '', avatar: '/brand/orbitpage-mark-192.png', showAvatar: true,
      social_links: { github: 'fictional-profile', linkedin: 'fictional-profile' }, appearance: { profileDetails: { primary: 'Designer', secondary: 'Turin' }, layouts: { desktop: layout, mobile: layout } },
    } })).ok()).toBeTruthy();
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Arrange', exact: true }).click();
    const card = page.locator('.visual-site-editor__canvas .profile-card');
    const item = (id: string) => card.locator(`[data-profile-layout-item="${id}"]`);
    const before = await item('name').getAttribute('data-profile-layout-position');
    await item('name').click({ position: { x: 50, y: 15 } });
    await page.mouse.move(10, 10);
    await expect(item('name')).toHaveAttribute('data-profile-layout-position', before!);
    const alignName = card.getByRole('button', { name: 'Align left Name', exact: true });
    await expect(alignName).toBeVisible();
    const alignmentBounds = (await alignName.boundingBox())!;
    expect(alignmentBounds.width).toBeGreaterThanOrEqual(27);
    expect(alignmentBounds.height).toBeGreaterThanOrEqual(27);
    const previewBounds = (await page.locator('.admin-live-preview__scroll').boundingBox())!;
    expect(alignmentBounds.y).toBeGreaterThanOrEqual(previewBounds.y);
    await alignName.click();
    await expect(item('name')).toHaveAttribute('data-profile-layout-align', 'left');
    await page.keyboard.press('Escape');
    await expect(alignName).toHaveCount(0);
    const handleBounds = (await card.getByRole('button', { name: 'Resize Name', exact: true }).boundingBox())!;
    expect(handleBounds.width).toBeGreaterThanOrEqual(27);
    expect(handleBounds.height).toBeGreaterThanOrEqual(27);
    // Keep the name's anchor inside the profile independent of page scrolling or recentering.
    const nameTop = () => card.evaluate(card => {
      const canvas = card.querySelector('.profile-card__layout')!;
      const scale = canvas.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(canvas).width);
      return (card.querySelector('[data-profile-layout-item="name"]')!.getBoundingClientRect().top - canvas.getBoundingClientRect().top) / scale;
    });
    const originalNameTop = await nameTop();
    const moveBeneath = async (id: string, preceding: string) => {
      const bounds = (await item(id).boundingBox())!;
      const bottom = await item(preceding).locator('.profile-card__layout-content > *').evaluate(e => e.getBoundingClientRect().bottom);
      const scale = await card.locator('.profile-card__layout').evaluate(e => e.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(e).width));
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 8 * scale);
      await page.mouse.down();
      await page.mouse.move(bounds.x + bounds.width / 2, bottom + 12 * scale, { steps: 10 });
      await page.mouse.up();
    };
    await moveBeneath('work', 'name');
    await expect.poll(nameTop).toBeCloseTo(originalNameTop, 1);
    const gap = async (id: string, previous: string) => card.evaluate((card, { id, previous }) => {
      const after = card.querySelector(`[data-profile-layout-item="${id}"]`)!.getBoundingClientRect();
      const before = card.querySelector(`[data-profile-layout-item="${previous}"] .profile-card__layout-content > *`)!.getBoundingClientRect();
      const canvas = card.querySelector('.profile-card__layout')!;
      return (after.top - before.bottom) / (canvas.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(canvas).width));
    }, { id, previous });
    await expect.poll(() => gap('work', 'name')).toBeGreaterThanOrEqual(-1);
    expect(await gap('work', 'name')).toBeLessThanOrEqual(10);
    await moveBeneath('socials', 'work');
    expect(await gap('socials', 'work')).toBeGreaterThanOrEqual(-1);
    expect(await gap('socials', 'work')).toBeLessThanOrEqual(10);
    await expect.poll(nameTop).toBeCloseTo(originalNameTop, 1);
    await expect(page.locator('.page-layout-overlap-warning')).toBeHidden();
    await page.screenshot({ path: test.info().outputPath('compact-profile-arrangement.png') });
    await saveEditorChanges(page);
    await page.goto('/');
    const publicCard = page.locator('.profile-card');
    for (const id of ['work', 'socials']) {
      const positions = await publicCard.locator(`[data-profile-layout-item="${id}"]`).getAttribute('data-profile-layout-position');
      expect(positions!.split(',').map(Number)[3]).toBeLessThan(80);
    }
  } finally { await restore(); }
});
