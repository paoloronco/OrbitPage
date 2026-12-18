import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Database, Files, X } from "@/components/ui/material-icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { OrbitLoader } from "@/components/ui/orbit-loader";
import { Checkbox } from "@/components/ui/checkbox";
import { backupApi, mediaCleanupApi, uploadApi, type MediaCleanupReport } from "@/lib/api-client";
import { DEMO_MODE } from "@/lib/config";
import {
  BACKUP_SECTION_IDS,
  MANAGED_BACKUP_SECTION_IDS,
  MAX_HOSTED_BACKUP_FILE_BYTES,
  MAX_MANAGED_BACKUP_PAYLOAD_BYTES,
  inspectOrbitPageBackup,
  prepareHostedRestoreBackup,
  prepareSelfHostedRestoreBackup,
  type BackupSectionId,
  type HostedBackupMedia,
  type OrbitPageBackupInspection,
} from "@/lib/hosted-backup-import";
import { formatFileSize, optimizeImageForUpload } from "@/lib/image-upload";
import { useAppI18n } from "@/lib/i18n";
import { previewPageImport, type BackupPreview } from "@/lib/backup-preview";
import { preparePageMigration, readPortableBackupArchive } from "@/lib/portable-backup";

type BackupState = "idle" | "reading" | "exporting" | "restoring" | "success" | "error";

interface BackupManagerProps {
  hosted?: boolean;
  canRestore?: boolean;
}

type PendingRestore = {
  migration: boolean;
  backup: unknown;
  fileName: string;
  inspection: OrbitPageBackupInspection;
  availableSections: BackupSectionId[];
  selectedSections: BackupSectionId[];
};

const SECTION_COPY: Record<BackupSectionId, { label: string; description: string }> = {
  profile: { label: "Profile & page", description: "Name, bio, social links and page metadata" },
  links: { label: "Blocks & links", description: "Content, order, scheduling and block settings" },
  pages: { label: "Subpages", description: "Page slugs, descriptions and their blocks" },
  theme: { label: "Theme & appearance", description: "Colors, typography, cards and background" },
  menu: { label: "Venue menu", description: "Menu identity, sections, products and appearance" },
  privacy: { label: "Privacy & consent", description: "Cookie banner and consent preferences" },
  discovery: { label: "Discovery files", description: "robots.txt, llms.txt, custom TXT files and sitemap state" },
  accounts: { label: "Admin accounts", description: "Self-hosted users, roles and credentials" },
  media: { label: "Uploaded media", description: "Images, video and other uploaded assets" },
  shop: { label: "Shop", description: "Catalog, private files, orders, customers and encrypted settings. Keep this backup private." },
};

function mediaFileFromBackup(media: HostedBackupMedia) {
  let binary: string;
  try {
    binary = window.atob(media.base64);
  } catch {
    throw new Error(`The embedded media file ${media.fileName} is not valid Base64 data.`);
  }

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([bytes], media.fileName, { type: media.mimeType });
}

function SectionSelector({
  sections,
  selected,
  onChange,
  idPrefix,
  incompatible = [],
  disabled = false,
}: {
  sections: readonly BackupSectionId[];
  selected: readonly BackupSectionId[];
  onChange: (sections: BackupSectionId[]) => void;
  idPrefix: string;
  incompatible?: BackupSectionId[];
  disabled?: boolean;
}) {
  const { tr } = useAppI18n();
  const toggle = (section: BackupSectionId, checked: boolean) => {
    onChange(checked
      ? sections.filter((candidate) => candidate === section || selected.includes(candidate))
      : selected.filter((candidate) => candidate !== section));
  };

  return (
    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {sections.map((section) => {
        const sourceCopy = SECTION_COPY[section];
        const translated: Record<BackupSectionId, { label: string; description: string }> = {
          profile: { label: tr("Profile & page", "Profilo e pagina"), description: tr("Name, bio, social links and page metadata", "Nome, bio, link social e metadati della pagina") },
          links: { label: tr("Blocks & links", "Blocchi e link"), description: tr("Content, order, scheduling and block settings", "Contenuti, ordine, programmazione e impostazioni dei blocchi") },
          pages: { label: tr("Subpages", "Sottopagine"), description: tr("Page slugs, descriptions and their blocks", "Slug, descrizioni e blocchi delle sottopagine") },
          theme: { label: tr("Theme & appearance", "Tema e aspetto"), description: tr("Colors, typography, cards and background", "Colori, tipografia, card e sfondo") },
          menu: { label: tr("Venue menu", "Menu del locale"), description: tr("Menu identity, sections, products and appearance", "Identità, sezioni, prodotti e aspetto del menu") },
          privacy: { label: tr("Privacy & consent", "Privacy e consenso"), description: tr("Cookie banner and consent preferences", "Banner cookie e preferenze del consenso") },
          discovery: { label: tr("Discovery files", "File di indicizzazione"), description: tr("robots.txt, llms.txt, custom TXT files and sitemap state", "robots.txt, llms.txt, file TXT personalizzati e stato sitemap") },
          accounts: { label: tr("Admin accounts", "Account amministratori"), description: tr("Self-hosted users, roles and credentials", "Utenti self-hosted, ruoli e credenziali") },
          media: { label: tr("Uploaded media", "Media caricati"), description: tr("Images, video and other uploaded assets", "Immagini, video e altre risorse caricate") },
          shop: { label: tr("Shop", "Shop"), description: tr("Catalog, private files, orders, customers and encrypted settings. Keep this backup private.", "Catalogo, file privati, ordini, clienti e impostazioni cifrate. Conserva questo backup in modo privato.") },
        };
        const copy = translated[section] || sourceCopy;
        const id = `${idPrefix}-backup-section-${section}`;
        return (
          <label key={section} htmlFor={id} className="flex cursor-pointer items-start gap-3 py-1">
            <Checkbox
              id={id}
              className="mt-0.5"
              checked={selected.includes(section)}
              onCheckedChange={(checked) => toggle(section, checked === true)}
              disabled={disabled}
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-foreground">{copy.label}</span>
              <span className="block text-xs leading-5 text-muted-foreground">{copy.description}</span>
              {incompatible.includes(section) && <span role="alert" className="block text-xs font-medium text-destructive">{tr("Incompatible. Deselect to continue.", "Non compatibile. Deseleziona per continuare.")}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}

export function BackupManager({ hosted = false, canRestore = true }: BackupManagerProps) {
  const { tr } = useAppI18n();
  const exportableSections = hosted
    ? [...MANAGED_BACKUP_SECTION_IDS]
    : BACKUP_SECTION_IDS.filter((section) => section !== "media");
  const [state, setState] = useState<BackupState>("idle");
  const [message, setMessage] = useState("");
  const [exportSections, setExportSections] = useState<BackupSectionId[]>([...MANAGED_BACKUP_SECTION_IDS]);
  const [imagesAvailable, setImagesAvailable] = useState(false);
  const [includeImages, setIncludeImages] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  const [cleanupReport, setCleanupReport] = useState<MediaCleanupReport | null>(null);
  const [cleanupBusy, setCleanupBusy] = useState<"preview" | "clean" | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const migrationInput = useRef(false);
  const localizeBlocker = (reason: string) => {
    switch (reason) {
      case 'Missing files. Include uploaded media or download a new page backup at the source.':
        return tr(reason, "File mancanti. Seleziona i media caricati o scarica un nuovo backup dalla pagina di origine.");
      case 'Insufficient space for the selected media.':
        return tr(reason, "Spazio insufficiente per i file selezionati.");
      case 'Select a page section.':
        return tr(reason, "Seleziona almeno una sezione della pagina.");
      case 'Page data exceeds the import limit. Select fewer sections.':
        return tr(reason, "La pagina supera il limite di importazione. Seleziona meno sezioni.");
      default: return reason;
    }
  };
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const previewBlocked = !preview || preview.blockers.length > 0 || preview.incompatible.length > 0;
  const busy = state === "reading" || state === "exporting" || state === "restoring";

  useEffect(() => {
    let active = true;
    backupApi.images()
      .then((images) => {
        if (active) setImagesAvailable(images.length > 0);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!pendingRestore?.migration) return;
    let active = true;
    const timeout = window.setTimeout(() => {
      previewPageImport(pendingRestore.backup, pendingRestore.selectedSections, hosted, backupApi.preview)
        .then(result => { if (active) setPreview(result); })
        .catch(() => {
          if (!active) return;
          setState("error");
          setMessage(tr("Some sections are incompatible or could not be verified. Deselect them or try again.", "Alcune sezioni sono incompatibili o non verificabili. Deselezionale o riprova."));
        });
    }, 180);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [pendingRestore, hosted, tr]);

  const downloadBackup = async (migration = false) => {
    const sections = migration ? MANAGED_BACKUP_SECTION_IDS : exportSections;
    if (sections.length === 0) {
      setState("error");
      setMessage("Select at least one section to export.");
      return;
    }
    setState("exporting");
    setMessage(tr("Preparing backup…", "Preparazione del backup…"));

    try {
      const { blob, extension } = await backupApi.download(sections, migration || includeImages, migration);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `orbitpage-${migration ? "page" : "backup"}-${new Date().toISOString().slice(0, 10)}.${extension}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setState("success");
      setMessage(migration ? tr("Your page backup is ready. Open it on the destination OrbitPage.", "Backup pronto. Aprilo nell’istanza OrbitPage di destinazione.") : `Backup downloaded with ${exportSections.length} selected section${exportSections.length === 1 ? "" : "s"}${extension === "zip" ? " and images" : ""}.`);
    } catch (error) {
      setState("error");
      setMessage(migration ? tr("Could not assemble the backup. Check that all media are accessible and the archive fits the size limit.", "Backup non riuscito. Controlla che i media siano accessibili e che l’archivio rispetti il limite di dimensione.") : error instanceof Error ? error.message : "Backup export failed.");
    }
  };

  const readBackupFile = async (file?: File, migrate = false) => {
    if (!file || !canRestore) return;
    if (file.size > MAX_HOSTED_BACKUP_FILE_BYTES) {
      setState("error");
      setMessage(`This backup is too large. The maximum import size is ${formatFileSize(MAX_HOSTED_BACKUP_FILE_BYTES)}.`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (DEMO_MODE) {
      setState("error");
      setMessage("Backup restore is disabled in demo mode.");
      return;
    }

    setState("reading");
    setMessage(tr("Checking backup…", "Verifica del backup…"));
    setPreview(null);
    try {
      const backup = /\.zip$/i.test(file.name) || file.type === "application/zip"
        ? await readPortableBackupArchive(file)
        : JSON.parse(await file.text());
      const inspection = inspectOrbitPageBackup(backup);
      const migration = migrate || Boolean(backup.portablePage);
      const allowedSections = hosted || migration
        ? [...MANAGED_BACKUP_SECTION_IDS, ...(inspection.source === "self-hosted" ? ["media" as const] : [])]
        : [...BACKUP_SECTION_IDS];
      const availableSections = allowedSections.filter((section) => inspection.sections.includes(section));
      if (availableSections.length === 0) throw new Error("This backup contains no sections that can be restored here.");
      setState("idle");
      setMessage("");
      setPendingRestore({
        migration,
        backup,
        fileName: file.name,
        inspection,
        availableSections,
        selectedSections: availableSections,
      });
    } catch {
      setState("error");
      setMessage(tr("This file is incomplete, damaged or unsupported. Download a new page backup and try again.", "File incompleto, danneggiato o non supportato. Scarica un nuovo backup della pagina e riprova."));
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  useEffect(() => {
    const handoff = window as Window & { orbitPageImport?: File };
    if (!canRestore || !handoff.orbitPageImport) return;
    const file = handoff.orbitPageImport;
    delete handoff.orbitPageImport;
    void readBackupFile(file, true);
    // Consume a file selected during initial setup once, after permissions load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canRestore]);

  const cancelRestore = () => {
    setPendingRestore(null);
    setState("idle");
    setMessage("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const inspectUnusedMedia = async () => {
    setCleanupBusy("preview");
    try {
      setCleanupReport(await mediaCleanupApi.preview());
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Media inspection failed.");
    } finally {
      setCleanupBusy(null);
    }
  };

  const cleanUnusedMedia = async () => {
    if (!window.confirm(tr("Remove media that is no longer used by the current page or a restorable version?", "Rimuovere i media non più usati dalla pagina corrente o da una versione ripristinabile?"))) return;
    setCleanupBusy("clean");
    try {
      const report = await mediaCleanupApi.run();
      setCleanupReport(report);
      setState("success");
      setMessage(tr(`Removed ${report.deleted} unused media files.`, `Rimossi ${report.deleted} file multimediali inutilizzati.`));
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Media cleanup failed.");
    } finally {
      setCleanupBusy(null);
    }
  };

  const restoreBackup = async () => {
    if (!pendingRestore || !canRestore || busy) return;
    const { migration } = pendingRestore;
    if (migration && previewBlocked) return;
    const selected = pendingRestore.selectedSections;
    const selectedPageSections = selected.filter((section) => MANAGED_BACKUP_SECTION_IDS.includes(
      section as typeof MANAGED_BACKUP_SECTION_IDS[number],
    ));
    if (selected.length === 0 || (hosted && selectedPageSections.length === 0)) {
      setState("error");
      setMessage(hosted ? "Select at least one page section to restore." : "Select at least one section to restore.");
      return;
    }

    const labels = selected.map((section) => SECTION_COPY[section].label).join(", ");
    const accountWarning = selected.includes("accounts")
      ? " Restoring admin accounts can sign out the current self-hosted administrator."
      : "";
    if (!migration && !window.confirm(`Restore only these sections: ${labels}? Other current sections will remain unchanged.${accountWarning}`)) {
      return;
    }

    setState("restoring");
    setMessage(tr("Preparing the selected sections…", "Preparazione delle sezioni selezionate…"));

    try {
      if (!hosted) {
        await backupApi.restore(migration ? preparePageMigration(pendingRestore.backup, selected) : prepareSelfHostedRestoreBackup(pendingRestore.backup, selected), selected);
        setState("success");
        setPendingRestore(null);
        if (!migration && selected.includes('privacy')) window.alert('Privacy scripts remain blocked until an administrator reviews and saves Privacy settings.');
        setMessage(tr("Page restored. Reloading…", "Pagina ripristinata. Ricaricamento…"));
        window.setTimeout(() => window.location.reload(), 800);
        return;
      }

      let uploadQueue = Promise.resolve();
      let uploadCount = 0;
      const uploadMedia = (media: HostedBackupMedia) => {
        const task = uploadQueue.then(async () => {
          uploadCount += 1;
          const slot = 'import-' + crypto.randomUUID();
          setMessage(tr(`Importing file ${uploadCount}…`, `Importazione del file ${uploadCount}…`));
          const sourceFile = mediaFileFromBackup(media);

          if (media.mimeType.startsWith("video/")) {
            if (media.purpose === "background") {
              return uploadApi.uploadBackgroundMedia(sourceFile, slot).then((result) => result.filePath);
            }
            return uploadApi.uploadVideo(sourceFile, slot, (percentage) => {
              setMessage(tr(`Importing video ${percentage}%`, `Importazione video ${percentage}%`));
            }).then((result) => result.filePath);
          }

          const variant = media.purpose === "profile" ? "profile" : media.purpose === "icon" ? "icon" : "cover";
          const uploadFile = sourceFile.size > 2 * 1024 * 1024
            ? await optimizeImageForUpload(sourceFile, variant)
            : sourceFile;
          return uploadApi.uploadImage(uploadFile, slot).then((result) => result.filePath);
        });
        uploadQueue = task.then(() => undefined);
        void uploadQueue.catch(() => undefined);
        return task;
      };

      const prepared = await prepareHostedRestoreBackup(pendingRestore.backup, uploadMedia, selected);
      setMessage(tr("Saving selected sections…", "Salvataggio delle sezioni selezionate…"));
      const payload = JSON.stringify(prepared.backup);
      const payloadBytes = new TextEncoder().encode(payload).byteLength;
      if (payloadBytes > MAX_MANAGED_BACKUP_PAYLOAD_BYTES) {
        throw new Error(
          `The converted page data is ${formatFileSize(payloadBytes)}. The maximum is ${formatFileSize(MAX_MANAGED_BACKUP_PAYLOAD_BYTES)} after media migration.`,
        );
      }
      await backupApi.restore(prepared.backup);
      setState("success");
      setPendingRestore(null);
      const mediaSummary = prepared.source === "self-hosted"
        ? ` ${prepared.migratedMedia} referenced media imported; ${prepared.skippedUploads} unselected or unused uploads skipped.`
        : "";
      setMessage(migration ? tr("Page restored. Reloading…", "Pagina ripristinata. Ricaricamento…") : `Selected sections restored.${mediaSummary} Reloading...`);
      window.setTimeout(() => window.location.reload(), 800);
    } catch (error) {
      setState("error");
      setMessage(migration ? tr("Import failed. Check your connection, available space and file formats before retrying.", "Importazione non riuscita. Controlla la connessione, lo spazio disponibile e i formati dei file prima di riprovare.") : error instanceof Error ? error.message : "Backup restore failed.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="admin-backup-manager-stack">
      <Card className={`admin-backup-manager glass-card space-y-6 p-6 ${DEMO_MODE ? "opacity-70" : ""}`}>
      <div className="admin-backup-panel-heading">
        <span className="rounded-xl bg-primary/10 p-2 text-primary">
          <Database className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-lg font-semibold">{tr("Backup & Restore", "Backup e ripristino")}</h3>
        </div>
      </div>

      {message && (
        <div className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
          state === "error"
            ? "border-red-200 bg-red-50 text-red-700"
            : busy
              ? "border-sky-200 bg-sky-50 text-sky-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
        }`}>
          {state === "error"
            ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            : state === "restoring" || state === "exporting"
              ? <OrbitLoader className="mt-0.5 shrink-0" size={16} state={state === "restoring" ? "weaving" : "composing"} />
              : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{message}</span>
        </div>
      )}

      {!pendingRestore && (
        <section className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
          <h4 className="font-semibold">{tr("Move your OrbitPage", "Trasferisci la tua OrbitPage")}</h4>
          <p className="text-sm">{tr("Move between OrbitPage Cloud and a self-hosted installation. One file includes the page, style and referenced images and videos.", "Passa da OrbitPage Cloud a un’installazione self-hosted o viceversa. Un solo file contiene pagina, stile, immagini e video usati.")}</p>
          <p className="text-xs text-muted-foreground">{tr("Excludes accounts, credentials, domains, billing, Shop and newsletter data. Up to 500 files and 256 MB.", "Esclude account, credenziali, domini, fatturazione, Shop e newsletter. Fino a 500 file e 256 MB.")}</p>
          <div className="flex flex-wrap gap-2">
            {canRestore && <Button type="button" className="admin-action admin-action-primary" disabled={busy || DEMO_MODE} onClick={() => { migrationInput.current = true; fileInputRef.current?.click(); }}>
              {tr("Import page", "Importa pagina")}
            </Button>}
            <Button type="button" variant="outline" className="admin-action" disabled={busy} onClick={() => void downloadBackup(true)}>
              {tr("Download page backup", "Scarica backup pagina")}
            </Button>
          </div>
        </section>
      )}

      {!pendingRestore && <section className="admin-backup-section admin-backup-section--export space-y-4" aria-labelledby="backup-export-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 id="backup-export-heading" className="text-sm font-semibold">{tr("Advanced export", "Esportazione avanzata")}</h4>
          </div>
          <div className="flex gap-3 text-xs">
            <button type="button" className="font-medium text-primary hover:underline" onClick={() => setExportSections(exportableSections)} disabled={busy}>{tr("Select all", "Seleziona tutto")}</button>
            <button type="button" className="font-medium text-muted-foreground hover:text-foreground hover:underline" onClick={() => setExportSections([])} disabled={busy}>{tr("Clear", "Deseleziona")}</button>
          </div>
        </div>
        <SectionSelector idPrefix="export" sections={exportableSections} selected={exportSections} onChange={setExportSections} disabled={busy} />
        {imagesAvailable && (
          <label htmlFor="backup-include-images" className="flex cursor-pointer items-start gap-3 rounded-md border border-border bg-background/50 p-3">
            <Checkbox
              id="backup-include-images"
              className="mt-0.5"
              checked={includeImages}
              onCheckedChange={(checked) => setIncludeImages(checked === true)}
              disabled={busy}
            />
            <span>
              <span className="block text-sm font-medium">{tr("Include images (ZIP)", "Includi immagini (ZIP)")}</span>
              <span className="block text-xs leading-5 text-muted-foreground">{tr("Creates a portable archive for OrbitPage OSS and SaaS. JSON remains the default.", "Crea un archivio portabile tra OrbitPage OSS e SaaS. JSON resta il formato predefinito.")}</span>
            </span>
          </label>
        )}
        <Button
          type="button"
          className="admin-action admin-action-primary"
          onClick={() => void downloadBackup()}
          disabled={busy || exportSections.length === 0}
          aria-busy={state === "exporting"}
        >
          {state === "exporting" ? <OrbitLoader size={16} state="composing" /> : null}
          {state === "exporting" ? tr("Exporting", "Esportazione") : tr("Download selected", "Scarica selezione")}
        </Button>
      </section>}

      <section className="admin-backup-section admin-backup-section--restore space-y-4 border-t border-border/70 pt-5" aria-labelledby="backup-import-heading">
        <div>
          <h4 id="backup-import-heading" className="text-sm font-semibold">{pendingRestore?.migration ? tr("Review your page", "Verifica la pagina") : tr("Restore", "Ripristina")}</h4>
          {!pendingRestore && <p className="text-xs leading-5 text-muted-foreground">{tr("Open a backup first, then choose which of its available sections to apply.", "Apri prima un backup, poi scegli quali sezioni disponibili applicare.")}</p>}
        </div>

        {pendingRestore ? (
          <div className="space-y-4 rounded-md border border-border bg-background/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{pendingRestore.fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {pendingRestore.migration ? tr("Import preview", "Anteprima importazione") : pendingRestore.inspection.source === "managed" ? tr("Managed page backup", "Backup pagina gestita") : tr("Self-hosted OrbitPage backup", "Backup OrbitPage self-hosted")}
                </p>
              </div>
              <Button type="button" size="icon" variant="ghost" onClick={cancelRestore} disabled={busy} title={tr("Close backup", "Chiudi backup")}>
                <X className="h-4 w-4" />
                <span className="sr-only">{tr("Close backup", "Chiudi backup")}</span>
              </Button>
            </div>
            <SectionSelector
              idPrefix="restore"
              incompatible={preview?.incompatible}
              sections={pendingRestore.availableSections}
              selected={pendingRestore.selectedSections}
              onChange={(selectedSections) => {
                setPreview(null);
                setState("idle");
                setMessage("");
                setPendingRestore({ ...pendingRestore, selectedSections });
              }}
              disabled={busy}
            />
            {pendingRestore.migration && <div role="status" className="space-y-2 text-sm">
              {!preview && state !== "error" && <p>{tr("Checking compatibility…", "Verifica compatibilità…")}</p>}
              {preview && <>
                <p className="font-medium">{tr(`${preview.links} blocks · ${preview.pages} subpages · ${preview.campaigns} campaigns · ${preview.files} files`, `${preview.links} blocchi · ${preview.pages} sottopagine · ${preview.campaigns} campagne · ${preview.files} file`)}</p>
                {preview.unused > 0 && <p>{tr(`${preview.unused} unused files skipped.`, `${preview.unused} file inutilizzati esclusi.`)}</p>}
                {preview.optimize && <p>{tr("Images above 2 MB will be optimized.", "Le immagini oltre 2 MB saranno ottimizzate.")}</p>}
                {preview.blockers.map(reason => <p role="alert" key={reason} className="font-medium text-destructive">{localizeBlocker(reason)}</p>)}
              </>}
              <p>{tr("Confirming replaces the selected sections. Accounts, credentials, domains, billing, Shop and newsletters stay unchanged.", "La conferma sostituisce le sezioni selezionate. Account, credenziali, domini, fatturazione, Shop e newsletter restano invariati.")}</p>
              <p>{tr("Check external links, analytics and integrations at the destination. External files remain linked.", "Verifica link esterni, statistiche e integrazioni nella destinazione. I file esterni restano collegati.")}</p>
              {pendingRestore.selectedSections.includes("privacy") && <p>{tr("Review privacy settings after import. Unreviewed external scripts stay disabled.", "Ricontrolla la privacy dopo l’importazione. Gli script esterni non verificati restano disattivati.")}</p>}
            </div>}
            {hosted && pendingRestore.inspection.source === "self-hosted" && pendingRestore.availableSections.includes("media") && (
              <p className="text-xs leading-5 text-muted-foreground">
                {tr("Keep Uploaded media selected when restored profile, blocks or theme settings reference local self-hosted files.", "Mantieni selezionato Media caricati quando profilo, blocchi o tema ripristinati fanno riferimento a file self-hosted locali.")}
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" className="admin-action admin-action-primary" onClick={() => void restoreBackup()} disabled={busy || !canRestore || pendingRestore.selectedSections.length === 0 || (pendingRestore.migration && previewBlocked)}>
                {state === "restoring" ? <OrbitLoader size={16} state="weaving" /> : null}
                {state === "restoring" ? tr("Restoring", "Ripristino") : pendingRestore.migration ? tr("Confirm import", "Conferma importazione") : tr("Restore selected", "Ripristina selezione")}
              </Button>
              <Button type="button" variant="outline" className="admin-action" onClick={cancelRestore} disabled={busy}>{tr("Cancel", "Annulla")}</Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="admin-action"
            onClick={() => { migrationInput.current = false; fileInputRef.current?.click(); }}
            disabled={busy || DEMO_MODE || !canRestore}
          >

            {tr("Open backup file", "Apri file di backup")}
          </Button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,application/zip,.json,.zip"
          className="hidden"
          onChange={(event) => void readBackupFile(event.target.files?.[0], migrationInput.current)}
        />
      </section>

      </Card>

      {!hosted && (
        <Card className={`admin-backup-manager admin-backup-media-card glass-card p-6 ${DEMO_MODE ? "opacity-70" : ""}`}>
          <section className="admin-backup-section admin-backup-section--media space-y-4" aria-labelledby="media-cleanup-heading">
            <div className="flex items-start gap-3">
              <span className="rounded-lg bg-primary/10 p-2 text-primary"><Files className="h-4 w-4" /></span>
              <div>
                <h4 id="media-cleanup-heading" className="text-sm font-semibold">{tr("Unused media", "Media inutilizzati")}</h4>
                <p className="text-xs leading-5 text-muted-foreground">
                  {tr("OrbitPage removes old uploads that are no longer used by the page. Recent files stay protected.", "OrbitPage rimuove i vecchi caricamenti non più usati dalla pagina. I file recenti restano protetti.")}
                </p>
              </div>
            </div>
            {cleanupReport && (
              <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-background/50 p-4 text-sm sm:grid-cols-4">
                <div><span className="block text-xs text-muted-foreground">{tr("Scanned", "Analizzati")}</span><strong>{cleanupReport.scanned}</strong></div>
                <div><span className="block text-xs text-muted-foreground">{tr("Protected", "Protetti")}</span><strong>{cleanupReport.referenced + cleanupReport.skippedRecent}</strong></div>
                <div><span className="block text-xs text-muted-foreground">{tr("Unused", "Inutilizzati")}</span><strong>{cleanupReport.unused}</strong></div>
                <div><span className="block text-xs text-muted-foreground">{tr("Space", "Spazio")}</span><strong>{formatFileSize(cleanupReport.dryRun ? cleanupReport.reclaimableBytes : cleanupReport.reclaimedBytes)}</strong></div>
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" className="admin-action" onClick={() => void inspectUnusedMedia()} disabled={Boolean(cleanupBusy)}>
                {cleanupBusy === "preview" ? <OrbitLoader size={16} state="searching" /> : null}
                {tr("Check unused media", "Controlla media inutilizzati")}
              </Button>
              <Button type="button" variant="outline" className="admin-action" onClick={() => void cleanUnusedMedia()} disabled={Boolean(cleanupBusy) || DEMO_MODE || !canRestore || !cleanupReport?.unused}>
                {cleanupBusy === "clean" ? <OrbitLoader size={16} state="working" /> : null}
                {tr("Clean now", "Pulisci ora")}
              </Button>
            </div>
          </section>
        </Card>
      )}
    </div>
  );
}
