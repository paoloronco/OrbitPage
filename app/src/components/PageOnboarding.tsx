import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, Check, ImagePlus, Palette, UserRound, UsersRound } from "lucide-react";
import { parseOrbitPageBlocks, type PageOnboardingDraft, type PageOnboardingOptions } from "@orbitpage/page-schema";
import { defaultTheme } from "@/lib/theme";
import { themePresets } from "@/lib/theme-presets";
import { useAppI18n } from "@/lib/i18n";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { LivePreview } from "./LivePreview";
import { LinkManager } from "./LinkManager";
import type { LinkData } from "./LinkCard";
import type { EditorSaveParticipant } from "./site-editor-save-state";
import { ThemePresetPicker } from "./ThemePresetPicker";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/avif", "image/webp"]);
const allThemes = [{ id: "default", name: "OrbitPage", description: "", mood: "", theme: defaultTheme }, ...themePresets];

/** The page editor's own preview, themes and Content inspector, before the first save. */
export function PageOnboarding({ initial, publicUrl, themeIds, addressComplete = false,
  maxBlocks, schedulingEnabled, videoUploadsEnabled, maxVideoUploadBytes, nativeMenuEnabled = true, onComplete, onSkip, onImport, onLaunchKit }: PageOnboardingOptions) {
  const { tr } = useAppI18n();
  const [draft, setDraft] = useState(initial);
  const [step, setStep] = useState(0);
  const [avatar, setAvatar] = useState<File>();
  const [avatarPreview, setAvatarPreview] = useState(initial.avatarUrl);
  const [links, setLinks] = useState<LinkData[]>(initial.links as LinkData[]);
  const [previewLinks, setPreviewLinks] = useState<LinkData[]>(initial.links as LinkData[]);
  const [importOpen, setImportOpen] = useState(false);
  const [launchKit, setLaunchKit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [contentBusy, setContentBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const participant = useRef<EditorSaveParticipant | null>(null);
  const committedLinks = useRef(links);
  const locked = useRef(false);
  const registerContent = useCallback((value: EditorSaveParticipant | null) => {
    participant.current = value;
    setContentBusy(value?.busy === true);
  }, []);
  const updateLinks = useCallback((value: LinkData[]) => {
    committedLinks.current = value;
    setLinks(value);
  }, []);
  const themes = themeIds ? allThemes.filter(theme => themeIds.includes(theme.id)) : allThemes;
  const theme = allThemes.find(item => item.id === draft.themeId)?.theme || defaultTheme;
  const displayName = draft.identityType === "person"
    ? [draft.firstName.trim(), draft.lastName.trim()].filter(Boolean).join(" ")
    : draft.businessName.trim();
  const nameReady = Boolean(draft.identityType === "person" ? draft.firstName.trim() : draft.businessName.trim());
  const steps = [tr("Profile", "Profilo"), tr("Style", "Stile"), tr("Content", "Contenuti")];
  const titles = [tr("What should people call you?", "Come ti chiami?"),
    tr("Find your style", "Scegli il tuo stile"), tr("Add your first card", "Aggiungi la tua prima card")];
  const descriptions = [tr("A name, a short introduction, and the places people can find you.", "Un nome, una breve presentazione e i tuoi profili social."),
    tr("Try a theme. See it on your page as you choose.", "Prova un tema e guarda subito come cambia la pagina."),
    initial.links.length ? tr("Edit your starter card or add links, text, social profiles and more.", "Modifica la card iniziale o aggiungi link, testi, profili social e altri elementi.")
      : tr("Add links, text, social profiles and more.", "Aggiungi link, testi, profili social e altri elementi.")];

  useEffect(() => {
    if (!avatar) { setAvatarPreview(draft.avatarUrl); return; }
    const url = URL.createObjectURL(avatar);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatar, draft.avatarUrl]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  function change<K extends keyof PageOnboardingDraft>(key: K, value: PageOnboardingDraft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
    setError("");
  }
  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError("");
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : tr("Your choices could not be saved. Try again.", "Impossibile salvare le modifiche. Riprova.")); }
    finally { locked.current = false; setBusy(false); }
  }
  async function finish() {
    if (participant.current?.busy) return;
    await run(async () => {
      // Flush every open card through the same validation/preparation used by Save in Content.
      if (participant.current?.dirty && await participant.current.save() === false) {
        throw new Error(tr("Check your content before continuing.", "Controlla i contenuti prima di continuare."));
      }
      await onComplete({ ...draft, links: parseOrbitPageBlocks(committedLinks.current) }, avatar);
    });
  }
  function next() {
    if (step === 0 && !nameReady) {
      setError(tr("Enter a name to continue.", "Inserisci un nome per continuare."));
      nameInput.current?.focus(); return;
    }
    setError(""); setStep(value => value + 1);
  }

  return <section className="orbitpage-admin page-onboarding" aria-label={tr("Page setup", "Configurazione pagina")}>
    <nav className="page-onboarding__progress" aria-label={tr("Page setup", "Configurazione pagina")}>
      <ol>
        {addressComplete && <li data-state="complete"><span><i><Check size={14} /></i>{tr("Address", "Indirizzo")}</span></li>}
        {steps.map((label, index) => <li key={label} data-state={index === step ? "current" : index < step ? "complete" : "upcoming"} aria-current={index === step ? "step" : undefined}>
          <button type="button" disabled={busy || index > step} onClick={() => { setError(""); setStep(index); }}>
            <i>{index < step ? <Check size={14} /> : index + (addressComplete ? 2 : 1)}</i>{label}
          </button>
        </li>)}
      </ol>
      <div role="progressbar" aria-label={tr("Setup progress", "Avanzamento configurazione")}
        aria-valuemin={1} aria-valuemax={steps.length + Number(addressComplete)} aria-valuenow={step + 1 + Number(addressComplete)}>
        <span style={{ width: `${(step + 1 + Number(addressComplete)) / (steps.length + Number(addressComplete)) * 100}%` }} />
      </div>
    </nav>
    <div className="page-onboarding__layout">
      <div className="page-onboarding__editor">
        <header className="page-onboarding__heading">
          <h1 ref={heading} tabIndex={-1}>{titles[step]}</h1>
          <p>{descriptions[step]}</p>
        </header>
        {launchKit && <p className="page-onboarding__notice" role="status">{tr("Your page will open in Launch Kit after setup.", "Al termine la pagina si aprirà nel Launch Kit.")}</p>}
        <fieldset disabled={busy} className="page-onboarding__fields">
          {step === 0 && <div className="page-onboarding__stage" key="profile">
            <div className="page-onboarding__identities" aria-label={tr("Page type", "Tipo di pagina")}>
              {([['person', UserRound, tr("Creator", "Creator")], ['business', Building2, tr("Company", "Azienda")], ['studio', UsersRound, tr("Studio", "Studio")]] as const).map(([id, Icon, label]) =>
                <button key={id} type="button" aria-pressed={draft.identityType === id} onClick={() => change("identityType", id)}><Icon size={20} aria-hidden="true" /><span>{label}</span></button>)}
            </div>
            {draft.identityType === "person" ? <div className="page-onboarding__names">
              <label>{tr("First name", "Nome")}<Input ref={nameInput} value={draft.firstName} maxLength={60} autoComplete="given-name" aria-invalid={Boolean(error && !nameReady)} onChange={event => change("firstName", event.target.value)} /></label>
              <label>{tr("Last name", "Cognome")}<Input value={draft.lastName} maxLength={60} autoComplete="family-name" onChange={event => change("lastName", event.target.value)} /></label>
            </div> : <label>{tr("Business name", "Nome dell’attività")}<Input ref={nameInput} value={draft.businessName} maxLength={120} autoComplete="organization" aria-invalid={Boolean(error && !nameReady)} onChange={event => change("businessName", event.target.value)} /></label>}
            <label>{tr("A short introduction", "Una breve presentazione")}<Textarea value={draft.bio} maxLength={500} rows={3} onChange={event => change("bio", event.target.value)} /></label>
            <div className="page-onboarding__photo">
              {avatarPreview ? <img src={avatarPreview} alt="" /> : <span aria-hidden="true"><ImagePlus size={22} /></span>}
              <label>{tr("Profile photo", "Foto del profilo")}<input type="file" accept="image/jpeg,image/png,image/avif,image/webp" onChange={event => {
                const file = event.target.files?.[0]; event.target.value = "";
                if (!file) return;
                if (!AVATAR_TYPES.has(file.type) || file.size > MAX_AVATAR_BYTES) {
                  setError(tr("Choose a JPG, PNG, AVIF or WebP image smaller than 2 MB.", "Scegli un’immagine JPG, PNG, AVIF o WebP inferiore a 2 MB.")); return;
                }
                setError(""); setAvatar(file);
              }} /><small>JPG, PNG, AVIF, WebP · 2 MB</small></label>
              {avatarPreview && <button type="button" onClick={() => { setAvatar(undefined); change("avatarUrl", ""); }}>{tr("Remove", "Rimuovi")}</button>}
            </div>
            <details className="page-onboarding__socials"><summary>{tr("Add your social profiles", "Aggiungi i tuoi profili social")}</summary>
              <div>{Object.entries(draft.socials).map(([key, value]) => <label key={key}>{key === "linkedin" ? "LinkedIn" : key === "youtube" ? "YouTube" : key === "tiktok" ? "TikTok" : "Instagram"}
                <Input value={value} maxLength={300} placeholder="https://…" onChange={event => change("socials", { ...draft.socials, [key]: event.target.value })} /></label>)}</div>
            </details>
            <button type="button" className="page-onboarding__import" onClick={() => setImportOpen(true)}>{tr("Start from an existing page", "Parti da una pagina esistente")}</button>
          </div>}
          {step === 1 && <div className="page-onboarding__stage" key="style"><ThemePresetPicker title={tr("Page themes", "Temi della pagina")} presets={themes} selected={draft.themeId} onApply={item => change("themeId", item.id)} /></div>}
          <div className="page-onboarding__stage" hidden={step !== 2}>
            <LinkManager links={links} theme={theme} publicPageHref={publicUrl} nativeMenuEnabled={nativeMenuEnabled}
              maxBlocks={maxBlocks} schedulingEnabled={schedulingEnabled} videoUploadsEnabled={videoUploadsEnabled} maxVideoUploadBytes={maxVideoUploadBytes}
              onLinksUpdate={updateLinks} onLinksPreview={setPreviewLinks} onSaveStateChange={registerContent} hideHeading />
          </div>
        </fieldset>
        {error && <p id="page-onboarding-error" className="page-onboarding__error" role="alert">{error}</p>}
        <footer className="page-onboarding__actions">
          {step > 0 && <Button variant="outline" disabled={busy} onClick={() => { setError(""); setStep(value => value - 1); }}>{tr("Back", "Indietro")}</Button>}
          <Button className="page-onboarding__continue" disabled={busy || contentBusy} onClick={() => step === 2 ? void finish() : next()}>
            {busy ? tr("Saving your page…", "Salvataggio della pagina…") : step === 2 ? tr("Open dashboard", "Apri dashboard") : tr("Continue", "Continua")}
          </Button>
          <button type="button" className="page-onboarding__skip" disabled={busy || contentBusy} onClick={() => void run(onSkip)}>{tr("Skip setup", "Salta configurazione")}</button>
        </footer>
      </div>
      <aside className="page-onboarding__preview" aria-label={tr("Live preview", "Anteprima in tempo reale")}>
        <span className="page-onboarding__address">{publicUrl.replace(/^https?:\/\//, "")}</span>
        <div className="visual-site-editor__canvas"><LivePreview device="mobile" publicPageHref={publicUrl}
          profile={{ name: displayName || tr("Your name", "Il tuo nome"), bio: draft.bio, avatar: avatarPreview, showAvatar: Boolean(avatarPreview), socialLinks: draft.socials,
            appearance: { profilePreset: draft.identityType === "business" ? "company" : draft.identityType === "studio" ? "studio" : "creator" } }}
          theme={theme} links={previewLinks} /></div>
      </aside>
    </div>
    <Dialog open={importOpen} onOpenChange={value => !busy && setImportOpen(value)}>
      <DialogContent className="orbitpage-admin page-onboarding__import-dialog" dirty={busy}>
        <DialogHeader><DialogTitle>{tr("Start from an existing page", "Parti da una pagina esistente")}</DialogTitle>
          <DialogDescription>{tr("Import a backup to review its content, style and media in the dashboard.", "Importa un backup per rivedere contenuti, stile e media nella dashboard.")}</DialogDescription></DialogHeader>
        <input hidden ref={importInput} type="file" accept=".zip,.json" onChange={event => {
          const file = event.target.files?.[0]; event.target.value = "";
          if (file) void run(async () => { await onImport(file); setImportOpen(false); });
        }} />
        <Button disabled={busy} onClick={() => importInput.current?.click()}>{tr("Choose OrbitPage backup", "Scegli un backup OrbitPage")}</Button>
        {onLaunchKit && <Button disabled={busy} variant="outline" onClick={() => { onLaunchKit(); setLaunchKit(true); setImportOpen(false); }}><Palette size={16} aria-hidden="true" />{tr("Use Launch Kit", "Usa Launch Kit")}</Button>}
        {error && <p className="page-onboarding__error" role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  </section>;
}
