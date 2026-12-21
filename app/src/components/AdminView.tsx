import { useDialogAccessibility } from "@/lib/use-dialog-accessibility";
import type { ShopView } from "./shop-client";
import { shopRequest } from "@/lib/api-client";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { SiteEditorSaveControls } from './SiteEditorSaveControls';
import { useSiteEditorSave } from './site-editor-save-state';
import { rebaseDraft, rebaseLinkDrafts } from './editor-draft-state';
import type { ProfileLayoutCommand } from './editor-command';
import { ProfileSection } from "./ProfileSection";
import { LinkManager } from "./LinkManager";
import { LinkData } from "./LinkCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OrbitLoader } from "@/components/ui/orbit-loader";
import { CurrentUser } from "@/pages/Admin";
import { Permission, hasPermission, hasAnyPermission, getLinkEditMode } from "@/lib/permissions";
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  CircleUserRound,
  Cookie,
  Database,
  Globe2,
  History,
  Languages,
  CreditCard,
  LockKeyhole,
  LogOut,
  Mail,
  Menu as MenuIcon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Share2,
  Bot,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from "@/components/ui/material-icons";
import { logout } from "@/lib/auth";
import { ThemeConfig, applyTheme } from "@/lib/theme";
import { PasswordManager } from "./PasswordManager";
import { AuditLog } from "./AuditLog";
import RecentSignIns from "./recent-sign-ins";
import { signInsApi } from "@/lib/api-client";
import { UserManager } from "./UserManager";
import { PersonalApiTokens } from "./PersonalApiTokens";
import { OrbitPageBrand } from "./OrbitPageBrand";
import { PrivacySettings } from "./PrivacySettings";
import { BackupManager } from "./BackupManager";
import { TwoFactorManager } from "./TwoFactorManager";
import { LivePreview, type PreviewDevice } from "./LivePreview";
import { publicUrlApi, utilityApi } from "@/lib/api-client";
import {
  isEmbeddedEditor,
  getEditorIntegration,
  EDITOR_CONFIG_CHANGED_EVENT,
  type EditorIntegration,
} from "@/lib/editor-integration";
import { withBasePath } from "@/lib/base-path";
import { DEMO_MODE } from "@/lib/config";
import { getPublicUrlOverride } from "@/lib/public-url-override";
import type { ProfileAppearance } from "@/lib/profile-appearance";
import type { ProfileLayout, ProfileLayoutViewport } from "@/lib/profile-layout";
import { moveMobileCard, PROFILE_CARD_LAYOUT_ID, type CardLayout, type CardLayoutSource } from "@/lib/card-layout";
import type { EditorActions, EditorAccess, EditorUsage } from "@/lib/editor-capabilities";
import { canonicalAdminTab, type AdminContentSection, type AdminEditorSection, type AdminTab, type AdminSubsectionScope } from "@/lib/admin-navigation";
import { DEFAULT_CONTENT_ROUTING, createDefaultMenu, type ContentDestination, type ContentRouting, type MenuCatalog } from "@/lib/menu";
import type { InternalDestinationOption } from "@/lib/link-blocks";
import { APP_LOCALES, APP_LOCALE_LABELS, useAppI18n, type AppLocale } from "@/lib/i18n";
const ManagedAnalyticsDashboard = lazy(() => import("./ManagedAnalyticsDashboard").then(module => ({ default: module.ManagedAnalyticsDashboard })));
const ThemeCustomizer = lazy(() => import("./ThemeCustomizer").then(module => ({ default: module.ThemeCustomizer })));
const MenuEditor = lazy(() => import("./MenuEditor").then(module => ({ default: module.MenuEditor })));
const SelfHostedShop = lazy(() => import("./SelfHostedShop"));
const NewsletterWorkspace = lazy(() => import("./NewsletterWorkspace"));
import { VersionHistory } from "./VersionHistory";
import { SubpageManager, type EditorSubpage } from "./SubpageManager";
import { PublishTools } from "./PublishTools";
import { SelfHostedAiPanel } from "./SelfHostedAiPanel";
import { SelfHostedAiAgent } from "./SelfHostedAiAgent";
import { SelfHostedAccountActions } from "./SelfHostedAccountActions";
import { SelfHostedUpdateDialog } from "./SelfHostedUpdateDialog";
import { OpenSourcePlan } from "./OpenSourcePlan";
import { VisualSiteEditor, type VisualSiteEditorSection } from "./VisualSiteEditor";

function GoogleAnalyticsIcon({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" focusable="false" height={size} viewBox="0 0 24 24" width={size}>
      <circle cx="4.75" cy="20.25" fill="#e37400" r="2.75" />
      <rect fill="#e37400" height="13.75" rx="2.75" width="5.5" x="9.25" y="9.25" />
      <rect fill="#f9ab00" height="22" rx="2.75" width="5.5" x="16.5" y="1" />
    </svg>
  );
}

interface ProfileData {
  name: string;
  bio: string;
  avatar: string;
  showAvatar?: boolean;
  socialLinks?: {
    linkedin?: string;
    github?: string;
    instagram?: string;
    facebook?: string;
    twitter?: string;
    youtube?: string;
    tiktok?: string;
    discord?: string;
    telegram?: string;
    whatsapp?: string;
    mastodon?: string;
  };
  nameFontSize?: string;
  bioFontSize?: string;
  appearance?: ProfileAppearance;
  tabTitle?: string;
  metaDescription?: string;
  footerText?: string;
  showOrbitPageBadge?: boolean;
  favicon?: string;
  googleAnalyticsId?: string;
  privacyPolicyUrl?: string;
  cookiePolicyUrl?: string;
  machineReadableEnabled?: boolean;
}

interface AdminViewProps {
  profile: ProfileData;
  links: LinkData[];
  subpages?: EditorSubpage[];
  theme: ThemeConfig;
  menu?: MenuCatalog;
  currentUser: CurrentUser | null;
  editorAccess?: EditorAccess | null;
  editorUsage?: EditorUsage | null;
  editorActions?: EditorActions | null;
  onProfileUpdate: (profile: ProfileData) => void | Promise<void>;
  onLinksUpdate: (links: LinkData[]) => void | Promise<void>;
  onSubpagesUpdate?: (pages: EditorSubpage[]) => Promise<void>;
  onThemeChange: (theme: ThemeConfig) => void | Promise<void>;
  onMenuUpdate: (menu: MenuCatalog) => Promise<void>;
  onAiApplied?: () => void;
  workspaceRefreshKey?: number;
  onLogout: () => void;
  requestedTab?: AdminTab;
  requestedContentSection?: AdminContentSection;
  requestedEditorSection?: AdminEditorSection | null;
  requestedSubsection?: string | null;
  onSubsectionChange?: (scope: AdminSubsectionScope, subsection: string) => void;
  onTabChange?: (tab: AdminTab) => void;
  onContentSectionChange?: (section: AdminContentSection) => void;
  onEditorSectionChange?: (section: AdminEditorSection) => void;
}

const pageTabs: Array<{ value: AdminTab; icon: React.ElementType; iconName: string }> = [
  { value: "profile", icon: UserRound, iconName: "person-outline" },
  { value: "ai", icon: Bot, iconName: "smart-toy-outlined" },
  { value: "theme", icon: Palette, iconName: "palette-outlined" },
  { value: "publish", icon: Share2, iconName: "share-outlined" },
  { value: "backup", icon: Database, iconName: "storage-outlined" },
  { value: "analytics", icon: BarChart3, iconName: "bar-chart-outlined" },
  { value: "privacy", icon: Cookie, iconName: "cookie-outlined" },
];

const workspaceTabs: Array<{ value: AdminTab; icon: React.ElementType; iconName: string }> = [
  { value: "newsletter", icon: Mail, iconName: "mail-outline" },
  { value: "team", icon: UsersRound, iconName: "group-outlined" },
  { value: "account", icon: CircleUserRound, iconName: "account-circle-outlined" },
  { value: "plan", icon: CreditCard, iconName: "credit-card-outlined" },
];

const tabs = [...pageTabs, ...workspaceTabs];

function contentSectionForTab(tab: AdminTab): ContentDestination | null {
  if (tab === "links") return "link";
  if (tab === "menu") return "menu";
  if (tab === "pages") return "pages";
  return null;
}

function canonicalViewTab(tab: AdminTab): AdminTab {
  return canonicalAdminTab(tab);
}

function visualSectionForContent(section: ContentDestination): VisualSiteEditorSection {
  if (section === "link") return "links";
  return section;
}

const SELF_HOSTED_SIDEBAR_STORAGE_KEY = "orbitpage.admin.sidebar-collapsed";
const DOCKER_MIGRATION_GUIDE = "https://github.com/paoloronco/OrbitPage/blob/main/docs/wiki/Docker-Hub-migration.md";

export const AdminView = ({
  profile,
  links,
  subpages = [],
  theme,
  menu = createDefaultMenu(),
  currentUser,
  editorAccess,
  editorUsage,
  editorActions,
  onProfileUpdate,
  onLinksUpdate,
  onSubpagesUpdate = async () => undefined,
  onThemeChange,
  onMenuUpdate,
  onAiApplied,
  workspaceRefreshKey,
  onLogout,
  requestedTab = "profile",
  requestedContentSection = "link",
  requestedEditorSection = null,
  requestedSubsection = null,
  onSubsectionChange,
  onTabChange,
  onContentSectionChange,
  onEditorSectionChange,
}: AdminViewProps) => {
  const { locale, setLocale, tr } = useAppI18n();
  const tabLabel = (tab: AdminTab) => ({
    profile: tr("Page", "Pagina"), content: tr("Content", "Contenuti"), links: tr("Content", "Contenuti"), pages: tr("Content", "Contenuti"), ai: tr("AI Assistant", "Assistente AI"), theme: tr("Theme", "Tema"), menu: tr("Content", "Contenuti"),
    publish: tr("Publish", "Pubblica"), qr: tr("Publish", "Pubblica"), txt: tr("Publish", "Pubblica"), sitemap: tr("Publish", "Pubblica"),
    newsletter: tr("Newsletter", "Newsletter"), team: tr("Team", "Team"), account: tr("Account", "Account"), plan: isEmbeddedEditor() ? tr("Plan", "Piano") : tr("Edition", "Edizione"), access: tr("Account", "Account"), backup: tr("Backup", "Backup"), analytics: tr("Analytics", "Statistiche"), privacy: tr("Privacy", "Privacy"),
  })[tab];
  const [appVersion, setAppVersion] = useState<string>(__APP_VERSION__);
  const [distributionImage, setDistributionImage] = useState("");
  const [gaId, setGaId] = useState<string>(profile.googleAnalyticsId || "");
  const [gaSaved, setGaSaved] = useState(false);
  const [gaSaving, setGaSaving] = useState(false);
  const [gaSetupOpen, setGaSetupOpen] = useState(false);
  const [updateDialogVersion, setUpdateDialogVersion] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("profile");
  const [editorIntegration, setEditorIntegration] = useState<EditorIntegration | null>(() => getEditorIntegration());
  const [didPickInitialTab, setDidPickInitialTab] = useState(false);
  const [previewProfile, setPreviewProfile] = useState(profile);
  const [previewLinks, setPreviewLinks] = useState(links);
  const [previewTheme, setPreviewTheme] = useState(theme);
  const savedProfileRef = useRef(profile);
  const savedLinksRef = useRef(links);
  const savedThemeRef = useRef(theme);
  const previewProfileRef = useRef(previewProfile);
  previewProfileRef.current = previewProfile;
  const siteSave = useSiteEditorSave();
  const [themeVisited, setThemeVisited] = useState(false);
  const [themeDialogOpen, setThemeDialogOpen] = useState(false);
  useEffect(() => { if (activeTab === 'theme') setThemeVisited(true); }, [activeTab]);
  const [previewSubpage, setPreviewSubpage] = useState<{ page: EditorSubpage; links: LinkData[] } | null>(null);
  const onSubpagePreviewChange = useCallback((preview: { page: EditorSubpage; links: LinkData[] } | null) => setPreviewSubpage(preview), []);
  const [visualSection, setVisualSection] = useState<VisualSiteEditorSection>(() => {
    const config = getEditorIntegration();
    if (config?.extensions?.shop?.selected) return "shop";
    if (requestedEditorSection) return requestedEditorSection === "profile" ? "profile" : visualSectionForContent(requestedEditorSection);
    const requestedContent = canonicalViewTab(config?.section || requestedTab) === "content"
      ? config?.contentSection || requestedContentSection || contentSectionForTab(requestedTab) || "link"
      : null;
    return requestedContent ? visualSectionForContent(requestedContent) : "profile";
  });
  const [visualLinkId, setVisualLinkId] = useState<string | null>(null);
  const [linksVisited, setLinksVisited] = useState(false);
  useEffect(() => { if (visualSection === 'links') setLinksVisited(true); }, [visualSection]);
  const [visualPreviewDevice, setVisualPreviewDevice] = useState<PreviewDevice>(() => (
    typeof window !== "undefined" && window.matchMedia("(min-width: 900px)").matches ? "desktop" : "mobile"
  ));
  const [visualEditRequest, setVisualEditRequest] = useState(0);
  const [visualProfileLayoutCommand, setVisualProfileLayoutCommand] = useState<ProfileLayoutCommand | null>(null);
  const [visualCardLayoutCommand, setVisualCardLayoutCommand] = useState<{ id: number; layout: CardLayout | null; viewport: ProfileLayoutViewport } | null>(null);
  const [visualLayoutEditing, setVisualLayoutEditing] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(SELF_HOSTED_SIDEBAR_STORAGE_KEY) === "true";
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavRef = useDialogAccessibility<HTMLDivElement>(mobileNavOpen, () => setMobileNavOpen(false));
  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const wide = window.matchMedia('(min-width: 768px)');
    const closeOnWide = () => { if (wide.matches) setMobileNavOpen(false); };
    wide.addEventListener('change', closeOnWide);
    return () => { document.body.style.overflow = previousOverflow; wide.removeEventListener('change', closeOnWide); };
  }, [mobileNavOpen]);
  const publicUrlOverride = getPublicUrlOverride();
  const [publicPageHref, setPublicPageHref] = useState(publicUrlOverride || withBasePath('/'));
  const [publicPageSlug, setPublicPageSlug] = useState<string | null>(null);
  const entitlements = editorAccess?.entitlements;
  const managePlanHref = editorActions?.manageUrl || "/dashboard/billing";
  const hasEditorIntegration = isEmbeddedEditor() || Boolean(
    editorAccess ||
    editorUsage ||
    editorActions
  );
  const embeddedEditor = hasEditorIntegration && isEmbeddedEditor();
  const subsection = embeddedEditor ? editorIntegration?.subsection : requestedSubsection;
  const accountView = subsection === "security" ? "security" : subsection === "audit" ? "audit" : "general";
  const selectSubsection = (scope: AdminSubsectionScope, value: string) => {
    if (embeddedEditor) editorIntegration?.onSubsectionChange?.(scope, value);
    else onSubsectionChange?.(scope, value);
  };
  const [selfHostedShopEnabled, setSelfHostedShopEnabled] = useState(false);
  const extensionShop = embeddedEditor ? editorIntegration?.extensions?.shop : undefined;
  const extensionPanelTabs = embeddedEditor ? editorIntegration?.extensions?.panels || [] : [];
  const usesDashboardShell = !hasEditorIntegration || embeddedEditor;
  const dashboardSlug = editorIntegration?.publicSlug || publicPageSlug || currentUser?.username || "admin";
  const isProspectReadOnly = currentUser?.readOnly === true;
  const orbitPageBadgeEditable = hasEditorIntegration && entitlements?.badgeRequired !== true && !isProspectReadOnly;
  const resolveOrbitPageBadgeVisibility = (preference: boolean | undefined) => (
    orbitPageBadgeEditable ? (preference ?? !editorAccess) : true
  );
  useEffect(() => {
    if (!embeddedEditor) return;
    const syncHostedConfig = () => {
      const nextConfig = getEditorIntegration();
      setEditorIntegration(nextConfig);
      if (nextConfig?.extensions?.shop?.selected) {
        setVisualSection("shop");
      } else if (nextConfig && canonicalViewTab(nextConfig.section) === "content" && nextConfig.contentSection) {
        setVisualSection(visualSectionForContent(nextConfig.contentSection));
      } else if (nextConfig?.section === "profile") {
        setVisualSection("profile");
      }
    };
    window.addEventListener(EDITOR_CONFIG_CHANGED_EVENT, syncHostedConfig);
    syncHostedConfig();
    return () => window.removeEventListener(EDITOR_CONFIG_CHANGED_EVENT, syncHostedConfig);
  }, [embeddedEditor]);

  const selectContentSection = (section: ContentDestination) => {
    onContentSectionChange?.(section);
    if (!embeddedEditor) return;
    const config = getEditorIntegration();
    if (config?.onContentSectionChange) {
      config.onContentSectionChange(section);
    } else if (section === "shop") {
      config?.onOpenShop?.();
    }
  };

  useEffect(() => {
    if (publicUrlOverride) {
      setPublicPageHref(publicUrlOverride);
      return;
    }
    if (hasEditorIntegration) return;

    let cancelled = false;
    void publicUrlApi.get(locale)
      .then((response) => {
        if (!cancelled && response.publicUrl) {
          setPublicPageHref(response.publicUrl);
          setPublicPageSlug(response.slug);
        }
      })
      .catch(() => {
        if (!cancelled) setPublicPageHref(withBasePath('/'));
      });
    return () => {
      cancelled = true;
    };
  }, [hasEditorIntegration, locale, publicUrlOverride]);

  useEffect(() => {
    const previous = savedProfileRef.current;
    savedProfileRef.current = profile;
    setPreviewProfile(current => rebaseDraft(previous, current, profile));
  }, [profile]);

  useEffect(() => {
    const previous = savedLinksRef.current;
    savedLinksRef.current = links;
    setPreviewLinks(current => rebaseLinkDrafts(previous, current, links));
  }, [links]);

  useEffect(() => {
    const previous = savedThemeRef.current;
    savedThemeRef.current = theme;
    setPreviewTheme(current => rebaseDraft(previous, current, theme));
  }, [theme]);

  useEffect(() => {
  }, [menu]);

  useEffect(() => {
    if (!visualLinkId || previewLinks.some((link) => String(link.id) === String(visualLinkId))) return;
    setVisualLinkId(null);
  }, [previewLinks, visualLinkId]);

  const userPerms = (currentUser?.permissions || []) as Permission[];
  const canManageUsers = hasPermission(userPerms, 'users:manage');
  const canReadBackup = canManageUsers || hasPermission(userPerms, 'backup:read');
  const canRestoreBackup = canManageUsers || hasPermission(userPerms, 'backup:write');
  const canPublish = hasPermission(userPerms, 'publish:write');
  useEffect(() => {
    if (embeddedEditor || !canManageUsers) return;
    let active = true;
    void shopRequest<{ shop: { enabled: boolean } }>("/api/shop").then(result => { if (active) setSelfHostedShopEnabled(result.shop.enabled); }).catch(() => undefined);
    return () => { active = false; };
  }, [embeddedEditor, canManageUsers]);
  const canEditProfile = hasPermission(userPerms, 'profile:write');
  const canEditLinks = hasAnyPermission(userPerms, 'links:write', 'links:style', 'links:images');
  const canEditTheme = hasPermission(userPerms, 'theme:write');
  const canEditMenu = hasPermission(userPerms, 'menu:write');
  const canViewAnalytics = hasPermission(userPerms, 'analytics:read');
  const canEditCompliance = hasPermission(userPerms, 'compliance:write');
  const linkEditMode = getLinkEditMode(userPerms);
  const contentRouting: ContentRouting = menu.routing || DEFAULT_CONTENT_ROUTING;
  const firstEnabledSubpage = subpages.find((page) => page.enabled) || null;
  useEffect(() => {
    if (!embeddedEditor) return;
    getEditorIntegration()?.onContentRoutingChange?.(contentRouting);
  }, [contentRouting, embeddedEditor]);

  const internalDestinations: InternalDestinationOption[] = [
    ...(contentRouting.linkEnabled ? [{
      id: "home",
      kind: "link" as const,
      path: "/",
      title: tr("Home", "Home"),
      description: tr("Main page", "Pagina principale"),
    }] : []),
    ...(menu.enabled ? [{
      id: "menu",
      kind: "menu" as const,
      path: "/menu",
      title: tr("Menu", "Menu"),
      description: menu.description || tr("Browse food and drinks", "Scopri piatti e bevande"),
    }] : []),
    ...((embeddedEditor ? extensionShop?.enabled : selfHostedShopEnabled) ? [{
      id: "shop",
      kind: "shop" as const,
      path: "/shop",
      title: tr("Shop", "Shop"),
      description: tr("Products, services and secure checkout", "Prodotti, servizi e checkout sicuro"),
    }] : []),
    ...subpages.filter((page) => page.enabled).map((page) => ({
      id: `page:${page.id}`,
      kind: "page" as const,
      path: `/${page.slug}`,
      title: page.title || page.slug,
      description: page.description || tr("Additional page", "Pagina aggiuntiva"),
    })),
  ];

  useEffect(() => {
    const loadVersion = async () => {
      try {
        const health = await utilityApi.getHealth();
        if (health.version) setAppVersion(health.version);
        if (health.distributionImage) setDistributionImage(health.distributionImage.replace(/^docker\.io\//, ""));
      } catch (error) {
        console.warn("Failed to load app version from server, using build version:", error);
      }
    };
    loadVersion();
  }, []);

  const visibleTabs = tabs.filter(tab => {
    if (isProspectReadOnly && !hasEditorIntegration) return tab.value === "plan";
    switch (tab.value) {
      case 'profile':   return canEditProfile;
      case 'content':   return canEditLinks || canEditMenu;
      case 'ai':        return extensionPanelTabs.includes('ai') || (!hasEditorIntegration && (canEditProfile || canEditLinks || canEditTheme));
      case 'theme':     return canEditTheme;
      case 'publish':   return canPublish || canEditProfile || canEditCompliance;
      case 'team':      return extensionPanelTabs.includes('team') || (!hasEditorIntegration && canManageUsers);
      case 'newsletter': return extensionPanelTabs.includes('newsletter') || (!hasEditorIntegration && canManageUsers);
      case 'account':   return extensionPanelTabs.includes('account') || !hasEditorIntegration;
      case 'plan':      return extensionPanelTabs.includes('plan') || !hasEditorIntegration;
      case 'access':    return false;
      case 'backup':    return canReadBackup;
      case 'analytics': return canViewAnalytics;
      case 'privacy':   return canEditCompliance;
      default:          return false;
    }
  });
  const visiblePageTabs = visibleTabs.filter((tab) => pageTabs.some((pageTab) => pageTab.value === tab.value));
  const visibleNavigationTabs = visibleTabs;
  const visibleWorkspaceTabs = visibleTabs.filter((tab) => workspaceTabs.some((workspaceTab) => workspaceTab.value === tab.value));
  const displayedTabLabel = (tab: AdminTab) => (
    tab === "profile"
      ? tr("Site editor", "Editor sito")
      : tabLabel(tab)
  );

  const selectTab = (tab: AdminTab) => {
    const requestedCanonicalTab = canonicalViewTab(tab);
    const canonicalTab = requestedCanonicalTab === "content" ? "profile" : requestedCanonicalTab;
    setActiveTab(canonicalTab);
    setMobileNavOpen(false);
    if (canonicalTab === "profile" && !embeddedEditor) onEditorSectionChange?.("profile");
    else onTabChange?.(canonicalTab);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      document.querySelector<HTMLElement>(".admin-dashboard-main")?.scrollTo({ top: 0, left: 0, behavior: "auto" });
    });
  };

  const selectVisualSection = (section: VisualSiteEditorSection, linkId?: string) => {
    setVisualSection(section);
    if (embeddedEditor) {
      if (section === "profile") onTabChange?.("profile");
      else selectContentSection(section === "links" ? "link" : section);
    } else {
      onEditorSectionChange?.(section === "links" ? "link" : section);
    }
    if (section === "links") {
      setVisualLinkId(linkId || null);
      if (linkId) setVisualEditRequest((request) => request + 1);
    } else {
      setVisualLinkId(null);
    }
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(SELF_HOSTED_SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  };

  // Keep activeTab in sync when permission set changes (e.g. after login)
  useEffect(() => {
    if (visibleTabs.length === 0) return;

    if (currentUser && !didPickInitialTab) {
      const rawCanonicalRequestedTab = canonicalViewTab(requestedTab);
      const canonicalRequestedTab = rawCanonicalRequestedTab === "content" ? "profile" : rawCanonicalRequestedTab;
      const preferred = visibleTabs.find(tab => tab.value === canonicalRequestedTab)
        || visibleTabs.find(tab => tab.value === "profile")
        || visibleTabs[0];
      setActiveTab(preferred.value);
      if (preferred.value !== canonicalRequestedTab) onTabChange?.(preferred.value);
      setDidPickInitialTab(true);
      return;
    }

    if (!visibleTabs.some(t => t.value === activeTab)) {
      selectTab(visibleTabs[0].value);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, didPickInitialTab, requestedTab, requestedContentSection]);

  useEffect(() => {
    const rawCanonicalRequestedTab = canonicalViewTab(requestedTab);
    const canonicalRequestedTab = rawCanonicalRequestedTab === "content" ? "profile" : rawCanonicalRequestedTab;
    if (!didPickInitialTab || !visibleTabs.some((tab) => tab.value === canonicalRequestedTab)) return;
    setActiveTab((current) => current === canonicalRequestedTab ? current : canonicalRequestedTab);
  // Permission booleans are included so a deep link is applied as soon as its tab becomes available.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedTab, requestedContentSection, didPickInitialTab, canEditProfile, canEditLinks, canEditTheme, canEditMenu, canManageUsers, canReadBackup, canPublish, canViewAnalytics, canEditCompliance]);

  useEffect(() => {
    if (hasEditorIntegration || !mobileNavOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [hasEditorIntegration, mobileNavOpen]);

  useEffect(() => {
    setGaId(profile.googleAnalyticsId || "");
  }, [profile.googleAnalyticsId]);

  const handleLogout = async () => {
    if (embeddedEditor && editorIntegration?.onSignOut) {
      editorIntegration.onSignOut();
      return;
    }
    try {
      await logout();
    } catch {
      window.alert("You have signed out locally, but the server session could not be revoked. Sign in again and retry signing out.");
    } finally {
      onLogout();
    }
  };

  useEffect(() => {
    if (!requestedEditorSection || embeddedEditor) return;
    setVisualSection(requestedEditorSection === "profile" ? "profile" : visualSectionForContent(requestedEditorSection));
  }, [requestedEditorSection, embeddedEditor]);

  const updateVisualProfileLayout = (layout: ProfileLayout, viewport: ProfileLayoutViewport) => {
    setVisualProfileLayoutCommand((current) => ({ id: (current?.id || 0) + 1, layout, viewport }));
  };

  const applyVisualProfileTemplate = (layout: ProfileLayout, template: import('@/lib/profile-layout-templates').ProfileLayoutTemplate) => {
    if (siteSave.busy) return;
    setVisualProfileLayoutCommand(current => ({ id: (current?.id || 0) + 1, layout, viewport: 'desktop', template }));
  };

  const updateVisualCardLayout = (layout: CardLayout | null, viewport: ProfileLayoutViewport) => {
    setVisualCardLayoutCommand((current) => ({ id: (current?.id || 0) + 1, layout, viewport }));
  };

  const moveVisualMobileCard = async (cardId: string, direction: -1 | 1) => {
    const visibleIds = Array.from(document.querySelectorAll<HTMLElement>(
      '.visual-site-editor__canvas[data-device="mobile"] [data-public-editor-link-id]'
    )).map((item) => item.dataset.publicEditorLinkId!).filter(Boolean);
    const cards: CardLayoutSource[] = visibleIds.flatMap((id) => {
      const link = previewLinks.find((item) => String(item.id) === id);
      return link ? [{ ...link, id }] : [];
    });
    const currentProfile = previewProfileRef.current;
    const currentLayout = currentProfile.appearance?.cardLayouts?.mobile;
    const profileRect = currentLayout?.positions?.[PROFILE_CARD_LAYOUT_ID];
    if (profileRect) cards.unshift({ id: PROFILE_CARD_LAYOUT_ID, type: "profile", prepend: true, defaultRect: profileRect });
    const nextLayout = moveMobileCard(currentLayout, cards, visibleIds, cardId, direction);
    if (!nextLayout) return;
    const nextProfile = {
      ...currentProfile,
      appearance: {
        ...currentProfile.appearance,
        cardLayouts: { ...currentProfile.appearance?.cardLayouts, mobile: nextLayout },
      },
    };
    setPreviewProfile(nextProfile);
    try {
      await onProfileUpdate(nextProfile);
    } catch (error) {
      setPreviewProfile(profile);
      throw error;
    }
  };

  const gaDirty = gaId.trim() !== (profile.googleAnalyticsId || "");

  const handleSaveIntegrations = async () => {
    if (!gaDirty || gaSaving) return;
    setGaSaving(true);
    try {
      await onProfileUpdate({ ...profile, googleAnalyticsId: gaId.trim() || undefined });
      setGaSaved(true);
      setTimeout(() => setGaSaved(false), 2500);
    } finally {
      setGaSaving(false);
    }
  };

  const googleAnalyticsDialog = (
    <Dialog open={gaSetupOpen} onOpenChange={setGaSetupOpen}>
      <DialogContent dirty={gaDirty || gaSaving} className="managed-analytics-integration-dialog" data-testid="google-analytics-settings">
        <DialogHeader className="managed-analytics-integration-dialog-header">
          <span className="admin-panel-icon" aria-hidden="true"><GoogleAnalyticsIcon size={17} /></span>
          <div>
            <DialogTitle>Google Analytics 4</DialogTitle>
            <DialogDescription>{tr("Connect Google Analytics to your public page.", "Collega Google Analytics alla tua pagina pubblica.")}</DialogDescription>
          </div>
        </DialogHeader>
        {(!editorAccess || entitlements?.analytics === "advanced-ga4") ? (
      <div className="managed-analytics-integration-body">
        <p>
          {tr("Tracking runs on the public page only. Admin activity stays out of analytics.", "Il monitoraggio viene eseguito solo sulla pagina pubblica. L'attività nell'Admin resta esclusa dalle analytics.")}
        </p>

        <div className="managed-analytics-integration-field">
          <Label htmlFor="ga-id">
            {tr("Measurement ID", "ID di misurazione")}
          </Label>
          <Input
            id="ga-id"
            value={gaId}
            onChange={(event) => setGaId(event.target.value)}
            placeholder="G-XXXXXXXXXX"
            className="admin-input font-mono text-sm"
            spellCheck={false}
          />
          <small>
            {tr("Find it in Google Analytics, Admin, Data streams, Measurement ID.", "Lo trovi in Google Analytics, Amministrazione, Stream di dati, ID misurazione.")}
          </small>
        </div>

        {gaId && !gaId.match(/^G-[A-Z0-9]+$/i) && (
          <p className="managed-analytics-integration-error">
            {tr("The ID must start with G- and use only letters and numbers.", "L'ID deve iniziare con G- e contenere solo lettere e numeri.")}
          </p>
        )}

        <div className="managed-analytics-integration-actions">
          <Button
            onClick={() => void handleSaveIntegrations()}
            className="admin-action admin-action-primary"
            size="sm"
            disabled={!canEditProfile || !gaDirty || gaSaving || (!!gaId && !gaId.match(/^G-[A-Z0-9]+$/i))}
          >
            {gaSaving && <OrbitLoader size={16} state="connecting" />}
            {gaSaving ? tr("Saving", "Salvataggio") : gaSaved ? tr("Saved", "Salvato") : tr("Save", "Salva")}
          </Button>
          {profile.googleAnalyticsId && (
            <p>
              {tr("Active", "Attivo")}: <span>{profile.googleAnalyticsId}</span>
            </p>
          )}
        </div>
      </div>
        ) : (
          <PlanLockedFeature
            title="Google Analytics 4"
            description={tr("Connect a GA4 Measurement ID with the Pro plan.", "Collega un ID di misurazione GA4 con il piano Pro.")}
            managePlanHref={managePlanHref}
          />
        )}
      </DialogContent>
    </Dialog>
  );

  const visualInspectorTitle = visualSection === "profile"
    ? tr("Profile and identity", "Profilo e identità")
    : visualSection === "links"
      ? tr("Content block", "Blocco contenuto")
      : visualSection === "menu"
        ? tr("Menu", "Menu")
        : visualSection === "shop"
          ? tr("Shop", "Shop")
          : tr("Pages", "Pagine");
  const visualInspectorDescription = visualSection === "profile"
    ? tr("Name, image, bio, social presence and page details.", "Nome, immagine, bio, presenza social e dettagli della pagina.")
    : visualSection === "links"
      ? ""
      : visualSection === "menu"
        ? tr("Manage navigation, categories and menu items.", "Gestisci navigazione, categorie ed elementi del menu.")
        : visualSection === "shop"
          ? tr("Manage the storefront shown from your OrbitPage.", "Gestisci lo shop mostrato dalla tua OrbitPage.")
          : "";

  const profileInspector = (
    <ProfileSection
      profile={profile}
      theme={previewTheme}
      onProfileUpdate={onProfileUpdate}
      onProfilePreview={setPreviewProfile}
      onSaveStateChange={siteSave.registerProfile}
      layoutViewport={visualPreviewDevice}
      arranging={visualLayoutEditing}
      profileLayoutCommand={visualProfileLayoutCommand}
      cardLayoutCommand={visualCardLayoutCommand}
      onEditingComplete={() => setVisualLayoutEditing(false)}
      seoAccess={entitlements?.seo}
      managePlanHref={managePlanHref}
      orbitPageBadgeEditable={orbitPageBadgeEditable}
      pageTypeEditable={false}
      visualMode
    />
  );
  const linksInspector = (
    <LinkManager
      links={links}
      theme={previewTheme}
      onLinksUpdate={onLinksUpdate}
      onLinksPreview={setPreviewLinks}
      onSaveStateChange={siteSave.registerLinks}
      editMode={linkEditMode}
      maxBlocks={entitlements?.maxBlocks}
      planName={editorAccess?.name}
      schedulingEnabled={entitlements?.scheduling ?? true}
      videoUploadsEnabled={entitlements?.videoUploads ?? true}
      maxVideoUploadBytes={entitlements?.maxVideoUploadBytes}
      managePlanHref={managePlanHref}
      nativeMenuEnabled={!editorAccess || entitlements?.nativeMenu === true}
      publicPageHref={publicPageHref}
      availablePages={subpages.filter((page) => page.enabled).map((page) => ({
        title: page.title || page.slug,
        url: `/${page.slug}`,
      }))}
      internalDestinations={internalDestinations}
      visualMode
      visualActive={activeTab === 'profile' && visualSection === 'links'}
      visualFocusLinkId={visualLinkId}
      visualEditRequest={visualEditRequest}
      onVisualFocusChange={setVisualLinkId}
      mobilePreviewActive={visualPreviewDevice === "mobile"}
      onMoveMobileCard={canEditProfile ? moveVisualMobileCard : undefined}
    />
  );
  const otherInspector = visualSection === "menu" ? (
    <Suspense fallback={<OrbitLoader size={24} state="composing" />}><MenuEditor
      selectedPanel={subsection === "design" ? "appearance" : "content"}
      onPanelChange={(panel) => selectSubsection("menu", panel === "appearance" ? "design" : "content")}
      menu={menu}
      enabled={!editorAccess || entitlements?.nativeMenu === true}
      maxItems={entitlements?.maxMenuItems ?? null}
      advancedTheme={!editorAccess || entitlements?.themes === "advanced"}
      showOrbitPageBadge={resolveOrbitPageBadgeVisibility(profile.showOrbitPageBadge)}
      brandingEditable={orbitPageBadgeEditable && canEditProfile}
      onSave={async (nextMenu, showBadge) => {
        await onMenuUpdate(nextMenu);
        if (orbitPageBadgeEditable && canEditProfile && showBadge !== undefined && showBadge !== resolveOrbitPageBadgeVisibility(profile.showOrbitPageBadge)) await onProfileUpdate({ ...profile, showOrbitPageBadge: showBadge });
      }}
    /></Suspense>
  ) : visualSection === "pages" ? (
    <SubpageManager
      pages={subpages}
      theme={previewTheme}
      publicPageHref={publicPageHref}
      onPagesUpdate={onSubpagesUpdate}
      onPreviewChange={onSubpagePreviewChange}
      editMode={linkEditMode}
      maxPages={entitlements?.pages}
      maxBlocks={entitlements?.maxBlocks}
      planName={editorAccess?.name}
      schedulingEnabled={entitlements?.scheduling ?? true}
      videoUploadsEnabled={entitlements?.videoUploads ?? true}
      maxVideoUploadBytes={entitlements?.maxVideoUploadBytes}
      managePlanHref={managePlanHref}
      internalDestinations={internalDestinations}
    />
  ) : visualSection === "shop" ? (
    !embeddedEditor && canManageUsers
      ? <Suspense fallback={null}><SelfHostedShop key={workspaceRefreshKey} embedded onBackToContent={() => selectVisualSection("links")} onViewPlans={() => setActiveTab("plan")} onStatusChange={setSelfHostedShopEnabled} selectedView={(subsection || "products") as ShopView | "legal"} onViewChange={view => selectSubsection("shop", view === "settings" ? "legal" : view)} /></Suspense>
      : embeddedEditor && extensionShop?.entitled
      ? <div className="hosted-shop-slot" data-orbitpage-hosted-shop-slot />
      : <PlanLockedFeature
          title={embeddedEditor
            ? tr("Shop is included with Pro", "Lo Shop è incluso nel piano Pro")
            : tr("Shop requires an administrator", "Lo Shop richiede un amministratore")}
          description={embeddedEditor
            ? tr("Upgrade to Pro to connect Stripe and sell products and services from your page.", "Passa a Pro per collegare Stripe e vendere prodotti e servizi dalla tua pagina.")
            : tr("An administrator can configure payments and manage this installation’s Shop.", "Un amministratore può configurare i pagamenti e gestire lo Shop di questa installazione.")}
          managePlanHref={managePlanHref}
        />
  ) : null;
  const visualInspector = <>
    <div hidden={visualSection !== 'profile'}>{profileInspector}</div>
    <div hidden={visualSection !== 'links'}>{(linksVisited || visualSection === 'links') && linksInspector}</div>
    {otherInspector}
  </>;

  return (
    <div
      className={`orbitpage-admin min-h-screen${usesDashboardShell ? ` admin-dashboard-shell${sidebarCollapsed ? " admin-dashboard-collapsed" : ""}` : ""} admin-visual-editor-enabled`}
      data-orbitpage-workspace-ready={embeddedEditor ? "true" : undefined}
    >
      {usesDashboardShell && (
        <aside className="admin-dashboard-sidebar">
          <div className="admin-dashboard-logo-row">
            <a className="admin-dashboard-logo" href={publicPageHref} target="_blank" rel="noopener noreferrer" data-onboarding="public-page" aria-label={`${tr("Public page", "Pagina pubblica")}: /${dashboardSlug}`} title={tr("Public page", "Pagina pubblica")}>
              <OrbitPageBrand className="orbitpage-dashboard-brand" showName={false} size="md" />
              <div className="admin-dashboard-logo-copy orbitpage-dashboard-brand-copy">
                <strong>OrbitPage</strong>
                <small>/{dashboardSlug}</small>
              </div>
            </a>
            <button
              aria-label={sidebarCollapsed ? tr("Expand navigation", "Espandi navigazione") : tr("Collapse navigation", "Comprimi navigazione")}
              aria-pressed={sidebarCollapsed}
              className="admin-dashboard-collapse"
              onClick={toggleSidebar}
              title={sidebarCollapsed ? tr("Expand navigation", "Espandi navigazione") : tr("Collapse navigation", "Comprimi navigazione")}
              type="button"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" aria-hidden="true" /> : <PanelLeftClose className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button
              aria-controls="admin-dashboard-primary-navigation"
              aria-expanded={mobileNavOpen}
              aria-label={mobileNavOpen ? tr("Close navigation", "Chiudi navigazione") : tr("Open navigation", "Apri navigazione")}
              className={`admin-dashboard-mobile-nav-button${mobileNavOpen ? " open" : ""}`}
              onClick={() => setMobileNavOpen((current) => !current)}
              type="button"
            >
              {mobileNavOpen ? <X aria-hidden="true" className="h-[19px] w-[19px]" /> : <MenuIcon aria-hidden="true" className="h-[19px] w-[19px]" />}
              <span className="admin-dashboard-mobile-nav-copy">
                <span>{tr("Menu", "Menu")}</span>
                <strong>{displayedTabLabel(activeTab)}</strong>
              </span>
              <ChevronDown className="admin-dashboard-mobile-nav-chevron h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            aria-hidden="true"
            aria-label={tr("Close navigation", "Chiudi navigazione")}
            className={`admin-dashboard-mobile-nav-backdrop${mobileNavOpen ? " open" : ""}`}
            onClick={() => setMobileNavOpen(false)}
            tabIndex={-1}
            type="button"
          />

          <div ref={mobileNavRef} role={mobileNavOpen ? "dialog" : undefined} aria-modal={mobileNavOpen || undefined} aria-label={mobileNavOpen ? tr("Page tools", "Strumenti pagina") : undefined} tabIndex={-1} className={`admin-dashboard-nav-stack${mobileNavOpen ? " open" : ""}`} id="admin-dashboard-primary-navigation">
            <button className="admin-dashboard-nav-close" aria-label={tr("Close navigation", "Chiudi navigazione")} onClick={() => setMobileNavOpen(false)} type="button"><X aria-hidden="true" size={18} /></button>
            <nav className="admin-dashboard-nav admin-dashboard-nav-page" aria-label={tr("Page tools", "Strumenti pagina")}>
              {visiblePageTabs.map(({ value, icon: Icon, iconName }) => (
                <button
                  aria-current={activeTab === value ? "page" : undefined}
                  className={activeTab === value ? "admin-dashboard-nav-item active" : "admin-dashboard-nav-item"}
                  data-onboarding={`${value}-tab`}
                  key={value}
                  onClick={() => selectTab(value)}
                  title={displayedTabLabel(value)}
                  type="button"
                >
                  <Icon className="admin-dashboard-nav-icon h-5 w-5" data-dashboard-icon={iconName} aria-hidden="true" size={20} />
                  <span>{displayedTabLabel(value)}</span>
                </button>
              ))}
            </nav>

            {visibleWorkspaceTabs.length > 0 && (
              <nav className="admin-dashboard-nav admin-dashboard-nav-workspace" aria-label={tr("Workspace tools", "Strumenti workspace")}>
                {visibleWorkspaceTabs.map(({ value, icon: Icon, iconName }) => (
                  <button
                    aria-current={activeTab === value ? "page" : undefined}
                    className={activeTab === value ? "admin-dashboard-nav-item active" : "admin-dashboard-nav-item"}
                    data-onboarding={`${value}-tab`}
                    key={value}
                    onClick={() => selectTab(value)}
                    title={displayedTabLabel(value)}
                    type="button"
                  >
                    <Icon className="admin-dashboard-nav-icon h-5 w-5" data-dashboard-icon={iconName} aria-hidden="true" size={20} />
                    <span>{displayedTabLabel(value)}</span>
                  </button>
                ))}
              </nav>
            )}

            <div className="admin-dashboard-sidebar-footer">
              <label className="admin-dashboard-language" title={tr("Language", "Lingua")}>
                <Languages aria-hidden="true" size={15} />
                <span className="sr-only">{tr("Language", "Lingua")}</span>
                <select aria-label={tr("Language", "Lingua")} value={locale} onChange={(event) => {
                  const nextLocale = event.target.value as AppLocale;
                  setLocale(nextLocale);
                  editorIntegration?.onLocaleChange?.(nextLocale);
                }}>
                  {APP_LOCALES.map((supportedLocale) => <option key={supportedLocale} value={supportedLocale}>{APP_LOCALE_LABELS[supportedLocale]}</option>)}
                </select>
              </label>
              <button className="admin-dashboard-footer-action" onClick={handleLogout} title={tr("Sign out", "Esci")} type="button">
                <LogOut aria-hidden="true" size={16} />
                <span>{tr("Sign out", "Esci")}</span>
              </button>
              {editorIntegration?.siteUrl && <a aria-label={tr("Back to site", "Torna al sito")} className="admin-dashboard-footer-action" href={editorIntegration.siteUrl} title={tr("Back to site", "Torna al sito")}>
                <Globe2 aria-hidden="true" size={16} />
                <span>{tr("Back to site", "Torna al sito")}</span>
              </a>}
            </div>
          </div>
        </aside>
      )}

      <div className={usesDashboardShell ? "admin-dashboard-main" : "admin-app-shell"}>
        {hasEditorIntegration && !embeddedEditor ? <header className="admin-topbar">
          <div className="admin-heading min-w-0">
            <OrbitPageBrand showName={false} size="md" />
            <div className="min-w-0">
              <div className="admin-title-row">
                <h1 className="admin-title">OrbitPage <span>Admin</span></h1>
                {appVersion && <span className="admin-version" title={tr("Embedded OrbitPage OSS runtime version", "Versione del runtime OrbitPage OSS incorporato")}>OSS v{appVersion}</span>}
                {editorAccess && (isProspectReadOnly
                  ? <span className="admin-plan-badge" title={tr("Demo plan", "Piano demo")}>{editorAccess.name}</span>
                  : <a className="admin-plan-badge" href={managePlanHref} target="_top" title={tr("Manage plan", "Gestisci piano")}>{editorAccess.name}</a>
                )}
              </div>
              <p className="admin-subtitle">
                {tr("Your page workspace", "Il workspace della tua pagina")}
              </p>
            </div>
          </div>

          <div className="admin-header-actions">
            <label className="admin-action flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700" title={tr("Language", "Lingua")}>
              <Languages className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">{tr("Language", "Lingua")}</span>
              <select className="bg-transparent py-1 outline-none" aria-label={tr("Language", "Lingua")} value={locale} onChange={(event) => setLocale(event.target.value as AppLocale)}>
                {APP_LOCALES.map((supportedLocale) => <option key={supportedLocale} value={supportedLocale}>{APP_LOCALE_LABELS[supportedLocale]}</option>)}
              </select>
            </label>
            {!isProspectReadOnly && (
              <Button
                className="admin-action"
                variant="outline"
                size="sm"
                asChild
              >
                <a href="https://orbitpage.com/en-US/docs" target="_blank" rel="noopener noreferrer">{tr("Guide", "Guida")}</a>
              </Button>
            )}
          </div>
        </header> : usesDashboardShell ? <h1 className="sr-only">{displayedTabLabel(activeTab)}</h1> : null}

        {!hasEditorIntegration && distributionImage === "paueron/orbitpage" && (
          <section className="admin-docker-migration-banner" role="status">
            <AlertTriangle aria-hidden="true" size={19} />
            <div>
              <strong>{tr("Docker image moved", "Immagine Docker trasferita")}</strong>
              <span>{tr(
                "Updates for paueron/orbitpage ended on October 9, 2026. Switch to paoloronco/orbitpage to receive updates.",
                "Gli aggiornamenti di paueron/orbitpage sono terminati il 9 ottobre 2026. Passa a paoloronco/orbitpage per ricevere aggiornamenti.",
              )}</span>
            </div>
            <a href={DOCKER_MIGRATION_GUIDE} rel="noopener noreferrer" target="_blank">
              {tr("Migration guide", "Guida alla migrazione")}
            </a>
          </section>
        )}

        {isProspectReadOnly && (
          <section className="admin-readonly-banner" role="status">
            <LockKeyhole className="h-5 w-5" aria-hidden="true" />
            <div>
              <strong>{tr("Prospect demo account", "Account demo prospect")}</strong>
              <span>{tr("Read-only access. Explore the workspace and its public page; changes, uploads, restores and publishing are disabled.", "Accesso in sola lettura. Puoi esplorare il workspace e la pagina pubblica; modifiche, upload, ripristini e pubblicazione sono disabilitati.")}</span>
            </div>
          </section>
        )}

        <Tabs value={activeTab} onValueChange={(value) => selectTab(value as AdminTab)} className={hasEditorIntegration && !embeddedEditor ? "mt-5 flex-1" : "admin-dashboard-tabs flex-1"}>
          {hasEditorIntegration && !embeddedEditor && <div className="admin-nav-shell">
            <TabsList className="admin-tabs">
              {visibleNavigationTabs.map(({ value, icon: Icon }) => (
                <TabsTrigger key={value} value={value} className="admin-tab" data-onboarding={`${value}-tab`}>
                  <Icon className="h-4 w-4" />
                  <span>{displayedTabLabel(value)}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>}

          <div
            className={isProspectReadOnly && activeTab !== "analytics" ? "admin-tab-stage admin-readonly-stage" : "admin-tab-stage"}
            {...(isProspectReadOnly && activeTab !== "analytics" ? { inert: "" } : {})}
          >
          <TabsContent value="profile" forceMount hidden={activeTab !== 'profile'} className="admin-tab-content">
            <VisualSiteEditor
                profile={previewProfile}
                links={previewLinks}
                theme={previewTheme}
                publicPageHref={publicPageHref}
                showOrbitPageBadge={resolveOrbitPageBadgeVisibility(previewProfile.showOrbitPageBadge)}
                section={visualSection}
                selectedLinkId={visualLinkId}
                inspectorTitle={visualInspectorTitle}
                inspectorDescription={visualInspectorDescription}
                inspector={visualInspector}
                menuStatus={menu.enabled ? "active" : "inactive"}
                shopStatus={!embeddedEditor ? canManageUsers ? selfHostedShopEnabled ? "active" : "inactive" : "locked" : !extensionShop?.entitled ? "locked" : extensionShop.enabled ? "active" : "inactive"}
                pagesStatus={firstEnabledSubpage ? "active" : "inactive"}
                onSelect={selectVisualSection}
                onProfileLayoutChange={canEditProfile ? updateVisualProfileLayout : undefined}
                onProfileTemplateApply={canEditProfile ? applyVisualProfileTemplate : undefined}
                saveBusy={siteSave.busy}
                onCardLayoutChange={canEditProfile ? updateVisualCardLayout : undefined}
                onDeviceChange={setVisualPreviewDevice}
                layoutEditing={visualLayoutEditing}
                onLayoutEditingChange={setVisualLayoutEditing}
                previewHint={visualSection === "pages"
                  ? previewSubpage ? tr(`Preview: ${previewSubpage.page.title}`, `Anteprima: ${previewSubpage.page.title}`)
                    : tr("Main page preview", "Anteprima pagina principale")
                  : undefined}
                renderPreview={visualSection === "pages" && previewSubpage ? ((device) => (
                  <LivePreview
                    device={device}
                    profile={{ ...previewProfile, appearance: { ...previewProfile.appearance, cardLayouts: undefined }, name: previewSubpage.page.title, bio: previewSubpage.page.description }}
                    links={previewSubpage.links}
                    theme={previewTheme}
                    publicPageHref={`${publicPageHref.replace(/\/$/, "")}/${previewSubpage.page.slug}`}
                    showOrbitPageBadge={resolveOrbitPageBadgeVisibility(previewProfile.showOrbitPageBadge)}
                  />
                )) : undefined}
            />
          </TabsContent>

          {!hasEditorIntegration && (
            <TabsContent value="ai" className="admin-tab-content">
              <SelfHostedAiPanel
                canManageSettings={canManageUsers}
                historyKey={currentUser?.username}
                onApplied={onAiApplied}
              />
            </TabsContent>
          )}

          <TabsContent value="theme" forceMount hidden={activeTab !== 'theme'} className="admin-tab-content">
            {(themeVisited || activeTab === 'theme') && <Suspense fallback={<OrbitLoader size={24} state="composing" />}><ThemeCustomizer
              library={hasEditorIntegration ? undefined : { canManage: canManageUsers }}
              selectedScope={subsection === "fine-tuning" ? "fine-tuning" : subsection === "card" ? "cards" :
                subsection === "templates" || subsection === "page" ? subsection : undefined}
              onScopeChange={(scope) => selectSubsection("theme", scope === "cards" ? "card" : scope)}
              theme={theme}
              profile={previewProfile}
              links={previewLinks}
              publicPageHref={publicPageHref}
              showOrbitPageBadge={resolveOrbitPageBadgeVisibility(profile.showOrbitPageBadge)}
              onLinksChange={onLinksUpdate}
              onProfileAppearanceChange={appearance => onProfileUpdate({ ...previewProfileRef.current, appearance })}
              onThemeChange={onThemeChange}
              onThemePreview={(nextTheme) => { setPreviewTheme(nextTheme); applyTheme(nextTheme); }}
              onSaveStateChange={siteSave.registerTheme}
              onSaveAll={siteSave.save}
              saveAllBusy={siteSave.busy}
              saveAllError={siteSave.error}
              onDialogChange={setThemeDialogOpen}
              renderPreview={(previewTheme, device, previewProfile, previewLinks) => (
                <LivePreview
                  profile={previewProfile}
                  links={previewLinks}
                  theme={previewTheme}
                  publicPageHref={publicPageHref}
                  device={device}
                  showOrbitPageBadge={resolveOrbitPageBadgeVisibility(profile.showOrbitPageBadge)}
                />
              )}
              accessLevel={entitlements?.themes}
              videoUploadsEnabled={entitlements?.videoUploads ?? true}
              maxUploadBytes={entitlements?.maxUploadBytes}
              maxVideoUploadBytes={entitlements?.maxVideoUploadBytes}
              managePlanHref={managePlanHref}
              showEmbeddedPreview
            /></Suspense>}
          </TabsContent>

          <TabsContent value="publish" className="admin-tab-content">
            <PublishTools
              selectedTool={subsection === "Sitemap" ? "sitemap" : subsection === "TXT" ? "txt" : subsection === "QR" ? "qr" : undefined}
              onToolChange={(tool) => selectSubsection("publish", tool === "qr" ? "QR" : tool === "sitemap" ? "Sitemap" : "TXT")}
              menu={menu}
              subpages={subpages}
              readOnly={DEMO_MODE}
              canUseQr={canEditProfile}
              canUseDiscovery={canEditCompliance}
            />
          </TabsContent>

          {!hasEditorIntegration && canManageUsers && (
            <TabsContent value="team" className="admin-tab-content">
              <div className="team-workspace" data-onboarding="team-section">
                <UserManager currentUsername={currentUser?.username} />
                <PersonalApiTokens />
              </div>
            </TabsContent>
          )}

          {!hasEditorIntegration && canManageUsers && (
            <TabsContent value="newsletter" className="admin-tab-content">
              <Suspense fallback={<OrbitLoader size={24} state="composing" />}><NewsletterWorkspace user={{ uid: currentUser?.username || 'admin' }} selectedView={subsection === "settings" ? "smtp" : subsection === "campaigns" || subsection === "subscribers" ? subsection : "overview"} onViewChange={(view) => selectSubsection("newsletter", view === "smtp" ? "settings" : view)} /></Suspense>
            </TabsContent>
          )}

          {!hasEditorIntegration && (
            <TabsContent value="account" className="admin-tab-content">
              <div className="oss-account-layout account-layout account-workspace" data-onboarding="account-section">
                <nav aria-label={tr("Account sections", "Sezioni account")} className="account-tabs">
                  <button aria-current={accountView === "general" ? "page" : undefined} className={accountView === "general" ? "active" : ""} onClick={() => selectSubsection("account", "general")} type="button"><CircleUserRound aria-hidden="true" />{tr("General", "Generale")}</button>
                  <button aria-current={accountView === "security" ? "page" : undefined} className={accountView === "security" ? "active" : ""} onClick={() => selectSubsection("account", "security")} type="button"><ShieldCheck aria-hidden="true" />{tr("Security", "Sicurezza")}</button>
                  {canManageUsers && <button aria-current={accountView === "audit" ? "page" : undefined} className={accountView === "audit" ? "active" : ""} onClick={() => selectSubsection("account", "audit")} type="button"><History aria-hidden="true" />{tr("Audit log", "Registro attività")}</button>}
                </nav>
                {accountView === "general" ? (
                  <>
                  {canReadBackup && <Button variant="outline" type="button" onClick={() => selectTab("backup")}>
                    {tr("Import or export your page", "Importa o esporta la pagina")}
                  </Button>}
                  <SelfHostedAccountActions
                    canDeleteInstallation={canManageUsers}
                    publicPageHref={publicPageHref}
                    role={currentUser?.role || "-"}
                    username={currentUser?.username || "admin"}
                  />
                  </>
                ) : accountView === "security" ? (
                  <div className="account-security-stack">
                    <PasswordManager />
                    <div className="account-security-secondary">
                      <TwoFactorManager username={currentUser?.username} />
                      <RecentSignIns load={signInsApi.list} tr={tr} />
                    </div>
                  </div>
                ) : canManageUsers ? <AuditLog tr={tr} /> : null}
              </div>
            </TabsContent>
          )}

          {canReadBackup && (
            <TabsContent value="backup" className="admin-tab-content">
              <div className="admin-backup-workspace admin-backup-workspace--managed" data-onboarding="backup-section">
                <VersionHistory canRestore={canRestoreBackup} />
                <BackupManager hosted={hasEditorIntegration} canRestore={canRestoreBackup} />
              </div>
            </TabsContent>
          )}

          {!hasEditorIntegration && (
            <TabsContent value="plan" className="admin-tab-content">
              <OpenSourcePlan version={appVersion} canManageInstance={canManageUsers} onInstallUpdate={setUpdateDialogVersion} />
            </TabsContent>
          )}

          {embeddedEditor && extensionPanelTabs.map((tab) => (
            <TabsContent value={tab} className="admin-tab-content" key={tab}>
              <div data-orbitpage-hosted-panel-slot={tab} />
            </TabsContent>
          ))}

          <TabsContent value="analytics" className="admin-tab-content">
            <div className="admin-analytics-grid">
              <Suspense fallback={<span data-testid="managed-analytics-loader"><OrbitLoader size={24} state="composing" /></span>}><ManagedAnalyticsDashboard headerAction={(
                <Button
                  className="admin-action"
                  data-testid="google-analytics-settings-trigger"
                  onClick={() => setGaSetupOpen(true)}
                  type="button"
                  variant="outline"
                >
                  <GoogleAnalyticsIcon size={16} />
                  Google Analytics
                </Button>
              )} /></Suspense>
              {googleAnalyticsDialog}
            </div>
          </TabsContent>

          <TabsContent value="privacy" className="admin-tab-content">
            <div data-onboarding="privacy-section">
              <PrivacySettings
                pageName={profile.name}
                cmpSiteUrl={publicPageHref}
                privacyPolicyUrl={profile.privacyPolicyUrl}
                cookiePolicyUrl={profile.cookiePolicyUrl}
                readOnly={DEMO_MODE}
                onLegalPolicyUpdate={({ privacyPolicyUrl, cookiePolicyUrl }) =>
                  onProfileUpdate({ ...profile, privacyPolicyUrl, cookiePolicyUrl })
                }
              />
            </div>
          </TabsContent>

          </div>
        </Tabs>

        <footer className="admin-footer">
          {DEMO_MODE && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left text-xs leading-5 text-amber-900">
              <div className="mb-1 flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                <span>{tr("Demo Mode", "Modalità demo")}</span>
              </div>
              <p>
                {tr(
                  "This instance is automatically reset every 5 minutes. Any changes made during the demo will be lost after the reset. Any users created during the demo will be removed. Changing the admin password is disabled. Editing privacy settings and TXT files, including Privacy Policy, Cookie Policy, Consent Management, crawler files, and related compliance configuration, is disabled.",
                  "Questa istanza viene ripristinata automaticamente ogni 5 minuti. Le modifiche e gli utenti creati durante la demo verranno rimossi. Il cambio della password amministratore e la modifica di privacy, consenso e file TXT sono disabilitati."
                )}
              </p>
            </div>
          )}
          {profile.footerText && (
            <p className="whitespace-pre-line text-xs text-slate-500">
              {profile.footerText}
            </p>
          )}
          {!hasEditorIntegration && (
            <p>
              {tr("Powered by", "Realizzato con")}{" "}
              <a href="https://github.com/paoloronco/OrbitPage" target="_blank" rel="noopener noreferrer">
                OrbitPage
              </a>
              {appVersion && <span> OSS v{appVersion}</span>}
            </p>
          )}
        </footer>
      </div>
      {!hasEditorIntegration && !DEMO_MODE && <SelfHostedUpdateDialog requestedVersion={updateDialogVersion} canInstall={canManageUsers} onClose={() => setUpdateDialogVersion(null)} />}
      {!hasEditorIntegration && !isProspectReadOnly && activeTab !== "ai" && <SelfHostedAiAgent historyKey={currentUser?.username} onApplied={onAiApplied} />}
      {!isProspectReadOnly && !themeDialogOpen && (activeTab === 'theme' || (activeTab === 'profile' && (visualSection === 'profile' || visualSection === 'links'))) && <SiteEditorSaveControls state={siteSave} />}
    </div>
  );
};

function PlanLockedFeature({
  title,
  description,
  managePlanHref,
}: {
  title: string;
  description: string;
  managePlanHref: string;
}) {
  const { tr } = useAppI18n();
  return (
    <Card className="admin-plan-locked">
      <span className="admin-plan-locked-icon"><LockKeyhole className="h-5 w-5" /></span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <a href={managePlanHref} target="_top">{tr("View plans", "Vedi i piani")}</a>
    </Card>
  );
}

