import { describe, expect, it, vi } from 'vitest';
import { defaultTheme } from '@/lib/theme';
import { themePresets } from '@/lib/theme-presets';
import { cardThemePresets } from '@/lib/card-theme-presets';
import { parseOrbitPageTheme } from '@orbitpage/page-schema';

import {
  commitPendingTheme,
  buildPagePresetTheme,
  buildCardPresetTheme,
  findMatchingPagePreset,
  findMatchingCardPreset,
  findSelectedCardPreset,
  themeHasChanges,
  parseImportedTheme,
  prepareThemeExport,
} from './theme-save-state';

describe('theme save state helpers', () => {
  it('retains the chosen page and card presets through serialization and server normalization', () => {
    const pending = buildCardPresetTheme(buildPagePresetTheme(defaultTheme, themePresets[3]), cardThemePresets[2]);
    const restored = parseOrbitPageTheme(JSON.parse(JSON.stringify(pending)));
    expect(findMatchingPagePreset({ ...restored, primary: '#123abc' })).toBe(themePresets[3].id);
    expect(findSelectedCardPreset(restored)).toBe(cardThemePresets[2].id);
    expect(findMatchingPagePreset({ ...restored, orbitPageAccess: { mode: 'custom', presetId: null, cardPresetId: null } })).toBeNull();
    expect(themeHasChanges(pending, defaultTheme)).toBe(true);
    expect(themeHasChanges(restored, pending)).toBe(false);
  });
  it('does not preserve custom card surfaces as a catalog preset just because metadata names one', () => {
    const saved = buildCardPresetTheme(defaultTheme, cardThemePresets[2]);
    const customized = { ...saved, contentCard: { ...saved.contentCard, background: '#123abc' } };
    expect(findMatchingCardPreset(customized)).toBeNull();
  });
  it('clears changes when returning to the saved theme, including legacy preset metadata', () => {
    const saved = { ...buildPagePresetTheme(defaultTheme, themePresets[0]), orbitPageAccess: undefined };
    const changed = buildPagePresetTheme(saved, themePresets[1]);
    expect(themeHasChanges(changed, saved)).toBe(true);
    expect(themeHasChanges(buildPagePresetTheme(changed, themePresets[0]), saved)).toBe(false);
    expect(themeHasChanges({ ...saved, cardRadius: saved.cardRadius + 1 }, saved)).toBe(true);
  });
  it('exports the pending theme instead of the last persisted theme', () => {
    const pendingTheme = { primary: '#ffffff', cardRadius: 16 };

    expect(prepareThemeExport(pendingTheme)).toContain('"primary": "#ffffff"');
  });

  it('imports a theme as an unsaved pending change', () => {
    const normalizeTheme = vi.fn((raw) => ({ ...raw, normalized: true }));

    const result = parseImportedTheme('{"primary":"#123456"}', normalizeTheme);

    expect(result).toEqual({
      theme: { primary: '#123456', normalized: true },
      isDirty: true,
      error: '',
    });
  });

  it('keeps theme changes dirty and returns an inline error when saving fails', async () => {
    const pendingTheme = { primary: '#ffffff' };
    const onSave = vi.fn().mockRejectedValue(new Error('Session expired'));

    const result = await commitPendingTheme({
      isDirty: true,
      theme: pendingTheme,
      onSave,
    });

    expect(onSave).toHaveBeenCalledWith(pendingTheme);
    expect(result).toEqual({
      saved: false,
      isDirty: true,
      error: 'Session expired',
    });
  });
});
