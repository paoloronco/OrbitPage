import { expect, test } from "@playwright/test";

import { E2E_ADMIN_PASSWORD, openAuthenticatedAdmin, preservePageData, saveEditorChanges } from "./helpers";

test("persists the profile image size and renders it exactly on the public page", async ({ browserName, page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openAuthenticatedAdmin(page);

  const pageSection = page.getByRole("button", { name: "Page", exact: true });
  await expect(pageSection).toBeVisible();
  await pageSection.click();

  const pageName = page.getByLabel("Page name");
  await pageName.fill(`Avatar size ${browserName}`);

  const showAvatar = page.getByRole("switch", { name: "Show profile image" });
  if (!(await showAvatar.isChecked())) await showAvatar.click();
  await expect(showAvatar).toBeChecked();

  const border = page.getByRole('switch', { name: 'Image border', exact: true });
  const borderColor = page.getByRole('button', { name: /^Profile image border:/ });
  if (!(await border.isChecked())) await border.click();
  await expect(borderColor).toBeVisible();
  await border.click();
  await expect(borderColor).toHaveCount(0);
  await border.click();
  await expect(borderColor).toBeVisible();
  await border.click();

  const avatarSize = page.getByRole("slider", { name: "Profile image size" });
  await expect(avatarSize).toBeVisible();
  for (let step = 0; step < 20; step += 1) await avatarSize.press("ArrowRight");
  await expect(avatarSize).toHaveAttribute("aria-valuenow", "192");

  const save = page.getByRole("button", { name: "Save", exact: true });
  await expect(save).toBeEnabled();
  await saveEditorChanges(page);
  await expect(save).toBeHidden();

  await page.goto("/", { waitUntil: "load" });
  const publicAvatar = page.locator(".public-page-root--standalone .profile-card__avatar");
  await expect(publicAvatar).toBeVisible();
  await expect(publicAvatar).toHaveCSS("width", "192px");
  await expect(publicAvatar).toHaveCSS("height", "192px");

  await page.goto("/admin", { waitUntil: "load" });
  await expect(page.locator(".admin-dashboard-shell")).toBeVisible();
  await expect(page.getByRole("slider", { name: "Profile image size" })).toHaveAttribute("aria-valuenow", "192");
  await expect(border).not.toBeChecked();
  await expect(borderColor).toHaveCount(0);
});

test('Size updates the arranged image box after Reset and templates, including small images on wide canvases', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await openAuthenticatedAdmin(page);
  const restore = await preservePageData(page);
  try {
    const { token } = await (await page.request.post('/api/auth/login', { data: { password: E2E_ADMIN_PASSWORD } })).json();
    const headers = { Authorization: `Bearer ${token}` };
    const profile = await (await page.request.get('/api/profile', { headers })).json();
    expect((await page.request.put('/api/profile', { headers, data: { ...profile,
      name: 'Alessandra Maria Vittoria Bianchi Rossi', bio: 'A fictional profile for layout verification.',
      avatar: '/brand/orbitpage-mark-192.png', showAvatar: true,
      appearance: { avatarSize: 112, profileDetails: { primary: 'Designer', secondary: 'Turin' },
        cardLayouts: { desktop: { positions: { 'orbitpage-profile': { x: 0, y: 0, width: 100, height: 400 } }, height: 400 } },
      },
    } })).ok()).toBe(true);
    expect((await page.request.put('/api/links', { headers, data: [] })).ok()).toBe(true);
    await page.reload();
    const arrange = page.getByRole('button', { name: 'Arrange', exact: true });
    const slider = page.getByRole('slider', { name: 'Profile image size', exact: true });
    const image = page.locator('.visual-site-editor__canvas .profile-card__avatar');
    const bounds = page.locator('.visual-site-editor__canvas [data-profile-layout-item="avatar"]');
    for (const action of ['Reset profile arrangement', 'Compact']) {
      await arrange.click();
      const templateSave = action === 'Compact'
        ? page.waitForResponse(response => response.url().endsWith('/api/profile') && response.request().method() === 'PUT')
        : null;
      await page.getByRole('button', { name: action, exact: true }).click();
      if (templateSave) {
        expect((await templateSave).ok()).toBe(true);
        await expect(page.locator('.profile-layout-templates')).toHaveAttribute('aria-busy', 'false');
      }
      for (const size of [56, 192]) {
        if (await arrange.isVisible()) await arrange.click();
        await slider.press(size === 56 ? 'Home' : 'End');
        await expect(slider).toHaveAttribute('aria-valuenow', String(size));
        await expect.poll(() => image.evaluate(node => Number.parseFloat(getComputedStyle(node).height))).toBeCloseTo(size, 0);
        expect(Number((await bounds.getAttribute('data-profile-layout-position'))!.split(',')[3])).toBe(size);
        await saveEditorChanges(page);
        await page.reload();
        await expect(slider).toHaveAttribute('aria-valuenow', String(size));
        await expect.poll(() => image.evaluate(node => Number.parseFloat(getComputedStyle(node).height))).toBeCloseTo(size, 0);
      }
    }
    for (let index = 0; index < 8; index += 1) await slider.press('ArrowLeft');
    await expect(slider).toHaveAttribute('aria-valuenow', '160');
    await expect.poll(() => image.evaluate(node => Number.parseFloat(getComputedStyle(node).height))).toBeCloseTo(160, 0);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Mobile preview', exact: true }).click();
    await slider.press('End');
    await saveEditorChanges(page);
    await page.reload();
    await expect(slider).toHaveAttribute('aria-valuenow', '192');
    await expect.poll(() => image.evaluate(node => Number.parseFloat(getComputedStyle(node).height))).toBeCloseTo(192, 0);
    const samples = await image.evaluate(async node => {
      const measurements: number[][] = [];
      const start = performance.now();
      while (performance.now() - start < 2000) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        // Compare logical CSS pixels for both elements: the preview frame's
        // entrance scale can still animate independently of layout stability.
        measurements.push([Number.parseFloat(getComputedStyle(node).height), Number.parseFloat(getComputedStyle(node.closest('.profile-card')!).width)]);
      }
      return measurements;
    });
    for (const index of [0, 1]) expect(Math.max(...samples.map(row => row[index])) - Math.min(...samples.map(row => row[index]))).toBeLessThan(.05);
  } finally { await restore(); }
});
