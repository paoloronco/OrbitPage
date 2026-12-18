import {
  applyOrbitPageProfilePatch, DEFAULT_ORBITPAGE_PROFILE, parseOrbitPageBlocks, parseOrbitPageCampaignLinks,
  parseOrbitPageConsentConfig, parseOrbitPageMenu, parseOrbitPageSubpages, parseOrbitPageTheme, OrbitPageTextFilesSchema,
} from '@orbitpage/page-schema';
import { MANAGED_BACKUP_SECTION_IDS, MAX_MANAGED_BACKUP_PAYLOAD_BYTES, prepareHostedRestoreBackup, type BackupSectionId } from './hosted-backup-import';
import { pageMediaKeys, preparePageMigration } from './portable-backup';

type FileInfo = { contentType: string; sizeBytes: number };
function validMediaHeader(mime: string, data: string) {
  const header = atob(data.slice(0, 352));
  switch (mime) {
    case 'image/png': return header.startsWith('\x89PNG\r\n\x1a\n');
    case 'image/jpeg': return header.startsWith('\xff\xd8\xff');
    case 'image/gif': return /^GIF8[79]a/.test(header);
    case 'image/webp': return header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP';
    case 'image/avif': return header.slice(4, 8) === 'ftyp' && /avi[fs]/.test(header);
    case 'video/mp4': return header.slice(4, 8) === 'ftyp';
    case 'video/webm': return header.startsWith('\x1a\x45\xdf\xa3');
    default: return false;
  }
}

export type BackupPreview = {
  files: number;
  unused: number;
  links: number;
  pages: number;
  campaigns: number;
  blockers: string[];
  optimize: boolean;
  incompatible: BackupSectionId[];
};

export async function previewPageImport(
  input: unknown,
  sections: BackupSectionId[],
  hosted = false,
  validate?: (backup: unknown, media: FileInfo[]) => Promise<{ blockers: string[] }>,
): Promise<BackupPreview> {
  const media: FileInfo[] = [];
  const incompatible: BackupSectionId[] = [];
  let optimize = false;
  const empty = { files: 0, unused: 0, links: 0, pages: 0, campaigns: 0, blockers: [], optimize, incompatible };
  if (!MANAGED_BACKUP_SECTION_IDS.some(section => sections.includes(section))) {
    return { ...empty, blockers: ['Select a page section.'] };
  }
  const prepared = await prepareHostedRestoreBackup(input, async file => {
    const sizeBytes = Math.floor(file.base64.replace(/=+$/, '').length * 3 / 4);
    if (!sizeBytes || !validMediaHeader(file.mimeType, file.base64)) {
      if (!incompatible.includes('media')) incompatible.push('media');
    }
    const resize = hosted && file.mimeType.startsWith('image/') && sizeBytes > 2 * 1024 * 1024;
    optimize ||= resize;
    media.push({ contentType: file.mimeType, sizeBytes: resize ? 2 * 1024 * 1024 : sizeBytes });
    return `/preview/${media.length}/${encodeURIComponent(file.fileName)}`;
  }, sections);
  const content = prepared.backup.content as Record<string, unknown>;
  const count = (value: unknown) => Array.isArray(value) ? value.length : 0;
  const blockers: string[] = [];
  if (pageMediaKeys(content).size) blockers.push('Missing files. Include uploaded media or download a new page backup at the source.');
  const checks: Partial<Record<BackupSectionId, () => unknown>> = {
    profile: () => applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, content.profile),
    theme: () => parseOrbitPageTheme(content.theme),
    pages: () => parseOrbitPageSubpages(content.subpages),
    links: () => {
      parseOrbitPageBlocks(content.links);
      if (content.campaignLinks) parseOrbitPageCampaignLinks(content.campaignLinks);
    },
    menu: () => parseOrbitPageMenu(content.menu),
    privacy: () => parseOrbitPageConsentConfig(content.consentConfig),
    discovery: () => OrbitPageTextFilesSchema.parse(content.textFiles),
  };
  for (const section of sections) {
    try { checks[section]?.(); } catch { incompatible.push(section); }
  }
  if (!blockers.length && !incompatible.length) preparePageMigration(input, sections);
  if (validate && !blockers.length && !incompatible.length) {
    if (hosted && new TextEncoder().encode(JSON.stringify(prepared.backup)).byteLength > MAX_MANAGED_BACKUP_PAYLOAD_BYTES) {
      blockers.push('Page data exceeds the import limit. Select fewer sections.');
    } else {
      blockers.push(...(await validate(hosted ? prepared.backup : undefined, media)).blockers);
    }
  }
  return {
    files: media.length, unused: prepared.skippedUploads, links: count(content.links),
    pages: count(content.subpages), campaigns: count(content.campaignLinks), blockers, optimize, incompatible,
  };
}
