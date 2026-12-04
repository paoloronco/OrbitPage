import { expect, test } from '@playwright/test';
import { contentSaveButton, E2E_ADMIN_PASSWORD, openAdminSection, openAuthenticatedAdmin, openPreviewContentCard, preservePageData, saveEditorChanges } from './helpers';

test('icons use a shared size and fit transparent artwork without stretching', async ({ page }) => {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 200; canvas.height = 100;
    canvas.getContext('2d')!.fillRect(50, 25, 100, 50);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.route('**/uploads/padded-icon.png', route => route.fulfill({ contentType: 'image/png', body: Buffer.from(png, 'base64') }));
  await page.addInitScript(() => {
    (window as unknown as { __ORBITPAGE_STATIC_SNAPSHOT__: unknown }).__ORBITPAGE_STATIC_SNAPSHOT__ = {
      page: { profile: { name: '', bio: '', avatar: '', showAvatar: false }, links: [
        { id: 'preset', type: 'link', title: 'Preset', icon: '/block-icons/star.svg', iconType: 'svg', url: 'example.com', hideUrl: true },
        { id: 'custom', type: 'link', title: 'Custom', icon: '/uploads/padded-icon.png', iconType: 'image', url: 'www.example.com', hideUrl: true },
        { id: 'emoji', type: 'text', title: 'Emoji', content: 'Body', icon: '⭐', iconType: 'emoji' },
        { id: 'large', type: 'link', title: 'Large', icon: '/block-icons/star.svg', iconType: 'svg', iconSize: 64, url: 'example.com', hideUrl: true },
      ], theme: {}, branding: { showOrbitPageBadge: false } }, consentConfig: { enabled: false, mode: 'disabled' },
    };
  });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const icons = page.locator('[data-block-icon]');
    await expect(icons).toHaveCount(4);
    for (let i = 0; i < 3; i++) { await expect(icons.nth(i)).toHaveCSS('width', '32px'); await expect(icons.nth(i)).toHaveCSS('height', '32px'); }
    await expect(icons.nth(3)).toHaveCSS('width', '64px');
    const custom = icons.nth(1).locator('img');
    await expect.poll(() => custom.evaluate(image => image.style.width)).toBe('200%');
    expect(await custom.evaluate(image => image.getBoundingClientRect().width / image.getBoundingClientRect().height)).toBeCloseTo(2);
    await expect(page.getByRole('link', { name: 'Open Custom', exact: true })).toHaveAttribute('href', 'https://www.example.com/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('icon size, bare URLs, compact cards and touching profile elements survive saving', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAuthenticatedAdmin(page);
  const restore = await preservePageData(page);
  try {
    const { token } = await (await page.request.post('/api/auth/login', { data: { password: E2E_ADMIN_PASSWORD } })).json();
    const headers = { Authorization: `Bearer ${token}` };
    const profile = await (await page.request.get('/api/profile')).json();
    const layout = { positions: { name: { x: 0, y: 0, width: 100, height: 24 }, work: { x: 0, y: 25, width: 100, height: 24 } }, height: 160 };
    expect((await page.request.put('/api/profile', { headers, data: { ...profile, name: 'Alex', bio: '', avatar: '', showAvatar: false, social_links: {},
      appearance: { profileDetails: { primary: 'Designer', secondary: '' }, layouts: { desktop: layout, mobile: layout } } } })).ok()).toBe(true);
    expect((await page.request.put('/api/links', { headers, data: [{ id: 'compact', type: 'link', title: 'Compact card', description: '', url: 'https://example.com', hideUrl: true, icon: '/block-icons/star.svg', iconType: 'svg', isActive: true }] })).ok()).toBe(true);
    await page.reload();
    await openAdminSection(page, 'Content');
    const preview = page.locator('.visual-site-editor__canvas [data-public-editor-link-id="compact"]');
    let { editor } = await openPreviewContentCard(page, preview);
    await editor.getByLabel('Icon size (px)', { exact: true }).fill('48');
    await editor.getByLabel('Destination URL', { exact: true }).fill('example.com/portfolio');
    await contentSaveButton(page).click();
    await expect.poll(async () => (await (await page.request.get('/api/links')).json())[0]).toMatchObject({ iconSize: 48, url: 'https://example.com/portfolio' });
    await page.reload();
    await page.getByRole('button', { name: 'Arrange', exact: true }).click();
    await expect(preview.locator('[data-block-icon]')).toHaveCSS('width', '48px');
    const resize = preview.getByRole('button', { name: /^Resize card/ });
    for (let i = 0; i < 6; i++) await resize.press('Shift+ArrowUp');
    await expect.poll(async () => Number((await preview.getAttribute('data-card-layout-position'))!.split(',')[3])).toBeLessThan(90);
    const profileCard = page.locator('.visual-site-editor__canvas .profile-card');
    const work = profileCard.locator('[data-profile-layout-item="work"]');
    // Fit the name to its content, then place Work directly beneath it.
    for (let i = 0; i < 8; i++) await profileCard.getByRole('button', { name: 'Resize Name', exact: true }).press('ArrowUp');
    const nameBottom = await profileCard.locator('[data-profile-layout-item="name"]').getAttribute('data-profile-layout-position');
    const bottom = Number(nameBottom!.split(',')[1]) + Number(nameBottom!.split(',')[3]);
    let y = Number((await work.getAttribute('data-profile-layout-position'))!.split(',')[1]);
    while (y !== bottom && Math.abs(y - bottom) < 100) {
      await profileCard.getByRole('button', { name: 'Move Work', exact: true }).press(y > bottom ? 'ArrowUp' : 'ArrowDown');
      const next = Number((await work.getAttribute('data-profile-layout-position'))!.split(',')[1]);
      if (next === y) break;
      y = next;
    }
    expect(y).toBe(bottom);
    await saveEditorChanges(page);
    await page.reload();
    await openAdminSection(page, 'Content');
    ({ editor } = await openPreviewContentCard(page, preview));
    await editor.locator('textarea').first().fill('A useful description with enough detail to wrap onto multiple lines. '.repeat(8));
    await contentSaveButton(page).click();
    await expect.poll(() => preview.locator('.glass-card').evaluate(card => card.getBoundingClientRect().height)).toBeGreaterThan(100);
    await page.goto('/');
    await expect(page.locator('[data-block-icon]')).toHaveCSS('width', '48px');
    await expect(page.getByRole('link', { name: 'Open Compact card', exact: true })).toHaveAttribute('href', 'https://example.com/portfolio');
    await expect(page.getByText('A useful description', { exact: false })).toBeVisible();
    expect(Number((await page.locator('[data-profile-layout-item="work"]').getAttribute('data-profile-layout-position'))!.split(',')[1])).toBe(bottom);
  } finally { await restore(); }
});
