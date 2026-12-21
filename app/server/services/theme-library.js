import { z } from 'zod';
import { ThemeSchema } from '../schemas/theme.schema.js';

const endpoint = 'https://orbitpage.com/en-US/templates/json';
const cursor = z.string().regex(/^\d{13}[A-Za-z0-9]{20}$/);
export const TemplateCursor = cursor.optional();

const font = z.string().max(200).regex(/^[A-Za-z0-9 ,_-]+$/);
const fields = ThemeSchema.shape;
const gradient = fields.backgroundGradient.unwrap().required();
// Import visual fields only. Never accept remote content, CSS, URLs or custom keys.
const style = z.object({
  primary: fields.primary, primaryGlow: fields.primaryGlow, background: fields.background,
  backgroundSecondary: fields.backgroundSecondary, card: fields.card, foreground: fields.foreground,
  muted: fields.muted, accent: fields.accent, border: fields.border,
  backgroundGradient: gradient, cardGradient: gradient,
  profileCard: fields.profileCard, contentCard: fields.contentCard,
  contentCardMode: fields.contentCardMode, contentCardVariants: fields.contentCardVariants.unwrap().min(1),
  profileCardOpacity: fields.profileCardOpacity, contentCardOpacity: fields.contentCardOpacity,
  profileCardEffect: fields.profileCardEffect, contentCardEffect: fields.contentCardEffect,
  fontFamily: font, profileNameFontFamily: font, profileDescriptionFontFamily: font,
  cardTitleFontFamily: font, cardDescriptionFontFamily: font, urlFontFamily: font,
  buttonFontFamily: font, footerFontFamily: font,
  cardRadius: z.number().min(0).max(48), cardSpacing: z.number().min(0).max(64),
  maxWidth: z.string().regex(/^[1-9]\d?(?:\.\d+)?(?:rem|px|vw)$/),
  glowIntensity: z.number().min(0).max(1), blurIntensity: z.number().min(0).max(96),
  cardShadow: fields.cardShadow,
  backgroundMedia: fields.backgroundMedia.unwrap().omit({ mediaUrl: true }).extend({
    type: z.enum(['color', 'gradient']), scale: z.number().min(0.5).max(3).transform(value => Math.max(1, value)),
  }).required(),
}).required().extend({ cardBlurTint: fields.cardBlurTint }).transform(theme => ({
  ...theme, orbitPageAccess: { mode: 'custom' },
  content: { profileName: '', profileBio: '', adminTitle: '', footerText: '' },
}));
const catalog = z.object({
  version: z.literal(1),
  templates: z.array(z.object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
    name: z.string().min(1).max(48), author: z.string().max(110),
    theme: style,
  })).max(32),
  next: cursor.nullable(),
});

export async function readThemeCatalog(dbGet, after, request = fetch) {
  const setting = await dbGet("SELECT value FROM instance_settings WHERE key = 'theme_library'");
  const enabled = setting?.value === '1';
  const empty = { enabled, templates: [], next: null };
  if (!enabled) return empty;
  try {
    const url = new URL(endpoint);
    if (after) url.searchParams.set('after', cursor.parse(after));
    const response = await request(url, {
      redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Unavailable catalog');
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.length;
      if (bytes > 512 * 1024) throw new Error('Oversized catalog');
      chunks.push(chunk);
    }
    const { templates, next } = catalog.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    return { enabled, templates, next };
  } catch {
    return { ...empty, unavailable: true };
  }
}
