import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ORBITPAGE_PROFILE,
  DEFAULT_ORBITPAGE_THEME,
  DEFAULT_ORBITPAGE_CONSENT_CONFIG,
  OrbitPageValidationError,
  OrbitPageProfileAppearanceSchema,
  ORBITPAGE_CARD_PRESETS,
  ORBITPAGE_PROFILE_CARD_LAYOUT_ID,
  ORBITPAGE_THEME_PRESETS,
  applyOrbitPageProfilePatch,
  normalizeOrbitPageSocialHref,
  normalizeOrbitPageTheme,
  normalizeStoredOrbitPageBlocks,
  normalizeProfileSocialHref,
  profileSocialIdentifier,
  parseOrbitPageBlockStylePatch,
  parseOrbitPageBlocks,
  parseOrbitPageTheme,
  parseOrbitPageSubpages,
  parseOrbitPageConsentConfig,
  isOrbitPageThemePresetConfiguration,
} from '@orbitpage/page-schema';

it('roundtrips optional arrangement selection and rejects unknown template IDs', () => {
  for (const layoutTemplate of ['centered', 'portrait-left', 'portrait-right', 'compact', null]) {
    const appearance = { layoutTemplate, layouts: { desktop: { height: 240 } } };
    expect(OrbitPageProfileAppearanceSchema.parse(JSON.parse(JSON.stringify(appearance)))).toEqual(appearance);
  }
  expect(OrbitPageProfileAppearanceSchema.parse({})).toEqual({});
  expect(OrbitPageProfileAppearanceSchema.safeParse({ layoutTemplate: 'unknown' }).success).toBe(false);
});
import { themePresets } from './theme-presets';
import { cardThemePresets } from './card-theme-presets';

describe('canonical page schema boundary', () => {
  it.each([undefined, false, true])('preserves the opt-in copy button across page and editor boundaries (%s)', (showCopyButton) => {
    const blocks = parseOrbitPageBlocks([{ id: 'copy', title: 'Website', showCopyButton }]);
    expect(normalizeStoredOrbitPageBlocks(blocks)[0].showCopyButton).toBe(showCopyButton);
    expect(() => parseOrbitPageBlocks([{ id: 'copy', showCopyButton: 'true' }])).toThrow();
  });

  it('preserves separator arrangements at write and public boundaries and rejects invalid positions', () => {
    for (const linePosition of ['inline', 'above', 'below']) {
      const saved = parseOrbitPageBlocks([{ id: 'separator', type: 'separator', title: 'Section', content: JSON.stringify({ boxed: true, linePosition }) }]);
      expect(JSON.parse(normalizeStoredOrbitPageBlocks(saved)[0].content || '{}')).toEqual({ boxed: true, linePosition });
    }
    const legacy = parseOrbitPageBlocks([{ id: 'separator', type: 'separator', title: 'Section', content: '{"boxed":true}' }]);
    expect(JSON.parse(legacy[0].content || '{}')).toEqual({ boxed: true, linePosition: 'inline' });
    expect(() => parseOrbitPageBlocks([{ id: 'separator', type: 'separator', content: '{"linePosition":"invalid"}' }])).toThrow();
  });

  it('preserves resolved map URLs through write validation and public normalization', () => {
    const block = { id: 'map', type: 'map', content: JSON.stringify({
      mapUrl: 'https://maps.app.goo.gl/test', resolvedUrl: 'https://www.google.com/maps/place/Torino',
      resolvedSource: '||https://maps.app.goo.gl/test',
    }) };
    const saved = parseOrbitPageBlocks([block]);
    expect(JSON.parse(normalizeStoredOrbitPageBlocks(saved)[0].content || '{}').resolvedUrl).toBe('https://www.google.com/maps/place/Torino');
    expect(() => parseOrbitPageBlocks([{ ...block, content: JSON.stringify({ resolvedUrl: 'http://127.0.0.1/admin' }) }])).toThrow();
  });
  it.each([
    () => applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, { ownerUid: 'unexpected' }),
    () => parseOrbitPageTheme({ ...DEFAULT_ORBITPAGE_THEME, background: 'invalid' }),
    () => parseOrbitPageBlocks([{ id: 'video', type: 'video', content: '{broken' }]),
    () => parseOrbitPageBlocks([{ id: 'duplicate', type: 'link' }, { id: 'duplicate', type: 'link' }]),
    () => parseOrbitPageBlocks({ links: [] }),
    () => parseOrbitPageSubpages([{ slug: 'menu', title: 'Reserved' }]),
    () => parseOrbitPageSubpages([{ slug: 'about', title: 'About' }, { slug: 'about', title: 'Duplicate' }]),
    () => parseOrbitPageSubpages({ pages: [] }),
    () => parseOrbitPageConsentConfig({ ...DEFAULT_ORBITPAGE_CONSENT_CONFIG, unexpected: true }),
    () => parseOrbitPageBlockStylePatch({ backgroundColor: 'invalid' }),
  ])('identifies invalid editor input with a recoverable validation error (%#)', (parse) => {
    expect(parse).toThrow(OrbitPageValidationError);
  });

  it('accepts more than 150 blocks without a count quota', () => {
    const blocks = Array.from({ length: 201 }, (_, index) => ({ id: `block-${index}`, type: 'link', title: `Block ${index}` }));
    expect(parseOrbitPageBlocks(blocks)).toHaveLength(201);
  });

  it('keeps machine-readable publishing opt-in and normalizes both key styles', () => {
    expect(DEFAULT_ORBITPAGE_PROFILE.machine_readable_enabled).toBe(0);
    expect(applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, { machineReadableEnabled: true }))
      .toMatchObject({ machine_readable_enabled: 1 });
  });

  it('rejects arbitrary agent fields at profile, theme, block and patch boundaries', () => {
    expect(() => applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      bio: 'Valid update',
      ownerUid: 'attacker-controlled',
    })).toThrow(/unrecognized|unsupported/i);

    expect(() => parseOrbitPageTheme({
      ...DEFAULT_ORBITPAGE_THEME,
      rawCss: 'body { display: none }',
    })).toThrow(/unrecognized|unsupported/i);

    expect(() => parseOrbitPageBlocks([{
      id: 'unsafe',
      type: 'link',
      title: 'Unsafe',
      arbitraryAgentField: { nested: true },
    }])).toThrow(/unrecognized|unsupported/i);

    expect(() => parseOrbitPageBlockStylePatch({
      backgroundColor: '#112233',
      title: 'This endpoint cannot edit content',
    })).toThrow(/unrecognized|unsupported/i);
  });

  it('rejects unsafe URLs and malformed structured block content', () => {
    expect(() => parseOrbitPageBlocks([{
      id: 'private',
      type: 'link',
      title: 'Private service',
      url: 'http://127.0.0.1:8080/admin',
    }])).toThrow(/public HTTP|relative-path/i);

    expect(() => parseOrbitPageBlocks([{
      id: 'video',
      type: 'video',
      title: 'Video',
      content: JSON.stringify({
        mediaUrl: 'https://cdn.example.com/video.mp4',
        executable: 'not-supported',
      }),
    }])).toThrow(/unrecognized|invalid video/i);

    expect(() => parseOrbitPageBlocks([{
      id: 'unsafe-navigation',
      type: 'internal_links',
      title: 'Explore',
      content: JSON.stringify({
        items: [{ id: 'outside', kind: 'page', path: '//attacker.test', label: 'Leave' }],
      }),
    }])).toThrow(/invalid internal-links|items\.0\.path|must match pattern/i);
  });

  it('normalizes legacy stored blocks and backgrounds without weakening write validation', () => {
    const legacyEvent = {
      id: 'legacy-event',
      type: 'event',
      content: JSON.stringify({ badge: 'Live', buttonLabel: 'Book' }),
    };
    const legacyTheme = {
      ...DEFAULT_ORBITPAGE_THEME,
      backgroundMedia: {
        ...DEFAULT_ORBITPAGE_THEME.backgroundMedia,
        type: 'image',
        mediaUrl: 'https://cdn.example.com/background.jpg',
      },
    };

    expect(JSON.parse(normalizeStoredOrbitPageBlocks([legacyEvent])[0].content || '{}'))
      .not.toHaveProperty('badge');
    expect(normalizeOrbitPageTheme(legacyTheme).backgroundMedia.type).toBe('gif');
    expect(() => parseOrbitPageBlocks([legacyEvent])).toThrow(/unrecognized|invalid event/i);
    expect(() => parseOrbitPageTheme(legacyTheme)).toThrow(/invalid option|invalid enum/i);
  });

  it('preserves customizable internal OrbitPage navigation blocks', () => {
    const [navigation] = parseOrbitPageBlocks([{
      id: 'navigation',
      type: 'internal_links',
      title: 'Explore',
      description: 'Choose a destination',
      content: JSON.stringify({
        items: [
          { id: 'home-link', kind: 'link', path: '/', label: 'Home' },
          { id: 'menu-link', kind: 'menu', path: '/menu', label: 'Menu', description: 'Food and drinks', icon: '🍽️' },
          { id: 'shop-link', kind: 'shop', path: '/shop', label: 'Shop', description: 'Products and services' },
        ],
        layout: 'tabs',
        columns: 2,
        itemStyle: 'outline',
        showDescriptions: true,
        showIcons: true,
      }),
    }]);

    expect(navigation).toMatchObject({ type: 'internal_links', url: '' });
    expect(JSON.parse(navigation.content || '{}')).toMatchObject({
      layout: 'tabs',
      columns: 2,
      itemStyle: 'outline',
      items: [
        expect.objectContaining({ kind: 'link', path: '/' }),
        expect.objectContaining({ kind: 'menu', path: '/menu' }),
        expect.objectContaining({ kind: 'shop', path: '/shop' }),
      ],
    });
  });

  it('accepts the full bounded map resolution source', () => {
    const resolvedSource = `${'Place'.repeat(20)}|${'Address'.repeat(30)}|https://maps.example.com/${'location/'.repeat(20)}`;
    const [map] = parseOrbitPageBlocks([{
      id: 'map',
      type: 'map',
      title: 'Map',
      content: JSON.stringify({ placeName: 'Place', address: 'Address', resolvedSource }),
    }]);

    expect(JSON.parse(map.content || '{}').resolvedSource).toBe(resolvedSource);
  });

  it('canonicalizes legitimate editor URL shortcuts before persistence', () => {
    const [website, contact, social] = parseOrbitPageBlocks([
      {
        id: 'website',
        type: 'link',
        title: 'Website',
        url: 'orbitpage.com/docs',
      },
      {
        id: 'contact',
        type: 'contact',
        title: 'Contact',
        content: JSON.stringify({
          website: 'orbitpage.com',
        }),
      },
      {
        id: 'social',
        type: 'social_row',
        title: '',
        content: JSON.stringify({
          items: [
            { label: 'Instagram', platform: 'instagram', url: '@orbitpage' },
            { label: 'WhatsApp', platform: 'whatsapp', url: '+39 123 456 7890' },
            { label: 'Email', platform: 'email', url: 'hello@orbitpage.com' },
            { label: 'About', platform: 'page', url: '/about' },
          ],
        }),
      },
    ]);

    expect(website.url).toBe('https://orbitpage.com/docs');
    expect(JSON.parse(contact.content || '{}')).toMatchObject({
      website: 'https://orbitpage.com/',
    });
    expect(JSON.parse(social.content || '{}').items).toEqual([
      expect.objectContaining({ platform: 'instagram', url: 'https://www.instagram.com/orbitpage/' }),
      expect.objectContaining({ platform: 'whatsapp', url: 'https://wa.me/391234567890' }),
      expect.objectContaining({ platform: 'email', url: 'mailto:hello@orbitpage.com' }),
      expect.objectContaining({ platform: 'page', url: '/about' }),
    ]);

    expect(applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      privacyPolicyUrl: 'orbitpage.com/privacy',
      showOrbitPageBadge: false,
      socialLinks: {
        instagram: '@orbitpage',
        whatsapp: '+39 123 456 7890',
      },
    })).toMatchObject({
      privacy_policy_url: 'https://orbitpage.com/privacy',
      show_orbitpage_badge: false,
      social_links: {
        instagram: 'https://www.instagram.com/orbitpage',
        whatsapp: 'https://wa.me/391234567890',
      },
    });
  });

  it('normalizes social shortcuts in linear time without changing accepted values', () => {
    expect(normalizeOrbitPageSocialHref('instagram', '@///orbitpage///'))
      .toBe('https://www.instagram.com/orbitpage/');
    expect(normalizeOrbitPageSocialHref('email', 'hello@orbitpage.com'))
      .toBe('mailto:hello@orbitpage.com');
    expect(normalizeOrbitPageSocialHref('email', 'hello @orbitpage.com')).toBeNull();

    const repeatedSlashes = `@${'/'.repeat(100_000)}invalid`;
    const repeatedEmailSegments = `!@!.${'!.'.repeat(100_000)}`;
    const startedAt = performance.now();
    expect(normalizeOrbitPageSocialHref('instagram', repeatedSlashes))
      .toBe('https://www.instagram.com/invalid/');
    expect(normalizeOrbitPageSocialHref('email', repeatedEmailSegments)).toBeNull();
    expect(performance.now() - startedAt).toBeLessThan(250);
  });

  it('builds profile social URLs from identifiers and reads saved URLs back', () => {
    expect(normalizeProfileSocialHref('instagram', 'name.with.dots')).toBe('https://www.instagram.com/name.with.dots');
    expect(normalizeProfileSocialHref('youtube', '@channel')).toBe('https://www.youtube.com/@channel');
    expect(normalizeProfileSocialHref('mastodon', '@alice@mastodon.social')).toBe('https://mastodon.social/@alice');
    expect(normalizeProfileSocialHref('mastodon', '@alice@localhost')).toBeNull();
    expect(profileSocialIdentifier('instagram', 'https://www.instagram.com/name.with.dots')).toBe('name.with.dots');
    expect(profileSocialIdentifier('twitter', 'https://twitter.com/alice')).toBe('alice');
    expect(profileSocialIdentifier('whatsapp', 'https://wa.me/391234567890')).toBe('+391234567890');
    expect(profileSocialIdentifier('mastodon', 'https://mastodon.social/@alice')).toBe('@alice@mastodon.social');
    expect(profileSocialIdentifier('youtube', 'https://www.youtube.com/channel/legacy')).toBe('https://www.youtube.com/channel/legacy');
    expect(applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      socialLinks: { instagram: 'name.with.dots', mastodon: '@alice@mastodon.social', github: '' },
    }).social_links).toMatchObject({
      instagram: 'https://www.instagram.com/name.with.dots',
      mastodon: 'https://mastodon.social/@alice',
      github: '',
    });
  });

  it('canonicalizes the legacy circle avatar shape at the profile patch boundary', () => {
    expect(applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: {
        avatarShape: 'circle',
      },
    })).toMatchObject({
      appearance: {
        avatarShape: 'round',
      },
    });
  });

  it('accepts bounded free profile coordinates and rejects invalid layouts', () => {
    expect(applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: {
        layout: {
          positions: {
            avatar: { x: 0, y: 0, width: 28, height: 96 },
            name: { x: 34, y: 0, width: 40, height: 96 },
            bio: { x: 4, y: 120, width: 92, height: 72 },
          },
          alignments: { work: 'left', location: 'center' },
          height: 192,
        },
      },
    })).toMatchObject({
      appearance: {
        layout: {
          positions: {
            avatar: { x: 0, y: 0, width: 28, height: 96 },
            name: { x: 34, y: 0, width: 40, height: 96 },
          },
          alignments: { work: 'left', location: 'center' },
          height: 192,
        },
      },
    });

    expect(() => applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: { layout: { order: ['name', 'name'] } },
    })).toThrow(/unique|unsupported/i);
    expect(() => applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: { layout: { positions: { name: { x: 80, y: 0, width: 40, height: 60 } } } },
    })).toThrow(/inside|unsupported/i);
  });

  it('validates independent mobile and desktop profile layouts', () => {
    expect(applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: {
        layouts: {
          mobile: { positions: { name: { x: 10, y: 120, width: 80, height: 64 } }, height: 400 },
          desktop: { positions: { name: { x: 52, y: 16, width: 40, height: 72 } }, height: 240 },
        },
      },
    })).toMatchObject({
      appearance: {
        layouts: {
          mobile: { positions: { name: { x: 10, y: 120, width: 80, height: 64 } } },
          desktop: { positions: { name: { x: 52, y: 16, width: 40, height: 72 } } },
        },
      },
    });

    expect(() => applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: {
        layouts: { desktop: { positions: { name: { x: 75, y: 0, width: 40, height: 60 } } } },
      },
    })).toThrow(/inside|unsupported/i);
  });

  it('validates responsive card and card-content layouts', () => {
    expect(applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: {
        cardLayouts: {
          mobile: { profileMinHeight: 48, positions: { compact: { x: 52, y: 0, width: 48, height: 72 } }, height: 72 },
          desktop: {
            positions: { feature: { x: 0, y: 20, width: 48, height: 180 } },
            contents: { feature: { positions: { title: { x: 4, y: 8, width: 70, height: 32 } }, height: 80 } },
            height: 200, profileMinHeight: 180,
          },
        },
      },
    })).toMatchObject({ appearance: { cardLayouts: { desktop: { height: 200, profileMinHeight: 180 }, mobile: { height: 72, profileMinHeight: 48 } } } });
    for (const profileMinHeight of [0, 1201, Infinity]) {
      expect(() => applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
        appearance: { cardLayouts: { desktop: { profileMinHeight } } },
      })).toThrow();
    }

    const migrated = applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: {
        cardLayouts: {
          desktop: { positions: { __orbitpage_profile__: { x: 0, y: 0, width: 48, height: 456 } } },
        },
      },
    });
    expect(migrated.appearance?.cardLayouts?.desktop?.positions).toHaveProperty(ORBITPAGE_PROFILE_CARD_LAYOUT_ID);
    expect(migrated.appearance?.cardLayouts?.desktop?.positions).not.toHaveProperty('__orbitpage_profile__');

    expect(() => applyOrbitPageProfilePatch(DEFAULT_ORBITPAGE_PROFILE, {
      appearance: { cardLayouts: { desktop: { positions: { feature: { x: 70, y: 0, width: 40, height: 80 } } } } },
    })).toThrow(/inside|unsupported/i);
  });

  it('binds non-advanced plan metadata to real preset values', () => {
    const essential = ORBITPAGE_THEME_PRESETS['midnight-signal'];
    expect(isOrbitPageThemePresetConfiguration(essential, 'essential')).toBe(true);
    expect(isOrbitPageThemePresetConfiguration({
      ...essential,
      background: '#ffffff',
    }, 'essential')).toBe(false);

    const pagePreset = ORBITPAGE_THEME_PRESETS['paper-ink'];
    const cardPreset = ORBITPAGE_CARD_PRESETS['porcelain'];
    const premium = {
      ...pagePreset,
      orbitPageAccess: {
        mode: 'preset' as const,
        presetId: 'paper-ink',
        cardPresetId: 'porcelain',
      },
      card: cardPreset.card.background,
      cardGradient: {
        from: cardPreset.card.background,
        to: cardPreset.card.backgroundSecondary,
        direction: cardPreset.card.direction,
      },
      contentCard: cardPreset.card,
      contentCardMode: cardPreset.mode,
      contentCardVariants: cardPreset.variants,
    };
    expect(isOrbitPageThemePresetConfiguration(premium, 'premium')).toBe(true);
    expect(isOrbitPageThemePresetConfiguration({
      ...premium,
      contentCard: { ...premium.contentCard, accent: '#abcdef' },
    }, 'premium')).toBe(false);
  });

  it('keeps the editor preset catalog identical to the server policy catalog', () => {
    for (const preset of themePresets) {
      expect(JSON.parse(JSON.stringify(parseOrbitPageTheme(preset.theme))))
        .toEqual(JSON.parse(JSON.stringify(ORBITPAGE_THEME_PRESETS[preset.id])));
    }
    for (const preset of cardThemePresets) {
      expect(JSON.parse(JSON.stringify({
        id: preset.id,
        mode: preset.mode,
        card: preset.card,
        variants: preset.variants,
      }))).toEqual(JSON.parse(JSON.stringify(ORBITPAGE_CARD_PRESETS[preset.id])));
    }
  });
});
