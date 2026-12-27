# OrbitPage documentation

Guides for the open-source, self-hosted application. Start here to install OrbitPage, edit your page, or work on the code. Managed-service documentation is at [orbitpage.com](https://orbitpage.com).

## Install and configure

See [Administration](./administration/README.md) for installation and maintenance guides.

| Task | Guide |
| --- | --- |
| Run locally from source | [Run from source](./administration/from-source.md) |
| Install with Docker, Linux, or Proxmox | [Deployment](./administration/Deployment.md) |
| Set environment variables and public URLs | [Configuration](./administration/Configuration.md) |
| Solve startup, login, proxy, or indexing problems | [Troubleshooting](./administration/Troubleshooting.md) |

## Use OrbitPage

See [Dashboard guides](./dashboard/README.md) for section instructions and previews.

| Task | Guide |
| --- | --- |
| Choose the purpose and content order of a page | [Plan your page](./page-planning.md) |
| Choose who operates the software and plan a migration | [Hosting and ownership](./hosting-and-ownership.md) |
| Create your first page or start from an existing backup | [First setup](./dashboard/README.md#sign-in-and-first-page) |
| Find dashboard sections, mobile navigation, URLs and save controls | [Dashboard](./dashboard/README.md) |
| Edit profiles, blocks, menus, pages, and themes | [Content and design](./dashboard/sections/content-and-design.md) |
| Add, arrange and schedule blocks | [Content blocks](./dashboard/sections/content-blocks.md) |
| Build and publish a venue menu | [Menu](./dashboard/sections/menu.md) |
| Preview themes, connect the optional template library and manage uploads | [Theme and media](./dashboard/sections/theme-and-media.md) |
| Share a page or print a QR code | [Publishing and QR](./dashboard/sections/publishing.md) |
| Configure search metadata and discovery files | [SEO and indexing](./SEO-and-indexing.md) |
| View analytics and configure consent | [Analytics and privacy](./dashboard/sections/analytics-and-privacy.md) |
| Understand SMTP, choose a provider and configure email | [SMTP email setup](./integrations/smtp.md) |
| Configure SMTP and send campaigns | [Newsletters](./dashboard/sections/newsletters.md) |
| Configure Shop, Stripe, delivery, signed customer access and SMTP | [Shop](./dashboard/sections/shop.md) |
| Create products, files and service packages | [Shop catalog](./dashboard/sections/shop-catalog.md) |
| Manage purchases, delivery, refunds and customer access | [Shop orders and customers](./dashboard/sections/shop-customers.md) |
| Review AI edits or create a preview from a screenshot | [AI assistant](./ai-assistant.md), [Launch Kit](./ai-assistant.md#launch-kit) |
| Move a page with its images and videos between installations | [Portable page ZIP](./dashboard/sections/backups-and-demo-mode.md#move-an-orbitpage) |
| Export, restore, use version history, or clean media | [Backups and demo mode](./dashboard/sections/backups-and-demo-mode.md) |
| Manage users, passwords, TOTP, sign-ins, API tokens and the audit log | [Account and team](./dashboard/sections/account-and-team.md) |
| Check instance status or find frequently asked questions | [INFO and FAQ](./faq.md) |

## Examples and use cases

Use these practical guides to choose a content order, build the page and check the public result.

The [blog archive](../blog/README.md) also contains published OrbitPage articles, grouped by language.

- [Personal pages](./use-cases/personal-pages.md)
- [Portfolios and job applications](./use-cases/portfolios-and-job-search.md)
- [Events and invitations](./use-cases/events-and-gatherings.md)
- [Groups and shared projects](./use-cases/communities-and-projects.md)
- [Creative work](./use-cases/creators.md)
- [Restaurants and bars](./use-cases/restaurants-and-bars.md)
- [Venues and clubs](./use-cases/venues-and-clubs.md)
- [Professionals and studios](./use-cases/professionals-and-studios.md)
- [Coaches and consultants](./use-cases/coaches-and-consultants.md)
- [Digital products and small brands](./use-cases/digital-products-and-small-brands.md)
- [Property professionals](./use-cases/real-estate-professionals.md)

## Integrations

| Task | Guide |
| --- | --- |
| Add service links, video/audio players, scheduling and forms | [External modules](./integrations/external-modules.md) |
| Configure iubenda, CookieYes, Cookiebot, OneTrust or a custom CMP | [Consent management](./integrations/consent-management.md) |
| Connect seller payments and verify test/live mode | [Stripe](./integrations/stripe.md) |

See the [Integrations index](./integrations/README.md) for SMTP, AI and automation guides.

## Maintain an installation

| Task | Guide |
| --- | --- |
| Update the application | [Deployment → Updates](./administration/Deployment.md#update-safely) |
| Back up, restore, roll back, or uninstall | [Maintenance](./administration/maintenance.md) |
| Recover the administrator account | [Administrator recovery](./administration/recovery.md) |
| Review protections and deployment settings | [Security](./administration/Security.md) |
| Check affected versions and fixes for published CVEs | [Security advisories](./administration/security-advisories.md) |
| Report a vulnerability | [Security policy](../../SECURITY.md) |

## Understand and develop

See [Development](./development/README.md) for the technical guides.

| Topic | Document |
| --- | --- |
| Product goal and required behavior | [Product requirements](./development/product-requirements.md) |
| Technical stack, files, data, and builds | [Application](./development/application.md) |
| Runtime flows and OSS/hosted separation | [Architecture](./development/architecture.md) |
| UI components, styles, accessibility, and brand assets | [Design system](./development/design-system.md) |
| Local development and tests | [Development](./development/Development.md) |
| API authentication and automation | [API](./development/api.md) |
| CI, release publication, and mirror settings | [GitHub automation](./development/github-automation.md) |
| Installer and repository checks | [Scripts](../../scripts/README.md) |
| Contribution workflow | [Contributing](../../CONTRIBUTING.md) |
| Repository instructions for agents | [AGENTS.md](../../AGENTS.md) |
