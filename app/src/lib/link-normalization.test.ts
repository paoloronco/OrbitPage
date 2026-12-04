import { describe, expect, it } from 'vitest';

import { normalizeLinkDto, normalizeLinkDtos } from './link-normalization';
import { parseOrbitPageBlocks } from '@orbitpage/page-schema';

describe('link normalization', () => {
  it('keeps icon size through canonical validation and rejects unsupported sizes', () => {
    expect(normalizeLinkDto({ id: 'sized', title: 'Icon', iconSize: 64 }).iconSize).toBe(64);
    expect(normalizeLinkDto({ id: 'sized', title: 'Icon', iconSize: 97 }).iconSize).toBeUndefined();
    expect(() => parseOrbitPageBlocks([{ id: 'sized', title: 'Icon', iconSize: 97 }])).toThrow();
  });
  it.each([undefined, false, true])('defaults copy to off and preserves an explicit preference (%s)', showCopyButton => {
    expect(normalizeLinkDto({ id: 'copy', title: 'Website', showCopyButton }).showCopyButton).toBe(showCopyButton === true);
  });

  it('normalizes mixed API link DTO shapes into LinkData', () => {
    expect(normalizeLinkDto({
      id: 42,
      title: 'Portfolio',
      description: null,
      url: 'https://example.com',
      hideUrl: true,
      type: 'link',
      icon_type: 'emoji',
      titleFont: 'Inter',
      descriptionFontSize: '13px',
      clickCount: 7,
      coverImage: '/uploads/cover.webp',
    })).toEqual({
      id: '42',
      title: 'Portfolio',
      description: '',
      url: 'https://example.com',
      hideUrl: true,
      type: 'link',
      icon: undefined,
      showCopyButton: false,
      iconType: 'emoji',
      backgroundColor: undefined,
      textColor: undefined,
      surfaceEffect: undefined,
      size: undefined,
      content: undefined,
      textItems: undefined,
      titleFontFamily: 'Inter',
      descriptionFontFamily: undefined,
      alignment: undefined,
      titleFontSize: undefined,
      descriptionFontSize: '13px',
      isActive: true,
      clickCount: 7,
      status: 'live',
      campaignName: undefined,
      startDate: undefined,
      startTime: undefined,
      endDate: undefined,
      endTime: undefined,
      timezone: undefined,
      availability: 'available',
      coverImage: '/uploads/cover.webp',
      coverImageAlt: undefined,
    });
  });

  it('keeps campaign scheduling fields from API DTOs', () => {
    expect(normalizeLinkDto({
      id: 'launch',
      title: 'Launch',
      status: 'draft',
      campaignName: 'Summer launch',
      startDate: '2026-07-10',
      startTime: '09:00',
      endDate: '2026-07-12',
      endTime: '18:30',
      timezone: 'Europe/Rome',
    })).toMatchObject({
      id: 'launch',
      status: 'draft',
      campaignName: 'Summer launch',
      startDate: '2026-07-10',
      startTime: '09:00',
      endDate: '2026-07-12',
      endTime: '18:30',
      timezone: 'Europe/Rome',
    });
  });

  it('keeps smart CTA fields from API DTOs', () => {
    expect(normalizeLinkDto({
      id: 'cta-1',
      title: 'Reserve a table',
      url: 'https://example.com/book',
      type: 'cta',
      ctaAction: 'book',
      ctaClicks: 12,
    })).toMatchObject({
      id: 'cta-1',
      type: 'cta',
      ctaAction: 'book',
      ctaClicks: 12,
    });
  });

  it('keeps supported surface overrides and drops invalid values', () => {
    expect(normalizeLinkDto({ id: 'glass', title: 'Glass', surfaceEffect: 'liquid-glass' }).surfaceEffect)
      .toBe('liquid-glass');
    expect(normalizeLinkDto({ id: 'old', title: 'Old', surfaceEffect: 'unknown' }).surfaceEffect)
      .toBeUndefined();
  });

  it('preserves native menu blocks from API DTOs', () => {
    expect(normalizeLinkDto({
      id: 'orbitpage-native-menu',
      title: 'View menu',
      url: '/venue/menu',
      type: 'menu',
      availability: 'unavailable',
    })).toMatchObject({
      id: 'orbitpage-native-menu',
      type: 'menu',
      url: '/venue/menu',
      availability: 'unavailable',
    });
  });

  it('normalizes arrays safely when the API returns nullish values', () => {
    expect(normalizeLinkDtos(null)).toEqual([]);
    expect(normalizeLinkDtos([{ id: 'a', title: 'A' }])).toHaveLength(1);
  });
});
