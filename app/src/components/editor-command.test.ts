import { expect, it } from 'vitest';
import { consumeEditorCommand } from './editor-command';

it('does not replay the last profile/card layout command when an inspector remounts after Revert', () => {
  const command = { id: 1, layout: { name: { y: 120 } } };
  expect(consumeEditorCommand(command)).toBe(true);
  // The parent retains its last command across a tab change; the new inspector
  // must show the saved snapshot rather than applying this old draft again.
  expect(consumeEditorCommand(command)).toBe(false);
  expect(consumeEditorCommand({ ...command })).toBe(true);
  expect(consumeEditorCommand(null)).toBe(false);
});
