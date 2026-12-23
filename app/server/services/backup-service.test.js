import { describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  BACKUP_SCHEMA_VERSION,
  SELECTIVE_BACKUP_SCHEMA_VERSION,
  BACKUP_TABLES,
  createApplicationBackup,
  listBackupImages,
  restoreApplicationBackup,
  stageUploads,
} from './backup-service.js';

const makeTempUploadsDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'orbitpage-backup-'));
const pngBytes = (suffix = '') => Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from(suffix),
]);
const avifBytes = () => Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66]);

describe('backup service', () => {
  it('lists only images that can be added to a portable backup', () => {
    const uploadsPath = makeTempUploadsDir();
    fs.mkdirSync(path.join(uploadsPath, 'covers'));
    fs.writeFileSync(path.join(uploadsPath, 'avatar.png'), pngBytes());
    fs.writeFileSync(path.join(uploadsPath, 'covers', 'hero.webp'), Buffer.from('image'));
    fs.writeFileSync(path.join(uploadsPath, 'intro.mp4'), Buffer.from('video'));

    expect(listBackupImages(uploadsPath).map(({ path: imagePath }) => imagePath)).toEqual([
      'avatar.png',
      'covers/hero.webp',
    ]);
    expect(listBackupImages(uploadsPath, { includeData: true })).toEqual([
      { path: 'avatar.png', sizeBytes: pngBytes().length, data: pngBytes().toString('base64') },
      { path: 'covers/hero.webp', sizeBytes: 5, data: Buffer.from('image').toString('base64') },
    ]);
    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it('exports all application tables and upload files', async () => {
    const uploadsPath = makeTempUploadsDir();
    fs.mkdirSync(path.join(uploadsPath, 'covers'));
    fs.writeFileSync(path.join(uploadsPath, 'avatar.png'), Buffer.from('avatar'));
    fs.writeFileSync(path.join(uploadsPath, 'covers', 'hero.webp'), Buffer.from('hero'));

    const dbAll = vi.fn(async (sql) => {
      const table = BACKUP_TABLES.find((name) => sql.includes(`FROM ${name}`));
      return table === 'profile_data' ? [{ id: 1, name: 'Paolo' }] : [];
    });

    const backup = await createApplicationBackup({
      appVersion: '4.3.17',
      dbAll,
      uploadsPath,
    });

    expect(backup.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(backup.appVersion).toBe('4.3.17');
    expect(backup.tables.profile_data).toEqual([{ id: 1, name: 'Paolo' }]);
    expect(Object.keys(backup.tables)).toEqual(BACKUP_TABLES);
    expect(backup.uploads).toEqual([
      { path: 'avatar.png', data: Buffer.from('avatar').toString('base64') },
      { path: 'covers/hero.webp', data: Buffer.from('hero').toString('base64') },
    ]);

    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it('restores tables and replaces upload files', async () => {
    const uploadsPath = makeTempUploadsDir();
    fs.writeFileSync(path.join(uploadsPath, 'stale.png'), Buffer.from('stale'));
    const dbRun = vi.fn().mockResolvedValue({ changes: 1 });

    await restoreApplicationBackup({
      backup: {
        schemaVersion: BACKUP_SCHEMA_VERSION,
        tables: {
          admin_users: [{ id: 1, username: 'admin', password_hash: 'hash', salt: 'salt' }],
          profile_data: [{ id: 1, name: 'Restored' }],
          links: [],
          theme_config: [],
          cookie_consent_config: [],
        },
        uploads: [
          { path: 'avatar.png', data: pngBytes('restored').toString('base64') },
        ],
      },
      dbRun,
      uploadsPath,
    });

    expect(dbRun).toHaveBeenCalledWith('DELETE FROM admin_users');
    expect(dbRun).toHaveBeenCalledWith('DELETE FROM personal_api_tokens');
    expect(dbRun).toHaveBeenCalledWith(
      'INSERT INTO profile_data (id, name) VALUES (?, ?)',
      [1, 'Restored'],
    );
    expect(fs.existsSync(path.join(uploadsPath, 'stale.png'))).toBe(false);
    expect(fs.readFileSync(path.join(uploadsPath, 'avatar.png'))).toEqual(pngBytes('restored'));

    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it('restores an AVIF file only when its container brand is valid', async () => {
    const uploadsPath = makeTempUploadsDir();
    const dbRun = vi.fn().mockResolvedValue({ changes: 1 });
    const backup = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      tables: { admin_users: [], profile_data: [], links: [], theme_config: [], cookie_consent_config: [] },
      uploads: [{ path: 'avatar.avif', data: avifBytes().toString('base64') }],
    };

    await restoreApplicationBackup({ backup, dbRun, uploadsPath });
    expect(fs.readFileSync(path.join(uploadsPath, 'avatar.avif'))).toEqual(avifBytes());
    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it('exports only selected sections using the selective schema', async () => {
    const uploadsPath = makeTempUploadsDir();
    fs.writeFileSync(path.join(uploadsPath, 'avatar.png'), Buffer.from('avatar'));
    const dbAll = vi.fn(async () => [{ id: 1 }]);

    const backup = await createApplicationBackup({
      appVersion: '4.7.0',
      dbAll,
      uploadsPath,
      sections: ['profile', 'media'],
    });

    expect(backup.schemaVersion).toBe(SELECTIVE_BACKUP_SCHEMA_VERSION);
    expect(backup.includedSections).toEqual(['profile', 'media']);
    expect(Object.keys(backup.tables)).toEqual(['profile_data']);
    expect(backup.uploads).toHaveLength(1);
    expect(dbAll).toHaveBeenCalledTimes(1);

    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it('restores selected legacy sections without touching excluded data or uploads', async () => {
    const uploadsPath = makeTempUploadsDir();
    fs.writeFileSync(path.join(uploadsPath, 'keep.png'), Buffer.from('keep'));
    const dbRun = vi.fn().mockResolvedValue({ changes: 1 });

    await restoreApplicationBackup({
      backup: {
        schemaVersion: BACKUP_SCHEMA_VERSION,
        tables: {
          profile_data: [{ id: 1, name: 'Restored' }],
          links: [{ id: 2, title: 'Do not restore' }],
        },
        uploads: [],
      },
      sections: ['profile'],
      dbRun,
      uploadsPath,
    });

    expect(dbRun).toHaveBeenCalledWith('DELETE FROM profile_data');
    expect(dbRun).not.toHaveBeenCalledWith('DELETE FROM links');
    expect(dbRun).not.toHaveBeenCalledWith('DELETE FROM admin_users');
    expect(dbRun).not.toHaveBeenCalledWith('DELETE FROM personal_api_tokens');
    expect(fs.readFileSync(path.join(uploadsPath, 'keep.png'), 'utf8')).toBe('keep');

    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it('rejects restoring a section that is absent from a selective backup', async () => {
    await expect(restoreApplicationBackup({
      backup: {
        schemaVersion: SELECTIVE_BACKUP_SCHEMA_VERSION,
        includedSections: ['profile'],
        tables: { profile_data: [] },
        uploads: [],
      },
      sections: ['links'],
      dbRun: vi.fn(),
      uploadsPath: makeTempUploadsDir(),
    })).rejects.toThrow('Backup does not contain section: links');
  });

  it('rejects unsafe upload paths before deleting existing files', async () => {
    const uploadsPath = makeTempUploadsDir();
    fs.writeFileSync(path.join(uploadsPath, 'keep.png'), Buffer.from('keep'));

    await expect(
      restoreApplicationBackup({
        backup: {
          schemaVersion: BACKUP_SCHEMA_VERSION,
          tables: {},
          uploads: [{ path: '../escape.png', data: Buffer.from('bad').toString('base64') }],
        },
        dbRun: vi.fn(),
        uploadsPath,
      }),
    ).rejects.toThrow('Unsafe backup upload path');
    expect(fs.existsSync(path.join(uploadsPath, 'keep.png'))).toBe(true);

    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it.each([
    ['active HTML', { path: 'payload.html', data: Buffer.from('<script>alert(1)</script>').toString('base64') }, 'Unsupported backup media type'],
    ['mismatched content', { path: 'photo.png', data: Buffer.from('<svg/>').toString('base64') }, 'does not match its extension'],
    ['invalid AVIF brand', { path: 'photo.avif', data: Buffer.from('00000018667479706d69663161766966', 'hex').toString('base64') }, 'does not match its extension'],
    ['malformed base64', { path: 'photo.png', data: 'not-base64!' }, 'Invalid base64 backup media'],
  ])('rejects %s without replacing live uploads', async (_label, upload, expectedError) => {
    const uploadsPath = makeTempUploadsDir();
    fs.writeFileSync(path.join(uploadsPath, 'keep.png'), pngBytes('keep'));

    await expect(restoreApplicationBackup({
      backup: { schemaVersion: BACKUP_SCHEMA_VERSION, tables: {}, uploads: [upload] },
      dbRun: vi.fn().mockResolvedValue({ changes: 1 }),
      uploadsPath,
    })).rejects.toThrow(expectedError);
    expect(fs.readFileSync(path.join(uploadsPath, 'keep.png'))).toEqual(pngBytes('keep'));

    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it('keeps the previous upload directory when a deferred restore is rolled back', async () => {
    const uploadsPath = makeTempUploadsDir();
    fs.writeFileSync(path.join(uploadsPath, 'keep.png'), pngBytes('keep'));
    const result = await restoreApplicationBackup({
      backup: {
        schemaVersion: BACKUP_SCHEMA_VERSION,
        tables: {},
        uploads: [{ path: 'new.png', data: pngBytes('new').toString('base64') }],
      },
      dbRun: vi.fn().mockResolvedValue({ changes: 1 }),
      uploadsPath,
      deferMediaCommit: true,
    });

    result.mediaRestore.activate();
    result.mediaRestore.rollback();
    expect(fs.existsSync(path.join(uploadsPath, 'new.png'))).toBe(false);
    expect(fs.readFileSync(path.join(uploadsPath, 'keep.png'))).toEqual(pngBytes('keep'));

    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });

  it.each([null, '', ['import-' + 'e'.repeat(32)], 'import-invalid', 'import-' + 'e'.repeat(32) + '/nested']
    .map(mediaDirectory => ({ mediaDirectory })))(
    'rejects invalid migration directory $mediaDirectory before staging files or changing tables',
    async ({ mediaDirectory }) => {
      const root = makeTempUploadsDir();
      const dbRun = vi.fn();
      try {
        await expect(restoreApplicationBackup({
          backup: { schemaVersion: 2, includedSections: ['media'], tables: {}, mediaDirectory, uploads: [] },
          dbRun, uploadsPath: path.join(root, 'uploads'),
        })).rejects.toThrow('Invalid migration directory');
        expect(dbRun).not.toHaveBeenCalled();
        expect(fs.readdirSync(root)).toEqual([]);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    },
  );

  it('preserves a reserved migration name even when its link target is missing', async () => {
    const uploadsPath = makeTempUploadsDir();
    const mediaDirectory = 'import-' + 'b'.repeat(32);
    const reserved = path.join(uploadsPath, mediaDirectory);
    try {
      fs.symlinkSync(path.join(uploadsPath, 'missing'), reserved, 'junction');
      const { mediaRestore } = await restoreApplicationBackup({
        backup: { schemaVersion: 2, includedSections: ['media'], tables: {}, mediaDirectory, uploads: [] },
        dbRun: vi.fn(), uploadsPath, deferMediaCommit: true,
      });
      expect(() => mediaRestore.activate()).toThrow('Migration directory already exists');
      mediaRestore.rollback();
      expect(fs.lstatSync(reserved).isSymbolicLink()).toBe(true);
      expect(fs.readdirSync(uploadsPath)).toEqual([mediaDirectory]);
    } finally {
      fs.rmSync(uploadsPath, { recursive: true, force: true });
    }
  });

  it('counts existing uploads and private files against the migration quota', async () => {
    const root = makeTempUploadsDir();
    const uploadsPath = path.join(root, 'uploads');
    const shopPath = path.join(root, 'shop-files');
    const dbRun = vi.fn();
    try {
      vi.stubEnv('UPLOAD_STORAGE_QUOTA_MB', '1');
      for (const dir of [uploadsPath, shopPath]) {
        fs.mkdirSync(dir);
        fs.writeFileSync(path.join(dir, 'keep'), Buffer.alloc(512 * 1024));
      }
      await expect(restoreApplicationBackup({
        backup: {
          schemaVersion: 2, includedSections: ['media'], tables: {}, mediaDirectory: 'import-' + 'a'.repeat(32),
          uploads: [{ path: 'image.png', data: pngBytes().toString('base64') }],
        },
        dbRun, uploadsPath,
      })).rejects.toThrow('Backup media exceeds the configured size limit');
      expect(dbRun).not.toHaveBeenCalled();
      expect(fs.readdirSync(uploadsPath)).toEqual(['keep']);
      expect(fs.readdirSync(shopPath)).toEqual(['keep']);
    } finally {
      vi.unstubAllEnvs();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('rolls back only newly imported media and refuses to replace an existing namespace', async () => {
    const uploadsPath = makeTempUploadsDir();
    const mediaDirectory = 'import-' + 'e'.repeat(32);
    const existing = path.join(uploadsPath, 'keep.png');
    fs.writeFileSync(existing, pngBytes('protected'));
    const options = {
      backup: {
        schemaVersion: 2, includedSections: ['media'], tables: {}, mediaDirectory,
        uploads: [{ path: 'keep.png', data: pngBytes('import').toString('base64') }],
      },
      dbRun: vi.fn().mockResolvedValue({ changes: 1 }), uploadsPath, deferMediaCommit: true,
    };
    try {
      const first = await restoreApplicationBackup(options);
      first.mediaRestore.activate();
      const second = await restoreApplicationBackup(options);
      expect(() => second.mediaRestore.activate()).toThrow('already exists');
      second.mediaRestore.rollback();
      expect(fs.readFileSync(path.join(uploadsPath, mediaDirectory, 'keep.png'))).toEqual(pngBytes('import'));
      first.mediaRestore.rollback();
      expect(fs.existsSync(path.join(uploadsPath, mediaDirectory))).toBe(false);
      expect(fs.readFileSync(existing)).toEqual(pngBytes('protected'));
    } finally {
      fs.rmSync(uploadsPath, { recursive: true, force: true });
    }
  });

  it('replaces old public uploads with an empty tree and can roll back', () => {
    const uploadsPath = makeTempUploadsDir();
    fs.writeFileSync(path.join(uploadsPath, 'old.png'), pngBytes('old'));

    const rolledBack = stageUploads({ uploadsPath, uploads: [] });
    rolledBack.activate();
    expect(fs.existsSync(path.join(uploadsPath, 'old.png'))).toBe(false);
    rolledBack.rollback();
    expect(fs.existsSync(path.join(uploadsPath, 'old.png'))).toBe(true);

    const committed = stageUploads({ uploadsPath, uploads: [] });
    committed.activate();
    committed.finalize();
    expect(fs.existsSync(path.join(uploadsPath, 'old.png'))).toBe(false);
    expect(fs.readdirSync(uploadsPath)).toEqual([]);

    fs.rmSync(uploadsPath, { recursive: true, force: true });
  });
});
