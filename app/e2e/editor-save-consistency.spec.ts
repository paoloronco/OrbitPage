import { expect, test, type Page } from '@playwright/test';
import { contentSaveButton, E2E_ADMIN_PASSWORD, openAdminSection, openAuthenticatedAdmin, openPreviewContentCard, preservePageData, saveEditorChanges } from './helpers';

async function fixture(page: Page, cardType: 'link' | 'text' = 'link') {
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAuthenticatedAdmin(page);
  const restore = await preservePageData(page, ['/api/profile', '/api/links', '/api/theme']);
  const { token } = await (await page.request.post('/api/auth/login', { data: { password: E2E_ADMIN_PASSWORD } })).json();
  const headers = { Authorization: `Bearer ${token}` };
  const profile = await (await page.request.get('/api/profile')).json();
  const layout = { positions: { name: { x: 0, y: 0, width: 100, height: 64 }, work: { x: 0, y: 100, width: 100, height: 40 } }, height: 160 };
  expect((await page.request.put('/api/profile', { headers, data: { ...profile, name: 'Saved baseline', bio: '', avatar: '', showAvatar: false, social_links: {},
    appearance: { profileDetails: { primary: 'Designer', secondary: '' }, layouts: { desktop: layout, mobile: layout } } } })).ok()).toBe(true);
  expect((await page.request.put('/api/links', { headers, data: ['one', 'two'].map(id => ({ id, type: id === 'one' ? cardType : 'link', title: `Card ${id}`, description: '', url: cardType === 'text' && id === 'one' ? '' : 'https://example.com', ...(cardType === 'text' && id === 'one' ? { content: 'Saved text' } : {}), isActive: true })) })).ok()).toBe(true);
  await page.reload();
  return restore;
}

test('one Save keeps profile, both responsive arrangements and edits to multiple cards', async ({ page }) => {
  test.setTimeout(90_000);
  const restore = await fixture(page);
  try {
    await page.locator('#profile-name').fill('All edits retained');
    for (const [device, moves] of [['Desktop', 1], ['Mobile', 2]] as const) {
      await page.getByRole('button', { name: `${device} preview`, exact: true }).click();
      await page.getByRole('button', { name: 'Arrange', exact: true }).click();
      const move = page.locator('.visual-site-editor__canvas').getByRole('button', { name: 'Move Name', exact: true });
      for (let i = 0; i < moves; i++) await move.press('Shift+ArrowDown');
      await page.getByRole('button', { name: 'Done', exact: true }).click();
    }
    for (const id of ['one', 'two']) {
      const preview = page.locator(`.visual-site-editor__canvas [data-public-editor-link-id="${id}"]`);
      await preview.click();
      const { editor } = await openPreviewContentCard(page, preview);
      await editor.getByPlaceholder('Link title', { exact: true }).fill(`Edited ${id}`);
      await editor.locator(`#link-card-alignment-${id}`).click();
      await page.getByRole('option', { name: 'Right', exact: true }).click();
    }
    await saveEditorChanges(page);
    await expect.poll(async () => (await (await page.request.get('/api/profile')).json()).name).toBe('All edits retained');
    const saved = await (await page.request.get('/api/profile')).json();
    expect(saved.appearance.layouts.desktop.positions.name.y).toBe(8);
    expect(saved.appearance.layouts.mobile.positions.name.y).toBe(16);
    expect(await (await page.request.get('/api/links')).json()).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'one', title: 'Edited one', alignment: 'right' }),
      expect.objectContaining({ id: 'two', title: 'Edited two', alignment: 'right' }),
    ]));
    await expect(contentSaveButton(page)).toBeHidden();
    await openAdminSection(page, 'Theme');
    await openAdminSection(page, 'Page');
    await expect(page.locator('#profile-name')).toHaveValue('All edits retained');
    await expect(contentSaveButton(page)).toBeHidden();
    await page.locator('.admin-profile-saved-notice').getByRole('button', { name: 'Revert', exact: true }).click();
    await expect.poll(async () => (await (await page.request.get('/api/profile')).json()).name).toBe('Saved baseline');
    expect(await (await page.request.get('/api/links')).json()).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'one', title: 'Card one' }), expect.objectContaining({ id: 'two', title: 'Card two' }),
    ]));
    await page.reload();
    await expect(page.locator('.visual-site-editor__canvas').getByText('Saved baseline', { exact: true })).toBeVisible();
  } finally { await restore(); }
});

test('a failed card save keeps remaining drafts and retry does not overwrite the saved profile', async ({ page }) => {
  const restore = await fixture(page);
  try {
    await page.locator('#profile-name').fill('Profile saved first');
    const preview = page.locator('.visual-site-editor__canvas [data-public-editor-link-id="one"]');
    const { editor } = await openPreviewContentCard(page, preview);
    await editor.getByPlaceholder('Link title', { exact: true }).fill('Card awaiting retry');
    let fail = true;
    await page.route('**/api/links', route => route.request().method() === 'PUT' && fail
      ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Temporary save failure' }) }) : route.continue());
    await contentSaveButton(page).click();
    await expect(page.locator('.admin-profile-save-float').getByRole('alert')).toBeVisible();
    expect((await (await page.request.get('/api/profile')).json()).name).toBe('Profile saved first');
    expect((await (await page.request.get('/api/links')).json())[0].title).toBe('Card one');
    await expect(editor.getByPlaceholder('Link title', { exact: true })).toHaveValue('Card awaiting retry');
    fail = false;
    await saveEditorChanges(page);
    expect((await (await page.request.get('/api/links')).json())[0].title).toBe('Card awaiting retry');
    expect((await (await page.request.get('/api/profile')).json()).name).toBe('Profile saved first');
  } finally { await page.unroute('**/api/links'); await restore(); }
});

test('theme drafts survive navigation and Save also includes Site editor changes', async ({ page }) => {
  const restore = await fixture(page);
  try {
    await page.locator('#profile-name').fill('Profile and theme together');
    await openAdminSection(page, 'Theme');
    const preset = page.locator('.admin-theme-preset-card').filter({ has: page.getByRole('button', { name: 'Use this theme', exact: true }) }).first();
    await preset.getByRole('button', { name: 'Use this theme', exact: true }).click();
    await openAdminSection(page, 'Page');
    await expect(page.locator('#profile-name')).toHaveValue('Profile and theme together');
    await openAdminSection(page, 'Theme');
    await expect(page.locator('[data-theme-comparison]')).toBeVisible();
    await saveEditorChanges(page);
    expect((await (await page.request.get('/api/profile')).json()).name).toBe('Profile and theme together');
    await openAdminSection(page, 'Page');
    await expect(page.locator('#profile-name')).toHaveValue('Profile and theme together');
    await expect(contentSaveButton(page)).toBeHidden();
    await page.reload();
    await expect(page.locator('#profile-name')).toHaveValue('Profile and theme together');
  } finally { await restore(); }
});

test('a late save response preserves edits made while saving', async ({ page }) => {
  test.setTimeout(90_000);
  const restore = await fixture(page);
  let release = () => {};
  try {
    let started = () => {};
    const received = new Promise<void>(resolve => { started = resolve; });
    const held = new Promise<void>(resolve => { release = resolve; });
    let delayed = false;
    await page.route('**/api/profile', async route => {
      if (route.request().method() === 'PUT' && !delayed) { delayed = true; started(); await held; }
      await route.continue();
    });
    await page.locator('#profile-name').fill('First saved name');
    await contentSaveButton(page).click();
    await received;
    await page.locator('#profile-bio').fill('Written while saving');
    release();
    await expect(page.locator('.admin-profile-saved-notice')).toBeVisible();
    await expect(page.locator('#profile-bio')).toHaveValue('Written while saving');
    await saveEditorChanges(page);
    await expect.poll(async () => (await (await page.request.get('/api/profile')).json()).bio).toBe('Written while saving');
  } finally { release(); await page.unroute('**/api/profile'); await restore(); }
});

test('Fine tuning reports a profile save failure and retains both drafts for retry', async ({ page }) => {
  const restore = await fixture(page);
  try {
    await page.locator('#profile-name').fill('Profile awaiting retry');
    await openAdminSection(page, 'Theme');
    await page.getByRole('tab', { name: 'Fine tuning', exact: true }).click();
    await page.locator('.theme-fine-targets').getByRole('button', { name: /^Page layout/ }).click();
    const dialog = page.locator('.theme-fine-dialog');
    await dialog.getByRole('slider', { name: 'Card spacing', exact: true }).press('ArrowRight');
    const expectedSpacing = Number(await dialog.getByRole('slider', { name: 'Card spacing', exact: true }).getAttribute('aria-valuenow'));
    let fail = true;
    await page.route('**/api/profile', route => route.request().method() === 'PUT' && fail
      ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Temporary save failure' }) }) : route.continue());
    await dialog.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Changes could not be saved');
    expect((await (await page.request.get('/api/profile')).json()).name).toBe('Saved baseline');
    fail = false;
    await dialog.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect((await (await page.request.get('/api/profile')).json()).name).toBe('Profile awaiting retry');
    expect((await (await page.request.get('/api/theme')).json()).cardSpacing).toBe(expectedSpacing);
    await openAdminSection(page, 'Page');
    await expect(contentSaveButton(page)).toBeHidden();
  } finally { await page.unroute('**/api/profile'); await restore(); }
});

test('screen navigation preserves drafts and returning after Save shows the same page', async ({ page }) => {
  test.setTimeout(90_000);
  const restore = await fixture(page);
  try {
    await page.locator('#profile-name').fill('Draft across screens');
    for (const [device, moves] of [['Desktop', 1], ['Mobile', 2]] as const) {
      await page.getByRole('button', { name: `${device} preview`, exact: true }).click();
      await page.getByRole('button', { name: 'Arrange', exact: true }).click();
      for (let i = 0; i < moves; i++) await page.locator('.visual-site-editor__canvas').getByRole('button', { name: 'Move Name', exact: true }).press('Shift+ArrowDown');
      await page.getByRole('button', { name: 'Done', exact: true }).click();
    }
    await openAdminSection(page, 'Theme');
    await openAdminSection(page, 'Page');
    await expect(page.locator('#profile-name')).toHaveValue('Draft across screens');
    await saveEditorChanges(page);
    await expect(contentSaveButton(page)).toBeHidden();
    const positions: Record<string, string | null> = {};
    for (const device of ['Desktop', 'Mobile']) {
      await page.getByRole('button', { name: `${device} preview`, exact: true }).click();
      positions[device] = await page.locator('.visual-site-editor__canvas [data-profile-layout-item="name"]').getAttribute('data-profile-layout-position');
    }
    await openAdminSection(page, 'Theme');
    await openAdminSection(page, 'Page');
    await expect(page.locator('#profile-name')).toHaveValue('Draft across screens');
    await expect(page.locator('.visual-site-editor__canvas').getByText('Draft across screens', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.locator('#profile-name')).toHaveValue('Draft across screens');
    await expect(contentSaveButton(page)).toBeHidden();
    for (const device of ['Desktop', 'Mobile']) {
      await page.getByRole('button', { name: `${device} preview`, exact: true }).click();
      await expect(page.locator('.visual-site-editor__canvas [data-profile-layout-item="name"]')).toHaveAttribute('data-profile-layout-position', positions[device]!);
    }
  } finally { await restore(); }
});

for (const cardType of ['link', 'text'] as const) test(`a later ${cardType} card draft retains styles saved from another screen`, async ({ page }) => {
  test.setTimeout(90_000);
  const restore = await fixture(page, cardType);
  let release = () => {};
  try {
    await openAdminSection(page, 'Theme');
    await page.getByRole('tab', { name: 'Fine tuning', exact: true }).click();
    await page.locator('.theme-fine-page-preview [data-public-editor-link-id="one"]').click();
    const dialog = page.locator('.theme-fine-dialog');
    await dialog.getByRole('button', { name: /^Card background: #/ }).click();
    await page.getByRole('textbox', { name: 'Card background HEX value', exact: true }).fill('#123456');
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Done', exact: true }).click();
    await openAdminSection(page, 'Page');
    let started = () => {};
    const received = new Promise<void>(resolve => { started = resolve; });
    const held = new Promise<void>(resolve => { release = resolve; });
    let delayed = false;
    await page.route('**/api/links', async route => {
      if (route.request().method() === 'PUT' && !delayed) { delayed = true; started(); await held; }
      await route.continue();
    });
    await contentSaveButton(page).click();
    await received;
    const preview = page.locator('.visual-site-editor__canvas [data-public-editor-link-id="one"]');
    const { editor } = await openPreviewContentCard(page, preview);
    if (cardType === 'text') await editor.getByLabel('Information text').fill('Typed during style save');
    else await editor.getByPlaceholder('Link title', { exact: true }).fill('Typed during style save');
    release();
    await expect(page.locator('.admin-profile-saved-notice')).toBeVisible();
    await saveEditorChanges(page);
    expect((await (await page.request.get('/api/links')).json())[0]).toMatchObject({ [cardType === 'text' ? 'content' : 'title']: 'Typed during style save', backgroundColor: '#123456' });
  } finally { release(); await page.unroute('**/api/links'); await restore(); }
});
