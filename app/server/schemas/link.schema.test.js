import { describe, expect, it } from 'vitest';

import { LinkSchema, LinksPayloadSchema } from './link.schema.js';

describe('link schemas', () => {
  it('validates and preserves custom icon sizes', () => {
    expect(LinkSchema.parse({ id: 'icon', title: 'Icon', iconSize: 64 }).iconSize).toBe(64);
    for (const iconSize of [0, 15, 97, 32.5, '48']) expect(() => LinkSchema.parse({ id: 'icon', title: 'Icon', iconSize })).toThrow();
  });
  it.each([undefined, false, true])('preserves the copy preference and rejects non-booleans (%s)', (showCopyButton) => {
    expect(LinkSchema.parse({ id: 'copy', title: 'Website', showCopyButton }).showCopyButton).toBe(showCopyButton);
    expect(() => LinkSchema.parse({ id: 'copy', title: 'Website', showCopyButton: 'true' })).toThrow();
  });

  it('preserves separator arrangements on the standalone save and import boundary', () => {
    for (const linePosition of ['inline', 'above', 'below']) {
      const content = JSON.stringify({ boxed: true, linePosition });
      expect(LinksPayloadSchema.parse([{ id: 'separator', type: 'separator', title: 'Section', alignment: 'center', content }])[0].content).toBe(content);
    }
  });

  it('normalizes supported link payloads and strips unknown fields', () => {
    const result = LinkSchema.parse({
      id: 12,
      title: 'Portfolio',
      url: 'https://example.com',
      hideUrl: true,
      availability: 'available',
      iconType: { type: 'emoji' },
      unknown: 'remove me',
    });

    expect(result).toEqual({
      id: 12,
      title: 'Portfolio',
      description: '',
      url: 'https://example.com',
      hideUrl: true,
      icon: null,
      type: 'link',
      iconType: 'emoji',
      isActive: true,
      status: 'live',
      availability: 'available',
    });
  });

  it('accepts more than 200 links without a count quota', () => {
    const links = Array.from({ length: 201 }, (_, index) => ({
      id: String(index),
      title: `Link ${index}`,
    }));

    expect(LinksPayloadSchema.parse(links)).toHaveLength(201);
  });

  it('accepts only supported card surface effects', () => {
    expect(LinkSchema.parse({ id: 'glass', title: 'Glass', surfaceEffect: 'liquid-glass' }).surfaceEffect)
      .toBe('liquid-glass');
    expect(() => LinkSchema.parse({ id: 'invalid', title: 'Invalid', surfaceEffect: 'blurred' }))
      .toThrow();
  });

  it('allows titleless compact-link and media blocks but keeps titles required elsewhere', () => {
    expect(LinkSchema.parse({ id: 'quick-links', type: 'social_row', title: '' }).title).toBe('');
    expect(LinkSchema.parse({ id: 'image', type: 'image', coverImage: '/uploads/image.webp' }).title).toBe('');
    expect(LinkSchema.parse({ id: 'video', type: 'video', content: '{"mediaUrl":"/uploads/video.mp4"}' }).title).toBe('');
    expect(() => LinkSchema.parse({ id: 'regular-link', type: 'link', title: '' })).toThrow();
  });

  it('validates structured internal OrbitPage destinations', () => {
    const content = JSON.stringify({
      items: [
        { id: 'home-link', kind: 'link', path: '/', label: 'Home' },
        { id: 'shop-link', kind: 'shop', path: '/shop', label: 'Shop' },
      ],
      layout: 'tabs',
      columns: 2,
      itemStyle: 'outline',
      showDescriptions: false,
      showIcons: true,
    });
    expect(LinkSchema.parse({ id: 'internal', type: 'internal_links', title: '', content }).type)
      .toBe('internal_links');
    expect(() => LinkSchema.parse({
      id: 'unsafe-internal',
      type: 'internal_links',
      title: 'Unsafe',
      content: JSON.stringify({ items: [{ id: 'bad', kind: 'page', path: '//attacker.test' }] }),
    })).toThrow(/unsafe destinations/i);
  });
});
