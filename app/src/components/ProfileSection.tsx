import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import {
  BriefcaseBusiness,
  Building2,
  Check,
  Globe2,
  Image as ImageIcon,
  LockKeyhole,
  MapPin,
  Palette,
  Layers3,
  Square,
  EyeOff,
  UserRound,
} from "@/components/ui/material-icons";
import { Facebook, Github, Instagram, Linkedin, Twitter, Youtube } from "lucide-react";
import { profileSocialIdentifier } from "@orbitpage/page-schema";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { OrbitLoader } from "@/components/ui/orbit-loader";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DiscordIcon, MastodonIcon, TelegramIcon, TikTokIcon, WhatsAppIcon } from "./SocialIcons";
import { resolveSafePublicMediaUrl } from "@/lib/browser-network-policy";
import { internalAssetPath, withRuntimeAssetPath } from "@/lib/base-path";
import { hasCustomProfileAvatar } from "@/lib/profile-avatar";
import { RASTER_IMAGE_ACCEPT } from "@/lib/media-validation";
import { optimizeImageForUpload } from "@/lib/image-upload";
import type { ThemeConfig } from "@/lib/theme";
import { resolveProfileSurfaceOpacity, type ProfileAppearance } from "@/lib/profile-appearance";
import { fitProfileAvatar, setProfileAvatarSize, type ProfileLayout, type ProfileLayoutItem, type ProfileLayoutViewport } from "@/lib/profile-layout";
import type { CardLayout } from "@/lib/card-layout";
import { uploadApi } from "@/lib/api-client";
import type { EditorSeoAccess } from "@/lib/editor-capabilities";
import { useAppI18n } from "@/lib/i18n";
import { rebaseDraft, draftsEqual } from './editor-draft-state';
import { consumeEditorCommand, type ProfileLayoutCommand } from './editor-command';
import { useEditorSaveParticipant, type RegisterEditorSave } from './site-editor-save-state';

interface ProfileData {
  name: string;
  bio: string;
  avatar: string;
  showAvatar?: boolean;
  socialLinks?: Record<string, string | undefined>;
  nameFontSize?: string;
  bioFontSize?: string;
  appearance?: ProfileAppearance;
  tabTitle?: string;
  metaDescription?: string;
  footerText?: string;
  showOrbitPageBadge?: boolean;
  favicon?: string;
  machineReadableEnabled?: boolean;
}

interface ProfileSectionProps {
  profile: ProfileData;
  theme: ThemeConfig;
  onProfileUpdate: (profile: ProfileData) => void | Promise<void>;
  onProfilePreview?: (profile: ProfileData) => void;
  seoAccess?: EditorSeoAccess;
  managePlanHref?: string;
  orbitPageBadgeEditable?: boolean;
  profileLayoutCommand?: ProfileLayoutCommand | null;
  cardLayoutCommand?: { id: number; layout: CardLayout | null; viewport: ProfileLayoutViewport } | null;
  onEditingComplete?: () => void;
  pageTypeEditable?: boolean;
  visualMode?: boolean;
  onSaveStateChange?: RegisterEditorSave;
  onTemplateSaved?: (undo: () => Promise<void>) => void;
  layoutViewport?: ProfileLayoutViewport;
  arranging?: boolean;
}

type ProfilePreset = NonNullable<ProfileAppearance["profilePreset"]>;
type AvatarShape = NonNullable<ProfileAppearance["avatarShape"]>;
type ProfileCardStyleMode = "theme" | "personalized" | "transparent" | "image" | "liquid-glass";

type SavedProfileNotice = {
  id: number;
  previousProfile: ProfileData;
};

const PROFILE_SAVE_NOTICE_DURATION_MS = 10_000;

const cloneProfile = (value: ProfileData): ProfileData => JSON.parse(JSON.stringify(value)) as ProfileData;

const PROFILE_PRESETS: Array<{
  id: ProfilePreset;
  label: string;
  description: string;
  primaryLabel: string;
  primaryPlaceholder: string;
  secondaryLabel: string;
  secondaryPlaceholder: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  {
    id: "creator",
    label: "Creator / name",
    description: "Personal work, content and contact points.",
    primaryLabel: "Role or focus",
    primaryPlaceholder: "Designer, creator, photographer...",
    secondaryLabel: "Location",
    secondaryPlaceholder: "City, Country",
    icon: UserRound,
  },
  {
    id: "company",
    label: "Company",
    description: "A clear business identity and location.",
    primaryLabel: "Industry",
    primaryPlaceholder: "Hospitality, software, retail...",
    secondaryLabel: "Business address",
    secondaryPlaceholder: "Street, city, country",
    icon: Building2,
  },
  {
    id: "studio",
    label: "Studio",
    description: "Services, discipline and studio location.",
    primaryLabel: "Specialty",
    primaryPlaceholder: "Architecture, design, production...",
    secondaryLabel: "Studio location",
    secondaryPlaceholder: "Street, city or By appointment",
    icon: BriefcaseBusiness,
  },
];

const SOCIAL_FIELDS: Array<{
  id: "linkedin" | "github" | "instagram" | "facebook" | "twitter" | "youtube" | "tiktok" | "discord" | "telegram" | "whatsapp" | "mastodon";
  label: string;
  placeholder: string;
  inputMode?: "tel";
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: "linkedin", label: "LinkedIn", placeholder: "username", icon: Linkedin },
  { id: "github", label: "GitHub", placeholder: "username", icon: Github },
  { id: "instagram", label: "Instagram", placeholder: "username", icon: Instagram },
  { id: "facebook", label: "Facebook", placeholder: "username", icon: Facebook },
  { id: "twitter", label: "X / Twitter", placeholder: "username", icon: Twitter },
  { id: "youtube", label: "YouTube", placeholder: "channel", icon: Youtube },
  { id: "tiktok", label: "TikTok", placeholder: "username", icon: TikTokIcon },
  { id: "discord", label: "Discord", placeholder: "invite code", icon: DiscordIcon },
  { id: "telegram", label: "Telegram", placeholder: "username", icon: TelegramIcon },
  { id: "whatsapp", label: "WhatsApp", placeholder: "+39 123 456 7890", inputMode: "tel", icon: WhatsAppIcon },
  { id: "mastodon", label: "Mastodon", placeholder: "@username@mastodon.social", icon: MastodonIcon },
];

const ProfileColorField = ({
  label,
  value,
  inherited,
  onChange,
  onReset,
}: {
  label: string;
  value: string;
  inherited: boolean;
  onChange: (value: string) => void;
  onReset: () => void;
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs">{label}</span>
      {!inherited && <button type="button" onClick={onReset} className="text-[11px] font-semibold text-blue-700 hover:underline">Use theme</button>}
    </div>
    <ColorPicker label={label} value={value} onChange={onChange} />
  </div>
);

const ProfileSectionHeading = ({ title }: { title: string }) => (
  <header className="admin-profile-section-heading mb-3">
    <h3 className="text-sm font-bold text-slate-950">{title}</h3>
  </header>
);

export const ProfileSection = ({
  profile,
  theme,
  onProfileUpdate,
  onProfilePreview,
  seoAccess,
  managePlanHref = "/dashboard/billing",
  orbitPageBadgeEditable = true,
  profileLayoutCommand,
  cardLayoutCommand,
  onEditingComplete,
  onSaveStateChange,
  onTemplateSaved,
  layoutViewport = 'desktop',
  arranging = false,
  pageTypeEditable = true,
  visualMode = false,
}: ProfileSectionProps) => {
  const { tr } = useAppI18n();
  const [draft, setDraft] = useState(profile);
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);
  const [pendingFaviconFile, setPendingFaviconFile] = useState<File | null>(null);
  const [pendingCardBackgroundFile, setPendingCardBackgroundFile] = useState<File | null>(null);
  const [pendingLogoPreviewUrl, setPendingLogoPreviewUrl] = useState<string | null>(null);
  const [pendingFaviconPreviewUrl, setPendingFaviconPreviewUrl] = useState<string | null>(null);
  const [pendingCardBackgroundPreviewUrl, setPendingCardBackgroundPreviewUrl] = useState<string | null>(null);
  const [faviconDialogOpen, setFaviconDialogOpen] = useState(false);
  const [preparingFavicon, setPreparingFavicon] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isReverting, setIsReverting] = useState(false);
  const [savedNotice, setSavedNotice] = useState<SavedProfileNotice | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [profileCanvasWidth, setProfileCanvasWidth] = useState(0);
  const sectionRef = useRef<HTMLDivElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const cardBackgroundInputRef = useRef<HTMLInputElement>(null);
  const syncedProfileRef = useRef(profile);
  const saveLockedRef = useRef(false);
  const saveTemplateRef = useRef<(snapshot: ProfileData) => Promise<(() => Promise<void>) | false | undefined>>();
  const latestDraftRef = useRef(draft);
  latestDraftRef.current = draft;
  const savedNoticeTimerRef = useRef<number | null>(null);
  const imageRect = (draft.appearance?.layouts?.[layoutViewport] || draft.appearance?.layout)?.positions?.avatar;
  const avatarSize = imageRect && profileCanvasWidth > 0
    ? Math.round(fitProfileAvatar(imageRect, profileCanvasWidth).height) : draft.appearance?.avatarSize ?? 112;
  const seoLocked = seoAccess === "none";
  const preset = PROFILE_PRESETS.find((item) => item.id === (draft.appearance?.profilePreset || "creator")) || PROFILE_PRESETS[0];
  const localPreset = (item: typeof PROFILE_PRESETS[number]) => item.id === "creator" ? {
    ...item, label: tr("Creator / name", "Creator / nome"), description: tr("Personal work, content and contact points.", "Lavori personali, contenuti e contatti."),
    primaryLabel: tr("Role or focus", "Ruolo o attività"), primaryPlaceholder: tr("Designer, creator, photographer...", "Designer, creator, fotografo..."), secondaryLabel: tr("Location", "Località"), secondaryPlaceholder: tr("City, Country", "Città, Paese"),
  } : item.id === "company" ? {
    ...item, label: tr("Company", "Azienda"), description: tr("A clear business identity and location.", "Un'identità aziendale chiara, con sede e riferimenti."),
    primaryLabel: tr("Industry", "Settore"), primaryPlaceholder: tr("Hospitality, software, retail...", "Ospitalità, software, vendita..."), secondaryLabel: tr("Business address", "Indirizzo aziendale"), secondaryPlaceholder: tr("Street, city, country", "Via, città, paese"),
  } : {
    ...item, description: tr("Services, discipline and studio location.", "Servizi, specializzazione e sede dello studio."), primaryLabel: tr("Specialty", "Specializzazione"),
    primaryPlaceholder: tr("Architecture, design, production...", "Architettura, design, produzione..."), secondaryLabel: tr("Studio location", "Sede dello studio"), secondaryPlaceholder: tr("Street, city or By appointment", "Via, città o Solo su appuntamento"),
  };
  const activePreset = localPreset(preset);
  const connectedSocials = Object.values(draft.socialLinks || {}).filter(Boolean).length;
  const selectedSurface = draft.appearance?.surfaceEffect || "inherit";
  const resolvedSurface = selectedSurface === "inherit" ? theme.profileCardEffect : selectedSurface;
  const surfaceOpacity = resolveProfileSurfaceOpacity(
    resolvedSurface,
    draft.appearance?.surfaceOpacity ?? theme.profileCardOpacity,
  );
  const surfaceTransparency = Math.round((1 - surfaceOpacity) * 100);
  const profileBlur = draft.appearance?.surfaceBlur ?? theme.blurIntensity;
  const profileRadius = draft.appearance?.cardRadius ?? theme.cardRadius;
  const profileBorderWidth = draft.appearance?.cardBorderWidth ?? 1;
  const profileShadowOpacity = draft.appearance?.cardShadowOpacity ?? theme.cardShadow.opacity;
  const isDirty = useMemo(
    () => !draftsEqual(draft, profile) || Boolean(pendingLogoFile || pendingFaviconFile || pendingCardBackgroundFile),
    [draft, pendingCardBackgroundFile, pendingFaviconFile, pendingLogoFile, profile],
  );

  useEffect(() => {
    const previous = syncedProfileRef.current;
    syncedProfileRef.current = profile;
    if (previous !== profile) setDraft(current => rebaseDraft(previous, current, profile));
  }, [profile]);

  useEffect(() => {
    onProfilePreview?.(draft);
  }, [draft, onProfilePreview]);

  useEffect(() => {
    const canvas = sectionRef.current?.closest('.visual-site-editor')?.querySelector<HTMLElement>('.profile-card__layout');
    if (!canvas) { setProfileCanvasWidth(0); return; }
    const measure = () => {
      if (canvas.getBoundingClientRect().width <= 0) return;
      const width = Number.parseFloat(getComputedStyle(canvas).width);
      if (width > 0) setProfileCanvasWidth(width);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [arranging, layoutViewport, draft.showAvatar, profile.appearance?.layout, profile.appearance?.layouts]);

  useEffect(() => {
    if (!consumeEditorCommand(profileLayoutCommand) || !profileLayoutCommand) return;
    const current = latestDraftRef.current;
    const nextDraft = {
      ...current,
      appearance: {
        ...current.appearance,
        layouts: {
          ...current.appearance?.layouts,
          [profileLayoutCommand.viewport]: profileLayoutCommand.layout,
        },
      },
    };
    setDraft(nextDraft);
    if (profileLayoutCommand.persist && profileLayoutCommand.viewport === 'desktop') {
      // The template is computed from this draft's visible content. Save that
      // exact snapshot through the normal upload/save/undo path as one unit.
      void saveTemplateRef.current!(nextDraft).then(result => {
        if (result) onTemplateSaved?.(result);
        profileLayoutCommand.onComplete?.(result !== false);
      });
    }
  }, [profileLayoutCommand, onTemplateSaved]);

  useEffect(() => {
    if (!consumeEditorCommand(cardLayoutCommand) || !cardLayoutCommand) return;
    setDraft((current) => ({
      ...current,
      appearance: {
        ...current.appearance,
        cardLayouts: {
          ...current.appearance?.cardLayouts,
          [cardLayoutCommand.viewport]: cardLayoutCommand.layout,
        },
      },
    }));
  }, [cardLayoutCommand]);

  useEffect(() => () => {
    if (pendingLogoPreviewUrl) URL.revokeObjectURL(pendingLogoPreviewUrl);
    if (pendingFaviconPreviewUrl) URL.revokeObjectURL(pendingFaviconPreviewUrl);
    if (pendingCardBackgroundPreviewUrl) URL.revokeObjectURL(pendingCardBackgroundPreviewUrl);
  }, [pendingCardBackgroundPreviewUrl, pendingFaviconPreviewUrl, pendingLogoPreviewUrl]);

  useEffect(() => () => {
    if (savedNoticeTimerRef.current !== null) window.clearTimeout(savedNoticeTimerRef.current);
  }, []);

  const dismissSavedNotice = () => {
    if (savedNoticeTimerRef.current !== null) window.clearTimeout(savedNoticeTimerRef.current);
    savedNoticeTimerRef.current = null;
    setSavedNotice(null);
  };

  const showSavedNotice = (previousProfile: ProfileData) => {
    if (savedNoticeTimerRef.current !== null) window.clearTimeout(savedNoticeTimerRef.current);
    setSavedNotice({ id: Date.now(), previousProfile });
    savedNoticeTimerRef.current = window.setTimeout(() => {
      savedNoticeTimerRef.current = null;
      setSavedNotice(null);
    }, PROFILE_SAVE_NOTICE_DURATION_MS);
  };

  const getImageUrl = (value?: string | null) => {
    if (!hasCustomProfileAvatar(value)) return withRuntimeAssetPath("/brand/orbitpage-mark-192.png");
    const safeUrl = resolveSafePublicMediaUrl(value);
    if (!safeUrl) return withRuntimeAssetPath("/brand/orbitpage-mark-192.png");
    if (safeUrl.startsWith("/") || (!safeUrl.includes(":") && !safeUrl.startsWith("//"))) {
      return internalAssetPath(safeUrl) || withRuntimeAssetPath("/brand/orbitpage-mark-192.png");
    }
    return safeUrl;
  };

  const getOptionalImageUrl = (value?: string | null) => {
    const safeUrl = resolveSafePublicMediaUrl(value);
    if (!safeUrl) return null;
    if (safeUrl.startsWith("/") || (!safeUrl.includes(":") && !safeUrl.startsWith("//"))) {
      return internalAssetPath(safeUrl) || null;
    }
    return safeUrl;
  };

  const updateAppearance = (updates: Partial<ProfileAppearance>) => {
    setDraft((current) => ({ ...current, appearance: { ...current.appearance, ...updates } }));
  };

  const updateAvatarSize = (size: number) => {
    // Measure the rendered sibling preview so both Size and Arrange operate on
    // the same fitted geometry, including legacy layouts and preview scaling.
    const canvas = sectionRef.current?.closest('.visual-site-editor')?.querySelector<HTMLElement>('.profile-card__layout');
    const measuredWidth = canvas && canvas.getBoundingClientRect().width > 0 ? Number.parseFloat(getComputedStyle(canvas).width) : 0;
    const canvasWidth = measuredWidth > 0 ? measuredWidth : profileCanvasWidth;
    const positions: NonNullable<ProfileLayout['positions']> = {};
    const alignments: NonNullable<ProfileLayout['alignments']> = {};
    canvas?.querySelectorAll<HTMLElement>('[data-profile-layout-item]').forEach(element => {
      const id = element.dataset.profileLayoutItem as ProfileLayoutItem;
      const values = element.dataset.profileLayoutPosition?.split(',').map(Number);
      if (!values || values.length !== 4 || !values.every(Number.isFinite)) return;
      const [x, y, width, height] = values;
      positions[id] = { x, y, width, height };
      const alignment = element.dataset.profileLayoutAlign;
      if (alignment === 'left' || alignment === 'center' || alignment === 'right') alignments[id] = alignment;
    });
    setDraft(current => ({ ...current, appearance: {
      ...current.appearance,
      avatarSize: size,
      ...(positions.avatar && canvasWidth > 0 ? { layouts: { ...current.appearance?.layouts,
        [layoutViewport]: setProfileAvatarSize(current.appearance?.layouts?.[layoutViewport] || current.appearance?.layout || {}, size, canvasWidth, { positions, alignments }),
      } } : {}),
    } }));
  };

  const updateProfileDetail = (key: "primary" | "secondary", value: string) => {
    setDraft((current) => ({
      ...current,
      appearance: {
        ...current.appearance,
        profileDetails: { ...current.appearance?.profileDetails, [key]: value },
      },
    }));
  };

  const prepareImage = async (file: File, target: "logo" | "favicon" | "card-background") => {
    setUploadError(null);
    if (target === "favicon") setPreparingFavicon(true);
    try {
      const optimized = await optimizeImageForUpload(file, target === "card-background" ? "cover" : "profile");
      const previewUrl = URL.createObjectURL(optimized);
      if (target === "logo") {
        if (pendingLogoPreviewUrl) URL.revokeObjectURL(pendingLogoPreviewUrl);
        setPendingLogoFile(optimized);
        setPendingLogoPreviewUrl(previewUrl);
        setDraft((current) => ({ ...current, avatar: previewUrl, showAvatar: true }));
      } else if (target === "favicon") {
        if (pendingFaviconPreviewUrl) URL.revokeObjectURL(pendingFaviconPreviewUrl);
        setPendingFaviconFile(optimized);
        setPendingFaviconPreviewUrl(previewUrl);
        setDraft((current) => ({ ...current, favicon: previewUrl }));
      } else {
        if (pendingCardBackgroundPreviewUrl) URL.revokeObjectURL(pendingCardBackgroundPreviewUrl);
        setPendingCardBackgroundFile(optimized);
        setPendingCardBackgroundPreviewUrl(previewUrl);
        setDraft((current) => ({
          ...current,
          appearance: { ...current.appearance, cardBackgroundImage: previewUrl },
        }));
      }
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "The selected image could not be processed.");
    } finally {
      if (target === "favicon") setPreparingFavicon(false);
    }
  };

  const handleSave = async (snapshot?: ProfileData, keepArranging = false) => {
    if (!snapshot && !isDirty) return;
    if (saveLockedRef.current) return false;
    saveLockedRef.current = true;
    const submittedDraft = snapshot || draft;
    const previousProfile = cloneProfile(profile);
    setUploadError(null);
    setIsSaving(true);
    try {
      let nextProfile = { ...submittedDraft };
      if (pendingLogoFile) {
        const uploaded = await uploadApi.uploadImage(pendingLogoFile, "profile-logo");
        const faviconFollowsLogo = !profile.favicon || profile.favicon === profile.avatar;
        nextProfile = {
          ...nextProfile,
          avatar: uploaded.filePath,
          showAvatar: true,
          ...(faviconFollowsLogo && !pendingFaviconFile ? { favicon: uploaded.filePath } : {}),
        };
      }
      if (pendingFaviconFile) {
        const uploaded = await uploadApi.uploadImage(pendingFaviconFile, "profile-favicon");
        nextProfile = { ...nextProfile, favicon: uploaded.filePath };
      }
      if (pendingCardBackgroundFile) {
        const uploaded = await uploadApi.uploadImage(pendingCardBackgroundFile, "profile-card-background");
        nextProfile = {
          ...nextProfile,
          appearance: { ...nextProfile.appearance, cardBackgroundImage: uploaded.filePath },
        };
      }
      await onProfileUpdate(nextProfile);
      setDraft(current => rebaseDraft(submittedDraft, current, nextProfile));
      setPendingLogoFile(current => current === pendingLogoFile ? null : current);
      setPendingFaviconFile(current => current === pendingFaviconFile ? null : current);
      setPendingCardBackgroundFile(current => current === pendingCardBackgroundFile ? null : current);
      setPendingLogoPreviewUrl(current => current === pendingLogoPreviewUrl ? null : current);
      setPendingFaviconPreviewUrl(current => current === pendingFaviconPreviewUrl ? null : current);
      setPendingCardBackgroundPreviewUrl(current => current === pendingCardBackgroundPreviewUrl ? null : current);
      setFaviconDialogOpen(false);
      if (!onSaveStateChange) showSavedNotice(previousProfile);
      if (!keepArranging && draftsEqual(latestDraftRef.current, submittedDraft)) onEditingComplete?.();
      return async () => { if (!await restoreSavedProfile(previousProfile)) throw new Error('The previous page version could not be restored.'); };
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "The page profile could not be saved.");
      return false;
    } finally {
      saveLockedRef.current = false;
      setIsSaving(false);
    }
  };
  saveTemplateRef.current = snapshot => handleSave(snapshot, true);

  const restoreSavedProfile = async (value: ProfileData) => {
    if (saveLockedRef.current) return false;
    saveLockedRef.current = true;
    const previousProfile = cloneProfile(value);
    setUploadError(null);
    setIsReverting(true);
    try {
      await onProfileUpdate(previousProfile);
      setDraft(previousProfile);
      setPendingLogoFile(null);
      setPendingFaviconFile(null);
      setPendingCardBackgroundFile(null);
      setPendingLogoPreviewUrl(null);
      setPendingFaviconPreviewUrl(null);
      setPendingCardBackgroundPreviewUrl(null);
      dismissSavedNotice();
      return true;
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "The previous page version could not be restored.");
      return false;
    } finally {
      saveLockedRef.current = false;
      setIsReverting(false);
    }
  };

  const handleRevertSavedProfile = () => savedNotice ? restoreSavedProfile(savedNotice.previousProfile) : undefined;

  const resetDraft = () => {
    if (saveLockedRef.current) return;
    setDraft(profile);
    setPendingLogoFile(null);
    setPendingFaviconFile(null);
    setPendingCardBackgroundFile(null);
    setPendingLogoPreviewUrl(null);
    setPendingFaviconPreviewUrl(null);
    setPendingCardBackgroundPreviewUrl(null);
    setUploadError(null);
    onEditingComplete?.();
  };

  useEditorSaveParticipant(onSaveStateChange, { dirty: isDirty, busy: isSaving || isReverting || preparingFavicon, save: handleSave, revert: resetDraft });

  const resetCardAppearance = () => {
    setPendingCardBackgroundFile(null);
    setPendingCardBackgroundPreviewUrl(null);
    setDraft((current) => ({
      ...current,
      appearance: {
        profilePreset: current.appearance?.profilePreset,
        profileDetails: current.appearance?.profileDetails,
        avatarBorderEnabled: current.appearance?.avatarBorderEnabled,
        avatarBorderColor: current.appearance?.avatarBorderColor,
        avatarShape: current.appearance?.avatarShape,
        avatarSize: current.appearance?.avatarSize,
        layout: current.appearance?.layout,
        layouts: current.appearance?.layouts,
        cardLayouts: current.appearance?.cardLayouts,
      },
    }));
  };

  const faviconValue = draft.favicon || draft.avatar;
  const cardBackgroundImage = getOptionalImageUrl(draft.appearance?.cardBackgroundImage);
  const selectedCardStyle: ProfileCardStyleMode = cardBackgroundImage
    ? "image"
    : selectedSurface === "inherit"
      ? "theme"
      : selectedSurface === "solid"
        ? "personalized"
        : selectedSurface;
  const hasCustomAvatar = hasCustomProfileAvatar(draft.avatar);

  const clearCardBackgroundImage = () => {
    if (pendingCardBackgroundPreviewUrl) URL.revokeObjectURL(pendingCardBackgroundPreviewUrl);
    setPendingCardBackgroundFile(null);
    setPendingCardBackgroundPreviewUrl(null);
  };

  const selectCardStyle = (mode: ProfileCardStyleMode) => {
    if (mode === "theme") {
      resetCardAppearance();
      return;
    }
    if (mode === "image") {
      updateAppearance({ surfaceEffect: "solid" });
      cardBackgroundInputRef.current?.click();
      return;
    }
    clearCardBackgroundImage();
    updateAppearance({
      cardBackgroundImage: undefined,
      surfaceEffect: mode === "personalized" ? "solid" : mode,
    });
  };

  return (
    <div ref={sectionRef} className="admin-profile-section space-y-5" data-onboarding="profile-card">
      <div className="admin-profile-workspace">
        <div className="admin-profile-flow">
          {pageTypeEditable && <section className="admin-profile-chapter">
            <ProfileSectionHeading title={tr("Page type", "Tipo di pagina")} />
            <div className="admin-profile-role-grid grid gap-3 sm:grid-cols-3" aria-label={tr("Profile type", "Tipo di profilo")}>
            {PROFILE_PRESETS.map((item) => {
              const active = item.id === preset.id;
              const localized = localPreset(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateAppearance({ profilePreset: item.id })}
                  className={`admin-profile-role-option relative flex min-h-0 items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${active ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300"}`}
                >

                  <strong className="min-w-0 pr-5 text-sm text-slate-950">{localized.label}</strong>

                </button>
              );
            })}
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500" aria-live="polite">{activePreset.description}</p>
          </section>}

          <section className="admin-profile-chapter admin-profile-identity">
            <ProfileSectionHeading title={tr("Identity", "Identità")} />
            <div className="admin-profile-identity-fields grid gap-5">
              <div className="admin-profile-avatar-editor admin-profile-identity-card">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-xs font-semibold">{visualMode ? tr("Image", "Immagine") : tr("Profile image", "Immagine profilo")}</h4>
                  <Switch checked={draft.showAvatar ?? hasCustomAvatar} onCheckedChange={(showAvatar) => setDraft((current) => ({ ...current, showAvatar }))} aria-label={tr("Show profile image", "Mostra immagine profilo")} />
                </div>
                <div className="admin-profile-avatar-layout">
                  <div className="admin-profile-image-column">
                    <button type="button" onClick={() => logoInputRef.current?.click()} className="admin-profile-image-picker group relative flex aspect-square w-full max-w-44 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                      <img src={getImageUrl(draft.avatar)} alt={tr("Profile image preview", "Anteprima immagine profilo")} className={`h-full w-full ${hasCustomAvatar ? "object-cover" : "object-contain p-5"}`} />
                      <span className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-md bg-slate-950/85 px-2 py-1.5 text-xs font-semibold text-white transition-colors group-hover:bg-slate-950"> {tr("Replace", "Sostituisci")}</span>
                    </button>
                    <p className="admin-profile-image-help text-[11px] leading-4 text-slate-500">{tr("PNG, JPG, GIF, WebP, or AVIF.", "PNG, JPG, GIF, WebP o AVIF.")}</p>
                  </div>
                  <input ref={logoInputRef} type="file" accept={RASTER_IMAGE_ACCEPT} className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void prepareImage(file, "logo"); event.target.value = ""; }} />

                  <div className="admin-profile-avatar-controls">
                    <div className="admin-profile-avatar-shape">
                      <p className="text-xs text-slate-600">{tr("Shape", "Forma")}</p>
                      <div className="admin-profile-avatar-shape-options" role="group" aria-label={tr("Profile image shape", "Forma immagine profilo")}>
                        {(["round", "rounded", "square"] as AvatarShape[]).map((shape) => {
                          const active = (draft.appearance?.avatarShape || "round") === shape;
                          return (
                            <button
                              key={shape}
                              type="button"
                              onClick={() => updateAppearance({ avatarShape: shape })}
                              aria-pressed={active}
                              className={`admin-profile-avatar-shape-option${active ? " active" : ""}`}
                            >
                              <span className={`admin-profile-avatar-shape-preview is-${shape}`} aria-hidden="true" />
                              <span>{shape === "round" ? tr("Circle", "Cerchio") : shape === "rounded" ? tr("Soft", "Morbida") : tr("Square", "Quadrata")}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="admin-profile-slider-field max-w-full md:max-w-44">
                      <div className="flex items-center justify-between gap-3"><Label htmlFor="profile-avatar-size" className="text-xs text-slate-600">{tr("Size", "Dimensione")}</Label><span className="text-xs font-semibold tabular-nums text-slate-600">{avatarSize}px</span></div>
                      <Slider id="profile-avatar-size" className="admin-profile-compact-slider mt-3" min={56} max={192} step={4} size="small" value={[avatarSize]} valueLabelFormat={(size) => `${size}px`} onValueChange={([size]) => updateAvatarSize(size)} aria-label={tr("Profile image size", "Dimensione immagine profilo")} />
                    </div>
                    <div className="space-y-3 border-t border-slate-200 pt-4">
                      <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">{tr("Image border", "Bordo immagine")}</p><Switch aria-label={tr("Image border", "Bordo immagine")} checked={draft.appearance?.avatarBorderEnabled !== false} onCheckedChange={(avatarBorderEnabled) => updateAppearance({ avatarBorderEnabled })} /></div>
                      {draft.appearance?.avatarBorderEnabled !== false && <div className="space-y-1.5">
                        {draft.appearance?.avatarBorderColor && <div className="flex justify-end"><button type="button" onClick={() => updateAppearance({ avatarBorderColor: undefined })} className="text-[11px] font-semibold text-blue-700 hover:underline">{tr("Use theme", "Usa tema")}</button></div>}
                        <ColorPicker label={tr("Profile image border", "Bordo immagine profilo")} value={draft.appearance?.avatarBorderColor || theme.profileCard.accent} onChange={(avatarBorderColor) => updateAppearance({ avatarBorderColor })} />
                      </div>}
                    </div>
                  </div>
                </div>
              </div>

              <div className="admin-profile-identity-card admin-profile-identity-details space-y-4">
                {visualMode && <h4 className="text-xs font-semibold">{tr("Name and details", "Nome e dettagli")}</h4>}
                <div className="space-y-2">
                  <Label htmlFor="profile-name">{tr("Page name", "Nome pagina")}</Label>
                  <Input id="profile-name" value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder={activePreset.label} maxLength={200} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profile-bio">{tr("Description", "Descrizione")}</Label>
                  <Textarea id="profile-bio" value={draft.bio} onChange={(event) => setDraft((current) => ({ ...current, bio: event.target.value }))} placeholder={tr("A short, useful introduction to this page.", "Una presentazione breve e utile della pagina.")} rows={3} maxLength={2000} />
                </div>
                <div className="admin-profile-detail-grid grid gap-4 sm:grid-cols-2">
                  <div className="admin-profile-detail-field space-y-2">
                    <Label htmlFor="profile-primary-detail">{activePreset.primaryLabel}</Label>
                    <div className="admin-profile-detail-control"><BriefcaseBusiness aria-hidden="true" /><Input id="profile-primary-detail" className="admin-profile-detail-input" value={draft.appearance?.profileDetails?.primary || ""} onChange={(event) => updateProfileDetail("primary", event.target.value)} placeholder={activePreset.primaryPlaceholder} maxLength={160} /></div>
                  </div>
                  <div className="admin-profile-detail-field space-y-2">
                    <Label htmlFor="profile-secondary-detail">{activePreset.secondaryLabel}</Label>
                    <div className="admin-profile-detail-control"><MapPin aria-hidden="true" /><Input id="profile-secondary-detail" className="admin-profile-detail-input" value={draft.appearance?.profileDetails?.secondary || ""} onChange={(event) => updateProfileDetail("secondary", event.target.value)} placeholder={activePreset.secondaryPlaceholder} maxLength={240} /></div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="admin-profile-chapter">
            <ProfileSectionHeading title={tr("Online presence", "Presenza online")} />
            <div className="grid gap-x-5 gap-y-5 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <div className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-blue-700" /><h3 className="text-sm font-semibold text-slate-950">{tr("Browser title", "Titolo browser")}</h3></div>
                {seoLocked && <div className="admin-inline-plan-lock"><LockKeyhole className="h-4 w-4" /><span>{tr("Available on Starter.", "Disponibile con Starter.")}</span><a href={managePlanHref} target="_top">{tr("View plans", "Vedi i piani")}</a></div>}
                <Input aria-label={tr("Browser title", "Titolo browser")} disabled={seoLocked} value={draft.tabTitle || ""} onChange={(event) => setDraft((current) => ({ ...current, tabTitle: event.target.value }))} placeholder={draft.name ? `${draft.name} | OrbitPage` : tr("Title shown in the browser tab", "Titolo mostrato nella scheda del browser")} maxLength={200} />
              </div>
              <button type="button" onClick={() => setFaviconDialogOpen(true)} className="flex items-center gap-3 rounded-lg bg-slate-50 p-3 text-left transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-slate-200">
                  {faviconValue && /^(?:https?:|data:image\/|blob:|\/)/i.test(faviconValue) ? <img className="h-full w-full object-contain p-1" src={getImageUrl(faviconValue)} alt={tr("Favicon preview", "Anteprima favicon")} /> : null}
                </span>
                <span><strong className="block text-sm text-slate-950">Favicon</strong><small className="mt-1 block text-xs leading-5 text-slate-500">{tr("Custom browser icon.", "Icona personalizzata del browser.")}</small></span>
              </button>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="profile-meta-description">{tr("Search description", "Descrizione per i motori di ricerca")}</Label>
                <Textarea id="profile-meta-description" disabled={seoLocked} value={draft.metaDescription || ""} onChange={(event) => setDraft((current) => ({ ...current, metaDescription: event.target.value }))} placeholder={tr("A concise description for search engines and link previews.", "Una descrizione concisa per motori di ricerca e anteprime dei link.")} rows={2} maxLength={500} />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="profile-footer">{tr("Footer text", "Testo del footer")}</Label>
                <Textarea id="profile-footer" value={draft.footerText || ""} onChange={(event) => setDraft((current) => ({ ...current, footerText: event.target.value }))} placeholder={tr("(c) Your name. All rights reserved.", "(c) Il tuo nome. Tutti i diritti riservati.")} rows={2} maxLength={300} />
              </div>
            </div>
          </section>

          <section className="admin-profile-chapter">
            <ProfileSectionHeading title={tr("Social links", "Link social")} />
            <details className="group rounded-lg bg-slate-50/70">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-3">
              <strong className="text-sm text-slate-950">{connectedSocials} {tr(connectedSocials === 1 ? "connected channel" : "connected channels", connectedSocials === 1 ? "canale collegato" : "canali collegati")}</strong>
              <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">{tr("Manage", "Gestisci")}</span>
            </summary>
            <div className="grid gap-x-4 gap-y-3 border-t border-slate-200 bg-white/70 p-3 md:grid-cols-2">
              {SOCIAL_FIELDS.map((social) => {
                const Icon = social.icon;
                const value = profileSocialIdentifier(social.id, draft.socialLinks?.[social.id]);
                return (
                  <label key={social.id} className="min-w-0 p-2">
                    <span className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700"><span className="flex items-center gap-2"><Icon className="h-4 w-4" />{social.label}</span>{value && <Check className="h-3.5 w-3.5 text-emerald-600" />}</span>
                    <Input value={value} onChange={(event) => setDraft((current) => ({ ...current, socialLinks: { ...current.socialLinks, [social.id]: event.target.value } }))} placeholder={social.placeholder} inputMode={social.inputMode || "text"} />
                  </label>
                );
              })}
            </div>
            </details>
          </section>

          <details className="admin-profile-appearance-details group rounded-lg border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3">
              <strong className="text-sm text-slate-950">{tr("Card style", "Stile della card")}</strong>
              <span className="admin-profile-appearance-action text-xs font-semibold text-blue-700">
                <span className="group-open:hidden">{tr("Open", "Apri")}</span>
                <span className="hidden group-open:inline">{tr("Close", "Chiudi")}</span>
              </span>
            </summary>

            <div className="space-y-5 border-t border-slate-200 p-4">
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-5" role="group" aria-label={tr("Profile card style", "Stile card profilo")}>
                {([
                  { id: "theme", label: tr("Theme", "Tema"), icon: Palette },
                  { id: "personalized", label: tr("Personalized", "Personalizzato"), icon: Square },
                  { id: "transparent", label: tr("Transparent", "Trasparente"), icon: EyeOff },
                  { id: "image", label: tr("Image", "Immagine"), icon: ImageIcon },
                  { id: "liquid-glass", label: "Liquid glass", icon: Layers3 },
                ] as const).map((option) => {
                  const active = selectedCardStyle === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectCardStyle(option.id)}
                      className={`flex min-h-0 items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${active ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white hover:border-blue-300"}`}
                    >

                      <strong className="text-xs text-slate-950">{option.label}</strong>
                    </button>
                  );
                })}
              </div>
              <input ref={cardBackgroundInputRef} type="file" accept={RASTER_IMAGE_ACCEPT} className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void prepareImage(file, "card-background"); event.target.value = ""; }} />

              {selectedCardStyle === "theme" && (
                <div className="flex items-center gap-3" aria-label={tr("Theme card color", "Colore card del tema")}>
                  <span
                    className="h-10 w-10 shrink-0 rounded-lg border border-slate-200"
                    style={{ background: `linear-gradient(${theme.profileCard.direction}, ${theme.profileCard.background}, ${theme.profileCard.backgroundSecondary})` }}
                  />
                  <span>
                    <strong className="block text-sm text-slate-950">{tr("Theme card color", "Colore card del tema")}</strong>
                    <small className="text-xs text-slate-500">{theme.profileCard.background} — {theme.profileCard.backgroundSecondary}</small>
                  </span>
                </div>
              )}

              {selectedCardStyle === "personalized" && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <ProfileColorField label={tr("Card background", "Sfondo card")} value={draft.appearance?.cardBackgroundColor || theme.profileCard.background} inherited={!draft.appearance?.cardBackgroundColor} onChange={(cardBackgroundColor) => updateAppearance({ cardBackgroundColor })} onReset={() => updateAppearance({ cardBackgroundColor: undefined })} />
                  <ProfileColorField label={tr("Main text", "Testo principale")} value={draft.appearance?.cardTextColor || theme.profileCard.foreground} inherited={!draft.appearance?.cardTextColor} onChange={(cardTextColor) => updateAppearance({ cardTextColor })} onReset={() => updateAppearance({ cardTextColor: undefined })} />
                  <ProfileColorField label={tr("Secondary text", "Testo secondario")} value={draft.appearance?.cardMutedColor || theme.profileCard.muted} inherited={!draft.appearance?.cardMutedColor} onChange={(cardMutedColor) => updateAppearance({ cardMutedColor })} onReset={() => updateAppearance({ cardMutedColor: undefined })} />
                  <ProfileColorField label={tr("Card border", "Bordo card")} value={draft.appearance?.cardBorderColor || theme.profileCard.border} inherited={!draft.appearance?.cardBorderColor} onChange={(cardBorderColor) => updateAppearance({ cardBorderColor })} onReset={() => updateAppearance({ cardBorderColor: undefined })} />
                  <ProfileColorField label={tr("Shadow", "Ombra")} value={draft.appearance?.cardShadowColor || theme.cardShadow.color} inherited={!draft.appearance?.cardShadowColor} onChange={(cardShadowColor) => updateAppearance({ cardShadowColor })} onReset={() => updateAppearance({ cardShadowColor: undefined })} />
                  <ProfileColorField label={tr("Social accent", "Accento social")} value={draft.appearance?.accentColor || theme.profileCard.accent} inherited={!draft.appearance?.accentColor} onChange={(accentColor) => updateAppearance({ accentColor })} onReset={() => updateAppearance({ accentColor: undefined })} />
                </div>
              )}

              {selectedCardStyle === "image" && <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <strong className="block text-sm text-slate-950">{tr("Card background image", "Immagine di sfondo della card")}</strong>
                    <small className="mt-0.5 block text-xs text-slate-500">{tr("Fills the whole profile card while keeping its text, border and theme style.", "Riempie tutta la card profilo mantenendo testo, bordo e stile del tema.")}</small>
                  </div>
                  {cardBackgroundImage && (
                    <Button type="button" variant="outline" size="sm" onClick={() => {
                      clearCardBackgroundImage();
                      updateAppearance({ cardBackgroundImage: undefined });
                    }}>
                      {tr("Remove image", "Rimuovi immagine")}
                    </Button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => cardBackgroundInputRef.current?.click()}
                  className="group relative mt-3 flex h-28 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-white text-slate-500 hover:border-blue-400 hover:bg-blue-50/50"
                  aria-label={tr("Choose profile card background image", "Scegli immagine di sfondo della card profilo")}
                >
                  {cardBackgroundImage
                    ? <img src={cardBackgroundImage} alt="" className="h-full w-full object-cover" />
                    : null}
                  <span className="absolute inset-x-2 bottom-2 mx-auto flex w-fit items-center gap-1.5 rounded-md bg-slate-950/85 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors group-hover:bg-slate-950">
                     {cardBackgroundImage ? tr("Replace", "Sostituisci") : tr("Choose image", "Scegli immagine")}
                  </span>
                </button>
              </div>}

              {selectedCardStyle !== "theme" && <>
                <div className="flex items-center gap-3">
                  <Switch checked={draft.appearance?.cardBorderEnabled !== false} onCheckedChange={(cardBorderEnabled) => updateAppearance({ cardBorderEnabled })} aria-label={tr("Show profile card border", "Mostra bordo della card profilo")} />
                  <span className="text-sm font-semibold text-slate-800">{tr("Card border", "Bordo card")}</span>
                </div>

                <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                {selectedCardStyle !== "transparent" && selectedCardStyle !== "image" && <div className="admin-profile-slider-field space-y-2 md:max-w-44">
                  <div className="flex items-center justify-between gap-3"><Label htmlFor="profile-card-transparency" className="text-xs">{tr("Transparency", "Trasparenza")}</Label><span className="text-xs font-semibold tabular-nums text-slate-600">{surfaceTransparency}%</span></div>
                  <Slider id="profile-card-transparency" className="admin-profile-compact-slider" min={0} max={1} step={0.01} size="small" value={[1 - surfaceOpacity]} valueLabelFormat={(transparency) => `${Math.round(transparency * 100)}%`} onValueChange={([transparency]) => updateAppearance({ surfaceOpacity: 1 - transparency, ...(transparency === 1 ? { surfaceEffect: "transparent" as const } : {}) })} aria-label={tr("Profile card transparency", "Trasparenza card profilo")} />
                </div>}
                <div className="admin-profile-slider-field space-y-2 md:max-w-44">
                  <div className="flex items-center justify-between gap-3"><Label htmlFor="profile-card-radius" className="text-xs">{tr("Corners", "Angoli")}</Label><span className="text-xs font-semibold tabular-nums text-slate-600">{profileRadius}px</span></div>
                  <Slider id="profile-card-radius" className="admin-profile-compact-slider" min={0} max={40} step={1} size="small" value={[profileRadius]} valueLabelFormat={(cardRadius) => `${cardRadius}px`} onValueChange={([cardRadius]) => updateAppearance({ cardRadius })} aria-label={tr("Profile card corner radius", "Arrotondamento card profilo")} />
                </div>
                <div className={`admin-profile-slider-field space-y-2 md:max-w-44 ${draft.appearance?.cardBorderEnabled === false ? "opacity-50" : ""}`}>
                  <div className="flex items-center justify-between gap-3"><Label htmlFor="profile-card-border-width" className="text-xs">{tr("Border width", "Spessore bordo")}</Label><span className="text-xs font-semibold tabular-nums text-slate-600">{profileBorderWidth}px</span></div>
                  <Slider id="profile-card-border-width" className="admin-profile-compact-slider" disabled={draft.appearance?.cardBorderEnabled === false} min={0} max={6} step={1} size="small" value={[profileBorderWidth]} valueLabelFormat={(cardBorderWidth) => `${cardBorderWidth}px`} onValueChange={([cardBorderWidth]) => updateAppearance({ cardBorderWidth })} aria-label={tr("Profile card border width", "Spessore bordo card profilo")} />
                </div>
                <div className="admin-profile-slider-field space-y-2 md:max-w-44">
                  <div className="flex items-center justify-between gap-3"><Label htmlFor="profile-card-shadow" className="text-xs">{tr("Shadow", "Ombra")}</Label><span className="text-xs font-semibold tabular-nums text-slate-600">{Math.round(profileShadowOpacity * 100)}%</span></div>
                  <Slider id="profile-card-shadow" className="admin-profile-compact-slider" min={0} max={0.6} step={0.01} size="small" value={[profileShadowOpacity]} valueLabelFormat={(shadowOpacity) => `${Math.round(shadowOpacity * 100)}%`} onValueChange={([cardShadowOpacity]) => updateAppearance({ cardShadowOpacity })} aria-label={tr("Profile card shadow depth", "Profondità ombra card profilo")} />
                </div>
                {selectedCardStyle === "liquid-glass" && (
                  <div className="admin-profile-slider-field space-y-2 md:max-w-44">
                    <div className="flex items-center justify-between gap-3"><Label htmlFor="profile-card-blur" className="text-xs">{tr("Glass blur", "Sfocatura vetro")}</Label><span className="text-xs font-semibold tabular-nums text-slate-600">{profileBlur}px</span></div>
                    <Slider id="profile-card-blur" className="admin-profile-compact-slider" min={0} max={40} step={1} size="small" value={[profileBlur]} valueLabelFormat={(surfaceBlur) => `${surfaceBlur}px`} onValueChange={([surfaceBlur]) => updateAppearance({ surfaceBlur })} aria-label={tr("Profile card glass blur", "Sfocatura vetro card profilo")} />
                  </div>
                )}
              </div>
              </>}
            </div>
          </details>

          <details className="admin-profile-advanced-details group rounded-lg border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3">
              <span><strong className="block text-sm text-slate-950">{tr("Advanced settings", "Impostazioni avanzate")}</strong><small className="mt-0.5 block text-xs text-slate-500">{tr("Typography and technical options.", "Tipografia e opzioni tecniche.")}</small></span>
              <span className="text-xs font-semibold text-blue-700 group-open:hidden">{tr("Open", "Apri")}</span>
              <span className="hidden text-xs font-semibold text-blue-700 group-open:inline">{tr("Close", "Chiudi")}</span>
            </summary>
            <div className="space-y-5 border-t border-slate-200 p-4">
              <div className="space-y-3">
                <p className="mb-3 text-sm font-semibold text-slate-950">{tr("Typography", "Tipografia")}</p>
                <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="profile-name-size" className="text-xs">{tr("Name size", "Dimensione nome")}</Label><Input id="profile-name-size" type="number" min={12} max={96} value={parseInt(draft.nameFontSize || "32", 10)} onChange={(event) => setDraft((current) => ({ ...current, nameFontSize: `${event.target.value}px` }))} /></div>
                <div><Label htmlFor="profile-description-size" className="text-xs">{tr("Description size", "Dimensione descrizione")}</Label><Input id="profile-description-size" type="number" min={10} max={48} value={parseInt(draft.bioFontSize || "14", 10)} onChange={(event) => setDraft((current) => ({ ...current, bioFontSize: `${event.target.value}px` }))} /></div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-5">
                <div>
                  <p className="text-sm font-semibold text-slate-950">{tr("Machine-readable access", "Accesso leggibile dalle macchine")}</p>
                  <p className="text-xs leading-5 text-slate-500">
                    {tr("Publish Markdown on content negotiation and expose llms.txt for AI agents.", "Pubblica il Markdown tramite content negotiation ed espone llms.txt agli agenti AI.")}
                  </p>
                </div>
                <Switch
                  aria-label={tr("Machine-readable access", "Accesso leggibile dalle macchine")}
                  checked={draft.machineReadableEnabled === true}
                  onCheckedChange={(machineReadableEnabled) => setDraft((current) => ({ ...current, machineReadableEnabled }))}
                />
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-5">
                <div>
                  <p className="text-sm font-semibold text-slate-950">{tr("Powered by", "Realizzato con")} OrbitPage</p>
                  <p className="text-xs leading-5 text-slate-500">
                    {orbitPageBadgeEditable
                      ? tr("Public page", "Pagina pubblica")
                      : tr("Available on Pro.", "Disponibile con Pro.")}
                  </p>
                </div>
                <Switch
                  aria-label={`${tr("Powered by", "Realizzato con")} OrbitPage`}
                  checked={orbitPageBadgeEditable ? draft.showOrbitPageBadge !== false : true}
                  disabled={!orbitPageBadgeEditable}
                  onCheckedChange={(showOrbitPageBadge) => setDraft((current) => ({ ...current, showOrbitPageBadge }))}
                />
              </div>
            </div>
          </details>

          {uploadError && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{uploadError}</p>}

        </div>
      </div>

      {typeof document !== "undefined" && !onSaveStateChange && (isDirty || isSaving || savedNotice) ? createPortal(
        <div className="admin-profile-save-layer">
          {(isDirty || isSaving) && (
            <div className="admin-profile-save-float" data-onboarding="profile-actions">
              <Button type="button" variant="outline" size="sm" onClick={resetDraft} disabled={isSaving}>
                 {tr("Revert", "Ripristina")}
              </Button>
              <Button type="button" size="sm" onClick={() => void handleSave()} disabled={isSaving}>
                {isSaving ? <OrbitLoader size={16} state="composing" /> : null}
                {isSaving ? tr("Saving", "Salvataggio") : tr("Save", "Salva")}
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
                <Button type="button" variant="outline" size="sm" onClick={handleRevertSavedProfile} disabled={isReverting}>
                  {isReverting && <OrbitLoader size={14} state="composing" />}
                  {isReverting ? tr("Reverting", "Ripristino") : tr("Revert", "Ripristina")}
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

      <Dialog open={faviconDialogOpen} onOpenChange={setFaviconDialogOpen}>
        <DialogContent dirty={preparingFavicon || Boolean(pendingFaviconFile) || draft.favicon !== profile.favicon || isSaving}>
          <DialogHeader>
            <DialogTitle>{tr("Browser favicon", "Favicon del browser")}</DialogTitle>
            <DialogDescription>{tr("Upload a square image for browser tabs and saved shortcuts. It can be different from the public profile image.", "Carica un'immagine quadrata per le schede del browser e i collegamenti salvati. Può essere diversa dall'immagine profilo pubblica.")}</DialogDescription>
          </DialogHeader>
          <button type="button" onClick={() => faviconInputRef.current?.click()} className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-blue-400 hover:bg-blue-50/50">
            {faviconValue ? <img src={getImageUrl(faviconValue)} alt={tr("Selected favicon", "Favicon selezionata")} className="h-16 w-16 rounded-lg border border-slate-200 bg-white object-contain p-1" /> : null}
            <span><strong className="block text-sm text-slate-950">{tr("Choose favicon image", "Scegli immagine favicon")}</strong><small className="mt-1 block text-xs text-slate-500">{tr("PNG, JPG, GIF, WebP, or AVIF.", "PNG, JPG, GIF, WebP o AVIF.")}</small></span>
          </button>
          <input ref={faviconInputRef} type="file" accept={RASTER_IMAGE_ACCEPT} className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void prepareImage(file, "favicon"); event.target.value = ""; }} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFaviconDialogOpen(false)}>{tr("Close", "Chiudi")}</Button>
            <Button type="button" onClick={() => void handleSave()} disabled={!isDirty || isSaving}>{isSaving && <OrbitLoader size={16} state="composing" />}{isSaving ? tr("Saving", "Salvataggio") : tr("Save favicon", "Salva favicon")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
};
