import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { Button } from './ui/button';
import { OrbitLoader } from './ui/orbit-loader';
import { useAppI18n } from '@/lib/i18n';

import type { useSiteEditorSave } from './site-editor-save-state';

export function SiteEditorSaveControls({ state }: { state: ReturnType<typeof useSiteEditorSave> }) {
  const { tr } = useAppI18n();
  if (typeof document === 'undefined' || (!state.dirty && !state.busy && !state.notice && !state.error)) return null;
  return createPortal(<div className="admin-profile-save-layer">
    {(state.dirty || state.busy || state.error) && <div className="admin-profile-save-float" data-onboarding="profile-actions">
      {state.error && <span role="alert">{tr('Changes could not be saved. Try again.', 'Impossibile salvare le modifiche. Riprova.')}</span>}
      <Button type="button" variant="outline" size="sm" disabled={state.busy} onClick={state.revert}>{tr('Revert', 'Ripristina')}</Button>
      <Button type="button" size="sm" disabled={!state.dirty || state.busy} onClick={() => void state.save()} data-onboarding="links-save">
        {state.busy && <OrbitLoader size={16} state="composing" />}{state.busy ? tr('Saving', 'Salvataggio') : tr('Save', 'Salva')}
      </Button>
    </div>}
    {state.notice && <aside className="admin-profile-saved-notice">
      <div className="admin-profile-saved-notice__content">
        <span className="admin-profile-saved-notice__icon" aria-hidden="true"><Check className="h-4 w-4" /></span>
        <div role="status" aria-live="polite"><strong>{state.notice.partial
          ? tr('Some changes were saved. Retry to save the remaining changes. ', 'Alcune modifiche sono state salvate. Riprova per salvare le restanti. ')
          : tr('Saved', 'Salvato')}</strong><small>{tr('It will be visible on the public page in about 10 seconds.', 'Sarà visibile entro circa 10 secondi sulla pagina pubblica.')}</small></div>
        <Button type="button" variant="outline" size="sm" disabled={state.busy} onClick={() => void state.undo()}>{tr('Revert', 'Ripristina')}</Button>
      </div>
      <span className="admin-profile-saved-notice__progress" aria-hidden="true"><i key={state.notice.id} /></span>
    </aside>}
  </div>, document.body);
}
