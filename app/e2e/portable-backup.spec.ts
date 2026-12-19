import {
  DEFAULT_ORBITPAGE_MENU, DEFAULT_ORBITPAGE_CONSENT_CONFIG, DEFAULT_ORBITPAGE_PROFILE,
  parseOrbitPageTheme, parseOrbitPageBlocks, parseOrbitPageSubpages, parseOrbitPageMenu,
  parseOrbitPageConsentConfig, applyOrbitPageProfilePatch,
} from '@orbitpage/page-schema';
import { expect, test } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

import { openAdminSection, openAuthenticatedAdmin } from './helpers';
import { MANAGED_BACKUP_SECTION_IDS, prepareHostedRestoreBackup } from '../src/lib/hosted-backup-import';
import { createPortableBackupArchive, readPortableBackupArchive } from '../src/lib/portable-backup';

const avatar = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlVAAAAAASUVORK5CYII=',
  'base64',
);
const e2eDataRoot = path.resolve(process.env.ORBITPAGE_E2E_DATA_DIR || 'e2e-data');
const uploadRoot = path.resolve(e2eDataRoot, 'uploads');

test.beforeEach(async ({ page }) => {
  expect(uploadRoot.startsWith(`${e2eDataRoot}${path.sep}`)).toBe(true);
  fs.rmSync(uploadRoot, { recursive: true, force: true });
  fs.mkdirSync(uploadRoot, { recursive: true });
});

test('moves a backup with images through OSS restore and the SaaS import path', async ({ page }) => {
  const initialBackup = await createPortableBackupArchive({
    format: 'orbitpage-managed-page', schemaVersion: 3, includedSections: ['profile'],
    content: { profile: { ...DEFAULT_ORBITPAGE_PROFILE, avatar: '/api/orbitpage/assets/tenants/setup/pages/test/avatar.png' } },
  }, [{ path: 'avatar.png', reference: 'tenants/setup/pages/test/avatar.png', bytes: avatar }]);
  await openAuthenticatedAdmin(page, Buffer.from(initialBackup));
  await openAdminSection(page, 'Page');
  const emptyImagesResponse = page.waitForResponse((response) => response.url().endsWith('/api/admin/backup/images'));
  await openAdminSection(page, 'Backup');
  await expect((await emptyImagesResponse).json()).resolves.toMatchObject({ images: [] });
  await expect(page.getByRole('checkbox', { name: /Include images \(ZIP\)/ })).toHaveCount(0);
  await openAdminSection(page, 'Page');

  await page.locator('.admin-profile-avatar-editor input[type="file"]').setInputFiles({
    name: 'portable-avatar.png',
    mimeType: 'image/png',
    buffer: avatar,
  });
  await expect(page.getByAltText('Profile image preview')).toHaveAttribute('src', /^blob:/);
  await page.getByLabel('Page name').fill('Portable backup source');
  const saveProfile = page.getByRole('button', { name: 'Save', exact: true });
  await saveProfile.click();
  await expect(saveProfile).toBeHidden();

  const availableImagesResponse = page.waitForResponse((response) => response.url().endsWith('/api/admin/backup/images'));
  await openAdminSection(page, 'Backup');
  await expect((await availableImagesResponse).json()).resolves.toMatchObject({ images: [expect.objectContaining({ path: expect.any(String) })] });
  const includeMedia = page.getByRole('checkbox', { name: /Include media \(ZIP\)/ });
  await expect(includeMedia).toBeChecked();
  await includeMedia.uncheck();

  const jsonDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download selected' }).click();
  const jsonDownload = await jsonDownloadPromise;
  expect(jsonDownload.suggestedFilename()).toMatch(/\.json$/);
  const jsonPath = await jsonDownload.path();
  expect(jsonPath).toBeTruthy();
  const jsonBackup = JSON.parse(fs.readFileSync(jsonPath!, 'utf8'));
  expect(jsonBackup.includedSections).not.toContain('media');
  expect(jsonBackup.uploads).toEqual([]);

  await page.locator('#export-backup-section-theme').click();
  await page.getByRole('checkbox', { name: /Include images \(ZIP\)/ }).check();
  const zipDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download selected' }).click();
  const zipDownload = await zipDownloadPromise;
  expect(zipDownload.suggestedFilename()).toMatch(/\.zip$/);
  const zipPath = await zipDownload.path();
  expect(zipPath).toBeTruthy();

  const archiveBytes = fs.readFileSync(zipPath!);
  const zip = await JSZip.loadAsync(archiveBytes);
  const imageEntry = Object.values(zip.files).find((entry) => !entry.dir && entry.name.startsWith('uploads/'));
  expect(imageEntry).toBeTruthy();
  const archivedImage = Buffer.from(await imageEntry!.async('uint8array'));
  const archivedFileName = imageEntry!.name.split('/').at(-1)!;
  expect(await zip.file('backup.json')?.async('string')).toBeTruthy();

  const portableBackup = await readPortableBackupArchive(archiveBytes);
  expect(portableBackup.includedSections).not.toContain('theme');
  const hosted = await prepareHostedRestoreBackup(portableBackup, async ({ base64, fileName }) => {
    expect(Buffer.from(base64, 'base64')).toEqual(archivedImage);
    return `https://media.example/${fileName}`;
  });
  expect(hosted.migratedMedia).toBe(1);
  expect(hosted.backup).toHaveProperty('content.profile.name', 'Portable backup source');

  const managedKey = `tenants/e2e/pages/portable/${archivedFileName}`;
  const managedArchive = Buffer.from(await createPortableBackupArchive({
    format: 'orbitpage-managed-page',
    schemaVersion: 2,
    runtimeVersion: 'e2e-managed',
    createdAt: '2026-09-14T00:00:00.000Z',
    source: { username: 'saas-e2e' },
    includedSections: ['profile'],
    content: {
      profile: {
        name: 'Portable backup from SaaS',
        avatar: `/api/orbitpage/assets/${managedKey}`,
        showAvatar: true,
      },
    },
  }, [{ path: archivedFileName, reference: managedKey, bytes: new Uint8Array(archivedImage) }]));

  const uploadPath = path.resolve(uploadRoot, imageEntry!.name.slice('uploads/'.length));
  expect(uploadPath.startsWith(`${uploadRoot}${path.sep}`)).toBe(true);
  expect(fs.existsSync(uploadPath)).toBe(true);
  fs.rmSync(uploadPath);
  expect(fs.existsSync(uploadPath)).toBe(false);

  await openAdminSection(page, 'Page');
  await page.getByLabel('Page name').fill('Changed after backup');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await openAdminSection(page, 'Backup');
  await page.locator('input[type="file"][accept*=".zip"]').setInputFiles({
    name: 'orbitpage-saas-portable.zip',
    mimeType: 'application/zip',
    buffer: managedArchive,
  });
  await expect(page.getByText('orbitpage-saas-portable.zip')).toBeVisible();
  await expect(page.locator('#restore-backup-section-profile')).toHaveAttribute('data-state', 'checked');
  await expect(page.locator('#restore-backup-section-media')).toHaveAttribute('data-state', 'checked');
  page.once('dialog', (dialog) => dialog.accept());
  const reload = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Restore selected' }).click();
  await reload;

  await openAdminSection(page, 'Page');
  await expect(page.getByLabel('Page name')).toHaveValue('Portable backup from SaaS');
  await page.goto('/');
  const restoredAvatar = page.locator('.public-page-root--standalone .profile-card__avatar img');
  await expect(restoredAvatar).toBeVisible();
  const avatarUrl = await restoredAvatar.getAttribute('src');
  expect(avatarUrl).toBeTruthy();
  const response = await page.request.get(new URL(avatarUrl!, page.url()).toString(), {
    headers: { 'cache-control': 'no-cache' },
  });
  expect(response.status()).toBe(200);
  expect(await response.body()).toEqual(archivedImage);
});

test('previews and returns a Cloud page through SQLite without losing files or style', async ({ page }) => {
  await openAuthenticatedAdmin(page);
  await openAdminSection(page, 'Backup');
  const timestamp = '2026-09-14T00:00:00.000Z';
  const key = 'tenants/e2e/pages/cloud/upload/avatar.png';
  const avatarUrl = '/api/orbitpage/assets/' + key;
  const links = parseOrbitPageBlocks([{ id: 'check', title: 'Portfolio', url: 'https://example.com', coverImage: avatarUrl, type: 'link' }]);
  const campaign = { slug: 'today', label: 'Today', destination: 'details', timezone: 'UTC', enabled: true, rules: [] };
  const pageArchive = await createPortableBackupArchive({
    format: 'orbitpage-managed-page', schemaVersion: 3, runtimeVersion: 'e2e',
    source: { username: 'test' }, createdAt: timestamp, includedSections: MANAGED_BACKUP_SECTION_IDS,
    content: {
      profile: { ...DEFAULT_ORBITPAGE_PROFILE, name: 'Cloud export', avatar: avatarUrl, show_orbitpage_badge: false },
      links, theme: parseOrbitPageTheme({ primary: '#fa4567' }), campaignLinks: [campaign],
      subpages: [{ id: 'details', slug: 'details', title: 'Details', description: '', enabled: true, links, createdAt: timestamp, updatedAt: timestamp }],
      menu: DEFAULT_ORBITPAGE_MENU, consentConfig: DEFAULT_ORBITPAGE_CONSENT_CONFIG, textFiles: [],
    },
  }, [{ path: 'avatar.png', reference: key, bytes: avatar }], true);
  const oldFile = path.join(uploadRoot, 'existing.png');
  fs.writeFileSync(oldFile, avatar);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open backup file', exact: true }).click();
  await (await chooser).setFiles({ name: 'cloud.zip', mimeType: 'application/zip', buffer: Buffer.from(pageArchive) });
  await expect(page.getByText('1 blocks · 1 subpages · 1 campaigns · 1 files')).toBeVisible();
  const confirm = page.getByRole('button', { name: 'Confirm import' });
  await page.locator('#restore-backup-section-media').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Missing files' })).toBeVisible();
  await expect(confirm).toBeDisabled();
  await page.locator('#restore-backup-section-media').click();
  const reload = page.waitForEvent('load');
  await confirm.click();
  await reload;
  expect(fs.readFileSync(oldFile)).toEqual(avatar);
  await openAdminSection(page, 'Backup');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download selected' }).click();
  const restored = await readPortableBackupArchive(fs.readFileSync((await (await download).path())!));
  expect(restored.portablePage).toMatchObject({ version: 1, files: 1 });
  expect(restored.uploads).toHaveLength(1);
  expect(restored).not.toHaveProperty('tables.admin_users');
  expect(restored).not.toHaveProperty('shopFiles');
  const result = await prepareHostedRestoreBackup(restored, async media => {
    expect(Buffer.from(media.base64, 'base64')).toEqual(avatar);
    return 'https://example.org/new.png';
  });
  const content = result.backup.content as Record<string, unknown>;
  expect(applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, content.profile)).toMatchObject({
    name: 'Cloud export', avatar: 'https://example.org/new.png', show_orbitpage_badge: false,
  });
  expect(parseOrbitPageBlocks(content.links)[0]).toMatchObject({ title: 'Portfolio', url: 'https://example.com', coverImage: 'https://example.org/new.png' });
  expect(parseOrbitPageSubpages(content.subpages)[0].links[0].coverImage).toBe('https://example.org/new.png');
  expect(content.campaignLinks).toEqual([campaign]);
  expect(parseOrbitPageTheme(content.theme).primary).toBe('#fa4567');
  expect(parseOrbitPageMenu(content.menu).name).toBe(DEFAULT_ORBITPAGE_MENU.name);
  expect(parseOrbitPageConsentConfig(content.consentConfig).enabled).toBe(false);
});
