import { useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createProfileLayoutTemplate, PROFILE_LAYOUT_TEMPLATES, type ProfileLayoutTemplate, type TemplateProfile } from '@/lib/profile-layout-templates';
import type { ProfileLayout } from '@/lib/profile-layout';
import { useAppI18n } from '@/lib/i18n';
import './profile-layout-templates.css';

export function ProfileLayoutTemplates({ profile, canvasRef, onApply, disabled = false }: {
  profile: TemplateProfile;
  canvasRef: RefObject<HTMLDivElement>;
  onApply: (layout: ProfileLayout) => Promise<boolean>;
  disabled?: boolean;
}) {
  const { tr } = useAppI18n();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const locked = useRef(false);
  const labels = {
    centered: tr('Centered', 'Centrato'),
    'portrait-left': tr('Image left', 'Immagine a sinistra'),
    'portrait-right': tr('Image right', 'Immagine a destra'),
    compact: tr('Compact', 'Compatto'),
  };
  const apply = async (template: ProfileLayoutTemplate) => {
    if (locked.current || disabled) return;
    locked.current = true;
    setStatus('saving');
    try {
      const card = canvasRef.current?.querySelector<HTMLElement>('.profile-card');
      const canvas = card?.querySelector<HTMLElement>('.profile-card__layout');
      if (!card || !canvas) throw new Error('Missing profile preview');
      const width = Number.parseFloat(getComputedStyle(canvas).width);
      const context = document.createElement('canvas').getContext('2d');
      const textHeight = (text: string, available: number, item: 'name' | 'work' | 'location') => {
        const element = card.querySelector<HTMLElement>(`.profile-card__layout-item--${item} ${item === 'name' ? 'h1' : '.profile-card__detail'}`);
        const style = getComputedStyle(element || card);
        const fontSize = Number.parseFloat(style.fontSize) || (item === 'name' ? 32 : 14);
        if (context) context.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
        const measure = (value: string) => context?.measureText(value).width ?? value.length * fontSize * .65;
        const reserve = item === 'name' ? 2 : 23;
        let line = '', lines = 1;
        for (const word of text.trim().split(/\s+/)) {
          const next = line ? `${line} ${word}` : word;
          if (line && measure(next) > available - reserve) { lines++; line = word; } else line = next;
        }
        if (item === 'name' && available <= width * .5 && text.trim().includes(' ')) lines = Math.max(2, lines);
        return Math.ceil(lines * (Number.parseFloat(style.lineHeight) || fontSize * 1.4));
      };
      const result = await onApply(createProfileLayoutTemplate(template, profile, { width, textHeight }));
      setStatus(result ? 'saved' : 'error');
    } catch { setStatus('error'); }
    finally { locked.current = false; }
  };
  return <section className="profile-layout-templates" aria-label={tr('Profile arrangements', 'Disposizioni profilo')} aria-busy={status === 'saving'}>
    <div className="profile-layout-templates__heading">
      <strong>{tr('Profile arrangements', 'Disposizioni profilo')}</strong>
      <span>{tr('Choose a layout. Saves profile edits and desktop arrangement.', 'Scegli una disposizione. Salva le modifiche al profilo e il layout desktop.')}</span>
    </div>
    <div className="profile-layout-templates__options">
      {PROFILE_LAYOUT_TEMPLATES.map(template => <button key={template} type="button" disabled={disabled || status === 'saving'} onClick={() => void apply(template)}>
        <span className={`profile-layout-templates__mock profile-layout-templates__mock--${template}`} aria-hidden="true">
          <i className="profile-layout-templates__avatar" />
          <i className="profile-layout-templates__name" />
          <i className="profile-layout-templates__detail" />
          <i className="profile-layout-templates__location" />
          <span className="profile-layout-templates__socials">{[0, 1, 2].map(n => <i key={n} style={{ '--template-dot': n } as CSSProperties} />)}</span>
        </span>
        <span>{labels[template]}</span>
      </button>)}
    </div>
    <p role="status" aria-live="polite">{status === 'saving' ? tr('Saving arrangement…', 'Salvataggio disposizione…') : status === 'saved' ? tr('Desktop arrangement saved.', 'Disposizione desktop salvata.') : status === 'error' ? tr('Arrangement not saved. Your draft is preserved; retry or use Save.', 'Disposizione non salvata. La bozza è conservata: riprova o usa Salva.') : tr('Your image, text and links stay unchanged.', 'Immagine, testi e link restano invariati.')}</p>
  </section>;
}
