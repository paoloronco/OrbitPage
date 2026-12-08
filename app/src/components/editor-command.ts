// Commands belong to their sender, not to the lifetime of a mounted inspector.
// Weak references keep a handled command from replaying after a tab/remount,
// without retaining commands after the sender has replaced them.
const handledCommands = new WeakSet<object>();

export type ProfileLayoutCommand = {
  id: number;
  layout: import('@/lib/profile-layout').ProfileLayout;
  viewport: import('@/lib/profile-layout').ProfileLayoutViewport;
  template?: import('@/lib/profile-layout-templates').ProfileLayoutTemplate;
};

export function consumeEditorCommand(command: object | null | undefined): boolean {
  if (!command || handledCommands.has(command)) return false;
  handledCommands.add(command);
  return true;
}
