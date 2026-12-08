import type { ReactElement, ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { defaultTheme } from '@/lib/theme';

// Exercise the real component's state/effects and save handlers without a DOM.
// Browser verification covers rendering and pointer behavior separately.
const hooks = vi.hoisted(() => ({
  slots: [] as unknown[], cursor: 0, changed: false,
  effects: [] as Array<() => unknown>,
  participant: null as null | { dirty: boolean; busy: boolean; save: () => Promise<(() => Promise<void>) | false | undefined>; revert: () => void },
}));
vi.mock('react', async importOriginal => ({
  ...await importOriginal<typeof import('react')>(),
  useState: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.slots)) hooks.slots[index] = typeof initial === 'function' ? initial() : initial;
    return [hooks.slots[index], (next: unknown) => {
      const value = typeof next === 'function' ? next(hooks.slots[index]) : next;
      if (!Object.is(value, hooks.slots[index])) { hooks.slots[index] = value; hooks.changed = true; }
    }];
  },
  useRef: (initial: unknown) => {
    const index = hooks.cursor++;
    return hooks.slots[index] ||= { current: initial };
  },
  useMemo: (callback: () => unknown) => callback(),
  useCallback: (callback: unknown) => callback,
  useEffect: (callback: () => unknown, dependencies: unknown[]) => {
    const index = hooks.cursor++;
    const previous = hooks.slots[index] as unknown[] | undefined;
    if (!previous || dependencies.some((value, i) => !Object.is(value, previous[i]))) hooks.effects.push(callback);
    hooks.slots[index] = dependencies;
  },
}));
vi.mock('@/lib/i18n', () => ({ useAppI18n: () => ({ tr: (english: string) => english }) }));
vi.mock('./site-editor-save-state', () => ({ useEditorSaveParticipant: (_register: unknown, value: typeof hooks.participant) => { hooks.participant = value; } }));
import { ProfileSection } from './ProfileSection';
import type { ProfileLayoutCommand } from './editor-command';

const layout = (y: number) => ({ positions: { name: { x: 0, y, width: 100, height: 64 } }, height: 240 });
const initialProfile = () => ({ name: 'Saved name', bio: '', avatar: '', appearance: { layouts: { desktop: layout(0), mobile: layout(16) } } });
function mount(initial: Parameters<typeof ProfileSection>[0]['profile'] = initialProfile()) {
  const props: Parameters<typeof ProfileSection>[0] = {
    profile: initial, theme: defaultTheme, onProfileUpdate: vi.fn(async next => { props.profile = next; }),
    onSaveStateChange: () => {},
  };
  let tree: ReactNode;
  const render = () => {
    for (let count = 0; count < 30; count++) {
      hooks.cursor = 0; hooks.changed = false;
      tree = ProfileSection(props);
      const effects = hooks.effects.splice(0);
      effects.forEach(effect => effect());
      if (!hooks.changed) return;
    }
    throw new Error('Unstable component effects');
  };
  const find = (node: ReactNode, id: string): ReactElement<{ onChange: (event: { target: { value: string } }) => void; value: string }> | undefined => {
    if (Array.isArray(node)) return node.map(child => find(child, id)).find(Boolean);
    if (!node || typeof node !== 'object' || !('props' in node)) return;
    const element = node as ReactElement<{ id?: string; children?: ReactNode; onChange: (event: { target: { value: string } }) => void; value: string }>;
    return element.props.id === id ? element : find(element.props.children, id);
  };
  const field = (id: string, value: string) => { find(tree, id)!.props.onChange({ target: { value } }); render(); };
  const name = (value: string) => field('profile-name', value);
  const draft = () => find(tree, 'profile-name')!.props.value;
  const sizeControl = () => find(tree, 'profile-avatar-size') as unknown as ReactElement<{ value: number[]; onValueChange: (value: number[]) => void }>;
  const canvas = (value: unknown) => {
    (tree as ReactElement & { ref: { current: unknown } }).ref.current = { closest: () => ({ querySelector: () => value }) };
    props.arranging = true; render();
  };
  render();
  return { props, render, name, field, draft, sizeControl, canvas, remount: () => { hooks.slots = []; render(); } };
}
beforeEach(() => { hooks.slots = []; hooks.cursor = 0; hooks.changed = false; hooks.effects = []; hooks.participant = null; });

it('Save and undo restore complete snapshots across both viewport layouts', async () => {
  const app = mount(); const original = structuredClone(app.props.profile);
  app.name('First saved name');
  app.props.profileLayoutCommand = { id: 1, layout: layout(80), viewport: 'desktop' }; app.render();
  const undo = await hooks.participant!.save(); app.render();
  expect(app.props.profile).toEqual({ ...original, name: 'First saved name', appearance: { layouts: { ...original.appearance!.layouts, desktop: layout(80) } } });
  expect(hooks.participant!.dirty).toBe(false);
  if (typeof undo !== 'function') throw new Error('Missing undo');
  await undo(); app.render();
  expect(app.props.profile).toEqual(original); expect(app.draft()).toBe(original.name);
  expect(hooks.participant!.dirty).toBe(false);
});

it('Revert followed by remount cannot replay a stale Arrange command into the saved snapshot', async () => {
  const app = mount(); const original = structuredClone(app.props.profile);
  app.props.profileLayoutCommand = { id: 1, layout: layout(96), viewport: 'desktop' }; app.render();
  app.name('Unsaved name');
  hooks.participant!.revert(); app.render(); app.remount();
  expect(app.draft()).toBe(original.name); expect(hooks.participant!.dirty).toBe(false);
  expect(await hooks.participant!.save()).toBeUndefined();
  expect(app.props.onProfileUpdate).not.toHaveBeenCalled();
});

it('preserves edits made while Save is in flight and prevents a concurrent revert', async () => {
  const app = mount(); let complete!: () => void;
  app.props.onProfileUpdate = vi.fn(next => new Promise<void>(resolve => { complete = () => { app.props.profile = next; resolve(); }; }));
  app.name('Submitted'); const saving = hooks.participant!.save(); app.render();
  app.name('Later typing'); hooks.participant!.revert(); app.render();
  expect(app.draft()).toBe('Later typing');
  complete(); await saving; app.render();
  expect(app.props.profile.name).toBe('Submitted'); expect(app.draft()).toBe('Later typing'); expect(hooks.participant!.dirty).toBe(true);
});

it('keeps the complete draft after a failed Save', async () => {
  const app = mount(); app.props.onProfileUpdate = vi.fn(async () => { throw new Error('offline'); });
  app.name('Retry me'); expect(await hooks.participant!.save()).toBe(false); app.render();
  expect(app.draft()).toBe('Retry me'); expect(hooks.participant!.dirty).toBe(true); expect(app.props.profile.name).toBe('Saved name');
});

it('does not feed a lagging preview measurement back into eight consecutive Size steps', () => {
  vi.stubGlobal('getComputedStyle', () => ({ width: '1000px', height: '192px' }));
  try {
    const initial = initialProfile();
    const avatar = { x: 0, y: 0, width: 19.2, height: 192 };
    const app = mount({ ...initial, appearance: { ...initial.appearance, avatarSize: 192,
      layouts: { ...initial.appearance.layouts, desktop: { positions: { avatar }, height: 240 } },
    } });
    // Keep the rendered snapshot at 192 to model a frame still waiting to paint.
    app.canvas({ getBoundingClientRect: () => ({ width: 1000 }), querySelectorAll: () => [{ dataset: {
      profileLayoutItem: 'avatar', profileLayoutPosition: '0,0,19.2,192', profileLayoutAlign: 'center',
    } }] });
    expect(app.sizeControl()!.props.value).toEqual([192]);
    for (let step = 0; step < 8; step++) {
      const current = app.sizeControl()!.props;
      current.onValueChange([current.value[0] - 4]); app.render();
    }
    expect(app.sizeControl()!.props.value).toEqual([160]);
  } finally { vi.unstubAllGlobals(); }
});

it.each([true, false])('templates stay local until Save, preserving the snapshot on success=%s', async success => {
  const app = mount(); const original = structuredClone(app.props.profile); app.name('Edited text');
  app.props.onProfileUpdate = vi.fn(async next => { if (!success) throw new Error('offline'); app.props.profile = next; });
  for (const [index, template] of ['centered', 'portrait-left', 'compact'].entries()) {
    app.props.profileLayoutCommand = { id: index + 1, layout: layout(48), viewport: 'desktop', template } as ProfileLayoutCommand;
    app.render();
  }
  expect(app.props.onProfileUpdate).not.toHaveBeenCalled();
  expect(app.props.profile).toEqual(original);
  expect(hooks.participant!.dirty).toBe(true);
  const undo = await hooks.participant!.save(); app.render();
  const submitted = { ...original, name: 'Edited text', appearance: { layoutTemplate: 'compact', layouts: { ...original.appearance!.layouts, desktop: layout(48) } } };
  expect(app.props.onProfileUpdate).toHaveBeenCalledTimes(1);
  expect(app.props.onProfileUpdate).toHaveBeenCalledWith(submitted);
  expect(app.draft()).toBe('Edited text'); expect(hooks.participant!.dirty).toBe(!success);
  expect(app.props.profile).toEqual(success ? submitted : original);
  if (success) {
    expect(typeof undo).toBe('function');
    await (undo as () => Promise<void>)(); app.render();
    expect(app.props.profile).toEqual(original);
    expect(app.draft()).toBe(original.name);
  }
});

it('saves the identity used to calculate a template, so removed details cannot return after reload', async () => {
  const initial = initialProfile();
  const app = mount({ ...initial, appearance: { ...initial.appearance, profileDetails: { primary: 'Product designer', secondary: 'Turin' } } });
  app.name('Alessandra Maria Vittoria Bianchi Rossi');
  app.field('profile-primary-detail', ''); app.field('profile-secondary-detail', '');
  app.props.profileLayoutCommand = { id: 1, layout: layout(0), viewport: 'desktop', template: 'compact' }; app.render();
  expect(app.props.onProfileUpdate).not.toHaveBeenCalled();
  await hooks.participant!.save(); app.render();
  expect(app.props.profile.name).toBe('Alessandra Maria Vittoria Bianchi Rossi');
  expect(app.props.profile.appearance!.profileDetails).toEqual({ primary: '', secondary: '' });
  expect(app.props.profile.appearance!.layoutTemplate).toBe('compact');
  const saved = structuredClone(app.props.profile); app.remount();
  expect(app.props.profile).toEqual(saved); expect(hooks.participant!.dirty).toBe(false);
  expect(app.draft()).toBe(saved.name);
});

it('Revert discards a template and ignores obsolete autosave flags', () => {
  const app = mount(); const original = structuredClone(app.props.profile);
  app.props.profileLayoutCommand = { id: 1, layout: layout(48), viewport: 'desktop', template: 'portrait-right', persist: true } as ProfileLayoutCommand;
  app.render();
  expect(app.props.onProfileUpdate).not.toHaveBeenCalled();
  expect(hooks.participant!.dirty).toBe(true);
  hooks.participant!.revert(); app.render(); app.remount();
  expect(app.props.profile).toEqual(original);
  expect(hooks.participant!.dirty).toBe(false);
});

it('manual desktop changes clear the saved template while mobile changes preserve it', async () => {
  const base = initialProfile();
  const app = mount({ ...base, appearance: { ...base.appearance, layoutTemplate: 'compact' } });
  app.props.profileLayoutCommand = { id: 1, layout: layout(24), viewport: 'mobile' }; app.render();
  await hooks.participant!.save(); app.render();
  expect(app.props.profile.appearance!.layoutTemplate).toBe('compact');
  app.props.profileLayoutCommand = { id: 2, layout: layout(48), viewport: 'desktop' }; app.render();
  await hooks.participant!.save(); app.render();
  expect(app.props.profile.appearance!.layoutTemplate).toBeNull();
});
