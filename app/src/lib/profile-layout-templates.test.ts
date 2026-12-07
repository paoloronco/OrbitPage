import { describe, expect, it } from 'vitest';
import { OrbitPageProfileLayoutSchema, ORBITPAGE_SOCIAL_PLATFORMS } from '@orbitpage/page-schema';
import { hasCardLayoutOverlap } from './card-layout';
import { createProfileLayoutTemplate, PROFILE_LAYOUT_TEMPLATES, withDesktopProfileLayout } from './profile-layout-templates';

describe('profile arrangement templates', () => {
  for (const template of PROFILE_LAYOUT_TEMPLATES) {
    it(`${template} fits combinations of content without invisible placeholders or collisions`, () => {
      for (const width of [180, 300, 480, 900]) for (let mask = 0; mask < 16; mask++) for (const socialCount of [0, 1, 5, 11]) {
        const profile = { name: 'Fictional professional with a long surname', avatar: '', showAvatar: Boolean(mask & 1),
          socialLinks: Object.fromEntries(ORBITPAGE_SOCIAL_PLATFORMS.slice(0, socialCount).map(id => [id, id === 'whatsapp' ? '+391234567890' : id === 'mastodon' ? '@fictional@example.com' : 'fictional'])),
          appearance: { profileDetails: { primary: mask & 2 ? 'A long professional description' : '', secondary: mask & 4 ? 'A long city and country' : '' } } };
        if (mask & 8) profile.name = 'Alex';
        const layout = createProfileLayoutTemplate(template, profile, { width, textHeight: (text, available) => Math.ceil(text.length * 16 / available) * 38 });
        expect(OrbitPageProfileLayoutSchema.safeParse(layout).success).toBe(true);
        const positions = layout.positions!;
        for (const id of Object.keys(positions)) expect(hasCardLayoutOverlap(positions, id)).toBe(false);
        expect(Boolean(positions.avatar)).toBe(profile.showAvatar);
        expect(Boolean(positions.work)).toBe(Boolean(mask & 2));
        expect(Boolean(positions.location)).toBe(Boolean(mask & 4));
        expect(Boolean(positions.socials)).toBe(socialCount > 0);
        expect(positions.bio).toBeUndefined();
      }
    });
  }
  it('changes only the desktop profile layout and leaves both snapshots intact', () => {
    const saved = { name: 'Saved', appearance: { avatarSize: 160, layouts: { mobile: { height: 200 } }, cardLayouts: { desktop: { height: 500 } } } };
    const before = structuredClone(saved);
    const layout = { positions: { name: { x: 0, y: 0, width: 100, height: 40 } }, height: 160 };
    const next = withDesktopProfileLayout(saved, layout);
    expect(saved).toEqual(before);
    expect(next).toEqual({ ...before, appearance: { ...before.appearance, layouts: { ...before.appearance.layouts, desktop: layout } } });
    expect(next.appearance.layouts.mobile).toBe(saved.appearance.layouts.mobile);
    expect(next.appearance.cardLayouts).toBe(saved.appearance.cardLayouts);
  });
  it('does not reserve social space for unsupported or unsafe links', () => {
    const result = createProfileLayoutTemplate('centered', { name: '', avatar: '', socialLinks: { unsupported: 'example', github: 'javascript:alert(1)' } }, { width: 400, textHeight: () => 38 });
    expect(result.positions).toEqual({});
    expect(result.height).toBe(160);
  });
});
