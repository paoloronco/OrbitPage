import { describe, expect, it, vi } from 'vitest';
import { BACKUP_SECTION_IDS, MANAGED_BACKUP_SECTION_IDS, inspectOrbitPageBackup, prepareHostedRestoreBackup, prepareSelfHostedRestoreBackup } from './hosted-backup-import';

describe('hosted backup import', () => {
  it('keeps shared export sections in the same OSS and SaaS display order', () => {
    expect(BACKUP_SECTION_IDS.filter((section) => MANAGED_BACKUP_SECTION_IDS.includes(section as typeof MANAGED_BACKUP_SECTION_IDS[number])))
      .toEqual(MANAGED_BACKUP_SECTION_IDS);
  });

  it('converts an OSS application backup without carrying admin credentials', async () => {
    const upload = vi.fn(async ({ slot }: { slot: string }) => `https://media.example/${slot}`);
    const result = await prepareHostedRestoreBackup({
      schemaVersion: 1,
      appVersion: '4.7.0',
      createdAt: '2026-07-16T14:35:34.176Z',
      tables: {
        admin_users: [{ username: 'admin', password_hash: 'secret' }],
        profile_data: [{
          name: 'Paolo',
          avatar: 'data:image/png;base64,aGVsbG8=',
          social_links: '{"github":"https://github.com/example"}',
          show_avatar: 1,
          appearance: '{"avatarShape":"round","cardBackgroundImage":"data:image/png;base64,aW1hZ2U="}',
        }],
        links: [{
          id: 'link-1',
          title: 'GitHub',
          description: 'icon.png',
          url: 'https://github.com/example',
          type: 'link',
          icon: '/uploads/icon.png',
          icon_type: 'image',
          icon_size: 64,
          sort_order: 0,
          is_active: 1,
          hide_url: 1,
          show_copy_button: 1,
        }],
        theme_config: [{ full_config: '{"primary":"#167d91"}' }],
        cookie_consent_config: [{ full_config: '{"enabled":true}' }],
      },
      uploads: [
        { path: 'icon.png', data: 'aWNvbg==' },
        { path: 'unused.mp4', data: 'dmlkZW8=' },
      ],
    }, upload);

    expect(result.source).toBe('self-hosted');
    expect(result.migratedMedia).toBe(3);
    expect(result.skippedUploads).toBe(1);
    expect(upload).toHaveBeenCalledTimes(3);
    expect(result.backup).not.toHaveProperty('tables');
    expect(result.backup).not.toHaveProperty('uploads');
    expect(JSON.stringify(result.backup)).not.toContain('password_hash');
    expect(result.backup).toMatchObject({
      format: 'orbitpage-managed-page',
      runtimeVersion: '4.7.0',
      source: { username: 'self-hosted' },
      content: {
        profile: {
          name: 'Paolo',
          social_links: { github: 'https://github.com/example' },
          avatar: 'https://media.example/backup-import-content-profile-avatar',
          appearance: {
            avatarShape: 'round',
            cardBackgroundImage: 'https://media.example/backup-import-content-profile-appearance-cardbackgroundimage',
          },
        },
        links: [{
          id: 'link-1',
          description: 'icon.png',
          hideUrl: true,
          showCopyButton: true,
          iconSize: 64,
          icon: 'https://media.example/backup-import-content-links-0-icon',
        }],
        theme: { primary: '#167d91' },
        consentConfig: { enabled: true },
      },
    });
    const restored = prepareSelfHostedRestoreBackup(result.backup);
    expect(restored).toMatchObject({ tables: { links: [{ show_copy_button: 1, icon_size: 64 }] } });
  });

  it('keeps supported managed backups portable', async () => {
    const backup = {
      format: 'orbitpage-managed-page',
      schemaVersion: 1,
      runtimeVersion: '4.7.0',
      createdAt: '2026-07-16T14:35:34.176Z',
      source: { username: 'paolo' },
      content: { profile: {}, links: [], theme: {}, consentConfig: {} },
    };
    const result = await prepareHostedRestoreBackup(backup, vi.fn());
    expect(result.source).toBe('managed');
    expect(result.backup).toEqual(backup);
  });

  it('keeps discovery TXT files when restoring a current managed backup', async () => {
    const backup = {
      format: 'orbitpage-managed-page',
      schemaVersion: 2,
      runtimeVersion: '4.7.0',
      createdAt: '2026-07-16T14:35:34.176Z',
      source: { username: 'paolo' },
      includedSections: ['discovery'],
      content: {
        textFiles: [{
          key: 'robots',
          path: '/robots.txt',
          content: 'User-agent: *\nDisallow: /private\n',
          isCustom: false,
          createdAt: '2026-07-16T14:35:34.176Z',
          updatedAt: '2026-07-16T14:35:34.176Z',
        }],
      },
    };

    const result = await prepareHostedRestoreBackup(backup, vi.fn());

    expect(result.backup).toEqual(backup);
    expect(result.backup).toMatchObject({ includedSections: ['discovery'] });
  });

  it('converts only selected OSS sections and skips media migration when media is excluded', async () => {
    const upload = vi.fn();
    const source = {
      schemaVersion: 1,
      appVersion: '4.7.0',
      createdAt: '2026-07-16T14:35:34.176Z',
      tables: {
        profile_data: [{ name: 'Selected', avatar: '/uploads/avatar.png' }],
        links: [{ id: 'not-selected', title: 'Link' }],
        theme_config: [{ full_config: '{"primary":"#167d91"}' }],
        cookie_consent_config: [{ full_config: '{"enabled":true}' }],
      },
      uploads: [{ path: 'avatar.png', data: 'YXZhdGFy' }],
    };

    const result = await prepareHostedRestoreBackup(source, upload, ['profile']);

    expect(result.backup).toMatchObject({
      schemaVersion: 2,
      includedSections: ['profile'],
      content: { profile: { name: 'Selected', avatar: '/uploads/avatar.png' } },
    });
    expect((result.backup as { content: Record<string, unknown> }).content).not.toHaveProperty('links');
    expect(upload).not.toHaveBeenCalled();
    expect(result.skippedUploads).toBe(1);
  });

  it('detects sections in legacy and selective backups', () => {
    expect(inspectOrbitPageBackup({
      schemaVersion: 2,
      includedSections: ['profile', 'media'],
      tables: { profile_data: [] },
      uploads: [],
    })).toEqual({ source: 'self-hosted', sections: ['profile', 'media'] });

    expect(inspectOrbitPageBackup({
      format: 'orbitpage-managed-page',
      schemaVersion: 1,
      runtimeVersion: '4.7.0',
      createdAt: '2026-07-16T14:35:34.176Z',
      source: { username: 'legacy' },
      content: { profile: {}, links: [], theme: {}, consentConfig: {} },
    }).sections).toEqual(['profile', 'links', 'theme', 'privacy']);
  });

  it('converts current SaaS backups into selective self-hosted database rows', () => {
    const backup = prepareSelfHostedRestoreBackup({
      format: 'orbitpage-managed-page',
      schemaVersion: 3,
      runtimeVersion: '4.20.0',
      createdAt: '2026-09-09T10:00:00.000Z',
      source: { username: 'paolo', revision: 12 },
      includedSections: ['profile', 'links', 'pages', 'theme'],
      content: {
        profile: { name: 'Paolo', bio: 'Managed backup', showAvatar: false, socialLinks: { github: 'https://github.com/example' } },
        links: [{ id: 'link-1', title: 'GitHub', url: 'https://github.com/example', isActive: true }],
        subpages: [{ id: 'page-1', slug: 'work', title: 'Work', links: [], enabled: true }],
        theme: { primary: '#167d91', background: '#ffffff', foreground: '#111827' },
      },
    }, ['profile', 'links', 'pages']);

    expect(backup).toMatchObject({
      schemaVersion: 2,
      includedSections: ['profile', 'links', 'pages'],
      uploads: [],
      tables: {
        profile_data: [{ name: 'Paolo', show_avatar: 0, social_links: '{"github":"https://github.com/example"}' }],
        links: [{ id: 'link-1', title: 'GitHub', sort_order: 0, is_active: 1 }],
        subpages_config: [{ id: 1 }],
      },
    });
    expect((backup as { tables: Record<string, unknown> }).tables).not.toHaveProperty('theme_config');
  });

  it('rejects unknown backup formats', async () => {
    await expect(prepareHostedRestoreBackup({ hello: 'world' }, vi.fn())).rejects.toThrow(
      'This is not a supported OrbitPage backup.',
    );
  });
});
