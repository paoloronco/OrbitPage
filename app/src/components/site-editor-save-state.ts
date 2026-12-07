import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

type Undo = () => Promise<void>;
export type EditorSaveParticipant = {
  dirty: boolean;
  busy: boolean;
  save: () => Promise<Undo | false | undefined>;
  revert: () => void;
};
export type RegisterEditorSave = (participant: EditorSaveParticipant | null) => void;
type Section = 'profile' | 'links' | 'theme';

export function useEditorSaveParticipant(register: RegisterEditorSave | undefined, participant: EditorSaveParticipant) {
  const latest = useRef(participant);
  latest.current = participant;
  useLayoutEffect(() => {
    if (!register) return;
    register({ dirty: participant.dirty, busy: participant.busy,
      save: () => latest.current.save(), revert: () => latest.current.revert() });
    return () => register(null);
  }, [register, participant.dirty, participant.busy]);
}

export function useSiteEditorSave() {
  const participants = useRef<Partial<Record<Section, EditorSaveParticipant>>>({});
  const [flags, setFlags] = useState<Partial<Record<Section, { dirty: boolean; busy: boolean }>>>({});
  const locked = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<{ id: number; undo: Undo[]; partial: boolean } | null>(null);
  const register = useCallback((section: Section, participant: EditorSaveParticipant | null) => {
    participants.current[section] = participant || undefined;
    setFlags(current => {
      const next = { dirty: participant?.dirty === true, busy: participant?.busy === true };
      return current[section]?.dirty === next.dirty && current[section]?.busy === next.busy ? current : { ...current, [section]: next };
    });
  }, []);
  const registerProfile = useCallback<RegisterEditorSave>(value => register('profile', value), [register]);
  const registerLinks = useCallback<RegisterEditorSave>(value => register('links', value), [register]);
  const registerTheme = useCallback<RegisterEditorSave>(value => register('theme', value), [register]);
  const recordSave = useCallback((action: Undo) => {
    setError(false);
    setNotice({ id: Date.now(), undo: [action], partial: false });
  }, []);
  const save = useCallback(async () => {
    if (locked.current || Object.values(participants.current).some(value => value?.busy)) return false;
    locked.current = true; setSaving(true); setError(false); setNotice(null);
    const undo: Undo[] = [];
    try {
      // These writes share the page revision: finish each before starting the next.
      for (const section of ['profile', 'links', 'theme'] as const) {
        const participant = participants.current[section];
        if (!participant?.dirty) continue;
        const result = await participant.save();
        if (result === false) throw new Error('Save failed');
        if (result) undo.push(result);
      }
      if (undo.length) setNotice({ id: Date.now(), undo, partial: false });
      return true;
    } catch {
      setError(true);
      if (undo.length) setNotice({ id: Date.now(), undo, partial: true });
      return false;
    } finally { locked.current = false; setSaving(false); }
  }, []);
  const revert = useCallback(() => {
    if (locked.current) return;
    Object.values(participants.current).forEach(value => value?.revert());
    setError(false);
  }, []);
  const undo = useCallback(async () => {
    if (!notice || locked.current) return;
    locked.current = true; setSaving(true); setError(false);
    try {
      for (const action of [...notice.undo].reverse()) await action();
      setNotice(null);
    } catch { setError(true); }
    finally { locked.current = false; setSaving(false); }
  }, [notice]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 10_000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return { registerProfile, registerLinks, registerTheme, recordSave, save, revert, undo, notice, error,
    busy: saving || Object.values(flags).some(value => value?.busy),
    dirty: Object.values(flags).some(value => value?.dirty) };
}
