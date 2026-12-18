import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { previewPageImport } from './backup-preview';
import { MANAGED_BACKUP_SECTION_IDS, prepareHostedRestoreBackup } from './hosted-backup-import';
import { createPortableBackupArchive, preparePageMigration, readPortableBackupArchive } from './portable-backup';

describe('portable backup archive', () => {
  it('turns a managed backup and its image into a restorable OSS backup', async () => {
    const key = 'tenants/t1/pages/p1/avatar.png';
    const archive = await createPortableBackupArchive({
      format: 'orbitpage-managed-page',
      schemaVersion: 2,
      runtimeVersion: '4.21.2',
      createdAt: '2026-09-14T00:00:00.000Z',
      source: { username: 'paolo' },
      includedSections: ['profile'],
      content: { profile: { avatar: `/api/orbitpage/assets/${key}` } },
    }, [{ path: 'avatar.png', reference: key, bytes: new Uint8Array([1, 2, 3]) }]);

    const restored = await readPortableBackupArchive(archive) as Record<string, unknown>;
    expect(restored).toMatchObject({ schemaVersion: 2, includedSections: ['profile', 'media'] });
    expect(restored.uploads).toEqual([{ path: 'portable/1-avatar.png', data: 'AQID' }]);
    expect(restored).toHaveProperty('tables.profile_data.0.avatar', '/uploads/portable/1-avatar.png');

    const hosted = await prepareHostedRestoreBackup(restored, async () => 'https://media.example/avatar.png');
    expect(hosted.migratedMedia).toBe(1);
    expect(hosted.backup).toHaveProperty('content.profile.avatar', 'https://media.example/avatar.png');
  });
});

const page = {
  format: 'orbitpage-managed-page', schemaVersion: 3, includedSections: MANAGED_BACKUP_SECTION_IDS,
  content: {
    profile: { name: 'Portfolio' }, theme: {}, links: [], subpages: [], campaignLinks: [],
    menu: {}, consentConfig: {}, textFiles: [],
  },
};

describe('page migration', () => {
  it('handles pages with no media and rejects damaged or unexpected files', async () => {
    const bytes = await createPortableBackupArchive(page, [], true);
    expect((await readPortableBackupArchive(bytes)).uploads).toEqual([]);
    const broken = Buffer.from(bytes);
    broken[broken.indexOf('Portfolio')] ^= 1;
    await expect(readPortableBackupArchive(broken)).rejects.toThrow();
    const zip = await JSZip.loadAsync(bytes);
    zip.file('extra.txt', 'extra');
    await expect(readPortableBackupArchive(await zip.generateAsync({ type: 'uint8array' }))).rejects.toThrow();
  });

  it('carries nested video and background references once and fails closed on incomplete media', async () => {
    const key = 'tenants/a/pages/b/background/movie.mp4';
    const video = { path: 'movie.mp4', reference: key, bytes: new Uint8Array([0,0,0,12,102,116,121,112,105,115,111,109]) };
    const source = {
      ...page,
      content: { ...page.content, theme: { backgroundMedia: { type: 'video', url: '/' + key } },
        subpages: [{ links: [{ content: JSON.stringify({ mediaUrl: '/api/orbitpage/assets/' + key }) }] }],
      },
    };
    await expect(createPortableBackupArchive(source, [], true)).rejects.toThrow('Missing media');
    const archive = await createPortableBackupArchive(source, [video, { ...video, reference: key + '2' }], true);
    const opened = await readPortableBackupArchive(archive);
    expect(opened.uploads).toHaveLength(1);
    const result = await prepareHostedRestoreBackup(opened, async media => {
      expect(media.mimeType).toBe('video/mp4');
      return '/moved.mp4';
    });
    expect(result.migratedMedia).toBe(1);
    expect(result.backup).toHaveProperty('content.theme.backgroundMedia.url', '/moved.mp4');
    expect(result.backup).toHaveProperty('content.subpages.0.links.0.content', '{"mediaUrl":"/moved.mp4"}');
    const zip = await JSZip.loadAsync(archive);
    zip.remove('uploads/media-1.mp4');
    await expect(readPortableBackupArchive(await zip.generateAsync({ type: 'uint8array' }))).rejects.toThrow();
  });

  it('blocks incomplete sections before asking a hosted workspace to preview them', async () => {
    const input = { schemaVersion: 2, includedSections: ['links'], uploads: [], tables: {} };
    await expect(previewPageImport(input, ['links'], true)).rejects.toThrow('Missing page section');
  });

  it('limits a partial migration to the previewed sections and files even from an admin backup', async () => {
    const input = {
      schemaVersion: 2, includedSections: ['profile', 'accounts', 'media', 'links'],
      tables: { profile_data: [{ name: 'Example' }], admin_users: [{ password_hash: 'secret' }], links: [{ icon: '/uploads/file.png' }] },
      uploads: [{ path: 'file.png', data: 'YWJj' }],
    };
    const preview = await previewPageImport(input, ['profile', 'media']);
    expect(preview).toMatchObject({ files: 0, unused: 1, links: 0 });
    const output = preparePageMigration(input, ['profile', 'accounts', 'media']);
    expect(output.includedSections).toEqual(['profile', 'media']);
    expect(output.tables).toEqual({ profile_data: [{ name: 'Example' }] });
    expect(output.uploads).toEqual([]);
    expect(JSON.stringify(output)).not.toContain('secret');
    await expect(createPortableBackupArchive(input, [], true)).rejects.toThrow('Incomplete page');
  });
});
