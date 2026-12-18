import { type BackupSectionId, BACKUP_SECTION_IDS, MANAGED_BACKUP_SECTION_IDS, inspectOrbitPageBackup, prepareSelfHostedRestoreBackup } from './hosted-backup-import';

export const MAX_PORTABLE_BACKUP_BYTES = 256 * 1024 * 1024;

const IMAGE_EXTENSION = /\.(?:avif|gif|jpe?g|png|webp|mp4|webm)$/i;
const MAX_IMAGES = 500;

export type PortableImage = {
  path: string;
  bytes: Uint8Array;
  reference?: string;
};

type JsonRecord = Record<string, unknown>;

function safeImagePath(value: string) {
  const path = value;
  if (!path || path.startsWith('/') || path.includes('\\') || Array.from(path).some(character => character.charCodeAt(0) < 32) || /[:*?"<>|]/.test(path) || /^[a-z]:/i.test(path) || path.split('/').some((part) => !part || part === '.' || part === '..') || !IMAGE_EXTENSION.test(path)) {
    throw new Error(`Invalid backup image path: ${value}`);
  }
  return path;
}

// Files can also occur inside serialized blocks, menu, appearance and subpage data.
function mapReferences(value: unknown, resolve: (key: string, value: string) => string): unknown {
  if (typeof value === 'string') {
    if (/^\s*[[{]/.test(value)) {
      let parsed: unknown;
      try { parsed = JSON.parse(value); } catch { return value; }
      const rewritten = JSON.stringify(mapReferences(parsed, resolve));
      return rewritten === JSON.stringify(parsed) ? value : rewritten;
    }
    const match = /^(?:https?:\/\/[^/]+)?\/?(?:uploads\/([^?#]+)|(?:api\/orbitpage\/assets\/)?(tenants\/[^/]+\/pages\/[^?#]+))(?:[?#].*)?$/i.exec(value);
    if (!match) return value;
    if (match[1] && /^https?:/i.test(value) && new URL(value).origin !== globalThis.location?.origin) return value;
    return resolve(decodeURIComponent(match[1] || match[2]), value);
  }
  if (Array.isArray(value)) return value.map((entry) => mapReferences(entry, resolve));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, mapReferences(entry, resolve)]));
  }
  return value;
}

const SECTION_TABLES = {
  profile: ['profile_data'], links: ['links', 'campaign_links'], pages: ['subpages_config'],
  menu: ['menu_config'], theme: ['theme_config'], privacy: ['cookie_consent_config'],
  discovery: ['text_files', 'sitemap_config'], media: [], accounts: [], shop: [],
};
const PAGE_TABLES = Object.values(SECTION_TABLES).flat();

function validateTable(key: string, value: unknown) {
  if (!Array.isArray(value)) throw new Error('Missing page section.');
  for (const row of value) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Invalid row.');
    if (key === 'profile_data') {
      for (const field of ['social_links', 'appearance']) {
        if (row[field] && typeof JSON.parse(row[field]) !== 'object') throw new Error('Invalid profile.');
      }
    }
    if (key === 'links' && row.text_items && !Array.isArray(JSON.parse(row.text_items))) throw new Error('Invalid text block.');
    if (row.full_config != null) {
      const config = JSON.parse(row.full_config);
      if (!config || typeof config !== 'object' || Array.isArray(config) !== ['campaign_links', 'subpages_config'].includes(key)) {
        throw new Error('Invalid page section.');
      }
    }
  }
}

function validatePageBackup(backup: JsonRecord) {
  const { sections } = inspectOrbitPageBackup(backup);
  const tables = backup.tables as JsonRecord;
  if (!tables || sections.some(section => section === 'accounts' || section === 'shop') ||
      !MANAGED_BACKUP_SECTION_IDS.every(section => sections.includes(section)) ||
      PAGE_TABLES.some(key => !Array.isArray(tables[key])) ||
      Object.keys(tables).some(key => !PAGE_TABLES.includes(key)) || backup.shopFiles) {
    throw new Error('Incomplete page backup.');
  }
  for (const key of PAGE_TABLES) validateTable(key, tables[key]);
}

// Only bundle the files actually used by the page. A missing file invalidates the export.
export function pageMediaKeys(value: unknown) {
  const keys = new Set<string>();
  mapReferences(value, (key, original) => { keys.add(key); return original; });
  return keys;
}

function bytesFromBase64(value: string) {
  const binary = globalThis.atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function base64FromBytes(value: Uint8Array) {
  let binary = '';
  for (let offset = 0; offset < value.length; offset += 0x8000) {
    binary += String.fromCharCode(...value.subarray(offset, offset + 0x8000));
  }
  return globalThis.btoa(binary);
}

export function embeddedBackupImages(backup: unknown): PortableImage[] {
  if (!backup || typeof backup !== 'object' || !Array.isArray((backup as JsonRecord).uploads)) return [];
  return ((backup as JsonRecord).uploads as unknown[]).flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const { path, data } = entry as JsonRecord;
    if (typeof path !== 'string' || typeof data !== 'string' || !IMAGE_EXTENSION.test(path)) return [];
    return [{ path: safeImagePath(path), bytes: bytesFromBase64(data) }];
  });
}

export async function createPortableBackupArchive(input: unknown, files: readonly PortableImage[], pageOnly = false) {
  const restored = prepareSelfHostedRestoreBackup(input) as JsonRecord;
  if (pageOnly) validatePageBackup(restored);
  const keys = pageMediaKeys(restored.tables);
  const images = pageOnly ? files.filter(file => keys.has(file.reference || file.path)) : files;
  if (!pageOnly && images.length === 0) throw new Error('This backup has no images to include.');
  if (images.length > MAX_IMAGES) throw new Error(`A portable backup can contain at most ${MAX_IMAGES} images.`);

  const source = inspectOrbitPageBackup(input).source;
  const paths = new Set<string>();
  const normalized = images.map((image, index) => {
    const sourcePath = safeImagePath(image.path);
    const path = pageOnly
      ? `media-${index + 1}.${sourcePath.split('.').at(-1)?.toLowerCase()}`
      : source === 'managed'
      ? `portable/${index + 1}-${sourcePath.split('/').at(-1)}`
      : sourcePath;
    const collisionKey = path.toLowerCase();
    if (paths.has(collisionKey)) throw new Error(`Duplicate backup image path: ${path}`);
    paths.add(collisionKey);
    return { ...image, path, reference: image.reference || sourcePath };
  });
  const totalBytes = normalized.reduce((total, image) => total + image.bytes.byteLength, 0);
  if (totalBytes > MAX_PORTABLE_BACKUP_BYTES) throw new Error('Backup images exceed the portable backup size limit.');

  const replacements = new Map(normalized.map(image => [image.reference, `/uploads/${image.path}`]));
  const tables = mapReferences(restored.tables, (key, original) => {
    const target = replacements.get(key);
    if (!target && pageOnly) throw new Error('Missing media.');
    return target || original;
  });
  const sections = inspectOrbitPageBackup(restored).sections;
  const portableBackup = {
    ...restored,
    tables,
    ...(pageOnly ? { portablePage: { version: 1, source, files: normalized.length } } : {}),
    schemaVersion: 2,
    includedSections: BACKUP_SECTION_IDS.filter((section) => section === 'media' || sections.includes(section)),
    uploads: [],
  };
  const backupJson = JSON.stringify(portableBackup, null, 2);
  if (totalBytes + new TextEncoder().encode(backupJson).byteLength > MAX_PORTABLE_BACKUP_BYTES) {
    throw new Error('Portable backup exceeds the size limit.');
  }

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  zip.file('backup.json', backupJson);
  for (const image of normalized) zip.file(`uploads/${image.path}`, image.bytes);
  const archive = await zip.generateAsync({ type: 'uint8array', compression: 'STORE' });
  if (archive.byteLength > MAX_PORTABLE_BACKUP_BYTES) throw new Error('Backup exceeds the size limit.');
  return archive;
}

export async function readPortableBackupArchive(input: Blob | ArrayBuffer | Uint8Array) {
  const { default: JSZip } = await import('jszip');
  const source = input instanceof Blob ? await input.arrayBuffer() : input;
  if (source.byteLength > MAX_PORTABLE_BACKUP_BYTES) throw new Error('Backup exceeds the size limit.');
  // OrbitPage has always emitted STORE archives. Reject compressed entries before
  // CRC verification to bound memory even for a forged uncompressed size.
  const index = await JSZip.loadAsync(source);
  const entries = Object.values(index.files);
  if (entries.length > MAX_IMAGES * 2 + 2) throw new Error('Too many files.');
  for (const entry of entries) {
    if (entry.dir) continue;
    const data = (entry as typeof entry & { _data: { compression: { magic: string } } })._data;
    if (data.compression.magic !== '\x00\x00' || entry.unsafeOriginalName !== entry.name ||
        (entry.name !== 'backup.json' && !entry.name.startsWith('uploads/'))) throw new Error('Invalid archive entry.');
  }

  const declaredBytes = entries.reduce((total, entry) => {
    const size = (entry as typeof entry & { _data?: { uncompressedSize?: number } })._data?.uncompressedSize || 0;
    return total + size;
  }, 0);
  if (declaredBytes > MAX_PORTABLE_BACKUP_BYTES) throw new Error('Portable backup exceeds the size limit.');

  const zip = await JSZip.loadAsync(source, { checkCRC32: true });
  const backupEntry = zip.file('backup.json');
  if (!backupEntry) throw new Error('Portable backup is missing backup.json.');
  const backupText = await backupEntry.async('string');
  let backup: JsonRecord;
  try {
    backup = JSON.parse(backupText) as JsonRecord;
  } catch {
    throw new Error('Portable backup contains an invalid backup.json file.');
  }
  if (inspectOrbitPageBackup(backup).source !== 'self-hosted') {
    throw new Error('Portable backup.json must use the self-hosted backup format.');
  }

  const imageEntries = Object.values(zip.files).filter((entry) => !entry.dir && entry.name.startsWith('uploads/'));
  const manifest = backup.portablePage as JsonRecord | undefined;
  if (manifest) {
    validatePageBackup(backup);
    if (manifest.version !== 1 || manifest.files !== imageEntries.length) throw new Error('Incomplete page archive.');
  }
  if (!manifest && imageEntries.length === 0) throw new Error('Portable backup contains no images.');
  if (imageEntries.length > MAX_IMAGES) throw new Error(`A portable backup can contain at most ${MAX_IMAGES} images.`);

  const uploads: Array<{ path: string; data: string }> = [];
  const paths = new Set<string>();
  let totalBytes = new TextEncoder().encode(backupText).byteLength;
  for (const entry of imageEntries) {
    const originalName = entry.unsafeOriginalName || entry.name;
    if (!originalName.startsWith('uploads/')) throw new Error('Portable backup contains an unsafe image path.');
    const path = safeImagePath(originalName.slice('uploads/'.length));
    const collisionKey = path.toLowerCase();
    if (paths.has(collisionKey)) throw new Error(`Duplicate backup image path: ${path}`);
    paths.add(collisionKey);
    const bytes = await entry.async('uint8array');
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_PORTABLE_BACKUP_BYTES) throw new Error('Portable backup exceeds the size limit.');
    uploads.push({ path, data: base64FromBytes(bytes) });
  }

  if (manifest) {
    const keys = pageMediaKeys(backup.tables);
    if (keys.size !== uploads.length || uploads.some(file => !keys.has(file.path))) throw new Error('Missing media.');
  }
  const sections = inspectOrbitPageBackup(backup).sections;
  return {
    ...backup,
    schemaVersion: 2,
    includedSections: [...new Set([...sections, 'media'])],
    uploads,
  };
}

// Stage each migration in a fresh directory, preserving older page versions and unrelated uploads.
export function preparePageMigration(input: unknown, selected: BackupSectionId[]) {
  const backup = prepareSelfHostedRestoreBackup(input, selected) as JsonRecord;
  const includedSections = inspectOrbitPageBackup(backup).sections.filter(section => selected.includes(section) && section !== 'accounts' && section !== 'shop');
  const source = backup.tables as JsonRecord;
  const keysToRestore = includedSections.flatMap(section => SECTION_TABLES[section])
    .filter(key => key !== 'campaign_links' || source[key] !== undefined);
  for (const key of keysToRestore) validateTable(key, source[key]);
  const tables = Object.fromEntries(keysToRestore.map(key => [key, source[key]]));
  const referenced = pageMediaKeys(tables);
  const allUploads = backup.uploads as Array<{ path: string; data: string }>;
  const uploads = allUploads.filter(file => referenced.has(file.path));
  const directory = 'import-' + Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  const keys = new Set(uploads.map(file => safeImagePath(file.path)));
  if (keys.size !== uploads.length || keys.size !== referenced.size || (keys.size && !includedSections.includes('media'))) {
    throw new Error('Missing or duplicated media.');
  }
  return {
    schemaVersion: 2,
    includedSections,
    uploads,
    mediaDirectory: directory,
    tables: mapReferences(tables, (key, original) => keys.has(key) ? `/uploads/${directory}/${key}` : original),
  };
}
