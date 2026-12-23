import { type ComponentType, type CSSProperties, type UIEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClientId } from "@/lib/client-id";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowDown, ArrowUp, CalendarClock, Check, Code2, Download, FileText, Film, Image, LayoutGrid, Link, List, LockKeyhole, MailPlus, MapPin, Minus, MousePointerClick, Palette, Plus, Search, Share2, Tag, Trash2, Type, Upload, UserCircle2, UtensilsCrossed } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LinkCard, LinkData } from "./LinkCard";
import { TextCard } from "./TextCard";
import { useToast } from "@/components/ui/use-toast";
import { newsletterRequest } from "@/lib/api-client";
import type { NewsletterDashboardData } from "@/lib/newsletter-types";
import { LinkEditMode } from "@/lib/permissions";
import { commitWorkingLinks, prepareLinkForSave } from "./link-save-state";
import { type EmbedProvider, type InternalDestinationOption, type LinkBlockType, type ServiceLinkProvider, buildBlockContent, getDefaultEmbedConsentCategory, getEmbedProviderDefaultHeight, getInternalLinksData } from "@/lib/link-blocks";
import { getContentCardVariant, getContentCardVariantCssVariables, getThemeCssVariables, type ThemeConfig } from "@/lib/theme";
import { useAppI18n } from "@/lib/i18n";
import { createNativeMenuLink, isNativeMenuLink, upsertNativeMenuLink } from "@/lib/native-menu-link";
import { asNativeShopLink, isNativeShopLink } from "@/lib/native-shop-link";
import { ServiceBrandIcon } from "./ServiceBrandIcon";
import type { BrandServiceProvider } from "@/lib/service-brand";
import { mergeLinkPreviews } from "./link-preview-state";
import { OrbitLoader } from "@/components/ui/orbit-loader";
import { rebaseLinkDrafts, rebaseLinkPreviews, clearSubmittedDrafts, draftsEqual } from './editor-draft-state';
import { useEditorSaveParticipant, type RegisterEditorSave } from './site-editor-save-state';

interface LinkManagerProps {
  links: LinkData[];
  theme: ThemeConfig;
  editMode?: LinkEditMode;
  // Called only when user clicks Save
  onLinksUpdate: (links: LinkData[]) => void | Promise<void>;
  onLinksPreview?: (links: LinkData[]) => void;
  onDirtyChange?: (dirty: boolean) => void;
  maxBlocks?: number | null;
  planName?: string;
  schedulingEnabled?: boolean;
  videoUploadsEnabled?: boolean;
  maxVideoUploadBytes?: number | null;
  managePlanHref?: string;
  nativeMenuEnabled?: boolean;
  publicPageHref?: string;
  availablePages?: Array<{ title: string; url: string }>;
  internalDestinations?: InternalDestinationOption[];
  visualMode?: boolean;
  visualActive?: boolean;
  visualFocusLinkId?: string | null;
  visualEditRequest?: number;
  onVisualFocusChange?: (linkId: string | null) => void;
  mobilePreviewActive?: boolean;
  onMoveMobileCard?: (id: string, direction: -1 | 1) => Promise<void>;
  onSaveStateChange?: RegisterEditorSave;
  hideHeading?: boolean;
}

type BlockLibraryCategoryId = "essential" | "services" | "structure" | "media" | "engagement";

interface BlockLibraryItem {
  id: string;
  title: string;
  description: string;
  keywords: string;
  icon?: ComponentType<{ className?: string }>;
  brand?: BrandServiceProvider;
  onSelect: () => void;
  badge?: string;
  restricted?: boolean;
}

type SavedContentNotice = {
  id: number;
  previousLinks: LinkData[];
};

const CONTENT_SAVE_NOTICE_DURATION_MS = 10_000;
const cloneLinks = (value: LinkData[]) => JSON.parse(JSON.stringify(value)) as LinkData[];

const normalizeBlockSearch = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .toLowerCase();

export const LinkManager = ({
  links,
  theme,
  onLinksUpdate,
  onLinksPreview,
  onDirtyChange,
  editMode = 'full',
  maxBlocks,
  planName,
  schedulingEnabled = true,
  videoUploadsEnabled = true,
  maxVideoUploadBytes,
  managePlanHref = "/dashboard/billing",
  nativeMenuEnabled = true,
  publicPageHref = "/",
  availablePages = [],
  internalDestinations = [],
  visualMode = false,
  visualActive = true,
  visualFocusLinkId = null,
  visualEditRequest,
  onVisualFocusChange,
  mobilePreviewActive = false,
  onMoveMobileCard,
  onSaveStateChange,
  hideHeading = false,
}: LinkManagerProps) => {
  const { tr } = useAppI18n();
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const [workingLinks, setWorkingLinks] = useState<LinkData[]>(links);
  const workingLinksRef = useRef(workingLinks);
  workingLinksRef.current = workingLinks;
  const [previewDrafts, setPreviewDrafts] = useState<ReadonlyMap<string, LinkData>>(() => new Map());
  const [preparingLinks, setPreparingLinks] = useState<ReadonlySet<string>>(() => new Set());
  const [savedRevision, setSavedRevision] = useState(0);
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [isBlockLibraryOpen, setIsBlockLibraryOpen] = useState(false);
  const [blockLibrarySearch, setBlockLibrarySearch] = useState("");
  const [blockLibraryCategory, setBlockLibraryCategory] = useState<"all" | BlockLibraryCategoryId>("all");
  const [activeBlockLibraryCategory, setActiveBlockLibraryCategory] = useState<"all" | BlockLibraryCategoryId>("all");
  const [isDirty, setIsDirty] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [savedNotice, setSavedNotice] = useState<SavedContentNotice | null>(null);
  const [visualHeaderSlot, setVisualHeaderSlot] = useState<HTMLElement | null>(null);
  const savedNoticeTimerRef = useRef<number | null>(null);
  const blockLibraryFiltersRef = useRef<HTMLElement | null>(null);
  const hasUnsavedChanges = isDirty || previewDrafts.size > 0;
  const publicPreviewStyle = (index: number) => ({
    ...getThemeCssVariables(theme),
    ...getContentCardVariantCssVariables(theme, index),
  }) as CSSProperties;
  const atBlockLimit = maxBlocks !== undefined && maxBlocks !== null && workingLinks.length >= maxBlocks;
  const focusedLink = visualFocusLinkId
    ? workingLinks.find((link) => String(link.id) === String(visualFocusLinkId)) || null
    : null;
  const renderedLinks = focusedLink
    ? [{ link: focusedLink, index: workingLinks.findIndex((link) => String(link.id) === String(focusedLink.id)) }]
    : workingLinks.map((link, index) => ({ link, index }));

  const appendBlock = (block: LinkData) => {
    if (atBlockLimit) {
      toast({
        title: `${planName || tr("Current plan", "Piano attuale")}: ${tr("block limit reached", "limite blocchi raggiunto")}`,
        description: `${tr("This workspace can contain up to", "Questo workspace può contenere fino a")} ${maxBlocks} ${tr("blocks", "blocchi")}.`,
        variant: "destructive",
      });
      return;
    }
    const nextLinks = [...workingLinks, block];
    setWorkingLinks(nextLinks);
    onLinksPreview?.(nextLinks);
    setEditingLinkId(String(block.id));
    if (visualMode) onVisualFocusChange?.(String(block.id));
    setIsDirty(true);
    setSaveError("");
    setIsBlockLibraryOpen(false);
  };

  const prependBlock = (block: LinkData) => {
    if (atBlockLimit) {
      toast({
        title: `${planName || tr("Current plan", "Piano attuale")}: ${tr("block limit reached", "limite blocchi raggiunto")}`,
        description: `${tr("This workspace can contain up to", "Questo workspace può contenere fino a")} ${maxBlocks} ${tr("blocks", "blocchi")}.`,
        variant: "destructive",
      });
      return;
    }
    const nextLinks = [block, ...workingLinks];
    setWorkingLinks(nextLinks);
    onLinksPreview?.(nextLinks);
    setEditingLinkId(String(block.id));
    if (visualMode) onVisualFocusChange?.(String(block.id));
    setIsDirty(true);
    setSaveError("");
    setIsBlockLibraryOpen(false);
  };

  const syncedLinksRef = useRef(links);
  // Merge incoming saves with every pending card instead of retaining stale snapshots.
  useEffect(() => {
    const previous = syncedLinksRef.current;
    syncedLinksRef.current = links;
    if (previous === links) return;
    const next = rebaseLinkDrafts(previous, workingLinksRef.current, links);
    setWorkingLinks(next);
    setPreviewDrafts(current => rebaseLinkPreviews(previous, current, next));
    setIsDirty(current => current && !draftsEqual(next, links));
    setSaveError("");
  }, [links]);

  useEffect(() => {
    onLinksPreview?.(mergeLinkPreviews(workingLinks, previewDrafts));
  }, [onLinksPreview, previewDrafts, workingLinks]);

  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);

  useEffect(() => {
    setVisualHeaderSlot(visualMode && visualActive
      ? document.querySelector<HTMLElement>("[data-orbitpage-content-header-slot]")
      : null);
  }, [visualMode, visualActive]);

  useEffect(() => {
    if (visualMode && !visualFocusLinkId) setEditingLinkId(null);
  }, [visualFocusLinkId, visualMode]);

  useEffect(() => () => {
    if (savedNoticeTimerRef.current !== null) window.clearTimeout(savedNoticeTimerRef.current);
  }, []);

  useEffect(() => {
    if (!isBlockLibraryOpen) return;
    blockLibraryFiltersRef.current
      ?.querySelector<HTMLElement>(`[data-block-library-filter="${activeBlockLibraryCategory}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeBlockLibraryCategory, isBlockLibraryOpen]);

  const dismissSavedNotice = () => {
    if (savedNoticeTimerRef.current !== null) window.clearTimeout(savedNoticeTimerRef.current);
    savedNoticeTimerRef.current = null;
    setSavedNotice(null);
  };

  const showSavedNotice = (previousLinks: LinkData[]) => {
    if (savedNoticeTimerRef.current !== null) window.clearTimeout(savedNoticeTimerRef.current);
    setSavedNotice({ id: Date.now(), previousLinks });
    savedNoticeTimerRef.current = window.setTimeout(() => {
      savedNoticeTimerRef.current = null;
      setSavedNotice(null);
    }, CONTENT_SAVE_NOTICE_DURATION_MS);
  };

  const updateLinkPreview = useCallback((id: string, draft: LinkData | null) => {
    setPreviewDrafts((current) => {
      const key = String(id);
      if (!draft && !current.has(key)) return current;
      if (draft && JSON.stringify(current.get(key)) === JSON.stringify(draft)) return current;
      const next = new Map(current);
      if (draft) next.set(key, draft);
      else next.delete(key);
      return next;
    });
  }, []);

  const updatePreparingLink = useCallback((id: string, preparing: boolean) => {
    setPreparingLinks((current) => {
      const next = new Set(current);
      if (preparing) next.add(String(id));
      else next.delete(String(id));
      return next.size === current.size ? current : next;
    });
  }, []);

  const updateEditingLink = useCallback((id: string, editing: boolean) => {
    setEditingLinkId((current) => editing ? String(id) : current === String(id) ? null : current);
    if (visualMode && !editing && String(id) === String(visualFocusLinkId)) onVisualFocusChange?.(null);
  }, [onVisualFocusChange, visualFocusLinkId, visualMode]);

  const revertUnsavedChanges = () => {
    setWorkingLinks(links);
    setPreviewDrafts(new Map());
    setIsDirty(false);
    setEditingLinkId(null);
    setSaveError("");
    setSavedRevision((current) => current + 1);
  };

  const addNewLink = () => {
    const newLink: LinkData = {
      id: Date.now().toString(),
      title: tr("New link", "Nuovo link"),
      description: "",
      url: "",
      type: "link",
      status: "live",
    };
    appendBlock(newLink);
  };

  const addInternalLinks = () => {
    if (internalDestinations.length === 0) {
      toast({
        title: tr("No other active destinations", "Nessun'altra destinazione attiva"),
        description: tr("Activate Menu, Shop or an additional page first.", "Attiva prima Menu, Shop o una pagina aggiuntiva."),
      });
      return;
    }
    appendBlock({
      id: Date.now().toString(),
      title: "",
      description: "",
      url: "",
      type: "internal_links",
      content: buildBlockContent({
        items: internalDestinations.slice(0, 3).map((destination) => ({
          id: createClientId(),
          kind: destination.kind,
          path: destination.path,
          label: destination.title,
          description: destination.description,
          icon: destination.icon || "",
        })),
        layout: "tabs",
        columns: 2,
        itemStyle: "filled",
        showDescriptions: false,
        showIcons: false,
      }),
      status: "live",
      size: "medium",
    });
  };

  const addShopLink = () => {
    const shop = internalDestinations.find((destination) => destination.kind === 'shop');
    if (!shop) return;
    if (hasShopLink) return;
    appendBlock({
      id: Date.now().toString(),
      title: shop.title,
      description: shop.description,
      url: shop.path,
      hideUrl: true,
      type: 'link',
      status: 'live',
      size: 'large',
    });
  };

  const addNativeMenu = () => {
    if (!nativeMenuEnabled) {
      toast({
        title: tr("Menu requires Starter", "Il menu richiede Starter"),
        description: tr("Upgrade the workspace to add a native menu card.", "Aggiorna il workspace per aggiungere una card menu nativa."),
        variant: "destructive",
      });
      return;
    }

    const menuLink = createNativeMenuLink(publicPageHref, {
      title: tr("View menu", "Vedi il menu"),
      description: tr("Browse food and drinks", "Scopri piatti e bevande"),
    });
    const existingMenu = workingLinks.find(isNativeMenuLink);

    if (existingMenu) {
      setWorkingLinks((current) => upsertNativeMenuLink(current, menuLink));
      setIsDirty(true);
      setSaveError("");
      setIsBlockLibraryOpen(false);
      toast({
        title: tr("Menu card refreshed", "Card menu aggiornata"),
        description: tr("The existing card now points to the native menu.", "La card esistente ora punta al menu nativo."),
      });
      return;
    }

    appendBlock(menuLink);
  };

  const addNewCta = () => {
    const newCta: LinkData = {
      id: Date.now().toString(),
      title: tr("Book now", "Prenota ora"),
      description: "",
      url: "",
      type: "cta",
      ctaAction: "book",
      status: "live",
      size: "large",
    };
    appendBlock(newCta);
  };

  const addNewTextCard = () => {
    const newTextCard: LinkData = {
      id: Date.now().toString(),
      title: "New text",
      description: "",
      url: "",
      type: "text",
      content: "",
      status: "live",
    };
    appendBlock(newTextCard);
  };

  // Create a bulleted list text card (clickable list items)
  const addNewBulletedList = () => {
    const newListCard: LinkData = {
      id: Date.now().toString(),
      title: "New list",
      description: "",
      url: "",
      type: "text",
      textItems: [],
      status: "live",
    };
    appendBlock(newListCard);
  };

  const addNewSeparator = () => {
    const newSeparator: LinkData = {
      id: Date.now().toString(),
      title: 'Section',
      description: '',
      url: '',
      type: 'separator',
      content: buildBlockContent({ boxed: false }),
      isActive: true,
    };
    appendBlock(newSeparator);
  };

  const addNewHeading = () => {
    const newHeading: LinkData = {
      id: Date.now().toString(),
      title: "New heading",
      description: "",
      url: "",
      type: "heading",
      status: "live",
    };
    appendBlock(newHeading);
  };

  const addNewImage = () => {
    const newImage: LinkData = {
      id: Date.now().toString(),
      title: "",
      description: "",
      url: "",
      type: "image",
      status: "live",
    };
    appendBlock(newImage);
  };

  const addNewVideo = () => {
    if (!videoUploadsEnabled) {
      toast({
        title: "Video requires Pro",
        description: "Upgrade the workspace to add uploaded video blocks.",
        variant: "destructive",
      });
      return;
    }
    appendBlock({
      id: Date.now().toString(),
      title: "",
      description: "",
      url: "",
      type: "video",
      content: buildBlockContent({
        mediaUrl: "",
        posterUrl: "",
        controls: true,
        autoplay: false,
        loop: false,
        muted: true,
        objectFit: "cover",
      }),
      status: "live",
    });
  };

  const addNewContact = () => {
    const newContact: LinkData = {
      id: Date.now().toString(),
      title: "Contact",
      description: "",
      url: "",
      type: "contact",
      content: buildBlockContent({
        name: "",
        title: "",
        role: "",
        phone: "",
        email: "",
        website: "",
        address: "",
        note: "",
        whatsapp: "",
        telegram: "",
      }),
      status: "live",
    };
    appendBlock(newContact);
  };

  const addNewSocialRow = () => {
    if (workingLinks.some((item) => item.type === 'social_row')) {
      setIsBlockLibraryOpen(false);
      toast({
        title: tr("Quick links already added", "Link rapidi già aggiunti"),
        description: tr("Edit the existing icon row near the top of the page.", "Modifica la riga di icone già presente in alto nella pagina."),
      });
      return;
    }
    const newSocialRow: LinkData = {
      id: Date.now().toString(),
      title: "Quick links",
      description: "",
      url: "",
      type: "social_row",
      content: buildBlockContent({
        items: [],
        layout: "icons",
        iconStyle: "brand",
        columns: 3,
        boxed: false,
        showTitle: false,
        showLabels: false,
      }),
      status: "live",
    };
    prependBlock(newSocialRow);
  };

  const addNewCallout = () => {
    const newCallout: LinkData = {
      id: Date.now().toString(),
      title: "Callout",
      description: "",
      url: "",
      type: "callout",
      content: buildBlockContent({
        badge: "Info",
        buttonLabel: "Open",
      }),
      status: "live",
    };
    appendBlock(newCallout);
  };

  const addNewNewsletter = async () => {
    try {
      const newsletter = await newsletterRequest<NewsletterDashboardData>("/api/newsletter");
      if (!newsletter.settings.complianceReady) {
        toast({
          title: tr("Complete newsletter compliance", "Completa la compliance newsletter"),
          description: tr("Add the sender legal details, Privacy Policy and Terms in Newsletter settings first.", "Aggiungi prima dati legali del mittente, Privacy Policy e Termini nelle impostazioni Newsletter."),
          variant: "destructive",
        });
        return;
      }
    } catch (error) {
      toast({
        title: tr("Newsletter unavailable", "Newsletter non disponibile"),
        description: error instanceof Error ? error.message : tr("Open Newsletter settings and complete compliance first.", "Apri le impostazioni Newsletter e completa prima la compliance."),
        variant: "destructive",
      });
      return;
    }
    appendBlock({
      id: Date.now().toString(),
      title: tr("Join the newsletter", "Iscriviti alla newsletter"),
      description: tr("Get useful updates by email.", "Ricevi aggiornamenti utili via email."),
      url: "",
      type: "newsletter",
      status: "live",
    });
  };

  const addNewMap = () => {
    const newMap: LinkData = {
      id: Date.now().toString(),
      title: "Map",
      description: "",
      url: "",
      type: "map",
      content: buildBlockContent({
        placeName: "",
        address: "",
        mapUrl: "",
      }),
      status: "live",
    };
    appendBlock(newMap);
  };

  const addNewEvent = () => {
    const newEvent: LinkData = {
      id: Date.now().toString(),
      title: "Event",
      description: "",
      url: "",
      type: "event",
      content: buildBlockContent({
        date: "",
        time: "",
        endDate: "",
        endTime: "",
        location: "",
        ticketLabel: "Get ticket",
        notes: "",
      }),
      status: "live",
    };
    appendBlock(newEvent);
  };

  const addNewEmbed = () => {
    const newEmbed: LinkData = {
      id: Date.now().toString(),
      title: "Embed",
      description: "",
      url: "",
      type: "embed",
      content: buildBlockContent({
        provider: "auto",
        consentCategory: "marketing",
        height: 360,
        snippet: "",
      }),
      status: "live",
    };
    appendBlock(newEmbed);
  };

  const addServiceEmbed = (
    provider: Extract<EmbedProvider, "instagram" | "facebook" | "youtube" | "spotify" | "apple_music" | "deezer" | "soundcloud" | "mixcloud" | "vimeo" | "loom" | "tiktok" | "giphy" | "google_calendar" | "calendly" | "typeform" | "google_forms">,
    title: string,
    description: string,
  ) => {
    if ((provider === "google_calendar" || provider === "calendly") && !schedulingEnabled) {
      toast({
        title: tr("Booking requires Pro", "Le prenotazioni richiedono Pro"),
        description: tr(
          "Upgrade to Pro to show live availability and accept bookings from your page.",
          "Passa a Pro per mostrare la disponibilita in tempo reale e accettare prenotazioni dalla pagina.",
        ),
        variant: "destructive",
      });
      return;
    }

    const newEmbed: LinkData = {
      id: Date.now().toString(),
      title,
      description,
      url: "",
      type: "embed",
      content: buildBlockContent({
        provider,
        consentCategory: getDefaultEmbedConsentCategory(provider),
        height: getEmbedProviderDefaultHeight(provider),
        snippet: "",
      }),
      status: "live",
    };
    appendBlock(newEmbed);
  };

  const addServiceLink = (service: ServiceLinkProvider, title: string, description: string) => {
    const newLink: LinkData = {
      id: Date.now().toString(),
      title,
      description,
      url: "",
      hideUrl: true,
      type: "link",
      content: buildBlockContent({ service }),
      status: "live",
    };
    appendBlock(newLink);
  };

  const updateLink = (updatedLink: LinkData) => {
    const updatedLinks = workingLinks.map(link =>
      String(link.id) === String(updatedLink.id) ? updatedLink : link
    );
    setWorkingLinks(updatedLinks);
    setIsDirty(true);
    setSaveError("");
  };

  const deleteLink = (id: string) => {
    const updatedLinks = workingLinks.filter(link => String(link.id) !== String(id));
    setWorkingLinks(updatedLinks);
    setEditingLinkId((current) => current === String(id) ? null : current);
    setIsDirty(true);
    setSaveError("");
  };

  // Export links as JSON
  const exportLinks = async () => {
    try {
      setBusy(true);
      const blob = await (await import('@/lib/api-client')).linksApi.export();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'links-export.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast({
        title: "Export Successful",
        description: "Links exported successfully",
        variant: "default"
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export Failed",
        description: error instanceof Error ? error.message : "Failed to export links",
        variant: "destructive"
      });
    } finally {
      setBusy(false);
    }
  };

  // Import links from JSON
  const importLinks = async (file: File) => {
    try {
      setBusy(true);
      const text = await file.text();
      const data = JSON.parse(text);

      if (!Array.isArray(data)) {
        throw new Error('Invalid file format: Expected an array of links');
      }

      const { linksApi } = await import('@/lib/api-client');
      await linksApi.import(data);

      // Refresh the links after successful import
        const updatedLinks = await linksApi.get();
      setWorkingLinks(updatedLinks.map(link => ({
        ...link,
        type: link.type as LinkBlockType,
      })));
      setIsDirty(false);
      setSaveError("");

      toast({
        title: "Import Successful",
        description: `Imported ${data.length} links successfully`,
        variant: "default"
      });
    } catch (error) {
      console.error('Import error:', error);
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : "Failed to import links",
        variant: "destructive"
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (file) await importLinks(file);
    };
    input.click();
  };

  const moveByOffset = (id: string, delta: number) => {
    const index = workingLinks.findIndex(l => String(l.id) === String(id));
    if (index === -1) return;
    const newIndex = Math.max(0, Math.min(workingLinks.length - 1, index + delta));
    if (newIndex === index) return;
    const newLinks = [...workingLinks];
    const [item] = newLinks.splice(index, 1);
    newLinks.splice(newIndex, 0, item);
    setWorkingLinks(newLinks);
    setIsDirty(true);
    setSaveError("");
  };

  const handleSave = async () => {
    if (!hasUnsavedChanges) return;
    if (preparingLinks.size > 0 || busy) return false;
    const submittedWorking = workingLinks;
    const submittedDrafts = previewDrafts;
    const previousLinks = cloneLinks(links);
    setBusy(true);
    setSaveError("");
    try {
      const nextLinks: LinkData[] = [];
      for (const link of mergeLinkPreviews(workingLinks, previewDrafts)) {
        nextLinks.push(link.type === 'map' || previewDrafts.has(String(link.id)) ? await prepareLinkForSave(link) : link);
      }
      const result = await commitWorkingLinks({ isDirty: hasUnsavedChanges, links: nextLinks, onSave: onLinksUpdate });
      setIsDirty(current => workingLinksRef.current !== submittedWorking ? current : result.isDirty);
      setSaveError(result.error);
      if (result.saved) {
        setWorkingLinks(current => rebaseLinkDrafts(submittedWorking, current, nextLinks));
        setPreviewDrafts(current => clearSubmittedDrafts(current, submittedDrafts));
        setSavedRevision((current) => current + 1);
        if (!onSaveStateChange) showSavedNotice(previousLinks);
        return async () => { if (!await restoreSavedContent(previousLinks)) throw new Error('The previous content version could not be restored.'); };
      }
      return false;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : tr("Changes could not be saved. Try again.", "Impossibile salvare le modifiche. Riprova."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const moveSelectedMobileCard = async (direction: -1 | 1) => {
    if (!focusedLink || !onMoveMobileCard || busy || hasUnsavedChanges) return;
    setBusy(true);
    setSaveError("");
    try {
      await onMoveMobileCard(String(focusedLink.id), direction);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : tr("Changes could not be saved. Try again.", "Impossibile salvare le modifiche. Riprova."));
    } finally {
      setBusy(false);
    }
  };

  const restoreSavedContent = async (value: LinkData[]) => {
    if (busy) return false;
    const previousLinks = cloneLinks(value);
    setBusy(true);
    setSaveError("");
    try {
      await onLinksUpdate(previousLinks);
      setWorkingLinks(previousLinks);
      setPreviewDrafts(new Map());
      setIsDirty(false);
      setEditingLinkId(null);
      setSavedRevision((current) => current + 1);
      dismissSavedNotice();
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : tr("The previous content version could not be restored.", "Impossibile ripristinare la versione precedente dei contenuti."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleRevertSavedContent = () => savedNotice ? restoreSavedContent(savedNotice.previousLinks) : undefined;
  useEditorSaveParticipant(onSaveStateChange, { dirty: hasUnsavedChanges, busy: busy || preparingLinks.size > 0, save: handleSave, revert: revertUnsavedChanges });

  const isFullEdit = editMode === 'full';
  const isViewOnly = editMode === 'view';
  const hasCompactLinks = workingLinks.some((item) => item.type === "social_row");
  const hasShopLink = workingLinks.some((link) => isNativeShopLink(link) || (link.type === 'internal_links' && getInternalLinksData(link.content).items.some((item) => item.kind === 'shop')));
  const blockLibraryCategories: Array<{
    id: BlockLibraryCategoryId;
    label: string;
    description: string;
    icon: ComponentType<{ className?: string }>;
    items: BlockLibraryItem[];
  }> = [
    {
      id: "essential",
      label: tr("Essentials", "Essenziali"),
      description: tr("The blocks most pages start with.", "I blocchi da cui parte la maggior parte delle pagine."),
      icon: LayoutGrid,
      items: [
        { id: "link", title: "Link", description: tr("A clear card for any destination.", "Una card chiara per qualsiasi destinazione."), keywords: "url website destination sito", icon: Link, onSelect: addNewLink },
        { id: "internal-links", title: tr("Internal page navigation", "Navigazione interna"), description: tr("Add a horizontal menu for Home, Shop and your pages.", "Aggiungi un menu orizzontale per Home, Shop e le tue pagine."), keywords: "internal navigation pages shop menu cards buttons tabs navigazione pagine pulsanti", icon: LayoutGrid, onSelect: addInternalLinks, badge: internalDestinations.length === 0 ? tr("No destinations", "Nessuna destinazione") : undefined, restricted: internalDestinations.length === 0 },
        { id: "compact-links", title: tr("Compact links", "Link compatti"), description: tr("Social profiles and page shortcuts.", "Profili social e collegamenti alle pagine."), keywords: "social icons instagram facebook shortcut icone", icon: Share2, onSelect: addNewSocialRow, badge: hasCompactLinks ? tr("Added", "Aggiunto") : undefined, restricted: hasCompactLinks },
        { id: "contact", title: tr("Contact", "Contatto"), description: tr("Phone, email and useful contact details.", "Telefono, email e contatti utili."), keywords: "phone email whatsapp telefono contatti", icon: UserCircle2, onSelect: addNewContact },
        { id: "cta", title: "CTA", description: tr("A prominent action such as booking or buying.", "Un'azione in evidenza, come prenotare o acquistare."), keywords: "action booking buy prenota acquista button", icon: MousePointerClick, onSelect: addNewCta },
      ],
    },
    {
      id: "services",
      label: tr("Connected services", "Servizi collegati"),
      description: tr("Add branded social content, media players and direct actions.", "Aggiungi contenuti social, player multimediali e azioni dirette con il relativo brand."),
      icon: Share2,
      items: [
        { id: "instagram", title: "Instagram", description: tr("Embed a public post or Reel.", "Incorpora un post pubblico o un Reel."), keywords: "instagram post reel social", brand: "instagram", onSelect: () => addServiceEmbed("instagram", "Instagram", tr("Latest from Instagram", "Da Instagram")) },
        { id: "facebook", title: "Facebook", description: tr("Embed a public post, Reel or video.", "Incorpora un post, Reel o video pubblico."), keywords: "facebook post reel video social", brand: "facebook", onSelect: () => addServiceEmbed("facebook", "Facebook", tr("Latest from Facebook", "Da Facebook")) },
        { id: "whatsapp", title: "WhatsApp", description: tr("Open a direct chat or booking conversation.", "Apri una chat diretta o una conversazione per prenotare."), keywords: "whatsapp chat message booking telefono messaggio", brand: "whatsapp", onSelect: () => addServiceLink("whatsapp", "WhatsApp", tr("Chat with us", "Scrivici")) },
        { id: "youtube", title: "YouTube", description: tr("Play a video with the privacy-enhanced player.", "Riproduci un video con il player a privacy avanzata."), keywords: "youtube video player", brand: "youtube", onSelect: () => addServiceEmbed("youtube", "YouTube", tr("Watch the video", "Guarda il video")) },
        { id: "spotify", title: "Spotify", description: tr("Play a track, album, playlist or podcast.", "Riproduci un brano, album, playlist o podcast."), keywords: "spotify song track album playlist podcast music musica", brand: "spotify", onSelect: () => addServiceEmbed("spotify", "Spotify", tr("Listen on Spotify", "Ascolta su Spotify")) },
        { id: "apple-music", title: "Apple Music", description: tr("Play an album, playlist, song or station.", "Riproduci album, playlist, brani o stazioni."), keywords: "apple music song album playlist station musica brano", brand: "apple_music", onSelect: () => addServiceEmbed("apple_music", "Apple Music", tr("Listen on Apple Music", "Ascolta su Apple Music")) },
        { id: "deezer", title: "Deezer", description: tr("Play a track, album or playlist.", "Riproduci un brano, album o playlist."), keywords: "deezer song track album playlist music musica", brand: "deezer", onSelect: () => addServiceEmbed("deezer", "Deezer", tr("Listen on Deezer", "Ascolta su Deezer")) },
        { id: "soundcloud", title: "SoundCloud", description: tr("Play a public track or set.", "Riproduci un brano o set pubblico."), keywords: "soundcloud track set dj audio music musica", brand: "soundcloud", onSelect: () => addServiceEmbed("soundcloud", "SoundCloud", tr("Listen on SoundCloud", "Ascolta su SoundCloud")) },
        { id: "mixcloud", title: "Mixcloud", description: tr("Play a public DJ set, radio show or podcast.", "Riproduci DJ set, programmi radio o podcast pubblici."), keywords: "mixcloud dj set radio show podcast music musica", brand: "mixcloud", onSelect: () => addServiceEmbed("mixcloud", "Mixcloud", tr("Listen on Mixcloud", "Ascolta su Mixcloud")) },
        { id: "vimeo", title: "Vimeo", description: tr("Show a Vimeo video in an embedded player.", "Mostra un video Vimeo nel player incorporato."), keywords: "vimeo video player", brand: "vimeo", onSelect: () => addServiceEmbed("vimeo", "Vimeo", tr("Watch the video", "Guarda il video")) },
        { id: "loom", title: "Loom", description: tr("Embed a public walkthrough, presentation or video message.", "Incorpora tutorial, presentazioni o video messaggi pubblici."), keywords: "loom walkthrough presentation demo video message tutorial", brand: "loom", onSelect: () => addServiceEmbed("loom", "Loom", tr("Watch the presentation", "Guarda la presentazione")) },
        { id: "tiktok", title: "TikTok", description: tr("Embed a public TikTok video.", "Incorpora un video TikTok pubblico."), keywords: "tiktok video social", brand: "tiktok", onSelect: () => addServiceEmbed("tiktok", "TikTok", tr("Watch on TikTok", "Guarda su TikTok")) },
        { id: "giphy", title: "Giphy", description: tr("Embed an animated GIF without uploading it.", "Incorpora una GIF animata senza caricarla."), keywords: "giphy gif animation animated", brand: "giphy", onSelect: () => addServiceEmbed("giphy", "Giphy", tr("Animated GIF", "GIF animata")) },
        { id: "google-calendar", title: "Google Calendar", description: tr("Show live appointment availability and accept bookings.", "Mostra gli slot liberi e accetta prenotazioni."), keywords: "google calendar appointment schedule booking call availability appuntamenti prenotazioni disponibilita", brand: "google_calendar", onSelect: () => addServiceEmbed("google_calendar", tr("Book an appointment", "Prenota un appuntamento"), tr("Choose an available time in Google Calendar", "Scegli un orario disponibile su Google Calendar")), badge: !schedulingEnabled ? "Pro" : undefined, restricted: !schedulingEnabled },
        { id: "calendly", title: "Calendly", description: tr("Let visitors choose an available call or meeting slot.", "Permetti di scegliere uno slot libero per call o incontri."), keywords: "calendly calendar booking meeting call availability prenotazioni disponibilita", brand: "calendly", onSelect: () => addServiceEmbed("calendly", tr("Book a call", "Prenota una call"), tr("Choose a time that works for you", "Scegli l'orario piu comodo")), badge: !schedulingEnabled ? "Pro" : undefined, restricted: !schedulingEnabled },
        { id: "typeform", title: "Typeform", description: tr("Collect responses with an interactive embedded form.", "Raccogli risposte con un modulo interattivo incorporato."), keywords: "typeform form survey questionnaire lead contact modulo sondaggio questionario contatti", brand: "typeform", onSelect: () => addServiceEmbed("typeform", tr("Tell us what you need", "Raccontaci cosa ti serve"), tr("Complete the form without leaving this page", "Compila il modulo senza lasciare questa pagina")) },
        { id: "google-forms", title: "Google Forms", description: tr("Collect registrations, requests or feedback with a public form.", "Raccogli iscrizioni, richieste o feedback con un modulo pubblico."), keywords: "google forms form survey registration lead feedback modulo sondaggio iscrizione", brand: "google_forms", onSelect: () => addServiceEmbed("google_forms", tr("Complete the form", "Compila il modulo"), tr("Send your response without leaving this page", "Invia la risposta senza lasciare questa pagina")) },
        { id: "github", title: "GitHub", description: tr("Link a repository, profile or release.", "Collega repository, profilo o release."), keywords: "github repository repo code profile release codice", brand: "github", onSelect: () => addServiceLink("github", "GitHub", tr("View on GitHub", "Apri su GitHub")) },
      ],
    },
    {
      id: "structure",
      label: tr("Writing & structure", "Testo e struttura"),
      description: tr("Organize information and make it easier to scan.", "Organizza le informazioni e rendile più facili da leggere."),
      icon: FileText,
      items: [
        { id: "heading", title: tr("Heading", "Titolo"), description: tr("Introduce a new section of the page.", "Introduce una nuova sezione della pagina."), keywords: "title section heading titolo", icon: Type, onSelect: addNewHeading },
        { id: "text", title: tr("Text", "Testo"), description: tr("Add freeform copy and longer descriptions.", "Aggiungi testo libero e descrizioni più lunghe."), keywords: "copy paragraph description testo paragrafo", icon: FileText, onSelect: addNewTextCard },
        { id: "list", title: tr("List", "Elenco"), description: tr("Group short items into a readable list.", "Raggruppa elementi brevi in un elenco leggibile."), keywords: "list bullets items elenco punti", icon: List, onSelect: addNewBulletedList },
        { id: "separator", title: tr("Separator", "Separatore"), description: tr("Create visual rhythm between sections.", "Crea ritmo visivo tra le sezioni."), keywords: "divider section label separatore divisore", icon: Minus, onSelect: addNewSeparator },
      ],
    },
    {
      id: "media",
      label: tr("Media & embeds", "Media e incorporamenti"),
      description: tr("Show visual content and external experiences.", "Mostra contenuti visivi ed esperienze esterne."),
      icon: Image,
      items: [
        { id: "image", title: tr("Image", "Immagine"), description: tr("Add a photo or visual feature block.", "Aggiungi una foto o un blocco visivo."), keywords: "photo picture image foto immagine", icon: Image, onSelect: addNewImage },
        { id: "video", title: "Video", description: videoUploadsEnabled ? "MP4 / WebM" : tr("Available on Pro.", "Disponibile con Pro."), keywords: "movie mp4 webm video", icon: Film, onSelect: addNewVideo, badge: !videoUploadsEnabled ? "Pro" : undefined, restricted: !videoUploadsEnabled },
        { id: "embed", title: "Embed", description: tr("Video, music, booking and supported widgets.", "Video, musica, prenotazioni e widget supportati."), keywords: "youtube spotify booking widget iframe embed", icon: Code2, onSelect: addNewEmbed },
        { id: "map", title: tr("Map", "Mappa"), description: tr("Show a place with a reliable map preview.", "Mostra un luogo con un'anteprima mappa affidabile."), keywords: "location maps address luogo indirizzo mappa", icon: MapPin, onSelect: addNewMap },
      ],
    },
    {
      id: "engagement",
      label: tr("Engagement", "Coinvolgimento"),
      description: tr("Promote timely offers, events and menus.", "Promuovi offerte, eventi e menu nel momento giusto."),
      icon: CalendarClock,
      items: [
        { id: "newsletter", title: "Newsletter", description: tr("Collect email subscribers directly from your page.", "Raccogli iscritti email direttamente dalla pagina."), keywords: "newsletter email subscribe signup iscrizione", icon: MailPlus, onSelect: addNewNewsletter },
        { id: "event", title: tr("Event", "Evento"), description: tr("Feature a date, time and countdown.", "Metti in evidenza data, ora e conto alla rovescia."), keywords: "calendar countdown date evento calendario data", icon: CalendarClock, onSelect: addNewEvent },
        { id: "callout", title: "Callout", description: tr("Highlight a promotion or important update.", "Evidenzia una promozione o un aggiornamento importante."), keywords: "promo offer update announcement offerta avviso", icon: Tag, onSelect: addNewCallout },
        { id: "menu", title: "Menu", description: nativeMenuEnabled ? tr("Open the native food and drinks menu.", "Apri il menu nativo di cibi e bevande.") : tr("Available from Starter.", "Disponibile da Starter."), keywords: "restaurant bar food drinks ristorante cibo bevande", icon: nativeMenuEnabled ? UtensilsCrossed : LockKeyhole, onSelect: addNativeMenu, badge: !nativeMenuEnabled ? "Starter" : undefined, restricted: !nativeMenuEnabled },
      ],
    },
  ];
  const normalizedBlockSearch = normalizeBlockSearch(blockLibrarySearch);
  const visibleBlockLibraryCategories = blockLibraryCategories
    .filter((category) => blockLibraryCategory === "all" || category.id === blockLibraryCategory)
    .map((category) => ({
      ...category,
      items: category.items.filter((item) => normalizeBlockSearch([
        item.title,
        item.description,
        item.keywords,
        category.label,
      ].join(" ")).includes(normalizedBlockSearch)),
    }))
    .filter((category) => category.items.length > 0);
  const allBlockLibraryItems = blockLibraryCategories.flatMap((category) => category.items);
  const quickAddGroups = [
    { id: "basics", label: tr("Most used", "Più usati"), itemIds: ["link", "internal-links", "heading", "text"] },
    { id: "social", label: tr("Social & contact", "Social e contatti"), itemIds: ["instagram", "whatsapp", "facebook", "tiktok"] },
    { id: "tools", label: tr("Forms & tools", "Moduli e strumenti"), itemIds: ["calendly", "google-forms", "typeform", "google-calendar", "github", "loom"] },
  ];
  const visibleBlockCount = visibleBlockLibraryCategories.reduce((total, category) => total + category.items.length, 0);

  const openBlockLibrary = () => {
    setBlockLibrarySearch("");
    setBlockLibraryCategory("all");
    setActiveBlockLibraryCategory("all");
    setIsBlockLibraryOpen(true);
  };

  const handleBlockLibraryScroll = (event: UIEvent<HTMLDivElement>) => {
    if (blockLibraryCategory !== "all" || !(event.target instanceof HTMLElement)) return;
    const viewport = event.target;
    const threshold = viewport.getBoundingClientRect().top + 56;
    const sections = Array.from(viewport.querySelectorAll<HTMLElement>("[data-block-library-category]"));
    const activeSection = sections.reduce<HTMLElement | null>(
      (active, section) => section.getBoundingClientRect().top <= threshold ? section : active,
      sections[0] || null,
    );
    const category = activeSection?.dataset.blockLibraryCategory as BlockLibraryCategoryId | undefined;
    if (category) setActiveBlockLibraryCategory((current) => current === category ? current : category);
  };

  const addContentAction = isFullEdit && !focusedLink ? (
    <Button
      onClick={openBlockLibrary}
      variant="outline"
      className="admin-action admin-content-header-add"
      disabled={atBlockLimit || busy}
      aria-expanded={isBlockLibraryOpen}
      aria-controls="admin-block-library"
    >

      {tr("Add content", "Aggiungi contenuto")}
    </Button>
  ) : null;
  const focusedActions = isFullEdit && focusedLink ? (
    <>
      {mobilePreviewActive && onMoveMobileCard && (
        <>
          <Button aria-label={tr("Move up", "Sposta su")} className="admin-action" disabled={busy || hasUnsavedChanges} onClick={() => void moveSelectedMobileCard(-1)} size="icon" title={tr("Move up", "Sposta su")} variant="outline"><ArrowUp className="h-4 w-4" /></Button>
          <Button aria-label={tr("Move down", "Sposta giù")} className="admin-action" disabled={busy || hasUnsavedChanges} onClick={() => void moveSelectedMobileCard(1)} size="icon" title={tr("Move down", "Sposta giù")} variant="outline"><ArrowDown className="h-4 w-4" /></Button>
        </>
      )}
      <Button
        aria-label={tr("Delete card", "Elimina card")}
        className="admin-action"
        onClick={() => deleteLink(focusedLink.id)}
        disabled={busy}
        size="icon"
        title={tr("Delete card", "Elimina card")}
        variant="destructive"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </>
  ) : null;

  return (
    <div className={`admin-link-manager${visualMode ? " admin-link-manager--visual" : ""}`}>
      {!isFullEdit && (
        <div className={`mb-4 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${
          isViewOnly
            ? 'border-slate-200 bg-slate-50 text-slate-600'
            : 'border-blue-200 bg-blue-50 text-blue-700'
        }`}>
          {editMode === 'style' && <><Palette className="h-4 w-4 shrink-0" /><span>{tr("Style editor — you can edit card colors, fonts, and size.", "Editor stile: puoi modificare colori, caratteri e dimensioni delle card.")}</span></>}
          {editMode === 'images' && <><Image className="h-4 w-4 shrink-0" /><span>{tr("Image editor — you can edit card icons and cover images.", "Editor immagini: puoi modificare icone e copertine delle card.")}</span></>}
          {editMode === 'view' && <span>{tr("View-only — you do not have permission to edit links.", "Sola lettura: non hai il permesso di modificare i link.")}</span>}
        </div>
      )}

      {!visualMode && <div className="admin-link-toolbar" data-onboarding="links-toolbar">
        {(!hideHeading || hasUnsavedChanges || saveError) && <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
              {!hideHeading && <h2 className="text-lg font-semibold text-slate-950">
                {focusedLink
                  ? focusedLink.title || tr("Selected content block", "Blocco contenuto selezionato")
                  : tr("Content block", "Blocco contenuto")}
              </h2>}
              {hasUnsavedChanges && <span className="admin-dirty-badge">{tr("Unsaved changes", "Modifiche non salvate")}</span>}
          </div>
          {!hideHeading && <p className="mt-1 text-sm text-slate-600">
            {focusedLink
              ? tr("Edit the selected card.", "Modifica la card selezionata.")
              : workingLinks.length === 0
                ? tr("Start with a block, then arrange your public page.", "Inizia con un blocco, poi organizza la pagina pubblica.")
                : `${workingLinks.length}${maxBlocks !== undefined && maxBlocks !== null ? ` ${tr("of", "di")} ${maxBlocks}` : ""} ${tr("blocks", "blocchi")}`}
          </p>}
          {saveError && (
            <p className="mt-2 text-sm font-medium text-red-600" role="alert">
              {saveError}
            </p>
          )}
        </div>}

        <div className="admin-link-actions">
          {isFullEdit && !focusedLink && (
            internalDestinations.some((destination) => destination.kind === 'shop') && <Button onClick={addShopLink} variant="outline" className="admin-action" disabled={atBlockLimit || hasShopLink || busy}>

              {hasShopLink ? tr("Shop added", "Shop aggiunto") : tr("Add Shop", "Aggiungi Shop")}
            </Button>
          )}
          {addContentAction}
          {focusedActions}
          <Button onClick={exportLinks} variant="outline" size="icon" className="admin-action" disabled={busy} aria-label={tr("Export links", "Esporta link")} title={tr("Export links", "Esporta link")}>
            <Download className="h-4 w-4" />
          </Button>
          {isFullEdit && (
            <Button onClick={handleImportFile} variant="outline" size="icon" className="admin-action" disabled={busy} aria-label={tr("Import links", "Importa link")} title={tr("Import links", "Importa link")}>
              <Upload className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>}

      {visualMode && saveError && <p className="text-sm font-medium text-red-600" role="alert">{saveError}</p>}
      {visualMode && visualHeaderSlot ? createPortal(
        <div className="admin-link-actions">
          {addContentAction}
          {focusedActions}
        </div>,
        visualHeaderSlot,
      ) : null}

      {atBlockLimit && (
        <div className="admin-inline-plan-lock mb-4">
          <LockKeyhole className="h-4 w-4" />
          <span>{planName || tr("Your plan", "Il tuo piano")} {tr("includes up to", "include fino a")} {maxBlocks} {tr("blocks. Existing blocks remain editable.", "blocchi. I blocchi esistenti restano modificabili.")}</span>
          <a href={managePlanHref} target="_top">{tr("View plans", "Vedi i piani")}</a>
        </div>
      )}

      {isFullEdit && (
        <Dialog open={isBlockLibraryOpen} onOpenChange={setIsBlockLibraryOpen}>
          <DialogContent
            id="admin-block-library"
            className="admin-block-library-dialog"
            overlayClassName="admin-block-library-overlay"
            data-onboarding="link-add-grid"
          >
            <DialogHeader className="admin-block-library-dialog-header">
              <p className="admin-block-library-kicker">{tr("Block library", "Libreria blocchi")}</p>
              <DialogTitle>{tr("Add content", "Aggiungi contenuto")}</DialogTitle>
              <DialogDescription>
                {tr(
                  "Find the right block, then add it to your public page.",
                  "Trova il blocco giusto e aggiungilo alla pagina pubblica."
                )}
              </DialogDescription>
            </DialogHeader>

            <div className="admin-block-library-search">
              <Search className="h-4 w-4" aria-hidden="true" />
              <Input
                autoFocus
                value={blockLibrarySearch}
                onChange={(event) => setBlockLibrarySearch(event.target.value)}
                placeholder={tr("Search blocks", "Cerca blocchi")}
                aria-label={tr("Search blocks", "Cerca blocchi")}
              />
            </div>

            <div className="admin-block-library-body">
              <nav ref={blockLibraryFiltersRef} className="admin-block-library-filters" aria-label={tr("Block categories", "Categorie dei blocchi")}>
                <button
                  type="button"
                  className={activeBlockLibraryCategory === "all" ? "is-active" : ""}
                  data-block-library-filter="all"
                  onClick={() => {
                    setBlockLibraryCategory("all");
                    setActiveBlockLibraryCategory("all");
                  }}
                  aria-pressed={activeBlockLibraryCategory === "all"}
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span>{tr("All blocks", "Tutti i blocchi")}</span>
                  <small>{blockLibraryCategories.reduce((total, category) => total + category.items.length, 0)}</small>
                </button>
                {blockLibraryCategories.map((category) => {
                  const CategoryIcon = category.icon;
                  return (
                    <button
                      type="button"
                      key={category.id}
                      className={activeBlockLibraryCategory === category.id ? "is-active" : ""}
                      data-block-library-filter={category.id}
                      onClick={() => {
                        setBlockLibraryCategory(category.id);
                        setActiveBlockLibraryCategory(category.id);
                      }}
                      aria-pressed={activeBlockLibraryCategory === category.id}
                    >
                      <CategoryIcon className="h-4 w-4" />
                      <span>{category.label}</span>
                      <small>{category.items.length}</small>
                    </button>
                  );
                })}
              </nav>

              <div className="admin-block-library-results">
                <div className="admin-block-library-results-heading">
                  <span>{visibleBlockCount} {tr(visibleBlockCount === 1 ? "block" : "blocks", visibleBlockCount === 1 ? "blocco" : "blocchi")}</span>
                  {normalizedBlockSearch && (
                    <button type="button" onClick={() => setBlockLibrarySearch("")}>
                      {tr("Clear search", "Cancella ricerca")}
                    </button>
                  )}
                </div>

                <ScrollArea className="admin-block-library-scroll" onScrollCapture={handleBlockLibraryScroll}>
                  <div className="admin-block-library-sections">
                    {visibleBlockLibraryCategories.map((category) => {
                      const CategoryIcon = category.icon;
                      return (
                        <section key={category.id} className="admin-block-category" data-block-library-category={category.id}>
                          <div className="admin-block-category-heading">
                            <span className="admin-block-category-icon"><CategoryIcon className="h-4 w-4" /></span>
                            <div>
                              <h3>{category.label}</h3>
                              <p>{category.description}</p>
                            </div>
                          </div>
                          <div className="admin-block-category-grid">
                            {category.items.map((item) => {
                              const ItemIcon = item.icon;
                              return (
                                <button
                                  type="button"
                                  key={item.id}
                                  className="admin-block-library-item"
                                  onClick={item.onSelect}
                                  aria-disabled={item.restricted || undefined}
                                >
                                  <span className="admin-block-library-item-icon" data-service-brand-tile={item.brand || undefined}>
                                    {item.brand
                                      ? <ServiceBrandIcon provider={item.brand} className="h-5 w-5" />
                                      : ItemIcon && <ItemIcon className="h-5 w-5" />}
                                  </span>
                                  <span className="admin-block-library-item-copy">
                                    <strong>{item.title}</strong>
                                    <small>{item.description}</small>
                                  </span>
                                  {item.badge && <span className="admin-block-library-item-badge">{item.badge}</span>}
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                    {visibleBlockCount === 0 && (
                      <div className="admin-block-library-empty">
                        <Search className="h-5 w-5" />
                        <strong>{tr("No blocks found", "Nessun blocco trovato")}</strong>
                        <p>{tr("Try a different word or choose another category.", "Prova un'altra parola o scegli una categoria diversa.")}</p>
                        <button type="button" onClick={() => {
                          setBlockLibrarySearch("");
                          setBlockLibraryCategory("all");
                        }}>
                          {tr("Show all blocks", "Mostra tutti i blocchi")}
                        </button>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {visualMode && !focusedLink ? (
        isFullEdit && <div className="admin-content-start">
          <Button
            onClick={openBlockLibrary}
            className="admin-content-start__primary"
            disabled={atBlockLimit || busy}
            aria-expanded={isBlockLibraryOpen}
            aria-controls="admin-block-library"
          >

            {tr("Add content", "Aggiungi contenuto")}
          </Button>

          <div className="admin-content-quick-add">
            {quickAddGroups.map((group) => (
              <section key={group.id} className="admin-content-quick-add__group">
                <h3>{group.label}</h3>
                <div className="admin-content-quick-add__grid">
                  {group.itemIds.map((itemId) => {
                    const item = allBlockLibraryItems.find((candidate) => candidate.id === itemId);
                    if (!item) return null;
                    const ItemIcon = item.icon;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={item.onSelect}
                        disabled={atBlockLimit || busy || item.restricted}
                      >
                        <span className="admin-content-quick-add__icon" data-service-brand-tile={item.brand || undefined}>
                          {item.brand
                            ? <ServiceBrandIcon provider={item.brand} className="h-5 w-5" />
                            : ItemIcon && <ItemIcon className="h-5 w-5" aria-hidden="true" />}
                        </span>
                        <span>{item.title}</span>
                        {item.badge && <small>{item.badge}</small>}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      ) : workingLinks.length === 0 ? (
        <Card className="admin-empty-state">
            <div className="space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <h3 className="mb-2 font-semibold text-slate-950">{tr("No content yet", "Nessun contenuto")}</h3>
                <p className="text-sm leading-6 text-slate-600">
                  {tr("Add a first card, then drag items into the order you want.", "Aggiungi la prima card, poi trascina gli elementi nell'ordine desiderato.")}
                </p>
              </div>
              {isFullEdit && (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={addNewLink} className="admin-action admin-action-primary" disabled={atBlockLimit || busy}>

                    {tr("Add link", "Aggiungi link")}
                  </Button>
                  <Button onClick={addNativeMenu} variant="outline" className="admin-action" disabled={!nativeMenuEnabled || atBlockLimit || busy}>

                    {tr("Add menu", "Aggiungi menu")}
                  </Button>
                  {internalDestinations.some((destination) => destination.kind === 'shop') && <Button onClick={addShopLink} variant="outline" className="admin-action" disabled={atBlockLimit || hasShopLink || busy}>

                    {hasShopLink ? tr("Shop added", "Shop aggiunto") : tr("Add Shop", "Aggiungi Shop")}
                  </Button>}
                  <Button onClick={addNewBulletedList} variant="outline" className="admin-action" disabled={atBlockLimit || busy}>

                    {tr("Add list", "Aggiungi elenco")}
                  </Button>
                  <Button onClick={addNewHeading} variant="outline" className="admin-action" disabled={atBlockLimit || busy}>

                    {tr("Add heading", "Aggiungi titolo")}
                  </Button>
                </div>
              )}
            </div>
        </Card>
      ) : (
        <fieldset className={`admin-link-list min-w-0 border-0 p-0${editingLinkId ? ' is-editing' : ''}${busy ? ' pointer-events-none' : ''}`} disabled={busy} aria-busy={busy}>
          {renderedLinks.map(({ link, index }) => (
            <div
              key={link.id}
            >
              {link.type === 'text' ? (
                <TextCard
                  link={link}
                  onUpdate={updateLink}
                  onPreview={updateLinkPreview}
                  onPreparingChange={updatePreparingLink}
                  draft={previewDrafts.get(String(link.id))}
                  savedRevision={savedRevision}
                  onDelete={deleteLink}
                  onMoveUp={() => moveByOffset(link.id, -1)}
                  onMoveDown={() => moveByOffset(link.id, 1)}
                  editMode={editMode}
                  publicPreviewStyle={publicPreviewStyle(index)}
                  defaultSurfaceEffect={theme.contentCardEffect}
                  inheritedBackgroundColor={getContentCardVariant(theme, index).background}
                  inheritedTextColor={getContentCardVariant(theme, index).foreground}
                  schedulingEnabled={schedulingEnabled}
                  managePlanHref={managePlanHref}
                  editRequest={String(link.id) === String(visualFocusLinkId) ? visualEditRequest : undefined}
                  editing={visualMode ? true : editingLinkId === String(link.id)}
                  onEditingChange={updateEditingLink}
                />
              ) : (
                <LinkCard
                  link={asNativeShopLink(link)}
                  videoUploadsEnabled={videoUploadsEnabled}
                  maxVideoUploadBytes={maxVideoUploadBytes}
                  onUpdate={updateLink}
                  onPreview={updateLinkPreview}
                  onPreparingChange={updatePreparingLink}
                  draft={previewDrafts.get(String(link.id))}
                  savedRevision={savedRevision}
                  onDelete={deleteLink}
                  onMoveUp={() => moveByOffset(link.id, -1)}
                  onMoveDown={() => moveByOffset(link.id, 1)}
                  editMode={editMode}
                  publicPreviewStyle={publicPreviewStyle(index)}
                  defaultSurfaceEffect={theme.contentCardEffect}
                  inheritedBackgroundColor={getContentCardVariant(theme, index).background}
                  inheritedTextColor={getContentCardVariant(theme, index).foreground}
                  schedulingEnabled={schedulingEnabled}
                  managePlanHref={managePlanHref}
                  availablePages={availablePages}
                  internalDestinations={internalDestinations}
                  editRequest={String(link.id) === String(visualFocusLinkId) ? visualEditRequest : undefined}
                  editing={visualMode ? true : editingLinkId === String(link.id)}
                  onEditingChange={updateEditingLink}
                />
              )}
            </div>
          ))}
        </fieldset>
      )}

      {typeof document !== "undefined" && !onSaveStateChange && !isViewOnly && (editingLinkId || hasUnsavedChanges || savedNotice) ? createPortal(
        <div className="admin-profile-save-layer">
          {(editingLinkId || hasUnsavedChanges) && (
            <div className="admin-profile-save-float">
              <Button type="button" variant="outline" size="sm" onClick={revertUnsavedChanges} disabled={busy}>
                 {tr("Revert", "Ripristina")}
              </Button>
              <Button type="button" size="sm" onClick={handleSave} disabled={!hasUnsavedChanges || preparingLinks.size > 0 || busy} data-onboarding="links-save">
                {busy ? <OrbitLoader size={16} state="composing" /> : null}
                {busy ? tr("Saving", "Salvataggio") : tr("Save", "Salva")}
              </Button>
            </div>
          )}
          {savedNotice && (
            <aside className="admin-profile-saved-notice">
              <div className="admin-profile-saved-notice__content">
                <span className="admin-profile-saved-notice__icon" aria-hidden="true"><Check className="h-4 w-4" /></span>
                <div role="status" aria-live="polite">
                  <strong>{tr("Saved", "Salvato")}</strong>
                  <small>{tr("It will be visible on the public page in about 10 seconds.", "Sarà visibile entro circa 10 secondi sulla pagina pubblica.")}</small>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleRevertSavedContent} disabled={busy}>
                  {busy && <OrbitLoader size={14} state="composing" />}
                  {busy ? tr("Reverting", "Ripristino") : tr("Revert", "Ripristina")}
                </Button>
              </div>
              <span className="admin-profile-saved-notice__progress" aria-hidden="true">
                <i key={savedNotice.id} />
              </span>
            </aside>
          )}
        </div>,
        document.body,
      ) : null}
    </div>
  );
};
