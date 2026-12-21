import type { CSSProperties } from "react";
import type { OrbitPageTheme } from "@orbitpage/page-schema";

type Translate = (english: string, italian: string) => string;

export function SamplePage({ theme, tr }: { theme: OrbitPageTheme; tr: Translate }) {
  const gradient = theme.backgroundGradient;
  const shadow = theme.cardShadow;
  const alpha = (color: string, opacity: number) => color + Math.round(255 * opacity).toString(16).padStart(2, "0");
  function surface(card: OrbitPageTheme["profileCard"], profile = false): CSSProperties {
    const effect = profile ? theme.profileCardEffect : theme.contentCardEffect;
    const opacity = effect === "transparent" ? 0 : profile ? theme.profileCardOpacity : theme.contentCardOpacity;
    return {
      color: card.foreground, borderColor: card.border,
      background: "linear-gradient(" + card.direction + "," + alpha(card.background, opacity) + "," + alpha(card.backgroundSecondary, opacity) + ")",
      borderRadius: theme.cardRadius * 0.65,
      boxShadow: [shadow.offsetX, shadow.offsetY, shadow.blur, shadow.spread].map(n => n * 0.65 + "px").join(" ") + " " + alpha(shadow.color, shadow.opacity)
    };
  }
  return <div className="op-sample" aria-hidden="true" style={{
    background: theme.backgroundMedia.type === "color" ? theme.background :
      "linear-gradient(" + gradient.direction + "," + gradient.from + "," + gradient.to + ")",
    fontFamily: theme.fontFamily, gap: Math.min(16, theme.cardSpacing * 0.65)
  }}>
    <div style={surface(theme.profileCard, true)}>
      <svg viewBox="0 0 40 40" width="36" height="36" fill={theme.profileCard.accent}>
        <path d="M2 36 20 4v32zm20 0V4l16 32z" />
      </svg>
      <strong style={{ fontFamily: theme.profileNameFontFamily }}>Studio Forma</strong>
      <span style={{ fontFamily: theme.profileDescriptionFontFamily, color: theme.profileCard.muted }}>{tr("Independent design studio", "Studio di design indipendente")}</span>
    </div>
    {[tr("Selected work", "Progetti"), tr("Get in touch", "Contatti")].map((label, index) => {
      const card = theme.contentCardMode === "multi" ? theme.contentCardVariants[index % theme.contentCardVariants.length] : theme.contentCard;
      return <div key={label} style={{ ...surface(card), fontFamily: theme.cardTitleFontFamily }}>
        {label}<span style={{ color: card.accent }}>↗</span>
      </div>;
    })}
  </div>;
}
