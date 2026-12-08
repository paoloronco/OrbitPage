import { useState, type CSSProperties, type RefObject } from 'react';
import { createProfileLayoutTemplate, PROFILE_LAYOUT_TEMPLATES, type ProfileLayoutTemplate, type TemplateProfile } from '@/lib/profile-layout-templates';
import type { ProfileLayout } from '@/lib/profile-layout';
import { useAppI18n } from '@/lib/i18n';

export function ProfileLayoutTemplates({ profile, canvasRef, onApply, disabled = false }: {
  profile: TemplateProfile;
  canvasRef: RefObject<HTMLDivElement>;
  onApply: (layout: ProfileLayout, template: ProfileLayoutTemplate) => void;
  disabled?: boolean;
}) {
  const { tr } = useAppI18n();
  const [previewError, setPreviewError] = useState(false);
  const labels = {
    centered: tr('Centered', 'Centrato'),
    'portrait-left': tr('Image left', 'Immagine a sinistra'),
    'portrait-right': tr('Image right', 'Immagine a destra'),
    compact: tr('Compact', 'Compatto'),
  };
  const apply = (template: ProfileLayoutTemplate) => {
    if (disabled) return;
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
      onApply(createProfileLayoutTemplate(template, profile, { width, textHeight }), template);
      setPreviewError(false);
    } catch { setPreviewError(true); }
  };
  return <section className="profile-layout-templates" aria-label={tr('Profile arrangements', 'Disposizioni profilo')}>
    <div className="profile-layout-templates__heading">
      <strong>{tr('Profile arrangements', 'Disposizioni profilo')}</strong>
    </div>
    <div className="profile-layout-templates__options">
      {PROFILE_LAYOUT_TEMPLATES.map(template => <button key={template} type="button" disabled={disabled} aria-pressed={profile.appearance?.layoutTemplate === template} onClick={() => apply(template)}>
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
    {previewError && <p role="alert">{tr('Preview unavailable. Try again.', 'Anteprima non disponibile. Riprova.')}</p>}
  </section>;
}
