# Product requirements

This document defines what the self-hosted OrbitPage application must support. Use it to assess a feature or regression; installation and editing instructions belong in the linked guides. It describes the current product, not a roadmap.

## Goal

Anyone can create and maintain a public page without writing code, regardless of their job or intended use. The owner runs the application on their own server and controls its content, data, and access.

An installation serves a main page, optional additional pages, a menu and an optional shop. It works without an OrbitPage SaaS account or cloud database.

## Required behavior

| Area | Expected result | Guide |
| --- | --- | --- |
| Setup | Browser setup checks the installation and creates the local administrator. The owner can create a page, review an import or skip page setup. | [First setup](../dashboard/README.md#sign-in-and-first-page) |
| Visual editing | Page, Content and Theme share a draft and save action. Saved changes survive reload and render on the public page. | [Content and design](../dashboard/sections/content-and-design.md) |
| Themes | Built-in presets work offline. An administrator can connect the read-only library. Designers can preview a style with existing content before saving. | [Theme and media](../dashboard/sections/theme-and-media.md) |
| Public destinations | Enabled menus and published additional pages resolve at their URLs; hidden content stays private | [Dashboard](../dashboard/README.md) |
| Sharing and discovery | QR codes, scheduled campaign links, metadata, sitemap, and text files use the configured public URL | [Publishing](../dashboard/sections/publishing.md), [SEO](../SEO-and-indexing.md) |
| Analytics and consent | Visit details and third-party tracking follow consent; reports are available in the dashboard | [Analytics and privacy](../dashboard/sections/analytics-and-privacy.md) |
| Newsletter | The owner can configure SMTP, verify it, manage confirmed subscribers, and send or schedule campaigns | [Newsletters](../dashboard/sections/newsletters.md) |
| Shop | Shared catalog/editor, private digital delivery, services, orders and customers use owner Stripe, SQLite and local SMTP without an OrbitPage fee | [Shop](../dashboard/sections/shop.md) |
| AI editing | With an optional provider key, the assistant proposes changes from prompts or a Launch Kit screenshot. Applying changes requires confirmation. | [AI assistant](../ai-assistant.md) |
| Accounts | The server enforces roles. Users can manage passwords and TOTP, review recent sign-ins and opt into the OSS newsletter by email confirmation. Administrators can filter the audit log. | [Account and team](../dashboard/sections/account-and-team.md) |
| Automation | Personal API tokens have limited access and expiry and can be revoked | [API](./api.md) |
| Page transfer | A portable ZIP moves selected page content and referenced images and videos. The import preview identifies missing files and incompatible sections. Existing uploads and destination accounts survive import. | [Move an OrbitPage](../dashboard/sections/backups-and-demo-mode.md#move-an-orbitpage) |
| Recovery | Data and secrets survive updates. Owners can restore selected sections, local page versions or a complete installation and recover administrator access. | [Backups](../dashboard/sections/backups-and-demo-mode.md), [Maintenance](../administration/maintenance.md), [Recovery](../administration/recovery.md) |

## Requirements across features

- Support keyboard controls, visible focus, phone and desktop layouts, and reduced motion. Keep workspace navigation and actions reachable on narrow screens.
- Preserve the selected dashboard section and tab on direct links, reload and browser history navigation, subject to the user's permissions.
- Use the same page schema and renderer for preview and the public page.
- Validate input and permissions on the server. Public responses must not expose drafts, account details, secrets, or editing metadata.
- Preserve existing SQLite data, supported backup formats, and documented URL aliases during upgrades.
- Translate dashboard controls without changing saved page content. Public URLs have no dashboard-language prefix.
- Keep external providers optional: normal editing works without AI, GA4, or SMTP.

The OSS edition has no paid feature tiers or plan quotas for pages and blocks. Storage and request limits still apply. Hosted billing, tenants, managed storage, moderation, Stripe Connect platform policy and custom-domain provisioning belong to the managed service. Owner commerce belongs to the self-hosted application.

For implementation details, see [Application](./application.md), [Architecture](./architecture.md), and [Design system](./design-system.md).
