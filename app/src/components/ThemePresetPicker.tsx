import { useId, useState, type ReactNode } from "react";
import { Check } from "@/components/ui/material-icons";
import { getCardSurfaceGradient } from "@/lib/theme";
import type { ThemePreset } from "@/lib/theme-presets";
import type { CardThemePreset } from "@/lib/card-theme-presets";
import { useAppI18n } from "@/lib/i18n";

type Preset = ThemePreset | CardThemePreset;

function PresetSample({ preset }: { preset: Preset }) {
  if ("theme" in preset) {
    const { backgroundGradient, profileCard, fontFamily, cardRadius } = preset.theme;
    const { direction, from, to } = backgroundGradient;
    return <span aria-hidden="true" className="theme-style-sample" style={{ background: `linear-gradient(${direction}, ${from}, ${to})` }}>
      <span className="theme-type-sample" style={{
        background: getCardSurfaceGradient(profileCard, 1), color: profileCard.foreground,
        borderColor: profileCard.border, borderRadius: cardRadius * .65, fontFamily,
      }}>Aa<span style={{ color: profileCard.accent }}>.</span></span>
    </span>;
  }
  return <span aria-hidden="true" className="theme-style-sample theme-stack-sample">
    {[0, 1, 2].map(index => {
      const card = preset.variants[index % preset.variants.length];
      return <span key={index} style={{ background: getCardSurfaceGradient(card, 1), borderColor: card.border, color: card.foreground }}>
        <i style={{ backgroundColor: card.accent }} /><b /><i />
      </span>;
    })}
  </span>;
}

export function ThemePresetPicker<T extends Preset>({ title, description, presets, selected, onApply, children }: {
  title: string;
  description?: ReactNode;
  presets: T[];
  selected: string | null;
  onApply: (item: T) => void;
  children?: ReactNode;
}) {
  const { tr } = useAppI18n();
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const current = presets.find(item => item.id === selected);
  const preview = presets[0] && "mode" in presets[0]
    ? [...presets.filter(item => "mode" in item && item.mode === "mono").slice(0, 4),
      ...presets.filter(item => "mode" in item && item.mode === "multi").slice(0, 4)]
    : presets.slice(0, 8);
  if (current && !preview.includes(current)) preview[preview.length - 1] = current;
  const visible = expanded ? presets : preview;

  return <section className="theme-style-group" aria-labelledby={id}>
    <div className="theme-style-heading">
      <div>
        <h2 id={id}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {presets.length > 8 && <button type="button" className="theme-style-expand" aria-expanded={expanded}
        aria-controls={id + "-grid"} onClick={() => setExpanded(value => !value)}>
        {expanded ? tr("Show less", "Mostra meno") : tr("Show all", "Mostra tutti") + " (" + presets.length + ")"}
      </button>}
    </div>
    <div className="theme-style-grid" id={id + "-grid"}>
      {visible.map(preset => {
        const page = "theme" in preset;
        const active = selected === preset.id;
        const colors = page ? [preset.theme.background, preset.theme.profileCard.background, preset.theme.primary] : [];
        const name = preset.name.replace(/^(Mono|Multi) — /, "");
        return <article key={preset.id} className={page ? "admin-theme-preset-card" : "admin-theme-card-preset"} data-selected={active}>
          <button type="button" aria-pressed={active} onClick={() => onApply(preset)}
            aria-label={active ? tr("Selected", "Selezionato") : page ? tr("Use this theme", "Usa questo tema") : tr("Use card style", "Usa stile card")}
            aria-describedby={id + preset.id}>
            <PresetSample preset={preset} />
            <span className="theme-style-caption">
              <strong id={id + preset.id}>{name}</strong>
              {page ? <span className="theme-swatches" aria-hidden="true">
                {colors.map((color, i) => <i key={i} style={{ backgroundColor: color }} />)}
              </span> : <small>{preset.mode === "multi" ? tr("Multi", "Multi") : tr("Mono", "Mono")}</small>}
            </span>
            {active && <span className="theme-selected-mark" aria-hidden="true"><Check size={16} /></span>}
          </button>
        </article>;
      })}
    </div>
    {children}
  </section>;
}
