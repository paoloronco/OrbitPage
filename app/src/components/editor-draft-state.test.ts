import { describe, expect, it } from 'vitest';
import { clearSubmittedDrafts, draftsEqual, rebaseDraft, rebaseLinkDrafts, rebaseLinkPreviews } from './editor-draft-state';

describe('saved editor snapshots', () => {
  it('ignores reordered layout keys while retaining meaningful layout and card-order changes', () => {
    const before = { name: 'Page', appearance: { layouts: { desktop: { positions: { name: { x: 0, y: 8 }, work: { x: 0, y: 100 } } } } } };
    const reordered = { appearance: { layouts: { desktop: { positions: { work: { y: 100, x: 0 }, name: { y: 8, x: 0 } } } } }, name: 'Page', avatar: undefined };
    expect(draftsEqual(before, reordered)).toBe(true);
    expect(rebaseDraft(before, reordered, { ...before, name: 'Canonical page' }).name).toBe('Canonical page');
    expect(draftsEqual(before, { ...before, name: 'Changed' })).toBe(false);
    expect(draftsEqual({ y: 8 }, { y: 16 })).toBe(false);
    expect(draftsEqual(['one', 'two'], ['two', 'one'])).toBe(false);
    expect(draftsEqual([], {})).toBe(false);
  });

  it('accepts uploaded paths while retaining a later bio and both viewport layouts', () => {
    const before = { avatar: 'blob:logo', bio: '', appearance: { layouts: { desktop: { y: 8 }, mobile: { y: 16 } } } };
    const current = { ...before, bio: 'Typed while saving', appearance: { layouts: { desktop: { y: 8 }, mobile: { y: 24 } } } };
    expect(rebaseDraft(before, current, { ...before, avatar: '/uploads/logo.png' })).toEqual({
      ...current, avatar: '/uploads/logo.png',
    });
  });

  it('retains explicit removals and applies unrelated saved fields', () => {
    expect(rebaseDraft({ name: 'Before', appearance: { color: 'red' } }, { name: 'Before', appearance: {} },
      { name: 'Saved', appearance: { color: 'red', radius: 8 } })).toEqual({ name: 'Saved', appearance: { radius: 8 } });
  });

  it('merges saved cards by ID without losing later reordering, deletion or additions', () => {
    const one = { id: 'one', title: 'One', description: '', url: 'example.com' };
    const two = { ...one, id: 'two', title: 'Two' };
    const three = { ...one, id: 'three', title: 'Three' };
    expect(rebaseLinkDrafts([one, two], [three, { ...one, alignment: 'right' }], [{ ...one, url: 'https://example.com' }, two]))
      .toEqual([three, { ...one, url: 'https://example.com', alignment: 'right' }]);
  });

  it('clears only submitted drafts and keeps later card edits', () => {
    const one = { id: 'one', title: 'One', description: '', url: '' };
    const two = { ...one, id: 'two' };
    expect([...clearSubmittedDrafts(new Map([['one', one], ['two', { ...two, title: 'Later' }]]), new Map([['one', one], ['two', two]]))])
      .toEqual([['two', { ...two, title: 'Later' }]]);
  });

  it('updates untouched style fields inside a full card draft without replacing later text', () => {
    const one = { id: 'one', title: 'One', description: '', url: '' };
    const saved = { ...one, backgroundColor: '#123456', alignment: 'right' as const };
    const drafts = new Map([['one', { ...one, title: 'Typed during save' }]]);
    expect([...rebaseLinkPreviews([one], drafts, [saved])]).toEqual([['one', { ...saved, title: 'Typed during save' }]]);
    expect(rebaseLinkPreviews([one], new Map([['one', one]]), [saved]).size).toBe(0);
  });
});
