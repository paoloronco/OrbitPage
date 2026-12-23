import {
  DEFAULT_ORBITPAGE_THEME,
  type OrbitPageTheme
} from "./theme";

import library from "./theme-library.json" with { type: "json" };

export const ORBITPAGE_THEME_LIBRARY = library;

function relativeLuminance(color: string) {
  const normalized = color.trim().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(normalized)) return null;
  const channels = [0, 2, 4].map((offset) => {
    const value = Number.parseInt(normalized.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(first: string, second: string) {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  if (firstLuminance === null || secondLuminance === null) return 1;
  return (Math.max(firstLuminance, secondLuminance) + 0.05) /
    (Math.min(firstLuminance, secondLuminance) + 0.05);
}

function readableForeground(background: string, fallback: string) {
  return [fallback, "#05070a", "#ffffff"].reduce((best, candidate) =>
    contrastRatio(background, candidate) > contrastRatio(background, best) ? candidate : best
  );
}

function mixHexColors(from: string, to: string, amount: number) {
  const parse = (value: string) => {
    const normalized = value.trim().replace(/^#/, "");
    if (!/^[0-9a-f]{6}$/i.test(normalized)) return null;
    return [0, 2, 4].map((offset) => Number.parseInt(normalized.slice(offset, offset + 2), 16));
  };
  const fromChannels = parse(from);
  const toChannels = parse(to);
  if (!fromChannels || !toChannels) return to;
  const mixed = fromChannels.map((channel, index) =>
    Math.round(channel + (toChannels[index] - channel) * amount)
  );
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function ensureReadableColor(preferred: string, backgrounds: string[], fallback: string) {
  const readable = (color: string) =>
    backgrounds.every((background) => contrastRatio(color, background) >= 4.5);
  if (readable(preferred)) return preferred;
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixHexColors(preferred, fallback, step / 20);
    if (readable(candidate)) return candidate;
  }
  return [fallback, "#05070a", "#ffffff"].reduce((best, candidate) => {
    const score = Math.min(...backgrounds.map((background) => contrastRatio(candidate, background)));
    const bestScore = Math.min(...backgrounds.map((background) => contrastRatio(best, background)));
    return score > bestScore ? candidate : best;
  });
}

function pageThemeFromRow(row: typeof library.pages[number]): OrbitPageTheme {
  const {
    id, primary, primaryGlow, background, backgroundSecondary, card, foreground, muted, border,
    gradientTo, cardGradientTo, fontFamily, cardRadius, cardSpacing, glowIntensity, blurIntensity,
    maxWidth, cardShadow: shadow
  } = row;
  const profileMuted = ensureReadableColor(muted, [card, cardGradientTo], foreground);
  const contentCard = {
    background: card,
    backgroundSecondary: cardGradientTo,
    foreground,
    muted: profileMuted,
    border,
    accent: primary,
    accentForeground: readableForeground(primary, foreground),
    direction: "135deg"
  };
  return {
    ...DEFAULT_ORBITPAGE_THEME,
    orbitPageAccess: { mode: "preset", presetId: id, cardPresetId: null },
    primary,
    primaryGlow,
    background,
    backgroundSecondary,
    card,
    foreground,
    muted: ensureReadableColor(muted, [background, gradientTo, card, cardGradientTo], foreground),
    accent: primary,
    border,
    backgroundGradient: { from: background, to: gradientTo, direction: "145deg" },
    cardGradient: { from: card, to: cardGradientTo, direction: "135deg" },
    profileCard: {
      background: card,
      backgroundSecondary: cardGradientTo,
      foreground,
      muted: profileMuted,
      border,
      accent: primary,
      direction: "135deg"
    },
    contentCard,
    contentCardMode: "mono",
    contentCardVariants: [contentCard],
    fontFamily,
    profileNameFontFamily: "inherit",
    profileDescriptionFontFamily: "inherit",
    cardTitleFontFamily: "inherit",
    cardDescriptionFontFamily: "inherit",
    urlFontFamily: "inherit",
    buttonFontFamily: "inherit",
    footerFontFamily: "inherit",
    cardRadius,
    cardSpacing,
    maxWidth: maxWidth || "28rem",
    glowIntensity,
    blurIntensity,
    cardShadow: {
      ...DEFAULT_ORBITPAGE_THEME.cardShadow,
      color: background,
      offsetY: 12,
      blur: Math.max(16, blurIntensity + 10),
      spread: -8,
      opacity: Math.min(0.34, Math.max(0.12, glowIntensity)),
      ...shadow
    },
    backgroundMedia: {
      ...DEFAULT_ORBITPAGE_THEME.backgroundMedia,
      type: "gradient",
      overlayColor: background
    }
  };
}

type CardSurface = OrbitPageTheme["contentCard"];
type CardCatalogEntry = {
  id: string;
  mode: "mono" | "multi";
  card: CardSurface;
  variants: CardSurface[];
};

export const ORBITPAGE_THEME_PRESETS = Object.fromEntries(
  library.pages.map((row) => [row.id, pageThemeFromRow(row)])
) as Record<string, OrbitPageTheme>;

export const ORBITPAGE_CARD_PRESETS = Object.fromEntries(
  library.cards.map(({id, variants: parsed}) => {
    const entry: CardCatalogEntry = {
      id,
      mode: parsed.length === 1 ? "mono" : "multi",
      card: parsed[0],
      variants: parsed
    };
    return [id, entry];
  })
) as Record<string, CardCatalogEntry>;

export const ORBITPAGE_ESSENTIAL_THEME_IDS = new Set([
  "default",
  "midnight-signal",
  "paper-ink",
  "terracotta-studio",
  "nordic-moss",
  "coral-hour",
  "coastal-glass",
  "sandstone"
]);

export const ORBITPAGE_PREMIUM_THEME_IDS = new Set([
  "default",
  ...Object.keys(ORBITPAGE_THEME_PRESETS)
]);

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([, nested]) => nested !== undefined)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, nested]) => [key, stableValue(nested)])
  );
}

function equalJson(left: unknown, right: unknown) {
  return JSON.stringify(stableValue(left)) === JSON.stringify(stableValue(right));
}

function themeWithout(
  theme: OrbitPageTheme,
  keys: Array<keyof OrbitPageTheme>
) {
  const copy = { ...theme } as Record<string, unknown>;
  for (const key of keys) delete copy[key];
  return copy;
}

function contentCardMatchesKnownPreset(theme: OrbitPageTheme) {
  const candidates = [
    DEFAULT_ORBITPAGE_THEME,
    ...Object.values(ORBITPAGE_THEME_PRESETS)
  ].map((candidate) => ({
    contentCard: candidate.contentCard,
    contentCardMode: candidate.contentCardMode,
    contentCardVariants: candidate.contentCardVariants
  }));
  candidates.push(...Object.values(ORBITPAGE_CARD_PRESETS).map((candidate) => ({
    contentCard: candidate.card,
    contentCardMode: candidate.mode,
    contentCardVariants: candidate.variants
  })));
  return candidates.some((candidate) =>
    equalJson(theme.contentCard, candidate.contentCard) &&
    theme.contentCardMode === candidate.contentCardMode &&
    equalJson(theme.contentCardVariants, candidate.contentCardVariants)
  );
}

export function isOrbitPageThemePresetConfiguration(
  theme: OrbitPageTheme,
  access: "essential" | "premium"
) {
  const metadata = theme.orbitPageAccess;
  if (metadata.mode !== "preset" || !metadata.presetId) return false;
  const allowedIds = access === "essential"
    ? ORBITPAGE_ESSENTIAL_THEME_IDS
    : ORBITPAGE_PREMIUM_THEME_IDS;
  if (!allowedIds.has(metadata.presetId)) return false;

  const pagePreset = metadata.presetId === "default"
    ? DEFAULT_ORBITPAGE_THEME
    : ORBITPAGE_THEME_PRESETS[metadata.presetId];
  if (!pagePreset) return false;
  if (theme.cardBlurTint) return false;
  if (
    theme.profileCardEffect !== pagePreset.profileCardEffect ||
    theme.contentCardEffect !== pagePreset.contentCardEffect ||
    theme.profileCardOpacity !== pagePreset.profileCardOpacity ||
    theme.contentCardOpacity !== pagePreset.contentCardOpacity
  ) {
    return false;
  }

  const ignored: Array<keyof OrbitPageTheme> = [
    "orbitPageAccess",
    "content",
    "contentCard",
    "contentCardMode",
    "contentCardVariants"
  ];
  const cardPreset = metadata.cardPresetId
    ? ORBITPAGE_CARD_PRESETS[metadata.cardPresetId]
    : undefined;
  if (metadata.cardPresetId && (!cardPreset || access === "essential")) return false;
  if (cardPreset) ignored.push("card", "cardGradient");
  if (!equalJson(themeWithout(theme, ignored), themeWithout(pagePreset, ignored))) return false;

  if (cardPreset) {
    return (
      theme.card === cardPreset.card.background &&
      equalJson(theme.cardGradient, {
        from: cardPreset.card.background,
        to: cardPreset.card.backgroundSecondary,
        direction: cardPreset.card.direction
      }) &&
      theme.contentCardMode === cardPreset.mode &&
      equalJson(theme.contentCard, cardPreset.card) &&
      equalJson(theme.contentCardVariants, cardPreset.variants)
    );
  }
  return contentCardMatchesKnownPreset(theme);
}
