// Route names are shared by the dashboard and the HTTP server that serves reloads.
export const EDITOR_TAB_IDS = [
  "profile", "content", "theme", "publish", "backup", "analytics", "privacy",
  // Existing content and publishing bookmarks remain valid.
  "links", "pages", "menu", "qr", "txt", "sitemap",
] as const;
export const ADMIN_TAB_IDS = [
  ...EDITOR_TAB_IDS, "ai", "team", "newsletter", "account", "plan", "access",
] as const;
export const ADMIN_EDITOR_SLUGS = ["page", "content", "menu", "shop", "pages"] as const;
export type AdminEditorSlug = (typeof ADMIN_EDITOR_SLUGS)[number];
export type AdminTab = (typeof ADMIN_TAB_IDS)[number];
export const ADMIN_CONTENT_SECTION_IDS = ["link", "menu", "shop", "pages"] as const;
export type AdminContentSection = (typeof ADMIN_CONTENT_SECTION_IDS)[number];
export type AdminEditorSection = "profile" | AdminContentSection;

export const ADMIN_SUBSECTIONS = {
  menu: ["settings", "content", "design"],
  shop: ["settings", "legal", "payments", "design", "products", "orders", "customers"],
  theme: ["page", "card", "fine-tuning", "templates"],
  publish: ["QR", "Sitemap", "TXT"],
  newsletter: ["overview", "campaigns", "subscribers", "settings"],
  account: ["general", "security", "audit"],
} as const;
export type AdminSubsectionScope = keyof typeof ADMIN_SUBSECTIONS;

export type AdminSubsections = Record<AdminSubsectionScope, readonly string[]>;

export function adminDefaultSubsection(scope: string, canUseQr = true): string | null {
  if (!Object.prototype.hasOwnProperty.call(ADMIN_SUBSECTIONS, scope)) return null;
  if (scope === "menu") return "content";
  if (scope === "shop") return "products";
  if (scope === "publish" && !canUseQr) return "Sitemap";
  return ADMIN_SUBSECTIONS[scope as AdminSubsectionScope][0];
}

export function accountViewForSubsection(subsection: string | null, canReadAudit: boolean) {
  if (subsection === "audit" && canReadAudit) return "audit";
  return subsection === "security" ? "security" : "general";
}

export function adminSubsectionFromLocation(pathname: string, sections: AdminSubsections = ADMIN_SUBSECTIONS): string | null {
  const segments = pathname.split("/").filter(Boolean);
  const index = segments.findIndex((segment) => segment === "dashboard" || segment === "admin");
  const editor = segments[index + 1] === "editor";
  const scope = segments[index + (editor ? 2 : 1)];
  const subsection = segments[index + (editor ? 3 : 2)];
  if (index < 0 || segments.length !== index + (editor ? 4 : 3)
    || (editor ? scope !== "menu" && scope !== "shop" : scope === "menu" || scope === "shop")) return null;
  const options = Object.prototype.hasOwnProperty.call(sections, scope) ? sections[scope as AdminSubsectionScope] : [];
  return options.find((value) => value.toLowerCase() === subsection?.toLowerCase()) || null;
}

export function isAdminEditorSlug(value: unknown): value is AdminEditorSlug {
  return typeof value === "string" && ADMIN_EDITOR_SLUGS.includes(value as AdminEditorSlug);
}

export function isAdminDashboardPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  const [base, section, destination] = segments;
  if (base !== "dashboard" && base !== "admin") return false;
  if (segments.length === 1) return true;
  if (segments.length === 2) return isAdminTab(section);
  if (segments.length === 3 && section === "content") return isAdminContentSection(destination);
  if (base !== "dashboard") return false;
  if (segments.length === 3 && section === "editor") return isAdminEditorSlug(destination);
  return adminSubsectionFromLocation(pathname) !== null;
}

export function isAdminContentSection(value: unknown): value is AdminContentSection {
  return typeof value === "string" && ADMIN_CONTENT_SECTION_IDS.includes(value as AdminContentSection);
}

export function canonicalAdminTab(tab: AdminTab): AdminTab {
  if (tab === "links" || tab === "pages" || tab === "menu") return "content";
  if (tab === "qr" || tab === "txt" || tab === "sitemap") return "publish";
  if (tab === "access") return "account";
  return tab;
}

export function isAdminTab(value: unknown): value is AdminTab {
  return typeof value === "string" && ADMIN_TAB_IDS.includes(value as AdminTab);
}
