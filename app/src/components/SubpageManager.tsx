import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { normalizeOrbitPageSubpageSlug } from "@orbitpage/page-schema";
import { Files, House, Square, Type } from "lucide-react";
import { createClientId } from "@/lib/client-id";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import type { SubpageItem } from "@/lib/api-client";
import type { LinkEditMode } from "@/lib/permissions";
import type { ThemeConfig } from "@/lib/theme";
import type { InternalDestinationOption } from "@/lib/link-blocks";
import type { LinkData } from "./LinkCard";
import { LinkManager } from "./LinkManager";
import { useAppI18n } from "@/lib/i18n";

export type EditorSubpage = Omit<SubpageItem, "links"> & { links: LinkData[] };

type Props = {
  pages: EditorSubpage[];
  mainPageLinks?: LinkData[];
  theme: ThemeConfig;
  publicPageHref: string;
  onPagesUpdate: (pages: EditorSubpage[]) => Promise<void>;
  renderPreview?: (page: EditorSubpage, links: LinkData[]) => ReactNode;
  onPreviewChange?: (preview: { page: EditorSubpage; links: LinkData[] } | null) => void;
  editMode: LinkEditMode;
  maxPages?: number | null;
  maxBlocks?: number | null;
  planName?: string;
  schedulingEnabled?: boolean;
  videoUploadsEnabled?: boolean;
  maxVideoUploadBytes?: number | null;
  managePlanHref?: string;
  internalDestinations?: InternalDestinationOption[];
};

function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
}

function newPage(title = "Untitled page"): EditorSubpage {
  const now = new Date().toISOString();
  return {
    id: createClientId(), slug: "new-page", title, description: "", links: [],
    enabled: false, createdAt: now, updatedAt: now,
  };
}

export function SubpageManager({
  pages, theme, publicPageHref, onPagesUpdate, renderPreview, onPreviewChange, editMode, maxPages, maxBlocks, planName,
  schedulingEnabled, videoUploadsEnabled, maxVideoUploadBytes, managePlanHref,
  internalDestinations = [],
}: Props) {
  const { tr } = useAppI18n();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState(pages[0]?.id || "");
  const [draft, setDraft] = useState<EditorSubpage | null>(pages[0] || null);
  const [previewLinks, setPreviewLinks] = useState<LinkData[]>(pages[0]?.links || []);
  const [blocksDirty, setBlocksDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [workspaceView, setWorkspaceView] = useState('pages');
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  const managerRef = useRef<HTMLDivElement>(null);
  const pendingSelectionId = useRef<string | null>(null);
  const selected = useMemo(() => pages.find((page) => page.id === selectedId) || null, [pages, selectedId]);
  const detailsDirty = Boolean(draft && selected && (
    draft.title !== selected.title
    || draft.slug !== selected.slug
    || draft.description !== selected.description
    || draft.enabled !== selected.enabled
  ));
  const pageLimitReached = maxPages !== undefined && maxPages !== null && pages.length + 1 >= maxPages;
  const hasUnsavedChanges = detailsDirty || blocksDirty;
  const previewPage = draft?.id === selected?.id ? draft : null;

  useEffect(() => {
    setHeaderSlot(managerRef.current?.closest('.visual-site-editor')
      ?.querySelector<HTMLElement>('[data-orbitpage-pages-header-slot]') ?? null);
  }, []);

  useEffect(() => {
    if (pendingSelectionId.current) {
      if (pages.some((page) => page.id === pendingSelectionId.current)) {
        setSelectedId(pendingSelectionId.current);
        pendingSelectionId.current = null;
      }
      return;
    }
    if (busy) return;
    setSelectedId((current) => pages.some((page) => page.id === current) ? current : pages[0]?.id || "");
  }, [busy, pages]);

  useEffect(() => {
    setDraft(selected);
    setPreviewLinks(selected?.links || []);
    setBlocksDirty(false);
    if (!selected && !pendingSelectionId.current) setWorkspaceView('pages');
  }, [selected]);

  useEffect(() => {
    onPreviewChange?.(previewPage ? { page: previewPage, links: previewLinks } : null);
  }, [onPreviewChange, previewPage, previewLinks]);

  useEffect(() => () => onPreviewChange?.(null), [onPreviewChange]);

  const canLeavePage = () => !hasUnsavedChanges || window.confirm("Discard unsaved changes on this page?");
  const selectPage = (id: string) => {
    if (busy) return;
    if (id !== selected?.id) {
      if (!canLeavePage()) return;
      setSelectedId(id);
    }
    setWorkspaceView('editor');
  };

  const persist = async (nextPages: EditorSubpage[], message?: string) => {
    setBusy(true);
    try {
      await onPagesUpdate(nextPages);
      if (message) toast({ title: message });
    } finally {
      setBusy(false);
    }
  };

  const addPage = async () => {
    if (busy || !canLeavePage()) return;
    if (pageLimitReached) {
      toast({
        title: `${planName || "Current plan"}: page limit reached`,
        description: `Your main page already counts as one of the ${maxPages} available pages.`,
        variant: "destructive",
      });
      return;
    }
    const page = newPage(tr("Untitled page", "Pagina senza titolo"));
    let suffix = 2;
    while (pages.some((item) => item.slug === page.slug)) page.slug = `new-page-${suffix++}`;
    pendingSelectionId.current = page.id;
    setSelectedId(page.id);
    try {
      await persist([...pages, page], "Draft page created");
      setWorkspaceView('editor');
    } catch {
      pendingSelectionId.current = null;
      setSelectedId(selected?.id || "");
    }
  };

  const validatedDraft = () => {
    if (!draft) return null;
    const slug = normalizeOrbitPageSubpageSlug(draft.slug);
    if (!slug) {
      toast({ title: "Choose a valid slug", description: "Use letters, numbers and hyphens. Reserved paths cannot be used.", variant: "destructive" });
      return null;
    }
    if (!draft.title.trim()) {
      toast({ title: "Add a page title", variant: "destructive" });
      return null;
    }
    if (pages.some((page) => page.id !== draft.id && page.slug === slug)) {
      toast({ title: "This URL is already in use", description: "Choose a different slug.", variant: "destructive" });
      return null;
    }
    return { ...draft, slug, title: draft.title.trim(), description: draft.description.trim(), updatedAt: new Date().toISOString() };
  };

  const saveDetails = async () => {
    if (blocksDirty) return;
    const next = validatedDraft();
    if (!next) return;
    await persist(pages.map((page) => page.id === next.id ? next : page), "Page details saved");
    setDraft(next);
  };

  const updateLinks = async (links: LinkData[]) => {
    const details = validatedDraft();
    if (!details) throw new Error("Fix the page settings before saving content.");
    const next = { ...details, links };
    await persist(pages.map((page) => page.id === next.id ? next : page));
    setDraft(next);
  };

  const removePage = async () => {
    if (!draft || !window.confirm(`Delete “${draft.title}”? Its public URL will stop working.`)) return;
    await persist(pages.filter((page) => page.id !== draft.id), "Page deleted");
  };

  const pageUrl = selected ? `${publicPageHref.replace(/\/$/, "")}/${selected.slug}` : publicPageHref;
  const activeDestinations = internalDestinations.filter((destination) => destination.path !== "/" && destination.kind !== "page");
  const renderBlocks = (links: LinkData[]) => links.length > 0 && (
    <ul className="subpage-block-list">
      {links.map((link, index) => (
        <li className="subpage-block-row" key={link.id}>
          {link.type === 'heading' ? <Type aria-hidden="true" /> : <Square aria-hidden="true" />}
          <span>{link.title.trim() || `${tr("Block", "Blocco")} ${index + 1}`}</span>
          {link.isActive === false && <small>{tr("Hidden", "Nascosto")}</small>}
        </li>
      ))}
    </ul>
  );
  const copyPageUrl = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      toast({ title: "Page URL copied" });
    } catch {
      toast({ title: "Could not copy the URL", variant: "destructive" });
    }
  };

  const publicUrl = (
    <div className="subpage-public-url" role="group" aria-label={tr("Public URL", "Link pubblico")}>
      <button className="subpage-public-url-copy" aria-label={tr("Copy public URL", "Copia link pubblico")} title={pageUrl} type="button" onClick={copyPageUrl}>
        <code>{pageUrl}</code>
      </button>
      {!selected || selected.enabled
        ? <Button asChild className="subpage-url-open" variant="outline" size="sm"><a href={pageUrl} target="_blank" rel="noreferrer">{tr("Open", "Apri")}</a></Button>
        : <Button className="subpage-url-open" type="button" variant="outline" size="sm" disabled title={tr("Publish this page before opening its public URL", "Pubblica la pagina per aprire il link pubblico")}>{tr("Open", "Apri")}</Button>}
    </div>
  );

  return (
    <div ref={managerRef} className="subpage-manager" style={{ '--subpage-content-background': theme.background } as CSSProperties}>
      {headerSlot ? createPortal(publicUrl, headerSlot) : publicUrl}
      <Button className="subpage-add-page admin-content-start__primary" type="button" onClick={addPage} disabled={busy || pageLimitReached || editMode === "view"}>
        {tr("Add page", "Aggiungi pagina")}
      </Button>

      <Tabs value={workspaceView} onValueChange={setWorkspaceView} className="subpage-sections">
        <TabsList className="subpage-tabs" aria-label={tr("Pages workspace", "Gestione pagine")}>
          <TabsTrigger value="pages">{tr("Pages", "Pagine")}</TabsTrigger>
          <TabsTrigger value="editor" disabled={!draft}>{tr("Edit page", "Modifica pagina")}</TabsTrigger>
        </TabsList>
        <TabsContent value="pages" className="subpage-panel">
      <nav className="subpage-collection" aria-label={tr("Your pages", "Le tue pagine")}>
        <ul className="subpage-page-grid">
          <li>
            <div className="subpage-page-card subpage-page-card--main">
              <House className="h-4 w-4" aria-hidden="true" />
              <span className="subpage-page-card-copy"><strong>{tr("Main page", "Pagina principale")}</strong><small>/</small></span>
              <span className="subpage-page-status">{tr("Home", "Home")}</span>
            </div>
            <ul className="subpage-page-children">
            {activeDestinations.map((destination) => (
              <li className="subpage-page-card subpage-page-card--destination" key={destination.id}>
                <Files className="h-5 w-5" aria-hidden="true" />
                <span className="subpage-page-card-copy"><strong>{destination.title}</strong><small>{destination.path}</small></span>
                <span className="subpage-page-status is-live">{tr("Live", "Online")}</span>
              </li>
            ))}
            {pages.map((page) => {
              const currentPage = page.id === draft?.id ? draft : page;
              return (
                <li key={page.id}>
                  <button
                    type="button"
                    aria-current={page.id === selected?.id ? "page" : undefined}
                    className={`subpage-page-card ${page.id === selected?.id ? "is-active" : ""}`}
                    onClick={() => selectPage(page.id)}
                    disabled={busy}
                  >
                    <Files className="h-5 w-5" aria-hidden="true" />
                    <span className="subpage-page-card-copy"><strong>{currentPage.title}</strong><small>/{currentPage.slug}</small></span>
                    <span className={`subpage-page-status ${currentPage.enabled ? "is-live" : ""}`}>{currentPage.enabled ? tr("Live", "Online") : tr("Hidden", "Nascosta")}</span>
                  </button>
                  {renderBlocks(page.id === draft?.id ? previewLinks : page.links)}
                </li>
              );
            })}
            </ul>
          </li>
        </ul>
        {pageLimitReached && (
          <Card className="subpage-upgrade-note">
            <span>Page limit reached. Your main page counts toward the limit.</span>
            <a href={managePlanHref || "/dashboard/billing"} target="_top">Compare plans</a>
          </Card>
        )}
      </nav>
        </TabsContent>

        <TabsContent value="editor" forceMount hidden={workspaceView !== 'editor'} className="subpage-panel">
      {draft && (
        <div className="subpage-workspace">
          <section className="subpage-details-panel" aria-label={tr("Page details", "Dettagli pagina")}>
            {draft.slug !== selected?.slug && <p className="subpage-save-hint" role="status">{tr("Save the new slug to update this URL.", "Salva il nuovo percorso per aggiornare il link.")}</p>}
            <div className="subpage-details-grid">
              <div className="subpage-field"><Label htmlFor="subpage-title">{tr("Page title", "Titolo pagina")}</Label><Input id="subpage-title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value.slice(0, 80) })} disabled={editMode === "view"} /></div>
              <div className="subpage-field"><Label htmlFor="subpage-slug">{tr("URL slug", "Percorso URL")}</Label><div className="subpage-slug-field"><span>/</span><Input id="subpage-slug" value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: slugify(event.target.value) })} disabled={editMode === "view"} /></div></div>
              <div className="subpage-field subpage-description-field"><Label htmlFor="subpage-description">{tr("Description", "Descrizione")} <span>{tr("(optional)", "(facoltativa)")}</span></Label><Textarea id="subpage-description" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value.slice(0, 240) })} disabled={editMode === "view"} maxLength={240} /></div>
            </div>
            <div className="subpage-details-footer">
              <div className="subpage-visibility">
                <button type="button" className={`subpage-publish-toggle ${draft.enabled ? "is-active" : ""}`} onClick={() => setDraft({ ...draft, enabled: !draft.enabled })} aria-pressed={draft.enabled} disabled={busy || editMode === "view"}>
                  <span aria-hidden="true" /> {draft.enabled ? tr("Published", "Pubblicata") : tr("Hidden", "Nascosta")}
                </button>
                <small>{draft.enabled ? tr("Anyone with the link can view this page after you save.", "Dopo il salvataggio, chi ha il link può vedere questa pagina.") : tr("Only you can edit this page until you publish it.", "La pagina resta privata finché non la pubblichi.")}</small>
              </div>
              <div className="subpage-detail-actions">
                <Button type="button" variant="ghost" onClick={removePage} disabled={busy || editMode === "view"}>{tr("Delete", "Elimina")}</Button>
                <Button type="button" onClick={saveDetails} disabled={!detailsDirty || blocksDirty || busy || editMode === "view"}>{tr("Save settings", "Salva impostazioni")}</Button>
              </div>
            </div>
            {blocksDirty && <p className="subpage-save-hint" role="status">{tr("Save your content cards first. That will also save any pending page settings.", "Salva i contenuti per conservare anche le impostazioni modificate.")}</p>}
          </section>

          <section className="subpage-content-panel" aria-labelledby="subpage-content-title">
            <div className="subpage-section-heading"><h3 id="subpage-content-title">{tr("Page content", "Contenuti della pagina")}</h3></div>
            <LinkManager
              hideHeading
              key={draft.id}
              links={draft.links}
              theme={theme}
              onLinksUpdate={updateLinks}
              onLinksPreview={setPreviewLinks}
              onDirtyChange={setBlocksDirty}
              editMode={editMode}
              maxBlocks={maxBlocks}
              planName={planName}
              schedulingEnabled={schedulingEnabled}
              videoUploadsEnabled={videoUploadsEnabled}
              maxVideoUploadBytes={maxVideoUploadBytes}
              managePlanHref={managePlanHref}
              nativeMenuEnabled={false}
              publicPageHref={pageUrl}
              availablePages={internalDestinations
                .filter((destination) => destination.kind === "page" && destination.path !== `/${selected?.slug}`)
                .map((destination) => ({ title: destination.title, url: destination.path }))}
              internalDestinations={internalDestinations.filter((destination) => destination.path !== `/${selected?.slug}`)}
            />
          </section>
        </div>
      )}
        </TabsContent>
      </Tabs>
      {draft && renderPreview && <details className="subpage-preview-panel"><summary>Preview this page</summary>{renderPreview(draft, previewLinks)}</details>}
    </div>
  );
}
