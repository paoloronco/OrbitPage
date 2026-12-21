import { getEditorIntegration } from "@/lib/editor-integration";
import { createPortal } from "react-dom";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { ThemePresetPicker } from "./ThemePresetPicker";
import { Button } from "@/components/ui/button";
import { ThemeFineTuning, type FineTuningProfile, type LinkStylePatch } from "./ThemeFineTuning";
import type { LinkData } from "./LinkCard";
import type { ProfileAppearance } from "@/lib/profile-appearance";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { OrbitLoader } from "@/components/ui/orbit-loader";
import {
  AlertTriangle,
  CheckCircle,
  LayoutTemplate,
  Sliders,
  ChevronRight,
  Eye,
  Info,
  Layers3,
  LockKeyhole,
  Palette,
} from "@/components/ui/material-icons";
import {
  type ThemeConfig,
  getCardSurfaceGradient,
  getCardShadowCss,
} from "@/lib/theme";
import { themePresets, type ThemePreset } from "@/lib/theme-presets";
import { cardThemePresets, type CardThemePreset } from "@/lib/card-theme-presets";

import { commitPendingTheme, themeHasChanges, buildPagePresetTheme, buildCardPresetTheme, findMatchingPagePreset, findSelectedCardPreset, type EditableTheme } from "./theme-save-state";
import type { EditorThemeAccess } from "@/lib/editor-capabilities";
import { PreviewDeviceToggle, type PreviewDevice } from "./LivePreview";
import { useAppI18n } from "@/lib/i18n";
import { Comparison, ComparisonHandle, ComparisonItem } from "@/components/ui/comparison";
import { rebaseDraft, draftsEqual } from './editor-draft-state';
import { useEditorSaveParticipant, type RegisterEditorSave } from './site-editor-save-state';

interface ThemeCustomizerProps {
  theme: ThemeConfig;
  profile: FineTuningProfile;
  links: LinkData[];
  onLinksChange: (links: LinkData[]) => void | Promise<void>;
  onProfileAppearanceChange: (appearance: ProfileAppearance) => void | Promise<void>;
  publicPageHref?: string;
  showOrbitPageBadge?: boolean;
  onThemeChange: (theme: ThemeConfig) => void | Promise<void>;
  onThemePreview?: (theme: ThemeConfig) => void;
  renderPreview?: (theme: ThemeConfig, device: PreviewDevice, profile: FineTuningProfile, links: LinkData[]) => ReactNode;
  showEmbeddedPreview?: boolean;
  accessLevel?: EditorThemeAccess;
  videoUploadsEnabled?: boolean;
  maxUploadBytes?: number | null;
  maxVideoUploadBytes?: number | null;
  managePlanHref?: string;
  selectedScope?: PresetScope;
  onScopeChange?: (scope: PresetScope) => void;
  headerAction?: ReactNode;
  onSaveStateChange?: RegisterEditorSave;
  onSaveAll?: () => Promise<boolean>;
  saveAllBusy?: boolean;
  saveAllError?: boolean;
  onDialogChange?: (open: boolean) => void;
}

type PresetScope = "templates" | "page" | "cards" | "fine-tuning";

const getPreviewBackground = (theme: ThemeConfig) => (
  theme.backgroundMedia?.type === "color"
    ? theme.background
    : `linear-gradient(${theme.backgroundGradient.direction}, ${theme.backgroundGradient.from}, ${theme.backgroundGradient.to})`
);

const ThemeMockup = ({ theme }: { theme: ThemeConfig }) => {
  const { tr } = useAppI18n();
  const boxShadow = getCardShadowCss(theme.cardShadow);
  const cardStyle: CSSProperties = {
    background: getCardSurfaceGradient(theme.contentCard, theme.contentCardOpacity),
    borderColor: theme.contentCard.border,
    borderRadius: `${Math.max(3, theme.cardRadius * 0.72)}px`,
    boxShadow,
  };
  const profileStyle: CSSProperties = {
    background: getCardSurfaceGradient(theme.profileCard, theme.profileCardOpacity),
    borderColor: theme.profileCard.border,
    borderRadius: `${Math.max(3, theme.cardRadius * 0.72)}px`,
    boxShadow,
  };

  return (
    <div
      className="admin-theme-mockup relative h-72 overflow-hidden"
      style={{ background: getPreviewBackground(theme), fontFamily: theme.fontFamily }}
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_12%,rgba(255,255,255,0.18),transparent_38%)]" />
      <div className="admin-theme-mockup__inner relative mx-auto flex h-full max-w-[15rem] flex-col px-5 py-6">
        <div className="admin-theme-mockup__profile mb-4 flex flex-col items-center border px-3 py-3 text-center" style={profileStyle}>
          <div
            className="h-12 w-12 rounded-full border-2 shadow-sm"
            style={{ backgroundColor: theme.profileCard.accent, borderColor: theme.profileCard.border }}
          />
          <div className="mt-2 h-2.5 w-20 rounded-full" style={{ backgroundColor: theme.profileCard.foreground }} />
          <div className="mt-1.5 h-1.5 w-28 rounded-full opacity-75" style={{ backgroundColor: theme.profileCard.muted }} />
        </div>
        <div className="admin-theme-mockup__cards flex flex-col" style={{ gap: `${Math.max(6, theme.cardSpacing * 0.58)}px` }}>
          <div className="flex items-center gap-2 border px-3 py-2.5" style={cardStyle}>
            <div className="h-5 w-5 rounded-md" style={{ backgroundColor: theme.primary }} />
            <div className="h-1.5 flex-1 rounded-full opacity-90" style={{ backgroundColor: theme.contentCard.foreground }} />
            <div className="h-1.5 w-5 rounded-full opacity-70" style={{ backgroundColor: theme.contentCard.muted }} />
          </div>
          <div className="border px-3 py-2.5" style={cardStyle}>
            <div className="h-1.5 w-16 rounded-full" style={{ backgroundColor: theme.contentCard.foreground }} />
            <div className="mt-2 h-1.5 w-full rounded-full opacity-70" style={{ backgroundColor: theme.contentCard.muted }} />
            <div className="mt-1.5 h-1.5 w-3/4 rounded-full opacity-70" style={{ backgroundColor: theme.contentCard.muted }} />
          </div>
          <div
            className="flex h-9 items-center justify-center rounded-lg text-[9px] font-bold uppercase tracking-[0.16em]"
            style={{ background: theme.contentCard.accent, color: theme.contentCard.accentForeground }}
          >
            {tr("Call to action", "Invito all’azione")}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ThemeCustomizer = ({
  theme,
  onThemeChange,
  profile, links, onLinksChange, onProfileAppearanceChange, publicPageHref, showOrbitPageBadge,
  onThemePreview,
  renderPreview,
  showEmbeddedPreview = true,
  accessLevel,
  videoUploadsEnabled = true,
  maxUploadBytes,
  maxVideoUploadBytes,
  managePlanHref = "/dashboard/billing",
  selectedScope,
  onScopeChange,
  headerAction,
  onSaveStateChange, onSaveAll, onDialogChange, saveAllBusy = false, saveAllError = false,
}: ThemeCustomizerProps) => {
  const { tr } = useAppI18n();
  const ThemeCatalog = getEditorIntegration()?.themeCatalog;
  const [localScope, setLocalScope] = useState<PresetScope>(ThemeCatalog ? "templates" : "page");
  const scope = selectedScope ?? localScope;
  const presetScope = (ThemeCatalog && scope === "cards") || (!ThemeCatalog && scope === "templates") ? "page" : scope;
  const setPresetScope = (scope: PresetScope) => { setLocalScope(scope); onScopeChange?.(scope); };
  const [pendingTheme, setPendingTheme] = useState<EditableTheme>(theme);
  const selectedPresetId = findMatchingPagePreset(pendingTheme);
  const selectedCardPresetId = findSelectedCardPreset(pendingTheme);
  const [comparing, setComparing] = useState(false);
  const [linkEdits, setLinkEdits] = useState<Record<string, LinkStylePatch>>({});
  const [profileEdits, setProfileEdits] = useState<Partial<ProfileAppearance>>({});
  const [fineDialogOpen, setFineDialogOpen] = useState(false);
  const previewLinks = links.map(link => ({ ...link, ...linkEdits[link.id] }));
  const previewProfile = { ...profile, appearance: { ...profile.appearance, ...profileEdits } };
  const linksDirty = links.some(link => Object.entries(linkEdits[link.id] || {}).some(([key, value]) => value !== link[key as keyof LinkStylePatch]));
  const profileDirty = Object.entries(profileEdits).some(([key, value]) => value !== profile.appearance?.[key as keyof ProfileAppearance]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const isDirty = themeHasChanges(pendingTheme, theme);
  const savedThemeRef = useRef(theme);
  const [saveError, setSaveError] = useState("");
  const hasDraft = isDirty || linksDirty || profileDirty;
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("mobile");
  const [wide, setWide] = useState(() => typeof window === "undefined" || window.matchMedia("(min-width: 1121px)").matches);
  const [previewOpen, setPreviewOpen] = useState(wide);
  const compactDevice = ThemeCatalog && !wide && presetScope !== "fine-tuning";
  const [comparisonPosition, setComparisonPosition] = useState(50);
  const advancedCustomizationEnabled = !accessLevel || accessLevel === "advanced";
  const premiumThemesEnabled = !accessLevel || accessLevel === "premium" || accessLevel === "advanced";
  const availableThemePresets = accessLevel === "essential" ? themePresets.slice(0, 3) : themePresets;

  useEffect(() => {
    const previous = savedThemeRef.current;
    savedThemeRef.current = theme;
    setPendingTheme(current => rebaseDraft(previous, current, theme));
    setSaveError("");
    setSaveState(current => current === "saving" ? current : "idle");
  }, [theme]);

  useEffect(() => {
    if (!premiumThemesEnabled && presetScope === "cards") {
      setLocalScope("page");
      onScopeChange?.("page");
    }
  }, [premiumThemesEnabled, presetScope, onScopeChange]);

  useEffect(() => {
    const wideWorkspace = window.matchMedia("(min-width: 1121px)");
    const syncPreviewDisclosure = () => {
      setWide(wideWorkspace.matches);
      setPreviewOpen(wideWorkspace.matches);
    };
    syncPreviewDisclosure();
    wideWorkspace.addEventListener("change", syncPreviewDisclosure);
    return () => wideWorkspace.removeEventListener("change", syncPreviewDisclosure);
  }, []);

  const previewTheme = (nextTheme: EditableTheme) => {
    const changed = themeHasChanges(nextTheme, theme);
    setPendingTheme(nextTheme);
    if (!ThemeCatalog || wide) setPreviewOpen(true);
    setComparisonPosition(50);
    setSaveError("");
    setSaveState("idle");
    onThemePreview?.(changed ? nextTheme : theme);
  };

  const updatePendingTheme = (updates: Partial<EditableTheme>) => {
    const nextTheme = {
      ...pendingTheme,
      ...updates,
      orbitPageAccess: { mode: 'custom' as const, presetId: null, cardPresetId: null },
    };
    if (updates.contentCard && !updates.contentCardVariants) {
      nextTheme.contentCardMode = 'mono';
      nextTheme.contentCardVariants = [updates.contentCard];
    }
    previewTheme(nextTheme);
  };

  const applyPreset = (preset: ThemePreset) => {
    const nextTheme = buildPagePresetTheme(pendingTheme, preset, accessLevel);
    previewTheme(nextTheme);
  };

  const applyCardPreset = (preset: CardThemePreset) => {
    const nextTheme = buildCardPresetTheme(pendingTheme, preset, accessLevel);
    previewTheme(nextTheme);
  };

  const commitTheme = async () => {
    if (!hasDraft) return;
    const previousTheme = theme;
    const previousLinks = links;
    const previousAppearance = profile.appearance;
    const submittedLinks = linkEdits;
    const submittedProfile = profileEdits;
    setSaveState("saving");
    setSaveError("");
    let savedSections = 0;
    try {
      if (isDirty) {
        const result = await commitPendingTheme({ isDirty, theme: pendingTheme, onSave: onThemeChange });
        if (result.error) throw new Error(result.error);
        savedSections++;
      }
      if (linksDirty) {
        await onLinksChange(previewLinks);
        setLinkEdits(current => Object.fromEntries(Object.entries(current).filter(([id, patch]) => !draftsEqual(patch, submittedLinks[id]))));
        savedSections++;
      }
      if (profileDirty) {
        await onProfileAppearanceChange(previewProfile.appearance);
        setProfileEdits(current => Object.fromEntries(Object.entries(current).filter(([key, value]) => !draftsEqual(value, submittedProfile[key as keyof ProfileAppearance]))));
      }
      setSaveState("saved");
      return async () => {
        if (profileDirty) await onProfileAppearanceChange(previousAppearance);
        if (linksDirty) await onLinksChange(previousLinks);
        if (isDirty) await onThemeChange(previousTheme);
        setPendingTheme(previousTheme); setLinkEdits({}); setProfileEdits({}); onThemePreview?.(previousTheme);
      };
    } catch (error) {
      setSaveError((savedSections ? tr("Some changes were saved. Retry to save the remaining changes. ", "Alcune modifiche sono state salvate. Riprova per salvare le restanti. ") : "") + (error instanceof Error ? error.message : tr("Could not save changes.", "Impossibile salvare le modifiche.")));
      setSaveState("error");
      return false;
    }
  };
  const saveTheme = async () => onSaveAll ? onSaveAll() : await commitTheme() !== false;

  const revert = () => {
    setPendingTheme(theme);
    setLinkEdits({}); setProfileEdits({}); setSaveError(""); setSaveState("idle"); onThemePreview?.(theme);
  };
  useEditorSaveParticipant(onSaveStateChange, { dirty: hasDraft, busy: saveState === 'saving', save: commitTheme, revert });

  const deviceToggle = <PreviewDeviceToggle value={previewDevice} onChange={setPreviewDevice} />;
  const livePreviewPanel = (
    <aside className="admin-theme-preview-rail">
      <details className="admin-theme-preview-disclosure" open={previewOpen} onToggle={({ currentTarget }) => {
        setPreviewOpen(currentTarget.open);
        if (compactDevice && currentTarget.open && currentTarget.getBoundingClientRect().top < 64) {
          currentTarget.scrollIntoView({ block: "start" });
        }
      }}>
        <summary className="admin-theme-preview-summary">
          <span className="admin-theme-preview-summary-identity">
            <span className="admin-theme-preview-summary-icon" aria-hidden="true"><Eye /></span>
            <strong>{hasDraft ? tr("Draft preview", "Anteprima bozza") : tr("Page preview", "Anteprima pagina")}</strong>
          </span>
          <span className="admin-theme-preview-summary-action">
            <span className="admin-theme-preview-summary-open">{tr("Hide", "Nascondi")}</span>
            <span className="admin-theme-preview-summary-closed">{tr("Show", "Mostra")}</span>
            <ChevronRight aria-hidden="true" />
          </span>
        </summary>
        <div className="admin-theme-preview-body">
          {compactDevice && <div className="theme-compact-device">{deviceToggle}</div>}
          <div className="admin-theme-live-preview">
            {hasDraft && ThemeCatalog && <div className="theme-draft-tools">
              <strong>{tr("Unsaved draft", "Bozza non salvata")}</strong>
              <button type="button" aria-pressed={comparing} onClick={() => setComparing(value => !value)}>
                {comparing ? tr("Show draft", "Mostra bozza") : tr("Compare", "Confronta")}
              </button>
            </div>}
            {hasDraft && (!ThemeCatalog || comparing) ? (
              <div className="space-y-2" data-theme-comparison="">
                <div className="flex items-center justify-between gap-3 px-1 text-[11px] font-bold uppercase tracking-[0.12em]">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <i className="h-2 w-2 rounded-full bg-slate-400" aria-hidden="true" />
                    {tr("Before — saved", "Prima — salvato")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-blue-700">
                    {tr("After — draft", "Dopo — bozza")}
                    <i className="h-2 w-2 rounded-full bg-blue-600" aria-hidden="true" />
                  </span>
                </div>
                <Comparison
                  value={comparisonPosition}
                  onValueChange={setComparisonPosition}
                  className="rounded-xl border border-slate-200 bg-slate-100 shadow-inner"
                >
                  <ComparisonItem position="left">
                    {renderPreview ? renderPreview(theme, previewDevice, profile, links) : <ThemeMockup theme={theme} />}
                  </ComparisonItem>
                  <ComparisonItem position="right">
                    {renderPreview ? renderPreview(pendingTheme, previewDevice, previewProfile, previewLinks) : <ThemeMockup theme={pendingTheme} />}
                  </ComparisonItem>
                  <ComparisonHandle
                    label={tr("Compare saved theme and draft", "Confronta tema salvato e bozza")}
                    beforeLabel={tr("Saved", "Salvato")}
                    afterLabel={tr("Draft", "Bozza")}
                  />
                </Comparison>
              </div>
            ) : renderPreview ? renderPreview(pendingTheme, previewDevice, previewProfile, previewLinks) : (
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <ThemeMockup theme={pendingTheme} />
              </div>
            )}
          </div>
        </div>
      </details>
    </aside>
  );

  return (
    <div className="admin-theme-customizer space-y-6" data-onboarding="theme-customizer" data-catalog={Boolean(ThemeCatalog)}>
      <Tabs value={presetScope} onValueChange={value => setPresetScope(value as PresetScope)}>
        <div className="theme-workspace-header">
        <TabsList className="theme-workspace-tabs" aria-label={tr("Theme sections", "Sezioni del tema")}>
          {ThemeCatalog ? <>
            <TabsTrigger value="templates" disabled={saveState === "saving"}><LayoutTemplate size={18} />{tr("Templates", "Template")}</TabsTrigger>
            <TabsTrigger value="page" disabled={saveState === "saving"}><Layers3 size={18} />{tr("Page & cards", "Pagina e card")}</TabsTrigger>
          </> : <>
            <TabsTrigger value="page" disabled={saveState === "saving"}><Palette size={16} />{tr("Page themes", "Temi pagina")}</TabsTrigger>
            <TabsTrigger value="cards" disabled={!premiumThemesEnabled || saveState === "saving"}><Layers3 size={16} />{tr("Card styles", "Stili card")}</TabsTrigger>
          </>}
          <TabsTrigger value="fine-tuning" disabled={saveState === "saving"}><Sliders size={18} />{tr("Fine tuning", "Avanzate")}</TabsTrigger>
        </TabsList>
        {showEmbeddedPreview && (!compactDevice || headerAction) && <div className="admin-theme-preview-context admin-section-actions">
          {!compactDevice && deviceToggle}
          {headerAction}
        </div>}
        </div>
          {((hasDraft && (!ThemeCatalog || presetScope === "fine-tuning")) || (saveState === "saved" && !onSaveStateChange) || saveState === "error") ? (
            <div className={`mb-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${saveState === "error" ? "border-red-200 bg-red-50 text-red-700" : saveState === "saved" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`} role={saveState === "error" ? "alert" : "status"}>
              {saveState === "error" ? <AlertTriangle className="h-4 w-4 shrink-0" /> : saveState === "saved" ? <CheckCircle className="h-4 w-4 shrink-0" /> : <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />}
              <span>{saveState === "error" ? saveError || tr("Theme could not be saved.", "Non è stato possibile salvare il tema.") : saveState === "saved" ? tr("Theme saved successfully.", "Tema salvato correttamente.") : tr("You are previewing unsaved theme changes. Save them to publish the updated design.", "Stai visualizzando un’anteprima delle modifiche non salvate al tema. Salvale per pubblicare il nuovo design.")}</span>
            </div>
          ) : null}

      <TabsContent value={presetScope}>{presetScope === "fine-tuning" ? advancedCustomizationEnabled ? <ThemeFineTuning
        theme={pendingTheme} profile={previewProfile} links={previewLinks} onThemeChange={updatePendingTheme}
        device={previewDevice}
        onLinkChange={(id, patch) => { setLinkEdits(current => ({ ...current, [id]: { ...current[id], ...patch } })); setSaveState("idle"); setSaveError(""); }}
        onProfileChange={patch => { setProfileEdits(current => ({ ...current, ...patch })); setSaveState("idle"); setSaveError(""); }}
        publicPageHref={publicPageHref} showOrbitPageBadge={showOrbitPageBadge}
        onSave={saveTheme} saving={saveAllBusy || saveState === "saving"} dirty={hasDraft} error={saveError || (saveAllError ? tr('Changes could not be saved. Try again.', 'Impossibile salvare le modifiche. Riprova.') : '')} onDialogChange={open => { setFineDialogOpen(open); onDialogChange?.(open); }}
        videoUploadsEnabled={videoUploadsEnabled} maxUploadBytes={maxUploadBytes} maxVideoUploadBytes={maxVideoUploadBytes} managePlanHref={managePlanHref}
      /> : <div className="admin-inline-plan-lock"><LockKeyhole size={20} /><span>{tr("Fine tuning is available on Pro.", "La personalizzazione avanzata è disponibile con Pro.")}</span><a href={managePlanHref} target="_top">{tr("View plans", "Vedi i piani")}</a></div> : <div className={showEmbeddedPreview ? "admin-theme-layout" : "admin-theme-layout admin-theme-layout--without-preview"}>
        {presetScope === "templates" && ThemeCatalog ? (
          <ThemeCatalog theme={pendingTheme} accessLevel={accessLevel} managePlanHref={managePlanHref}
            onPreview={selection => previewTheme({ ...structuredClone(selection), content: pendingTheme.content })} />
        ) : <div className="theme-preset-groups">
          {presetScope === "page" && <ThemePresetPicker
            title={tr("Page background", "Sfondo pagina")}
            description={<>{premiumThemesEnabled ? tr("Background, type and profile colors.", "Scegli lo sfondo, i caratteri e i colori del profilo.") :
              tr("Essential page themes update the page background and card palette together.", "I temi pagina essenziali aggiornano insieme lo sfondo della pagina e la palette delle card.")}
              {premiumThemesEnabled && <TooltipProvider delayDuration={150}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" className="theme-preset-info" aria-label={tr("How page themes work", "Come funzionano i temi pagina")}>
                      <Info size={16} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent align="start" className="max-w-72 px-3 py-2 text-xs leading-5" side="bottom">
                    {tr("You can combine a page theme with any card style.", "Puoi abbinare un tema pagina a qualsiasi stile delle card.")}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>}
            </>}
            presets={availableThemePresets} selected={selectedPresetId} onApply={applyPreset}>
            {!premiumThemesEnabled && <div className="admin-inline-plan-lock mt-5">
              <LockKeyhole className="h-4 w-4" />
              <span>{tr("Starter adds premium page themes and card styles.", "Starter aggiunge temi pagina premium e stili card.")}</span>
              <a href={managePlanHref} target="_top">{tr("View plans", "Vedi i piani")}</a>
            </div>}
          </ThemePresetPicker>}
          {(ThemeCatalog || presetScope === "cards") && premiumThemesEnabled && <ThemePresetPicker
            title={tr("Card background & colors", "Sfondo e colori delle card")}
            description={tr("Use one palette for all cards or alternate colors.", "Usa la stessa palette per tutte le card o alterna più colori.")}
            presets={cardThemePresets} selected={selectedCardPresetId} onApply={applyCardPreset} />}
        </div>}
        {showEmbeddedPreview && livePreviewPanel}
      </div>}</TabsContent>
      </Tabs>

    {!onSaveStateChange && typeof document !== "undefined" && !fineDialogOpen && (hasDraft || saveState === "saving") ? createPortal(
        <div className="admin-profile-save-layer"><div className="admin-profile-save-float">
          <Button variant="outline" size="sm" disabled={saveState === "saving"} onClick={revert}>{tr("Revert", "Ripristina")}</Button>
          <Button aria-busy={saveState === "saving"} size="sm" disabled={saveState === "saving"} onClick={() => void saveTheme()}>{saveState === "saving" ? <OrbitLoader size={16} /> : null}{saveState === "saving" ? tr("Saving", "Salvataggio") : tr("Save", "Salva")}</Button>
        </div></div>, document.body
      ) : null}
      </div>
  );
};
