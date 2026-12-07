import { describe, expect, it } from "vitest";
import { OrbitPageProfileLayoutSchema } from '@orbitpage/page-schema';
import {
  DEFAULT_PROFILE_LAYOUT,
  normalizeProfileLayout,
  normalizeVisibleProfileLayout,
  fitVisibleProfileLayout,
  compactProfileLayoutContent,
  updateProfileLayoutAlignment,
  updateProfileLayoutItem,
  snapProfileLayoutRect,
  resizeProfileAvatar,
  fitProfileAvatar,
  setProfileAvatarSize,
} from "./profile-layout";

describe("profile layout", () => {
  it('tightens legacy image slots around their visible alignment without leaving the canvas', () => {
    const rect = DEFAULT_PROFILE_LAYOUT.positions.avatar;
    expect(fitProfileAvatar(rect, 1000)).toEqual({ x: 44.4, y: 0, width: 11.2, height: 112 });
    expect(fitProfileAvatar(rect, 1000, 'left').x).toBe(35);
    expect(fitProfileAvatar(rect, 1000, 'right').x).toBe(53.8);
    expect(fitProfileAvatar({ ...rect, x: -10, width: 48, height: 192 }, 300).x).toBe(0);
  });
  it('keeps hidden positions and alignment while resizing from fitted visible geometry', () => {
    const saved = normalizeProfileLayout({ positions: {
      avatar: { x: 0, y: 0, width: 20, height: 112 },
      name: { x: 30, y: 0, width: 70, height: 64 },
      work: { x: 64, y: 420, width: 30, height: 56 },
      location: { x: 12, y: 700, width: 60, height: 80 },
    }, alignments: { work: 'right', location: 'left' } });
    const fitted = { positions: { name: { ...saved.positions.name, y: 96 } } };
    const resized = setProfileAvatarSize(saved, 56, 1000, fitted);
    expect(resized.positions.name.y).toBe(96);
    expect(resized.positions.work).toEqual(saved.positions.work);
    expect(resized.positions.location).toEqual(saved.positions.location);
    expect(resized.alignments.work).toBe('right');
    expect(resized.alignments.location).toBe('left');
    const legacy = setProfileAvatarSize({ order: ['work', 'avatar', 'name', 'location'], spans: { avatar: 1, name: 1 }, gap: 12 }, 56, 1000, {
      positions: { avatar: { x: 0, y: 52, width: 11.2, height: 112 } },
    });
    expect(legacy.positions.work.y).toBe(0);
    expect(legacy.positions.location.y).toBe(176);
  });
  it('keeps the configured image size when entering Arrange before a custom image box exists', () => {
    const base = normalizeVisibleProfileLayout(undefined, ['avatar', 'name'], 192);
    expect(base.positions.name.y).toBe(208);
    expect(fitVisibleProfileLayout(base, ['avatar', 'name'], {}, {}, 400, 192).positions.avatar).toEqual({ x: 26, y: 0, width: 48, height: 192 });
    expect(normalizeVisibleProfileLayout({ positions: { avatar: { x: 0, y: 0, width: 18, height: 72 } } }, ['avatar'], 192).positions.avatar.height).toBe(72);
  });
  it('uses the same 56–192px image geometry for Size and handles on wide canvases', () => {
    for (const canvasWidth of [320, 640, 1000]) for (const size of [56, 112, 160, 192]) {
      const current = normalizeProfileLayout({ positions: { avatar: { x: 80, y: 8, width: 20, height: 72 } } });
      const updated = setProfileAvatarSize(current, size, canvasWidth);
      const rect = updated.positions.avatar;
      expect(rect.height).toBe(size);
      expect(rect.width * canvasWidth / 100).toBeCloseTo(size, 0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(100.01);
      expect(OrbitPageProfileLayoutSchema.safeParse(updated).success).toBe(true);
      expect(normalizeProfileLayout(updated).positions.avatar).toEqual(rect);
      expect(fitProfileAvatar(rect, canvasWidth)).toEqual(rect);
      expect(updated.positions.name).toEqual(current.positions.name);
      expect(resizeProfileAvatar(rect, -500, 0, canvasWidth).height).toBe(56);
    }
    expect(OrbitPageProfileLayoutSchema.safeParse({ positions: { name: { x: 0, y: 0, width: 5.6, height: 56 } } }).success).toBe(false);
  });
  it('repairs portrait-shaped legacy avatar boxes to their visible square', () => {
    const rect = fitProfileAvatar({ x: 0, y: 8, width: 48, height: 600 }, 320);
    expect(rect.height).toBe(154);
    expect(rect.width * 3.2).toBeCloseTo(rect.height, 0);
    expect(rect.x).toBe(0);
    expect(rect.y).toBe(8);
  });
  it('shrinks avatars from either axis independently of the appearance slider', () => {
    const start = { x: 10, y: 4, width: 40, height: 160 };
    for (const [dx, dy] of [[-80, 0], [0, -80], [-80, -80]]) {
      const rect = resizeProfileAvatar(start, dx, dy, 400);
      expect(rect.height).toBe(80);
      expect(rect.width).toBe(20);
    }
    expect(resizeProfileAvatar(start, -500, -500, 400).height).toBe(56);
    const bounded = resizeProfileAvatar({ ...start, x: 80, width: 20, height: 80 }, 200, 200, 400);
    expect(bounded.width).toBe(20);
    expect(bounded.height).toBe(80);
  });
  it("fits complete words inside the canvas and reflows newly intersecting neighbors", () => {
    const saved = normalizeVisibleProfileLayout({ positions: {
      name: { x: 70, y: 0, width: 30, height: 64 },
      location: { x: 0, y: 0, width: 50, height: 40 },
    } }, ["name", "location"]);
    const fitted = fitVisibleProfileLayout(saved, ["name", "location"], {}, { name: 65, location: 55 });
    expect(fitted.positions.name).toMatchObject({ x: 35, width: 65 });
    expect(fitted.positions.location).toMatchObject({ x: 0, width: 55, y: 70 });
    expect(fitVisibleProfileLayout(fitted, ["name", "location"], {}, { name: 65, location: 55 })).toEqual(fitted);
    expect(saved.positions.name.width).toBe(30);
  });
  it("releases invisible text and social space for movement without changing anchors or avatar sizing", () => {
    const saved = normalizeVisibleProfileLayout({ positions: {
      avatar: { x: 0, y: 0, width: 36, height: 192 },
      name: { x: 42, y: 0, width: 58, height: 120 },
      work: { x: 42, y: 160, width: 28, height: 80 },
      socials: { x: 42, y: 280, width: 58, height: 100 },
    } }, ["avatar", "name", "work", "socials"]);
    const compact = compactProfileLayoutContent(saved, ["avatar", "name", "work", "socials"], { avatar: 112, name: 38.4, work: 21, socials: 36 });
    expect(compact.positions.avatar).toEqual(saved.positions.avatar);
    expect(compact.positions.name).toEqual({ ...saved.positions.name, height: 39 });
    expect(compact.positions.work).toEqual({ ...saved.positions.work, height: 24 });
    expect(compact.positions.socials).toEqual({ ...saved.positions.socials, height: 36 });
    expect(saved.positions.name.height).toBe(120);
    expect(compactProfileLayoutContent(saved, ["name"], { name: NaN }).positions.name).toEqual(saved.positions.name);
  });
  it("snaps movement and resizing to the same 8px grid at fractional canvas widths", () => {
    const rect = { x: 7, y: 13, width: 47, height: 53 };
    const moved = snapProfileLayoutRect(rect, 'move', 300.5);
    const resized = snapProfileLayoutRect(rect, 'resize', 300.5);
    expect(moved.y).toBe(16);
    expect(Math.abs(moved.x / 100 * 300.5 - 24)).toBeLessThan(.02);
    expect(moved.width).toBe(rect.width);
    expect(resized.height).toBe(56);
    expect(Math.abs(resized.width / 100 * 300.5 - 144)).toBeLessThan(.02);
    expect(resized.x).toBe(rect.x);
  });
  it("supports continuous placement and two-dimensional resizing", () => {
    const moved = updateProfileLayoutItem(DEFAULT_PROFILE_LAYOUT, "name", {
      x: 34.25,
      y: 12,
      width: 28.5,
      height: 96,
    });

    expect(moved.positions.name).toEqual({ x: 34.25, y: 12, width: 28.5, height: 96 });
    expect(moved.positions.avatar).toEqual(DEFAULT_PROFILE_LAYOUT.positions.avatar);
  });

  it("keeps old two-column layouts readable when migrating them", () => {
    const migrated = normalizeProfileLayout({
      order: ["avatar", "name", "bio"],
      spans: { avatar: 1, name: 1, bio: 2 },
      gap: 20,
    });

    expect(migrated.positions.avatar).toMatchObject({ x: 0, width: 48 });
    expect(migrated.positions.name).toMatchObject({ x: 52, width: 48 });
    expect(migrated.positions.bio.y).toBeGreaterThan(migrated.positions.name.y);
  });

  it("preserves the rows and order of legacy grids when removing hidden items", () => {
    const migrated = normalizeVisibleProfileLayout({
      order: ["name", "avatar", "location", "work", "socials"],
      spans: { avatar: 1, name: 1, work: 1, location: 1 }, gap: 20,
    }, ["name", "avatar", "work", "location"]);
    expect(migrated.positions.name.y).toBe(0);
    expect(migrated.positions.avatar.y).toBe(0);
    expect(migrated.positions.location).toMatchObject({ x: 0, y: 132 });
    expect(migrated.positions.work).toMatchObject({ x: 52, y: 132 });
  });

  it("stores explicit text alignment instead of inferring it from position", () => {
    const aligned = updateProfileLayoutAlignment(DEFAULT_PROFILE_LAYOUT, "location", "left");

    expect(aligned.alignments.location).toBe("left");
    expect(normalizeProfileLayout(aligned).alignments.location).toBe("left");
    expect(normalizeProfileLayout(undefined).alignments.work).toBe("center");
  });

  it("removes rows reserved by disabled default profile elements", () => {
    const compact = normalizeVisibleProfileLayout(undefined, ["name", "work", "location", "bio"]);

    expect(compact.positions.name.y).toBe(0);
    expect(compact.positions.work.y).toBe(80);
    expect(compact.positions.location.y).toBe(80);
    expect(compact.positions.bio.y).toBe(136);
    expect(compact.height).toBe(216);
  });

  it("repairs a saved detail row as a unit when one column grows or overlaps an earlier element", () => {
    const saved = normalizeVisibleProfileLayout({ positions: {
      name: { x: 55, y: 0, width: 45, height: 64 },
      work: { x: 0, y: 80, width: 45, height: 40 },
      location: { x: 55, y: 80, width: 45, height: 72 },
      socials: { x: 0, y: 168, width: 45, height: 48 },
    } }, ["name", "work", "location", "socials"]);
    const before = structuredClone(saved);
    for (const nameHeight of [64, 96]) {
      const fitted = fitVisibleProfileLayout(saved, ["name", "work", "location", "socials"], { name: nameHeight, location: 120 });
      expect(fitted.positions.work.y).toBe(fitted.positions.location.y);
      expect(fitted.positions.location.y).toBeGreaterThanOrEqual(nameHeight);
      expect(fitted.positions.socials.y).toBeGreaterThanOrEqual(fitted.positions.location.y + 120 + 16);
      expect(fitted.positions.work).toMatchObject({ x: 0, width: 45, height: 40 });
      expect(fitted.positions.location).toMatchObject({ x: 55, width: 45, height: 120 });
    }
    expect(fitVisibleProfileLayout(saved, ["name", "work", "location", "socials"], {}).positions).toEqual(saved.positions);
    expect(saved).toEqual(before);
  });

  it("preserves valid manual offsets and fits a single visible detail independently", () => {
    const saved = normalizeVisibleProfileLayout({ positions: {
      work: { x: 0, y: 80, width: 45, height: 40 },
      location: { x: 55, y: 81, width: 45, height: 40 },
    }, alignments: { work: "right", location: "left" } }, ["work", "location"]);
    expect(fitVisibleProfileLayout(saved, ["work", "location"], {}).positions).toEqual(saved.positions);
    expect(fitVisibleProfileLayout(saved, ["work", "location"], {}).alignments).toEqual(saved.alignments);
    const fitted = fitVisibleProfileLayout(saved, ["work"], { location: 400 });
    expect(fitted.positions.work).toEqual(saved.positions.work);
    expect(fitted.positions.location).toEqual(saved.positions.location);
  });

  it("preserves an element deliberately placed beneath the shorter detail column", () => {
    const saved = normalizeVisibleProfileLayout({ positions: {
      work: { x: 0, y: 80, width: 45, height: 40 },
      location: { x: 55, y: 80, width: 45, height: 160 },
      socials: { x: 0, y: 136, width: 45, height: 48 },
    } }, ["work", "location", "socials"]);
    expect(fitVisibleProfileLayout(saved, ["work", "location", "socials"], {}).positions).toEqual(saved.positions);
  });
});
