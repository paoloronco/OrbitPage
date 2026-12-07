import type { ProfileAppearance } from './profile-appearance';
import { hasCustomProfileAvatar } from './profile-avatar';
import { normalizeProfileSocialHref, ORBITPAGE_SOCIAL_PLATFORMS } from '@orbitpage/page-schema';
import { resolveSafePublicHref } from './browser-network-policy';
import type { ProfileLayout, ProfileLayoutItem, ProfileLayoutRect } from './profile-layout';

export const PROFILE_LAYOUT_TEMPLATES = ['centered', 'portrait-left', 'portrait-right', 'compact'] as const;
export type ProfileLayoutTemplate = typeof PROFILE_LAYOUT_TEMPLATES[number];
export type TemplateProfile = {
  name: string;
  avatar: string;
  showAvatar?: boolean;
  socialLinks?: Record<string, string | undefined>;
  appearance?: ProfileAppearance;
};
export type ProfileTemplateMetrics = {
  width: number;
  textHeight: (text: string, width: number, item: 'name' | 'work' | 'location') => number;
};

/** Templates own coordinates, never the profile's content, styling or mobile layout. */
export function withDesktopProfileLayout<T extends { appearance?: ProfileAppearance }>(profile: T, layout: ProfileLayout): T {
  return { ...profile, appearance: { ...profile.appearance, layouts: { ...profile.appearance?.layouts, desktop: layout } } };
}

export function createProfileLayoutTemplate(template: ProfileLayoutTemplate, profile: TemplateProfile, metrics: ProfileTemplateMetrics): ProfileLayout {
  const width = Math.max(56, metrics.width);
  const positions: Partial<Record<ProfileLayoutItem, ProfileLayoutRect>> = {};
  const alignments: Partial<Record<ProfileLayoutItem, 'left' | 'center' | 'right'>> = {};
  const avatar = profile.showAvatar ?? hasCustomProfileAvatar(profile.avatar);
  const details = profile.appearance?.profileDetails;
  const socialCount = ORBITPAGE_SOCIAL_PLATFORMS.filter(id => resolveSafePublicHref(normalizeProfileSocialHref(id, profile.socialLinks?.[id] || ''))).length;
  const side = avatar && width >= 300 && template !== 'centered';
  const avatarSize = Math.min(192, Math.max(width * .12, Math.min(template === 'compact' ? 72 : 112, width)));
  const sideWidth = Math.max(width * .12, avatarSize);
  const sideGap = side ? 16 : 0;
  const textWidth = side ? width - sideWidth - sideGap : width;
  const textX = side && template !== 'portrait-right' ? sideWidth + sideGap : 0;
  const alignment = template === 'centered' || !side ? 'center' : 'left';
  const put = (item: ProfileLayoutItem, x: number, y: number, itemWidth: number, height: number, align: 'left' | 'center' | 'right' = alignment) => {
    positions[item] = { x: Math.round(x / width * 10_000) / 100, y: Math.round(y), width: Math.round(itemWidth / width * 10_000) / 100, height: Math.max(24, Math.min(600, Math.ceil(height))) };
    alignments[item] = align;
  };
  if (avatar) put('avatar', side ? template === 'portrait-right' ? width - sideWidth : 0 : (width - avatarSize) / 2, 0, side ? sideWidth : avatarSize, side ? sideWidth : avatarSize);
  let y = avatar && !side ? avatarSize + 12 : 0;
  const text = (item: 'name' | 'work' | 'location', value?: string) => {
    if (!value?.trim()) return;
    // The renderer stacks a surname in narrow columns; reserve both lines.
    const height = metrics.textHeight(value, textWidth, item);
    put(item, textX, y, textWidth, height);
    y += positions[item]!.height + 6;
  };
  text('name', profile.name);
  text('work', details?.primary);
  text('location', details?.secondary);
  if (side) y = Math.max(y, sideWidth + 6);
  if (socialCount) {
    const columns = Math.max(1, Math.floor((width + 12) / 48));
    put('socials', 0, y + 6, width, Math.ceil(socialCount / columns) * 48 - 12, template === 'compact' ? 'left' : 'center');
  }
  return { positions, alignments, height: Math.max(160, ...Object.values(positions).map(rect => rect.y + rect.height)) };
}
