import { useEffect, useRef, useState, type ReactNode } from "react";
import { ProfileLayoutTemplates } from './ProfileLayoutTemplates';
import {
  Edit,
  Files,
  GripVertical,
  Layout,
  type MaterialIcon,
  Menu as MenuIcon,
  MousePointerClick,
  ShoppingBag,
  UserRound,
} from "@/components/ui/material-icons";
import { LivePreview, PreviewDeviceToggle, type PreviewDevice } from "./LivePreview";
import type { LinkData } from "./LinkCard";
import type { PublicEditorTarget } from "./PublicView";
import type { ThemeConfig } from "@/lib/theme";
import type { ProfileAppearance } from "@/lib/profile-appearance";
import type { ProfileLayout, ProfileLayoutViewport } from "@/lib/profile-layout";
import type { CardLayout } from "@/lib/card-layout";
import { useAppI18n } from "@/lib/i18n";

const PHONE_MEDIA_QUERY = "(max-width: 600px)";

type VisualProfile = {
  name: string;
  bio: string;
  avatar: string;
  showAvatar?: boolean;
  socialLinks?: Record<string, string | undefined>;
  nameFontSize?: string;
  bioFontSize?: string;
  appearance?: ProfileAppearance;
  footerText?: string;
  privacyPolicyUrl?: string;
  cookiePolicyUrl?: string;
};

export type VisualSiteEditorSection = "profile" | "links" | "menu" | "shop" | "pages";

type VisualSectionItem = {
  id: VisualSiteEditorSection;
  label: string;
  icon: MaterialIcon;
  status?: "active" | "inactive" | "locked";
};

interface VisualSiteEditorProps {
  profile: VisualProfile;
  links: LinkData[];
  theme: ThemeConfig;
  publicPageHref: string;
  showOrbitPageBadge: boolean;
  section: VisualSiteEditorSection;
  selectedLinkId?: string | null;
  inspectorTitle: string;
  inspectorDescription: string;
  inspector: ReactNode;
  menuStatus?: VisualSectionItem["status"];
  shopStatus?: VisualSectionItem["status"];
  pagesStatus?: VisualSectionItem["status"];
  onSelect: (section: VisualSiteEditorSection, linkId?: string) => void;
  onProfileLayoutChange?: (layout: ProfileLayout, viewport: ProfileLayoutViewport) => void;
  onProfileTemplateApply?: (layout: ProfileLayout) => Promise<boolean>;
  saveBusy?: boolean;
  onCardLayoutChange?: (layout: CardLayout | null, viewport: ProfileLayoutViewport) => void;
  onDeviceChange?: (device: PreviewDevice) => void;
  layoutEditing: boolean;
  onLayoutEditingChange: (editing: boolean) => void;
  previewHint?: string;
  renderPreview?: (device: PreviewDevice) => ReactNode;
  headerAction?: ReactNode;
}

export function VisualSiteEditor({
  profile,
  links,
  theme,
  publicPageHref,
  showOrbitPageBadge,
  section,
  selectedLinkId,
  inspectorTitle,
  inspectorDescription,
  inspector,
  menuStatus = "inactive",
  shopStatus = "inactive",
  pagesStatus = "inactive",
  onSelect,
  onProfileLayoutChange,
  onProfileTemplateApply,
  saveBusy,
  onCardLayoutChange,
  onDeviceChange,
  layoutEditing,
  onLayoutEditingChange,
  previewHint,
  renderPreview,
  headerAction,
}: VisualSiteEditorProps) {
  const { tr } = useAppI18n();
  const [device, setDevice] = useState<PreviewDevice>(() => (
    section !== "menu" && typeof window !== "undefined" && window.matchMedia("(min-width: 900px)").matches ? "desktop" : "mobile"
  ));
  const [isPhone, setIsPhone] = useState(() => (
    typeof window !== "undefined" && window.matchMedia(PHONE_MEDIA_QUERY).matches
  ));
  const [previewVisible, setPreviewVisible] = useState(true);
  const canvasRef = useRef<HTMLDivElement>(null);
  const previewEnabled = section === "menu" || section === "pages" ? Boolean(renderPreview) : section !== "shop";
  const previewCanCollapse = !layoutEditing && isPhone && previewEnabled && section !== "menu" && section !== "links";
  const Inspector = previewEnabled || section === "menu" || section === "pages" ? "aside" : "section";
  const sections: VisualSectionItem[] = [
    { id: "profile", label: tr("Page", "Pagina"), icon: UserRound, status: "active" },
    { id: "links", label: tr("Content", "Contenuti"), icon: Layout, status: "active" },
    { id: "menu", label: tr("Menu", "Menu"), icon: MenuIcon, status: menuStatus },
    { id: "shop", label: tr("Shop", "Shop"), icon: ShoppingBag, status: shopStatus },
    { id: "pages", label: tr("Pages", "Pagine"), icon: Files, status: pagesStatus },
  ];
  const editorSelection: PublicEditorTarget | null = section === "profile"
    ? { kind: "profile" }
    : section === "links" && selectedLinkId
      ? { kind: "link", id: selectedLinkId }
      : null;

  useEffect(() => {
    onDeviceChange?.(device);
  }, [device, onDeviceChange]);

  const selectFromPreview = (target: PublicEditorTarget) => {
    if (target.kind === "profile") {
      onSelect("profile");
      return;
    }
    onSelect("links", target.id);
  };

  useEffect(() => {
    if (section !== "profile") onLayoutEditingChange(false);
  }, [onLayoutEditingChange, section]);

  useEffect(() => {
    if (section === "pages" && previewEnabled) setPreviewVisible(true);
  }, [previewEnabled, section]);

  useEffect(() => {
    if (section === "menu" && previewEnabled) setDevice("mobile");
  }, [previewEnabled, section]);

  useEffect(() => {
    const phoneQuery = window.matchMedia(PHONE_MEDIA_QUERY);
    const syncPhoneViewport = () => {
      setIsPhone(phoneQuery.matches);
      if (phoneQuery.matches) onLayoutEditingChange(false);
    };
    phoneQuery.addEventListener("change", syncPhoneViewport);
    syncPhoneViewport();
    return () => phoneQuery.removeEventListener("change", syncPhoneViewport);
  }, [onLayoutEditingChange]);


  const startLayoutEditing = () => {
    if (section !== "profile") onSelect("profile");
    setPreviewVisible(true);
    onLayoutEditingChange(true);
  };
  const previewDeviceToggle = previewEnabled
    ? <PreviewDeviceToggle value={device} onChange={setDevice} />
    : null;

  return (
    <section className={`visual-site-editor${layoutEditing ? " visual-site-editor--layout-editing" : ""}${section === "menu" ? " visual-site-editor--menu" : ""}${section === "pages" ? " visual-site-editor--pages" : ""}${previewEnabled ? " visual-site-editor--preview-visible" : " visual-site-editor--inspector-only"}`} aria-label={tr("Visual site editor", "Editor visuale del sito")}>
      <nav className="visual-site-editor__sections" aria-label={tr("Site sections", "Sezioni del sito")}>
        {sections.map(({ id, icon: Icon, label, status }) => (
          <button
            aria-current={section === id ? "page" : undefined}
            className={section === id ? "is-active" : ""}
            data-status={status}
            disabled={layoutEditing && id !== "profile"}
            key={id}
            onClick={() => onSelect(id)}
            type="button"
          >
            <Icon aria-hidden="true" size={16} />
            <span>{label}</span>
          </button>
        ))}
        {!isPhone && <div className="visual-site-editor__toolbar-actions visual-site-editor__section-actions">
          {section === "shop" && <div data-orbitpage-shop-preview-device-slot />}
          {section === "menu" && <div data-orbitpage-menu-preview-device-slot />}
          {(section === "profile" || section === "links") && onCardLayoutChange && (
            <button
              className="visual-site-editor__layout-toggle"
              onClick={() => layoutEditing ? onLayoutEditingChange(false) : startLayoutEditing()}
              title={layoutEditing ? tr("Finish arranging", "Termina disposizione") : tr("Arrange page layout", "Disponi il layout della pagina")}
              type="button"
            >
              <Edit aria-hidden="true" size={17} />
              <span>{layoutEditing ? tr("Done", "Fine") : tr("Arrange", "Disponi")}</span>
            </button>
          )}
          {previewDeviceToggle}
          {headerAction}
        </div>}
      </nav>

      {isPhone && <div className="visual-site-editor__preview-controls">
        {previewCanCollapse && (
        <button
          aria-controls="visual-site-editor-preview"
          aria-expanded={previewVisible}
          className="visual-site-editor__preview-toggle"
          onClick={() => setPreviewVisible((visible) => !visible)}
          type="button"
        >

          <span>{previewVisible ? tr("Hide Preview", "Nascondi anteprima") : tr("Show Preview", "Mostra anteprima")}</span>
        </button>
      )}
        {section === "shop" && <div data-orbitpage-shop-preview-device-slot />}
        {section === "menu" && <div data-orbitpage-menu-preview-device-slot />}
        {previewDeviceToggle}
        {headerAction}
      </div>}

      {layoutEditing && (
        <div className="visual-site-editor__layout-bar">
          <span role="status">
            <GripVertical aria-hidden="true" size={17} />
            <strong>{device === "mobile" ? tr("Mobile layout", "Layout mobile") : tr("Desktop layout", "Layout desktop")}</strong>
            <span>{tr("Move and resize cards freely with the handles. Arrow keys: 1 px; Shift: 10 px. Hold Shift while dragging to align.", "Sposta e ridimensiona liberamente le card dalle maniglie. Frecce: 1 px; Maiusc: 10 px. Tieni Maiusc durante il trascinamento per allineare.")}</span>
            <span>{tr("Move profile elements freely; hold Shift while dragging to align. The bio stays below them.", "Sposta liberamente gli elementi del profilo; tieni Maiusc durante il trascinamento per allineare. La bio resta sotto.")}</span>
          </span>
        </div>
      )}

      <div className={`visual-site-editor__workspace${previewCanCollapse && !previewVisible ? " visual-site-editor__workspace--preview-hidden" : ""}`}>
        {previewEnabled && <div
          className="visual-site-editor__canvas"
          data-device={device}
          hidden={previewCanCollapse && !previewVisible}
          id="visual-site-editor-preview"
          ref={canvasRef}
        >
          <div className="visual-site-editor__canvas-note">
            <MousePointerClick aria-hidden="true" size={15} />
            <span>{previewHint || tr("Click profile or cards to edit", "Clicca profilo o card per modificare")}</span>
          </div>
          {renderPreview ? renderPreview(device) : (
            <LivePreview
              device={device}
              editorSelection={editorSelection}
              links={links}
              onEditorSelect={selectFromPreview}
              onProfileLayoutChange={onProfileLayoutChange ? (layout) => onProfileLayoutChange(layout, device) : undefined}
              onCardLayoutChange={onCardLayoutChange ? (layout) => onCardLayoutChange(layout, device) : undefined}
              profile={profile}
              profileLayoutEditing={layoutEditing && Boolean(onProfileLayoutChange)}
              cardLayoutEditing={layoutEditing}
              publicPageHref={publicPageHref}
              showOrbitPageBadge={showOrbitPageBadge}
              theme={theme}
            />
          )}
          {!isPhone && device === 'desktop' && layoutEditing && section === 'profile' && onProfileTemplateApply && <ProfileLayoutTemplates profile={profile} canvasRef={canvasRef} onApply={onProfileTemplateApply} disabled={saveBusy} />}
        </div>}

        <Inspector className="visual-site-editor__inspector" aria-label={inspectorTitle}>
          {previewEnabled && section !== "menu" && inspectorDescription && <header className="visual-site-editor__inspector-heading">
            <h2 className="visual-site-editor__title">{inspectorTitle}</h2>
            <span>{inspectorDescription}</span>
            {section === "links" && <div className="visual-site-editor__inspector-heading-actions" data-orbitpage-content-header-slot="" />}
          </header>}
          <div className="visual-site-editor__inspector-body">{inspector}</div>
        </Inspector>
      </div>
    </section>
  );
}
