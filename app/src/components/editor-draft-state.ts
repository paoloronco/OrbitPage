import type { LinkData } from './LinkCard';

const record = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** JSON object key order is not a draft change; array order remains meaningful. */
export function draftsEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((value, index) => draftsEqual(value, right[index]));
  }
  if (record(left) && record(right)) {
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    return [...keys].every(key => draftsEqual(left[key], right[key]));
  }
  return false;
}

/** Apply a saved response without replacing changes made since its snapshot. */
export function rebaseDraft<T>(baseline: T, current: T, saved: T): T {
  if (draftsEqual(baseline, current)) return saved;
  if (record(current) && record(saved) && (record(baseline) || baseline === undefined)) {
    const before = (baseline || {}) as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const key of new Set([...Object.keys(before), ...Object.keys(current), ...Object.keys(saved)])) {
      const value = rebaseDraft(before[key], current[key], saved[key]);
      if (value !== undefined) result[key] = value;
    }
    return result as T;
  }
  return current;
}

export function rebaseLinkDrafts(baseline: LinkData[], current: LinkData[], saved: LinkData[]) {
  const before = new Map(baseline.map(link => [String(link.id), link]));
  const drafts = new Map(current.map(link => [String(link.id), link]));
  const after = new Map(saved.map(link => [String(link.id), link]));
  const orderChanged = !draftsEqual(baseline.map(link => link.id), current.map(link => link.id));
  return (orderChanged ? current : saved).map(link => {
    const id = String(link.id);
    return drafts.has(id) ? rebaseDraft(before.get(id), drafts.get(id), after.get(id)) || link : link;
  });
}

export function clearSubmittedDrafts(current: ReadonlyMap<string, LinkData>, submitted: ReadonlyMap<string, LinkData>) {
  return new Map([...current].filter(([id, draft]) => !draftsEqual(draft, submitted.get(id))));
}

export function rebaseLinkPreviews(baseline: LinkData[], drafts: ReadonlyMap<string, LinkData>, working: LinkData[]) {
  const before = new Map(baseline.map(link => [String(link.id), link]));
  return new Map(working.flatMap(link => {
    const id = String(link.id);
    const draft = drafts.get(id);
    if (!draft) return [];
    const next = rebaseDraft(before.get(id), draft, link);
    return next && !draftsEqual(next, link) ? [[id, next] as const] : [];
  }));
}
