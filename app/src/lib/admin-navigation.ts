import { publicLocaleFromSlug, publicLocaleSlug } from "./public-routing";
import {
  ADMIN_SUBSECTIONS, adminSubsectionFromLocation, canonicalAdminTab, isAdminContentSection, isAdminEditorSlug, isAdminTab,
  type AdminContentSection, type AdminEditorSection, type AdminEditorSlug, type AdminSubsectionScope, type AdminSubsections, type AdminTab,
} from "../../packages/dashboard-routes";

export * from "../../packages/dashboard-routes";

export const EDITOR_SECTION_CHANGED_EVENT = "orbitpage:admin-section-changed";

export function adminSubsectionPath(scope: AdminSubsectionScope, subsection: string, locale?: string | null, sections: AdminSubsections = ADMIN_SUBSECTIONS) {
  const slug = sections[scope].find((value) => value.toLowerCase() === subsection.toLowerCase());
  if (!slug) throw new Error("Unknown dashboard subsection");
  const base = scope === "menu" || scope === "shop" ? adminEditorPath(scope, locale) : adminDashboardPath(scope, "link", locale);
  return `${base}/${slug}`;
}

function adminLocalePrefix(locale?: string | null) {
  return locale ? `/${publicLocaleSlug(locale)}` : "";
}

export function isAdminLocation(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const routeIndex = segments.findIndex((segment) => segment === "dashboard" || segment === "admin");
  return routeIndex === 0 || (routeIndex === 1 && Boolean(publicLocaleFromSlug(segments[0])));
}

export function adminEditorPath(section: AdminEditorSection, locale?: string | null) {
  return `${adminLocalePrefix(locale)}/dashboard/editor/${section === "profile" ? "page" : section === "link" ? "content" : section}`;
}

export function adminEditorSlugFromLocation(pathname: string): AdminEditorSlug | null {
  const segments = pathname.split("/").filter(Boolean);
  const dashboardIndex = segments.indexOf("dashboard");
  const section = dashboardIndex >= 0 && segments[dashboardIndex + 1] === "editor" ? segments[dashboardIndex + 2] : null;
  return isAdminEditorSlug(section) ? section : null;
}

export function adminEditorSectionFromLocation(pathname: string): AdminEditorSection | null {
  const section = adminEditorSlugFromLocation(pathname);
  if (section === "page") return "profile";
  if (section === "content") return "link";
  return section;
}

export function adminDashboardPath(tab: AdminTab = "profile", contentSection: AdminContentSection = "link", locale?: string | null) {
  const canonical = canonicalAdminTab(tab);
  const prefix = adminLocalePrefix(locale);
  return canonical === "content" ? `${prefix}/dashboard/content/${contentSection}` : `${prefix}/dashboard/${canonical}`;
}

export function adminContentSectionFromLocation(pathname: string, fallback: AdminContentSection = "link") {
  const editorSection = adminEditorSectionFromLocation(pathname);
  if (editorSection) return editorSection === "profile" ? "link" : editorSection;
  const segments = pathname.split("/").filter(Boolean);
  const routeIndex = segments.findIndex((segment) => segment === "dashboard" || segment === "admin");
  const contentSection = routeIndex >= 0 && segments[routeIndex + 1] === "content" ? segments[routeIndex + 2] : null;
  if (isAdminContentSection(contentSection)) return contentSection;
  if (contentSection === "home" || segments[routeIndex + 1] === "links") return "link";
  return fallback;
}

export function adminTabFromLocation(pathname: string, search = "") {
  if (adminEditorSectionFromLocation(pathname)) return "profile";
  const segments = pathname.split("/").filter(Boolean);
  const routeIndex = segments.findIndex((segment) => segment === "dashboard" || segment === "admin");
  const pathTab = routeIndex >= 0 ? segments[routeIndex + 1] : null;
  if (adminSubsectionFromLocation(pathname) && isAdminTab(pathTab)) return canonicalAdminTab(pathTab);
  const queryTab = new URLSearchParams(search).get("section");
  if (isAdminTab(queryTab)) return canonicalAdminTab(queryTab);

  return isAdminTab(pathTab) ? canonicalAdminTab(pathTab) : "profile";
}
