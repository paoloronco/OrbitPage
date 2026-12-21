import library from "../../packages/page-schema/src/theme-library.json" with { type: "json" };
import {
  defaultBackgroundMedia,
  defaultTheme,
  ensureReadableColor,
  getReadableForeground,
  type CardShadowConfig,
  type ThemeConfig,
} from "@/lib/theme";

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  mood: string;
  theme: ThemeConfig;
}

interface PresetDefinition {
  id: string;
  name: string;
  description: string;
  mood: string;
  primary: string;
  primaryGlow: string;
  background: string;
  backgroundSecondary: string;
  card: string;
  foreground: string;
  muted: string;
  border: string;
  gradientTo: string;
  cardGradientTo: string;
  fontFamily: string;
  cardRadius: number;
  cardSpacing: number;
  glowIntensity: number;
  blurIntensity: number;
  maxWidth?: string;
  cardShadow?: Partial<CardShadowConfig>;
}

const createPreset = (definition: PresetDefinition): ThemePreset => ({
  id: definition.id,
  name: definition.name,
  description: definition.description,
  mood: definition.mood,
  theme: {
    ...defaultTheme,
    orbitPageAccess: {
      mode: "preset",
      presetId: definition.id,
      cardPresetId: null,
    },
    primary: definition.primary,
    primaryGlow: definition.primaryGlow,
    background: definition.background,
    backgroundSecondary: definition.backgroundSecondary,
    card: definition.card,
    foreground: definition.foreground,
    muted: ensureReadableColor(
      definition.muted,
      [definition.background, definition.gradientTo, definition.card, definition.cardGradientTo],
      definition.foreground,
    ),
    accent: definition.primary,
    border: definition.border,
    backgroundGradient: {
      from: definition.background,
      to: definition.gradientTo,
      direction: "145deg",
    },
    cardGradient: {
      from: definition.card,
      to: definition.cardGradientTo,
      direction: "135deg",
    },
    profileCard: {
      background: definition.card,
      backgroundSecondary: definition.cardGradientTo,
      foreground: definition.foreground,
      muted: ensureReadableColor(definition.muted, [definition.card, definition.cardGradientTo], definition.foreground),
      border: definition.border,
      accent: definition.primary,
      direction: "135deg",
    },
    contentCard: {
      background: definition.card,
      backgroundSecondary: definition.cardGradientTo,
      foreground: definition.foreground,
      muted: ensureReadableColor(definition.muted, [definition.card, definition.cardGradientTo], definition.foreground),
      border: definition.border,
      accent: definition.primary,
      accentForeground: getReadableForeground(definition.primary, definition.foreground),
      direction: "135deg",
    },
    fontFamily: definition.fontFamily,
    cardRadius: definition.cardRadius,
    cardSpacing: definition.cardSpacing,
    maxWidth: definition.maxWidth || "28rem",
    glowIntensity: definition.glowIntensity,
    blurIntensity: definition.blurIntensity,
    cardShadow: {
      ...defaultTheme.cardShadow,
      color: definition.background,
      offsetY: 12,
      blur: Math.max(16, definition.blurIntensity + 10),
      spread: -8,
      opacity: Math.min(0.34, Math.max(0.12, definition.glowIntensity)),
      ...definition.cardShadow,
    },
    backgroundMedia: {
      ...defaultBackgroundMedia,
      type: "gradient",
      overlayColor: definition.background,
    },
  },
});

export const themePresets: ThemePreset[] = library.pages.map(createPreset);
