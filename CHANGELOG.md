# Changelog

## 4.22.18

- Keep the dashboard menu and AI button accessible while scrolling on phones. Show the editor, publishing, privacy, account and shop tabs without sideways scrolling on narrow screens.
- Keep analytics filters, the refresh button and Google Analytics dialog actions in reach on small screens. Wrap Team help text and show a message when shop email settings are unavailable.

## 4.22.17

- Label the optional newsletter as OrbitPage OSS and link directly to the self-hosted subscription option. The signup form sends no page content or analytics.

## 4.22.16

- Use the same dashboard navigation, styling, theme tabs and draft comparison in standalone and embedded editors.
- Serve direct refreshes for Newsletter, account history and Shop settings from the same route definitions as the editor.
- Share account navigation, accessible dialog focus and audit log pagination. Remove the unused query provider and obsolete dashboard layout.
- Align the editor on React 19 and use the same social icons for setup, previews and published pages.

## 4.22.15

- Share Profile, Style and Content setup with applications embedding the dashboard, using the same phone preview, themes and block editor.
- Offer page setup after local administrator creation, preserve open card drafts between steps and open backup selection in an accessible dialog.
- Expand the Essential theme selection and verify first-page setup through real local APIs and public rendering.

## 4.22.14 — 2026-12-23

Portable imports keep staging and quota checks rooted in the installation's uploads directory and preserve occupied import names, including broken links. The frontend now uses es-toolkit 1.54.0 for GHSA-mc5p-3gj7-h877.

## 4.22.13 — 2026-12-21

The optional self-signed HTTPS listener now uses `OSS_HTTPS_ENABLED` and `OSS_HTTPS_PORT`. Existing installations can keep using `ENABLE_HTTPS` and `SSL_PORT`.

## 4.22.12 — 2026-12-21

Theme uses compact, responsive previews for page and card presets. Administrators can connect the read-only public template library in **Theme > Templates**. The AI assistant can suggest available designs and prepare a customized draft. The library is off by default.

## 4.22.11 — 2026-12-21

Newsletter search and filters cover the entire audience. Browse all campaigns and see complete totals in Overview. Self-hosted SMTP sends have no OrbitPage volume quota, fixed five-message-per-second cap or one-year scheduling cutoff. Check your provider’s sending policy before starting a large campaign.

## 4.22.10 — 2026-12-21

Newsletter settings show a read-only OrbitPage Mail card marked “SaaS only”. Self-hosted newsletters continue to use your own SMTP server.

## 4.22.9 — 2026-12-21

Use `OSS_JWT_SECRET` for session signing and encryption. Existing installations can keep using `JWT_SECRET` or the persisted Docker secret. When renaming the variable, keep the exact same value.

## 4.22.8 — 2026-12-21

Theme shows page and card presets in expandable grids with color and typography samples. Preview a style on your own page and compare it with the saved design. Embedded editors can place complete templates in a dedicated tab and group page and card presets together.

## 4.22.7 — 2026-12-19

Newsletter campaign performance now appears in a table. Open a campaign to review the saved email and its delivery and engagement metrics. Schedule opens a date and time dialog, and short subscriber lists hide pagination.

## 4.22.6 — 2026-12-19

Backup and Restore now have separate panels alongside version history. Download selected creates a portable page ZIP with referenced images and videos by default. You can still export JSON or select individual sections and open existing backups.

## 4.22.5 — 2026-12-18

Embedded editors can offer an additional theme catalog. Choosing a design opens an independent draft and preserves the page’s text. The built-in catalog and save controls work as before.

## 4.22.4 — 2026-12-18

Move pages between hosted and self-hosted OrbitPage with a single backup. Preview the selected sections, linked files and compatibility issues before importing. Portable imports preserve existing uploads and omit administrator credentials and commerce records.

## 4.22.3 — 2026-12-17

Update Vite in the frontend and server test tools to patch GHSA-p4f5-76q4-ffq7. Update the server dependency semver to 7.8.6 for GHSA-rfgr-cjwv-66j6.

## 4.22.2 — 2026-12-08
<!-- release: 860222698dbef8c11c4857d1cd10360a9a4f481d -->
<!-- isc: ISC-3, ISC-4, ISC-11, ISC-12 -->

Match the Pages heading to Content, keep main-page blocks out of the page tree, and move the saved public URL and Open action into the header. Remove the repeated Page settings heading.

## 4.22.1 — 2026-12-08

<!-- release: 8f45abc8c9e8f00f284ce2a831a987202d1f8f93 -->

- Additional pages use the same preview size and workspace layout as Content, with a full-width Add page button.
- Pages and Edit page tabs separate the page/content hierarchy from editing while preserving unsaved changes.
- Profile arrangements update the preview until you choose Save, with a persistent blue border on selected layouts and themes.
- Content quick-add choices display their icons, and redundant editor instructions and block counts are removed.
