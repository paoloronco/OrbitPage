import { expect, test } from '@playwright/test';
import { openAdminSection, openAuthenticatedAdmin } from './helpers';


const primaryNavigation = [
  'Site editor',
  'AI Assistant',
  'Theme',
  'Publish',
  'Backup',
  'Analytics',
  'Privacy',
];

test('keeps public URLs at the root and dashboard language in the URL with a responsive edition overview', async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 960 });
  await openAuthenticatedAdmin(page);
  await openAdminSection(page, 'Edition');
  const plan = page.getByTestId('open-source-plan');
  await expect(plan.getByRole('heading', { name: 'OrbitPage Open Source', exact: true })).toBeVisible();
  await expect(plan.locator('.oss-plan-feature')).toHaveCount(4);
  await expect(plan.locator('.instance-overview-panel')).toHaveCount(4);
  await expect(plan.locator('.account-instance-card')).toHaveCSS('border-width', '0px');
  await expect(plan.locator('.instance-overview-panel .account-section-heading h3').first()).toHaveCSS('color', 'rgb(36, 86, 211)');
  await expect(plan.getByRole('heading', { name: 'Instance details', exact: true })).toBeVisible();
  await expect(plan.getByRole('heading', { name: 'System check', exact: true })).toBeVisible();
  await expect(plan.getByRole('heading', { name: 'Environment', exact: true })).toBeVisible();
  await expect(plan.getByRole('heading', { name: 'Updates', exact: true })).toBeVisible();
  await expect(plan.getByRole('button', { name: 'Environment variables…' })).toBeEnabled();
  await expect(plan.getByText('Current edition', { exact: true })).toHaveCount(0);
  await expect(plan.getByText('No subscription or paid feature tiers.', { exact: false })).toHaveCount(0);
  await expect(plan.getByText('Free · MIT license', { exact: true })).toHaveCount(0);
  const sourceCode = plan.getByRole('link', { name: 'Source code' });
  const deploymentGuide = plan.getByRole('link', { name: 'Deployment guide' });
  await expect(sourceCode).toHaveCSS('border-style', 'solid');
  expect((await sourceCode.boundingBox())!.y).toBe((await deploymentGuide.boundingBox())!.y);
  await expect(plan.locator('.oss-plan-summary')).toHaveCount(1);
  await expect(plan.locator('.oss-plan-feature .oss-plan-item-icon')).toHaveCount(4);
  await expect(plan.locator('.oss-plan-responsibilities .oss-plan-item-icon')).toHaveCount(3);
  const summaryGroups = plan.locator('.oss-plan-summary-group');
  expect((await summaryGroups.nth(0).boundingBox())!.y).toBe((await summaryGroups.nth(1).boundingBox())!.y);
  expect((await plan.locator('.oss-plan-instance').boundingBox())!.width).toBeGreaterThan(560);
  await expect(plan.getByRole('heading', { name: 'OrbitPage SaaS', exact: true })).toBeVisible();
  const summaryBox = (await plan.locator('.oss-plan-summary').boundingBox())!;
  const promoBox = (await plan.locator('.oss-plan-managed-promo').boundingBox())!;
  expect(Math.abs(promoBox.width - summaryBox.width)).toBeLessThan(2);
  expect(promoBox.y).toBeGreaterThan(summaryBox.y + summaryBox.height);
  await page.screenshot({ path: 'output/playwright/oss-edition-desktop.png', fullPage: true });
  await expect(plan.getByRole('link', { name: 'Open account settings' })).toHaveAttribute('href', '/en-US/dashboard/account/general');
  await page.getByLabel('Language', { exact: true }).selectOption('it');
  await expect(page).toHaveURL(/\/it-IT\/dashboard\/plan$/);
  await expect(plan.getByRole('link', { name: 'Apri le impostazioni account' })).toHaveAttribute('href', '/it-IT/dashboard/account/general');
  await expect(plan.getByRole('link', { name: 'Scopri OrbitPage SaaS' })).toHaveAttribute('href', 'https://orbitpage.com/it-IT/pricing');
  await page.reload();
  await expect(plan.getByRole('heading', { name: 'Cosa gestisci tu', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pagina pubblica', exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#admin-dashboard-primary-navigation')).toBeHidden();
  await expect(plan).toHaveCSS('gap', '12px');
  await expect(plan.locator('.oss-plan-feature-list')).toHaveCSS('grid-template-columns', /^\d+(\.\d+)?px$/);
  expect(await plan.locator('.oss-plan-summary').evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'output/playwright/oss-edition-mobile.png', fullPage: true });
  const publicUrl = await page.request.get('/api/public-url?locale=it');
  expect((await publicUrl.json()).publicUrl).toMatch(/^http:\/\/localhost:\d+\/$/);
  const alias = await page.request.get('/it-IT?source=bookmark', { maxRedirects: 0 });
  expect(alias.status()).toBe(302);
  expect(alias.headers().location).toBe('/?source=bookmark');
  await page.goto('/');
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

const secondaryNavigation = ['Newsletter', 'Team', 'Account', 'Edition'];

const navigationIcons = {
  'Site editor': 'person-outline',
  'AI Assistant': 'smart-toy-outlined',
  Theme: 'palette-outlined',
  Publish: 'share-outlined',
  Backup: 'storage-outlined',
  Analytics: 'bar-chart-outlined',
  Privacy: 'cookie-outlined',
  Newsletter: 'mail-outline',
  Team: 'group-outlined',
  Account: 'account-circle-outlined',
  Edition: 'credit-card-outlined',
} as const;

test('opens dashboard subsections directly and keeps tabs, history and menu drafts in sync', async ({ page }) => {
  test.setTimeout(90_000);
  await openAuthenticatedAdmin(page);
  for (const [path, selector] of [
    ['editor/menu/settings', '.menu-preview-workspace'],
    ['editor/menu/content', '.menu-preview-canvas'],
    ['editor/menu/design', '.menu-personalize'],
    ['theme/page', '.theme-style-grid'],
    ['theme/card', '.admin-theme-card-preset'],
    ['publish/QR', '#publish-tool-qr'],
    ['publish/Sitemap', '#publish-tool-sitemap'],
    ['publish/TXT', '#publish-tool-txt'],
    ['newsletter/overview', '.newsletter-workspace'],
    ['newsletter/campaigns', '.newsletter-workspace'],
    ['newsletter/subscribers', '.newsletter-workspace'],
    ['newsletter/settings', '.newsletter-workspace'],
    ['account/general', '.oss-account-details-card'],
    ['plan', '.account-instance-card'],
    ['account/security', '.oss-account-mfa-card'],
    ...['settings', 'legal', 'payments', 'design', 'products', 'orders', 'customers'].map(view => [`editor/shop/${view}`, '.visual-site-editor__inspector']),
  ]) {
    await page.goto(`/en-US/dashboard/${path}`);
    const shell = await page.request.get(`/en-US/dashboard/${path}`);
    expect(shell.status()).toBe(200);
    expect(shell.headers()['cache-control']).toContain('no-store');
    await expect(page).toHaveURL(new RegExp(`/en-US/dashboard/${path}$`));
    await expect(page.locator(selector).first()).toBeVisible();
    if (path.startsWith('newsletter/')) {
      const view = path.split('/')[1];
      await expect(page.locator('.newsletter-tabs button.active')).toHaveText(view[0].toUpperCase() + view.slice(1));
    }
  }
  await page.goto('/en-US/dashboard/editor/menu');
  await page.getByRole('button', { name: 'Edit menu title', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/menu\/content$/);
  await page.locator('#menu-name').fill('Unsaved route draft');
  await page.getByRole('dialog', { name: 'Menu title and description', exact: true }).getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Personalize', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/menu\/design$/);
  await page.goBack(); await expect(page.locator('.menu-personalize')).toBeHidden();
  await page.goForward(); await expect(page.locator('.menu-personalize')).toBeVisible();
  await page.getByRole('button', { name: 'Edit menu title', exact: true }).click(); await expect(page.locator('#menu-name')).toHaveValue('Unsaved route draft');
  await page.getByRole('dialog', { name: 'Menu title and description', exact: true }).getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.reload(); await expect(page.locator('.menu-personalize')).toBeVisible();
  await page.goto('/it-IT/dashboard/account/security');
  await expect(page.locator('.account-tabs .active')).toHaveText('Sicurezza');
  await page.reload();
  await expect(page).toHaveURL(/\/it-IT\/dashboard\/account\/security$/);
  await page.goto('/en-US/dashboard/account/unknown');
  await expect(page.locator('.admin-dashboard-shell')).toHaveCount(0);
});

test('keeps account cards in SaaS order with optional marketing signup and no instance controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openAuthenticatedAdmin(page);
  await openAdminSection(page, 'Account');
  const account = page.locator('.account-workspace');
  await expect(account.locator('.account-panel')).toHaveCount(2);
  await expect(account.locator('.account-instance-card')).toHaveCount(0);
  await expect(account.getByRole('heading', { level: 2 })).toHaveText(['Account details', 'OrbitPage OSS newsletter', 'Support', 'Your public OrbitPage', 'Delete account']);
  const grid = (await account.locator('.account-general-info').boundingBox())!;
  const details = (await account.locator('.oss-account-details-card').boundingBox())!;
  expect(Math.abs(details.width * 2 + 18 - grid.width)).toBeLessThanOrEqual(1);
  expect(details.x).toBe(grid.x);
  await page.screenshot({ path: 'output/playwright/oss-account-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#admin-dashboard-primary-navigation')).toBeHidden();
  await expect(account.locator('.account-general-info')).toHaveCSS('grid-template-columns', /^\d+(\.\d+)?px$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'output/playwright/oss-account-mobile.png', fullPage: true });
});

test('requests newsletter confirmation without exporting local credentials or making background requests', async ({ page }) => {
  const submissions: Array<{ method: string; body: string; authorization?: string }> = [];
  await openAuthenticatedAdmin(page);
  await page.context().route('https://orbitpage.com/api/marketing/subscribe', async route => {
    const request = route.request();
    submissions.push({ method: request.method(), body: request.postData() || '', authorization: request.headers().authorization });
    await route.fulfill({ status: 202, contentType: 'text/html', body: '<html><head><title>OrbitPage newsletter confirmation</title></head><body>Check your inbox. No subscription is active until confirmation.</body></html>' });
  });
  await openAdminSection(page, 'Account');
  const form = page.locator('.account-marketing-form'), submit = form.getByRole('button', { name: 'Confirm by email' });
  await expect(form.getByRole('checkbox')).not.toBeChecked();await expect(submit).toBeDisabled();
  expect(submissions).toHaveLength(0);
  await form.getByRole('textbox', { name: 'Email', exact: true }).fill('subscriber@example.invalid');
  await form.getByRole('checkbox').check();expect(submissions).toHaveLength(0);
  const [popup] = await Promise.all([page.waitForEvent('popup'), submit.click()]);
  await expect(popup).toHaveTitle('OrbitPage newsletter confirmation');
  expect(submissions).toHaveLength(1);expect(submissions[0].method).toBe('POST');expect(submissions[0].authorization).toBeUndefined();
  expect(Object.fromEntries(new URLSearchParams(submissions[0].body))).toEqual({ email: 'subscriber@example.invalid', consent: 'true', source: 'oss', locale: 'en' });
  await expect(form.getByRole('status')).toContainText('A request alone does not activate');
  await popup.close();await page.reload();await expect(form.getByRole('checkbox')).not.toBeChecked();
});

test('checks OSS updates and explains when the host update service is not enabled', async ({ page }) => {
  let tag = 'v99.0.0';
  let status = 200;
  await page.route('https://api.github.com/repos/paoloronco/OrbitPage/releases/latest', route => route.fulfill({
    status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ tag_name: tag, draft: false, prerelease: false }),
  }));
  await openAuthenticatedAdmin(page);
  await page.getByRole('button', { name: 'Edition', exact: true }).click();
  const instance = page.locator('.account-instance-card');
  const currentVersion = await instance.locator('.account-detail-row').filter({ hasText: 'Current version' }).locator('dd').innerText();
  expect(currentVersion).toMatch(/^v\d+\.\d+\.\d+$/);
  const shell = await page.request.get('/en-US/dashboard/account');
  const shellHtml = await shell.text();
  for (const extension of ['js', 'css']) {
    const asset = shellHtml.match(new RegExp(`/assets/orbitpage-[\\w-]+\\.${extension}`))?.[0];
    expect(asset).toBeTruthy();
    expect((await page.request.get(asset!)).ok()).toBe(true);
  }
  await expect(page.getByRole('heading', { name: "We couldn't open this page." })).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const initialHeight = (await instance.boundingBox())!.height;
  const check = instance.getByRole('button', { name: 'Check for updates', exact: true });
  const install = instance.getByRole('button', { name: 'Install update…', exact: true });
  await expect(install).toBeDisabled();
  await check.click();
  await expect(instance.getByRole('status')).toContainText('Update available: v99.0.0');
  await expect(instance.getByRole('link', { name: 'Release notes' })).toHaveAttribute('href', 'https://github.com/paoloronco/OrbitPage/releases/tag/v99.0.0');
  expect(Math.abs((await instance.boundingBox())!.height - initialHeight)).toBeLessThanOrEqual(1);
  await install.click();
  const dialog = page.getByRole('dialog', { name: 'Install OrbitPage update' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading')).toHaveCSS('color', 'rgb(17, 27, 45)');
  await expect(dialog).toContainText('Update with Docker Run or Compose');
  await expect(dialog.getByRole('status')).toContainText('Web updates are not enabled');
  await expect(dialog.getByRole('link', { name: 'Update guide' })).toHaveAttribute('href', /#web-updates$/);
  await page.keyboard.press('Escape');
  tag = currentVersion;
  await check.click();
  await expect(instance.getByRole('status')).toHaveText('You’re up to date.');
  await expect(install).toBeDisabled();
  status = 503;
  await check.click();
  await expect(instance.getByRole('status')).toHaveText('Could not check for updates. Try again.');
  await expect(install).toBeDisabled();
});

test('reconnects after an update restart and transient 401, then reloads once with the session intact', async ({ page }) => {
  let job: Record<string, unknown> | null = null;
  let disconnected = false;
  let unauthorized = false;
  let dashboardLoads = 0;
  page.on('load', () => dashboardLoads++);
  let rejectInstall = false;
  let latestTag = 'v99.0.0';
  await page.route('**/api/account/updates*', route => {
    if (rejectInstall && route.request().method() === 'POST') return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Host updater unavailable.' }) });
    if (disconnected) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Restarting' }) });
    if (unauthorized) return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Restarting proxy' }) });
    if (job) expect(route.request().headers().authorization).toMatch(/^Bearer .+/);
    if (route.request().method() === 'POST') {
      expect(route.request().postDataJSON()).toEqual({ version: '99.0.0', currentPassword: 'Current123!' });
      job = { id: 'isolated-update', state: 'queued', version: '99.0.0', startedAt: Date.now() / 1000, updatedAt: Date.now() / 1000, logs: '', error: null };
    }
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ enabled: true, job }) });
  });
  await page.route('https://api.github.com/repos/paoloronco/OrbitPage/releases/latest', route => route.fulfill({
    contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ tag_name: latestTag, draft: false, prerelease: false }),
  }));
  await openAuthenticatedAdmin(page);
  await page.getByRole('button', { name: 'Edition', exact: true }).click();
  await page.getByRole('button', { name: 'Check for updates', exact: true }).click();
  await page.getByRole('button', { name: 'Install update…', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Install OrbitPage update' });
  await expect(dialog.getByRole('status')).toContainText('Ready to install');
  await page.evaluate(() => document.fonts.ready);
  await dialog.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
  const updatePassword = dialog.getByLabel('Admin dashboard password', { exact: true });
  const beforeFocus = await Promise.all([dialog.boundingBox(), updatePassword.boundingBox()]);
  await updatePassword.click();
  expect(await Promise.all([dialog.boundingBox(), updatePassword.boundingBox()])).toEqual(beforeFocus);
  expect(await updatePassword.evaluate(element => {
    const style = getComputedStyle(element);
    return Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth) <= 0 && style.boxShadow === 'none';
  })).toBe(true);
  await page.screenshot({ path: 'output/playwright/oss-update-password.png' });
  await dialog.getByLabel('Admin dashboard password', { exact: true }).fill('Current123!');
  await dialog.getByRole('button', { name: 'Install update', exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('Checking the release');
  await expect(dialog.getByRole('status')).toHaveClass('sr-only');
  await expect(dialog.locator('.account-update-status, progress')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeHidden();
  job = { ...job, state: 'running', logs: '[update] Downloading image\n[update] Backing up persistent data\nBackup created\n' + 'Downloading image layer\n'.repeat(30) + '[update] Checking application health' };
  await expect(dialog.getByLabel('Update logs', { exact: true })).toContainText('Backup created', { timeout: 10000 });
  await expect(dialog.locator('.account-update-status, progress')).toHaveCount(0);
  await expect.poll(() => dialog.getByLabel('Update logs', { exact: true }).evaluate(element =>
    element.scrollHeight > element.clientHeight && element.scrollHeight - element.clientHeight - element.scrollTop <= 1)).toBe(true);
  await page.screenshot({ path: 'output/playwright/oss-update-running.png' });
  disconnected = true;
  await expect(dialog.getByRole('alert')).toContainText('Waiting for the server', { timeout: 10000 });
  await expect(dialog).toBeVisible();
  await page.clock.setSystemTime(new Date(Date.now() + 91_000));
  await dialog.getByRole('button', { name: 'Check status', exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('Connection lost — update status unknown');
  await expect(dialog.locator('progress')).toHaveCount(0);
  disconnected = false;
  unauthorized = true;
  await dialog.getByRole('button', { name: 'Check status', exact: true }).click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('orbitpage-auth-token'))).toBeTruthy();
  unauthorized = false;
  const loadsBeforeCompletion = dashboardLoads;
  job = { ...job, state: 'completed', logs: 'Health check passed\nUpdate completed. OrbitPage v99.0.0 is running.' };
  // Reconnection must complete through the recurring poll, without a manual refresh.
  await expect(dialog.getByRole('status')).toContainText('Update complete — reopening your dashboard', { timeout: 10000 });
  await page.screenshot({ path: 'output/playwright/oss-update-completed.png' });
  await expect.poll(() => dashboardLoads).toBe(loadsBeforeCompletion + 1);
  await expect(page.locator('.admin-dashboard-shell')).toBeVisible();
  await expect(dialog).toBeHidden();
  await page.waitForTimeout(2500);
  expect(dashboardLoads).toBe(loadsBeforeCompletion + 1);
  await page.getByRole('button', { name: 'Theme', exact: true }).click();
  latestTag = 'v100.0.0'; rejectInstall = true;
  await page.getByRole('button', { name: 'Edition', exact: true }).click();
  await page.getByRole('button', { name: 'Check for updates', exact: true }).click();
  await page.getByRole('button', { name: 'Install update…', exact: true }).click();
  await dialog.getByLabel('Admin dashboard password', { exact: true }).fill('Current123!');
  await dialog.getByRole('button', { name: 'Install update', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Host updater unavailable.');
  await expect(dialog.getByRole('status')).toHaveText('Ready to install v100.0.0');
  await expect(dialog.locator('progress')).toHaveCount(0);
});

test('resumes an active host update after a dashboard reload and reports failure without an endless spinner', async ({ page }) => {
  let state = 'running';
  await page.route('**/api/account/updates*', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ enabled: true,
    job: { id: 'resumed-update', state, version: '99.0.0', startedAt: 1, updatedAt: 2, logs: 'Backup created\nChecking application health', error: state === 'failed' ? 'Host updater failed (exit 1). Review the logs before retrying.' : null },
  }) }));
  await openAuthenticatedAdmin(page);
  const dialog = page.getByRole('dialog', { name: 'Install OrbitPage update' });
  await expect(dialog.getByRole('status')).toContainText('Installing update');
  await page.reload();
  await expect(dialog.getByRole('status')).toContainText('Installing update');
  state = 'failed';
  await expect(dialog.getByRole('status')).toContainText('Update failed', { timeout: 10000 });
  await expect(dialog.getByRole('alert')).toContainText('Host updater failed');
  await expect(dialog.locator('progress')).toHaveCount(0);
  await dialog.locator('.account-delete-actions').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();
});

test('does not claim installation when the start is rejected or cannot be confirmed', async ({ page }) => {
  let unavailable = false;
  let rejected = true;
  await page.route('**/api/account/updates*', route => {
    if (route.request().method() === 'POST') {
      unavailable = true;
      return rejected
        ? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Current password is incorrect.' }) })
        : route.abort();
    }
    return route.fulfill({ status: unavailable ? 503 : 200, contentType: 'application/json',
      body: JSON.stringify(unavailable ? { error: 'Host updater unavailable.' } : { enabled: true, job: null }),
    });
  });
  await page.route('https://api.github.com/repos/paoloronco/OrbitPage/releases/latest', route => route.fulfill({
    contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ tag_name: 'v99.0.0', draft: false, prerelease: false }),
  }));
  await openAuthenticatedAdmin(page);
  await page.getByRole('button', { name: 'Edition', exact: true }).click();
  await page.getByRole('button', { name: 'Check for updates', exact: true }).click();
  await page.getByRole('button', { name: 'Install update…', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Install OrbitPage update' });
  await dialog.getByLabel('Admin dashboard password', { exact: true }).fill('Incorrect123!');
  await dialog.getByRole('button', { name: 'Install update', exact: true }).click();
  await expect(dialog.getByRole('alert').first()).toBeVisible();
  await expect(dialog.locator('progress')).toHaveCount(0);
  await dialog.locator('.account-delete-actions').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();

  unavailable = false; rejected = false;
  await page.getByRole('button', { name: 'Install update…', exact: true }).click();
  await dialog.getByLabel('Admin dashboard password', { exact: true }).fill('Current123!');
  await expect(dialog.getByRole('button', { name: 'Install update', exact: true })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Install update', exact: true }).click();
  await expect(dialog.getByRole('status')).toHaveText('Update start has not been confirmed');
  await expect(dialog.locator('progress')).toHaveCount(0);
  await expect(dialog.getByLabel('Update logs', { exact: true })).toContainText('Waiting for the host updater');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.unroute('**/api/account/updates*');
  await page.route('**/api/account/updates*', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ enabled: false, job: null }) }));
  await dialog.getByRole('button', { name: 'Check status', exact: true }).click();
  await expect(dialog.getByRole('status')).toHaveText('Web updates are not enabled');
  await expect(dialog.locator('.account-delete-actions').getByRole('button', { name: 'Close', exact: true })).toBeVisible();
  // An accepted job may exist even if the POST response was lost.
  await page.unroute('**/api/account/updates*');
  await page.route('**/api/account/updates*', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ enabled: true,
    job: { id: 'accepted-after-disconnect', state: 'running', version: '99.0.0', startedAt: 1, updatedAt: 2, logs: '[update] Downloading image', error: null },
  }) }));
  await expect(dialog.getByRole('status')).toContainText('Installing update');
  await expect(dialog.getByLabel('Update logs', { exact: true })).toContainText('Downloading image');
});

test('matches the SaaS dashboard shell and keeps hosted-only surfaces explicit', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openAuthenticatedAdmin(page);

  await expect(page.locator('.admin-dashboard-nav-page [data-onboarding$="-tab"]')).toHaveText(primaryNavigation);
  await expect(page.locator('.admin-dashboard-nav-workspace button')).toHaveText(secondaryNavigation);

  for (const [label, icon] of Object.entries(navigationIcons)) {
    const navButton = page.getByRole('button', { name: label, exact: true });
    const navIcon = navButton.locator(`[data-dashboard-icon="${icon}"]`);
    await expect(navIcon).toBeVisible();
    const expectedColor = label === 'Site editor'
      ? 'rgb(131, 165, 255)'
      : await navButton.evaluate((element) => getComputedStyle(element).color);
    await expect(navIcon).toHaveCSS('color', expectedColor);
  }

  const shell = page.locator('.admin-dashboard-shell');
  await expect(shell).toHaveCSS('font-family', /Aptos|Avenir Next|Segoe UI Variable/);
  await expect(page.locator('.orbitpage-dashboard-brand img')).toHaveCSS('width', '30px');
  await expect(page.locator('.orbitpage-dashboard-brand img')).toHaveCSS('height', '30px');
  await expect(page.locator('.admin-dashboard-logo-copy')).toHaveCSS('width', '125px');
  await expect(page.locator('.admin-dashboard-header')).toHaveCount(0);

  const language = page.locator('.admin-dashboard-language');
  await expect(language).toHaveCSS('height', '36px');
  await expect(page.getByLabel('Language')).toHaveCSS('font-weight', '800');
  await expect(language.locator('svg')).toHaveCSS('font-size', '15px');

  const sidebarFooter = page.locator('.admin-dashboard-sidebar-footer');
  await expect(sidebarFooter).toHaveCSS('gap', '4px');

  const signOut = page.getByRole('button', { name: 'Sign out' });
  await expect(signOut).toHaveCSS('height', '38px');
  await expect(page.getByRole('link', { name: 'Back to site' })).toHaveCount(0);
  const footerBounds = (await sidebarFooter.boundingBox())!;
  const signOutBounds = (await signOut.boundingBox())!;
  expect(Math.abs(footerBounds.width - signOutBounds.width)).toBeLessThanOrEqual(2);

  await expect(page.locator('.admin-dashboard-header .admin-dashboard-kicker')).toHaveCount(0);
  await expect(page.locator('.admin-dashboard-context-row')).toHaveCount(0);
  await expect(page.locator('.admin-dashboard-header')).toHaveCount(0);
  await expect(page.locator('.admin-dashboard-main > h1')).toHaveClass('sr-only');
  await expect(page.locator('.admin-dashboard-main > h1')).toHaveText('Site editor');
  await expect(page.locator('.admin-dashboard-section-description')).toHaveCount(0);

  const publicPage = page.locator('a.admin-dashboard-logo');
  await expect(publicPage).toHaveAccessibleName(/^Public page: \/.+/);
  await expect(publicPage).toHaveAttribute('target', '_blank');
  await expect(publicPage).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.locator('.admin-section-public-page')).toHaveCount(0);
  const publicUrl = new URL((await publicPage.getAttribute('href'))!, page.url()).href;
  await publicPage.focus();
  const popupPromise = page.waitForEvent('popup');
  await publicPage.press('Enter');
  const publicTab = await popupPromise;
  await expect(publicTab).toHaveURL(publicUrl);
  await publicTab.close();

  const shopNavigation = page.getByRole('navigation', { name: 'Site sections' }).getByRole('button', { name: 'Shop', exact: true });
  await expect(shopNavigation).toHaveAttribute('data-status', 'inactive');

  await page.getByRole('button', { name: 'Mobile preview' }).click();
  const mobilePreview = page.locator('.visual-site-editor__canvas .admin-preview-device--mobile');
  const mobileHardware = mobilePreview.locator('.admin-preview-device__hardware');
  const mobileHardwareBounds = await mobileHardware.boundingBox();
  expect(mobileHardwareBounds).not.toBeNull();
  expect(mobileHardwareBounds!.width).toBeGreaterThanOrEqual(220);
  expect(mobileHardwareBounds!.width).toBeLessThanOrEqual(280);
  await expect(mobileHardware).toHaveCSS('aspect-ratio', '6 / 13');

  await openAdminSection(page, 'Content');
  const contentInspector = page.locator('.visual-site-editor__inspector');
  await expect(contentInspector).toHaveAttribute('aria-label', 'Content block');
  const contentInspectorBounds = await contentInspector.boundingBox();
  expect(contentInspectorBounds).not.toBeNull();
  expect(contentInspectorBounds!.width).toBeGreaterThanOrEqual(360);
  expect(contentInspectorBounds!.width).toBeLessThanOrEqual(420);
  await page.getByRole('button', { name: 'Desktop preview' }).click();
  const desktopPreview = page.locator('.admin-preview-device--desktop');
  const desktopHardwareBounds = await desktopPreview.locator('.admin-preview-device__hardware').boundingBox();
  expect(desktopHardwareBounds).not.toBeNull();
  expect(desktopHardwareBounds!.width).toBeLessThanOrEqual(900);
  const desktopScreen = (await desktopPreview.locator('.admin-preview-device__screen').boundingBox())!;
  expect(Math.abs(desktopScreen.width / desktopScreen.height - 16 / 9)).toBeLessThan(.02);

  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(horizontalOverflow).toBeLessThanOrEqual(1);

  const launcher = page.getByRole('button', { name: 'Edit with AI' });
  await expect(launcher).toBeVisible();
  await expect(launcher).toHaveCSS('min-height', '46px');
  await expect(launcher).toHaveCSS('font-size', '13px');
  await launcher.click();
  await expect(page.getByRole('dialog', { name: 'OrbitPage AI' })).toBeVisible();
  await page.getByRole('button', { name: 'Close AI assistant' }).click();

  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'AI usage' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'OrbitPage AI' })).toBeVisible();
  await expect(page.getByText('Edit by asking', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Connected', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'OpenAI API key' })).toBeVisible();
  await expect(launcher).toBeHidden();
});

test('keeps dashboard tabs and analytics controls in reach on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openAuthenticatedAdmin(page);
  const checkControls = async (selector: string) => {
    const controls = page.locator(selector);
    await expect(controls.first()).toBeVisible();
    await expect.poll(() => controls.evaluateAll(items => items.every(item => {
      const box = item.getBoundingClientRect();
      const parent = item.parentElement!.getBoundingClientRect();
      return box.left >= Math.max(0, parent.left) - 1 && box.right <= Math.min(innerWidth, parent.right) + 1
        && box.height >= 44 && item.scrollWidth <= item.clientWidth + 1;
    }))).toBe(true);
  };
  await checkControls('.visual-site-editor__sections > button');
  await openAdminSection(page, 'Privacy');
  await checkControls('.privacy-section-nav > button');
  await openAdminSection(page, 'Publish');
  await checkControls('.publish-tools-tab');
  await openAdminSection(page, 'Analytics');
  await checkControls('.managed-analytics-actions button');
  await openAdminSection(page, 'Account');
  await checkControls('.account-tabs button');

  await page.setViewportSize({ width: 568, height: 320 });
  await openAdminSection(page, 'Analytics');
  await page.getByTestId('google-analytics-settings-trigger').click();
  const dialog = page.getByTestId('google-analytics-settings');
  await expect(dialog).toBeVisible();
  await expect(page.locator('.ai-page-agent-launcher')).toBeHidden();
  await expect.poll(() => dialog.evaluate(element => {
    const box = element.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= innerHeight && element.scrollWidth <= element.clientWidth + 1;
  })).toBe(true);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.setViewportSize({ width: 844, height: 390 });
  const launcher = page.locator('.ai-page-agent-launcher');
  const checkSidebar = async () => {
    await expect.poll(() => launcher.evaluate(button => {
      const box = button.getBoundingClientRect();
      const sidebar = document.querySelector('.admin-dashboard-sidebar')!.getBoundingClientRect();
      const nav = document.querySelector('.admin-dashboard-nav-stack')!.getBoundingClientRect();
      return box.left >= sidebar.left && box.right <= sidebar.right && box.top >= nav.bottom
        && box.bottom <= innerHeight && button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    })).toBe(true);
  };
  await checkSidebar();
  await page.locator('.admin-dashboard-collapse').click();
  await expect(page.locator('.admin-dashboard-shell')).toHaveClass(/admin-dashboard-collapsed/);
  await checkSidebar();
});

test('keeps the parity navigation and AI launcher usable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAuthenticatedAdmin(page);

  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
  const launcher = page.getByRole('button', { name: 'Edit with AI' });
  await expect(launcher).toBeVisible();
  await expect(launcher.locator('svg')).toBeVisible();
  await expect(page.locator('.ai-page-agent')).toHaveCSS('position', 'fixed');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => launcher.evaluate(button => {
    const rect = button.getBoundingClientRect();
    const header = document.querySelector('.admin-dashboard-sidebar')!.getBoundingClientRect();
    const menu = document.querySelector('.admin-dashboard-mobile-nav-button')!.getBoundingClientRect();
    return rect.left >= menu.right && rect.right <= innerWidth && rect.top >= header.top && rect.bottom <= header.bottom
      && button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  })).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('.admin-profile-role-option')).toHaveCount(0);

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('button', { name: 'AI Assistant', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edition', exact: true })).toBeVisible();
  const navigation = page.getByRole('dialog', { name: 'Page tools', exact: true });
  await expect(navigation).toBeVisible();
  await expect.poll(async () => (await navigation.boundingBox())!.x).toBe(0);
  const menuBounds = (await navigation.boundingBox())!;
  expect(menuBounds.x).toBe(0); expect(menuBounds.y).toBe(0);
  expect(menuBounds.width).toBe(390); expect(menuBounds.height).toBeCloseTo(844, 0);
  await expect(launcher).toBeHidden();
  await expect(page.getByRole('link', { name: 'Back to site' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sign out', exact: true }).locator('span')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Language' })).toHaveCSS('opacity', '1');
  await expect(page.getByRole('button', { name: 'Sign out', exact: true }).locator('span')).toHaveCSS('clip-path', 'none');
  await page.screenshot({ path: test.info().outputPath('mobile-navigation.png') });
  const footer = await navigation.locator('.admin-dashboard-sidebar-footer > *').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().y));
  expect(Math.max(...footer) - Math.min(...footer)).toBeLessThanOrEqual(1);
  const workspaceItems = await navigation.locator('.admin-dashboard-nav-workspace button').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().y));
  expect(workspaceItems[0]).toBeGreaterThan(500);
  expect(Math.max(...workspaceItems.slice(1).map((y, i) => y - workspaceItems[i]))).toBeLessThanOrEqual(44);

  await page.getByRole('button', { name: 'Close navigation' }).first().click();
  await launcher.click();
  const dialog = page.getByRole('dialog', { name: 'OrbitPage AI' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('.ai-page-agent')).toHaveCSS('position', 'fixed');
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(845);
});

test('keeps Menu actions and mobile preview usable on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await openAuthenticatedAdmin(page); await openAdminSection(page, 'Menu');
  for(const label of ['Personalize','Add section','Add item']) await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
  await expect(page.locator('.menu-preview-canvas .admin-preview-device--mobile')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test('connects the read-only template library only on request and keeps the selected draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAuthenticatedAdmin(page);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Theme', exact: true }).click();
  await page.getByRole('tab', { name: 'Templates', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Connect library' })).toBeVisible();
  await expect(page.getByRole('button', { name: /publish template|share my theme/i })).toHaveCount(0);
  const { DEFAULT_ORBITPAGE_THEME } = await import('../packages/page-schema/src/theme');
  let connected = false;
  await page.route('**/api/theme/templates**', async route => {
    const request = route.request();
    if (request.method() === 'PUT') {
      connected = request.postDataJSON().enabled;
      await route.fulfill({ json: { enabled: connected } });
      return;
    }
    const theme = { ...DEFAULT_ORBITPAGE_THEME, cardRadius: 35 };
    await route.fulfill({ json: { enabled: connected, next: null, templates: connected
      ? [{ id: 'sunrise', name: 'Sunrise', author: '@artist', theme }] : [] } });
  });
  await page.getByRole('button', { name: 'Connect library' }).click();
  const tile = page.getByRole('button', { name: /Sunrise/ });
  await tile.click();
  await expect(tile).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/previewing unsaved theme changes/)).toBeVisible();
  await page.getByRole('button', { name: 'Show draft', exact: true }).click();
  await expect(page.locator('[data-theme-comparison]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await expect(page.locator('[data-theme-comparison]')).toBeVisible();
  await expect(page.locator('.admin-theme-customizer')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Disconnect', exact: true }).click();
  await expect(tile).toHaveCount(0);
  await expect(page.getByText(/previewing unsaved theme changes/)).toBeVisible();
  expect(connected).toBe(false);
});

test('keeps the real theme preview available without crowding tablet and mobile layouts', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await openAuthenticatedAdmin(page);
  await page.getByRole('button', { name: 'Theme', exact: true }).click();

  const disclosure = page.locator('.admin-theme-preview-disclosure');
  const summary = disclosure.locator('.admin-theme-preview-summary');
  const previewBody = disclosure.locator('.admin-theme-preview-body');
  const mobileHardware = disclosure.locator('.admin-preview-device--mobile .admin-preview-device__hardware');

  await expect(summary).toBeVisible();
  await expect(summary).toHaveCSS('min-height', '52px');
  await expect(previewBody).toBeHidden();
  await summary.click();
  await expect(previewBody).toBeVisible();
  let mobileHardwareBounds = await mobileHardware.boundingBox();
  expect(mobileHardwareBounds).not.toBeNull();
  expect(mobileHardwareBounds!.width).toBeGreaterThanOrEqual(200);
  expect(mobileHardwareBounds!.width).toBeLessThanOrEqual(230);
  await expect(mobileHardware).toHaveCSS('aspect-ratio', '6 / 13');

  let horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(horizontalOverflow).toBeLessThanOrEqual(1);

  await summary.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(previewBody).toBeHidden();
  await summary.click();
  await expect(previewBody).toBeVisible();
  mobileHardwareBounds = await mobileHardware.boundingBox();
  expect(mobileHardwareBounds).not.toBeNull();
  expect(mobileHardwareBounds!.width).toBeGreaterThanOrEqual(190);
  expect(mobileHardwareBounds!.width).toBeLessThanOrEqual(210);
  await expect(mobileHardware).toHaveCSS('aspect-ratio', '6 / 13');

  const previewBounds = await disclosure.boundingBox();
  expect(previewBounds).not.toBeNull();
  expect(previewBounds!.width).toBeLessThanOrEqual(390);
  horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(horizontalOverflow).toBeLessThanOrEqual(1);

  const grid = page.locator('.theme-style-grid');
  await expect(grid.locator('article')).toHaveCount(8);
  expect(await grid.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  const firstTheme = page.locator('.admin-theme-preset-card').nth(0);
  const secondTheme = page.locator('.admin-theme-preset-card').nth(1);
  const firstThemeBounds = await firstTheme.boundingBox();
  const secondThemeBounds = await secondTheme.boundingBox();
  expect(firstThemeBounds).not.toBeNull();
  expect(secondThemeBounds).not.toBeNull();
  expect(Math.abs(firstThemeBounds!.y - secondThemeBounds!.y)).toBeLessThanOrEqual(3);
  expect(secondThemeBounds!.x).toBeGreaterThan(firstThemeBounds!.x);
  await summary.click();
  await expect(previewBody).toBeHidden();
  await page.getByRole('button', { name: 'Show all (18)' }).click();
  await expect(grid.locator('article')).toHaveCount(18);
  await page.getByRole('button', { name: 'Show less' }).click();
  await expect(page.getByRole('tab', { name: 'Fine tuning', exact: true })).toHaveAttribute('data-state', 'inactive');
  await expect(page.locator('#admin-theme-manual-controls')).toHaveCount(0);
  const compactThemeHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(compactThemeHeight).toBeLessThan(1600);

  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    // Crossing the disclosure breakpoint updates the open state after the resize.
    if (width === 1024) {
      await expect(previewBody).toBeHidden();
      await summary.click();
    }
    await expect(previewBody).toBeVisible();
    await page.getByRole('button', { name: 'Desktop preview', exact: true }).click();
    const monitor = previewBody.locator('.admin-preview-device--desktop');
    await expect(monitor.locator('.admin-preview-device__viewport')).toHaveAttribute('data-preview-viewport-ready', 'true');
    await monitor.locator('.admin-preview-device__hardware').evaluate(node =>
      Promise.all(node.getAnimations().map(animation => animation.finished)));
    const hardware = (await monitor.locator('.admin-preview-device__hardware').boundingBox())!;
    const screen = (await monitor.locator('.admin-preview-device__screen').boundingBox())!;
    const stand = (await monitor.locator('.admin-preview-device__stand').boundingBox())!;
    const base = (await monitor.locator('.admin-preview-device__stand i').boundingBox())!;
    const browser = (await monitor.locator('.admin-preview-device__browser-bar').boundingBox())!;
    const frame = (await monitor.boundingBox())!;
    expect(stand.y).toBeGreaterThanOrEqual(hardware.y + hardware.height - 2);
    expect(base.y + base.height).toBeLessThanOrEqual(frame.y + frame.height + 1);
    expect(browser.y + browser.height).toBeLessThanOrEqual(screen.y + 1);
    expect(browser.height).toBeLessThanOrEqual(26);
    expect(parseFloat(await monitor.locator('.admin-preview-device__browser-bar b').evaluate(node => getComputedStyle(node).fontSize))).toBeLessThanOrEqual(9);
    await monitor.screenshot({ path: testInfo.outputPath(`desktop-theme-${width}.png`) });
  }
});

test('keeps the content preview readable on a 720p laptop viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openAuthenticatedAdmin(page);
  await openAdminSection(page, 'Content');
  await page.getByRole('button', { name: 'Mobile preview' }).click();

  const preview = page.locator('.visual-site-editor__canvas');
  const hardware = preview.locator('.admin-preview-device__hardware');
  const hardwareBounds = await hardware.boundingBox();
  expect(hardwareBounds).not.toBeNull();
  expect(hardwareBounds!.width).toBeGreaterThanOrEqual(250);
  expect(hardwareBounds!.width).toBeLessThanOrEqual(280);
  await expect(hardware).toHaveCSS('aspect-ratio', '6 / 13');

  const previewBounds = await preview.boundingBox();
  expect(previewBounds).not.toBeNull();
  expect(previewBounds!.x).toBeGreaterThanOrEqual(0);
  expect(previewBounds!.x + previewBounds!.width).toBeLessThanOrEqual(1280);
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(horizontalOverflow).toBeLessThanOrEqual(1);
});

test('keeps the dense editors compact and organized by task', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openAuthenticatedAdmin(page);

  await expect(page.getByRole('heading', { name: 'Page type', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Identity', exact: true })).toBeVisible();
  await expect(page.getByText('Card style', { exact: true })).toBeVisible();
  await expect(page.locator('.admin-profile-save-layer')).toHaveCount(0);
  const avatarSizeSlider = page.getByLabel('Profile image size');
  const avatarSizeBounds = await avatarSizeSlider.boundingBox();
  expect(avatarSizeBounds).not.toBeNull();
  expect(avatarSizeBounds!.width).toBeLessThanOrEqual(176);
  await expect(page.getByLabel('Role or focus')).toHaveCSS('padding-left', '36px');
  await expect(page.getByLabel('Location')).toHaveCSS('padding-left', '36px');

  await page.getByRole('button', { name: 'Theme', exact: true }).click();
  const compactThemePreview = page.locator('.theme-style-sample').first();
  // Theme is a lazy chunk; wait for mounting separately from the geometry assertion.
  await compactThemePreview.waitFor({ state: 'visible', timeout: 15_000 });
  await expect(compactThemePreview).toHaveCSS('aspect-ratio', '1.45 / 1');
  await expect(page.locator('.admin-theme-preview-disclosure')).toHaveAttribute('open', '');
  await expect(page.locator('.admin-theme-live-preview')).toBeVisible();
  const themeHardware = page.locator('.admin-theme-live-preview .admin-preview-device__hardware');
  const themeHardwareBounds = await themeHardware.boundingBox();
  expect(themeHardwareBounds).not.toBeNull();
  expect(themeHardwareBounds!.width).toBeGreaterThanOrEqual(200);
  expect(themeHardwareBounds!.width).toBeLessThanOrEqual(230);
  await expect(themeHardware).toHaveCSS('aspect-ratio', '6 / 13');

  await openAdminSection(page, 'Menu');
  await page.getByRole('button', { name: 'Edit menu title', exact: true }).click();
  const localeSelect = page.getByLabel('Locale', { exact: true });
  await expect(localeSelect).toHaveJSProperty('tagName', 'SELECT');
  await expect(localeSelect.locator('option')).toHaveCount(19);
  await localeSelect.selectOption('it-IT');
  await expect(localeSelect).toHaveValue('it-IT');
  await page.getByRole('dialog', { name: 'Menu title and description', exact: true }).getByRole('button', { name: 'Cancel', exact: true }).click();

  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Email support' })).toHaveAttribute('href', /^mailto:contact@orbitpage\.com/);
  await expect(page.getByRole('button', { name: 'Remove personal page' })).toBeVisible();
  await page.getByRole('button', { name: 'Security', exact: true }).click();
  await expect(page.locator('#current-password')).toHaveAttribute('autocomplete', 'current-password');
  await expect(page.locator('#new-password')).toHaveAttribute('autocomplete', 'new-password');
  await expect(page.locator('#confirm-password')).toHaveAttribute('autocomplete', 'new-password');
  await expect(page.locator('#two-factor-password')).toHaveAttribute('autocomplete', 'current-password');
  const passwordCard = await page.locator('.oss-account-password-card').boundingBox();
  const mfaCard = await page.locator('.oss-account-mfa-card').boundingBox();
  expect(passwordCard).not.toBeNull();
  expect(mfaCard).not.toBeNull();
  expect(passwordCard!.x).toBeLessThan(mfaCard!.x);
  expect(Math.abs(passwordCard!.y - mfaCard!.y)).toBeLessThanOrEqual(1);
  const passwordForms = await page.locator('.oss-account-layout input[type="password"]').evaluateAll((inputs) => inputs.map((input) => Boolean((input as HTMLInputElement).form)));
  expect(passwordForms.every(Boolean)).toBe(true);
  await page.route('**/api/auth/2fa/setup', (route) => route.fulfill({ json: {
    success: true,
    uri: 'otpauth://totp/OrbitPage:parity?secret=JBSWY3DPEHPK3PXP&issuer=OrbitPage',
    secretKey: 'JBSWY3DPEHPK3PXP',
    expiresAt: '2099-01-01T00:00:00.000Z',
  } }));
  await page.setViewportSize({ width: 390, height: 844 });
  const mobilePassword = await page.locator('.oss-account-password-card').boundingBox();
  const mobileMfa = await page.locator('.oss-account-mfa-card').boundingBox();
  const mobileRecovery = await page.locator('.oss-account-recovery-card').boundingBox();
  expect(Math.abs(mobileMfa!.y - mobilePassword!.y - mobilePassword!.height - 18)).toBeLessThanOrEqual(1);
  expect(mobileRecovery!.y).toBeGreaterThanOrEqual(mobileMfa!.y + mobileMfa!.height);
  await page.locator('#two-factor-password').fill('synthetic-layout-password');
  await page.getByRole('button', { name: 'Set up authenticator', exact: true }).click();
  await expect(page.getByRole('img', { name: 'QR code for the OrbitPage authenticator setup' })).toBeVisible();
  const setupGrid = page.locator('.mfa-setup-grid');
  const qrBounds = await setupGrid.locator('img').boundingBox();
  const fieldsBounds = await setupGrid.locator('.mfa-setup-fields').boundingBox();
  expect(qrBounds).not.toBeNull();
  expect(fieldsBounds).not.toBeNull();
  expect(fieldsBounds!.y).toBeGreaterThanOrEqual(qrBounds!.y + qrBounds!.height);
  expect(fieldsBounds!.x + fieldsBounds!.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await setupGrid.getByRole('button', { name: 'Cancel', exact: true }).click();
});

test('keeps product labels shared with SaaS without repeating localized section introductions', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('orbitpage.locale', 'it'));
  await openAuthenticatedAdmin(page);

  await expect(page.getByRole('button', { name: 'Editor sito', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Sezioni del sito' }).getByRole('button', { name: 'Contenuti', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tema', exact: true })).toBeVisible();
  await expect(page.locator('.admin-dashboard-main > h1')).toHaveText('Editor sito');
  await expect(page.locator('.admin-dashboard-main > h1')).toHaveClass('sr-only');
  await expect(page.getByText('Modifica identità e contenuti direttamente sulla pagina reale.', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Team', exact: true }).click();
  await expect(page.locator('.admin-dashboard-main > h1')).toHaveText('Team');
  await expect(page.getByText("Assegna a ogni collaboratore solo l'accesso necessario.", { exact: true })).toHaveCount(0);
  const members = page.locator('.team-overview-panel');
  const tokens = page.locator('.account-api-token-panel');
  await expect(members.getByRole('heading', { name: 'Membri del workspace', exact: true })).toHaveCSS('font-size', '16px');
  await expect(tokens.getByRole('heading', { name: 'Token API personali', exact: true })).toHaveCSS('font-size', '16px');
  await expect(members).toHaveCSS('border-color', 'rgb(216, 225, 238)');
  await expect(tokens).toHaveCSS('padding', '24px');
  await expect(tokens.locator('.api-token-list')).toHaveAttribute('aria-busy', 'false');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(members).toHaveCSS('padding', '16px');
  await expect(tokens).toHaveCSS('padding', '16px');
  await expect(tokens.getByLabel('Nome token')).toHaveCSS('height', '40px');
  await expect(tokens.getByLabel('Password attuale')).toHaveCSS('height', '40px');
  await expect(tokens.locator('.api-token-example pre')).toHaveCSS('white-space', 'pre');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await expect(page.locator('.admin-dashboard-main > h1')).toHaveText('Account');
  await expect(page.getByText('Gestisci identità, sicurezza e workspace attivo.', { exact: true })).toHaveCount(0);
});


test('localizes sidebar, theme and privacy controls without changing the chosen language', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('orbitpage.locale', 'it'));
  await page.route('**/api/consent-config*', route => route.fulfill({ json: {
    success: true, data: { mode: 'hardcoded', enabled: true },
  } }));
  await openAuthenticatedAdmin(page);
  const navigation = page.locator('.admin-dashboard-nav-stack .admin-dashboard-nav-item');
  const italianLabels = ['Editor sito', 'Assistente AI', 'Tema', 'Pubblica', 'Backup', 'Statistiche', 'Privacy', 'Newsletter', 'Team', 'Account', 'Edizione'];
  await expect(navigation).toHaveText(italianLabels);
  await page.getByRole('button', { name: 'Tema', exact: true }).click();
  await expect(page.locator('.admin-dashboard-main > h1')).toHaveText('Tema');
  await expect(page.getByRole('tablist', { name: 'Sezioni del tema' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Avanzate', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Privacy', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Informativa sulla privacy', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Informativa sui cookie', exact: true })).toBeVisible();
  await page.locator('[aria-controls="privacy-panel-consent"]').click();
  await expect(page.getByRole('tab', { name: 'Testi del banner', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Aspetto', exact: true }).click();
  await expect(page.getByText('Tema cromatico', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Avanzate', exact: true }).click();
  await expect(page.getByText('Validità del consenso (giorni)', { exact: true })).toBeVisible();
  await page.getByLabel('Lingua', { exact: true }).selectOption('fr');
  await expect(page.getByRole('button', { name: 'Thème', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Statistiques', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/fr-FR\/dashboard\/privacy/);
  await page.locator('.admin-dashboard-language select').selectOption('it');
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole('button', { name: 'Apri navigazione', exact: true }).click();
  await expect(navigation).toHaveText(italianLabels);
  await expect(page.getByRole('button', { name: 'Tema', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tema', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Avanzate', exact: true })).toBeVisible();
  expect(await page.getByRole('tab', { name: 'Avanzate', exact: true }).evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
