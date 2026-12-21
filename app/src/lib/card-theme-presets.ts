import type { ThemeConfig } from "@/lib/theme";
import library from "../../packages/page-schema/src/theme-library.json" with { type: "json" };

type CardSurface = ThemeConfig['contentCard'];

export interface CardThemePreset {
  id: string;
  name: string;
  description: string;
  mood: string;
  mode: 'mono' | 'multi';
  card: CardSurface;
  variants: CardSurface[];
}

export const cardThemePresets: CardThemePreset[] = library.cards.map(preset => ({
  ...preset, mode: preset.variants.length === 1 ? "mono" : "multi", card: preset.variants[0],
}));
