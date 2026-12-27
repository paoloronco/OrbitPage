# OrbitPage - Open-source, self-hosted public page builder

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/paoloronco/OrbitPage/main/docs/brand/orbitpage-lockup-on-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/paoloronco/OrbitPage/main/app/public/brand/orbitpage-lockup.svg" />
    <img src="./app/public/brand/orbitpage-lockup.svg" alt="OrbitPage open-source self-hosted public page builder" width="420" />
  </picture>
</p>

<p align="center">
  <strong>Create your page. Host it on your server.</strong><br />
  Design visually. Publish on your domain. Keep control of your data.
</p>

<p align="center">
  <a href="https://github.com/paoloronco/OrbitPage/actions/workflows/quality-checks.yml"><img src="https://github.com/paoloronco/OrbitPage/actions/workflows/quality-checks.yml/badge.svg?branch=main" alt="OrbitPage continuous integration status" /></a>
  <a href="https://github.com/paoloronco/OrbitPage/releases"><img src="https://img.shields.io/github/v/release/paoloronco/OrbitPage?label=version&amp;color=2563EB" alt="Latest OrbitPage version" /></a>
  <a href="./LICENSE.txt"><img src="https://img.shields.io/badge/license-MIT-111827" alt="MIT License" /></a>
  <a href="https://hub.docker.com/r/paoloronco/orbitpage"><img src="https://img.shields.io/docker/pulls/paoloronco/orbitpage?logo=docker&amp;label=Docker%20pulls" alt="OrbitPage Docker Hub pulls" /></a>
  <a href="https://github.com/paoloronco/OrbitPage/pkgs/container/orbitpage"><img src="https://img.shields.io/badge/GHCR-orbitpage-181717?logo=github&logoColor=white" alt="GitHub Container Registry" /></a>
  <a href="https://orbitpage.com/newsletter?edition=oss"><img src="https://img.shields.io/badge/OSS%20newsletter-Subscribe-3167EF?logo=maildotru&amp;logoColor=white" alt="Subscribe to OrbitPage OSS release notes and self-hosting tips" /></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#dashboard-workspaces">Dashboard</a> ·
  <a href="./docs/README.md">Documentation</a> ·
  <a href="./CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/paoloronco/orbitpage-chatgpt-app">ChatGPT app</a> ·
  <a href="./CONTRIBUTING.md">Contributing</a> ·
  <a href="./SECURITY.md">Security</a>
</p>

**OrbitPage is an open-source visual page builder for anyone who wants a public page on their own server.** Create portfolios, service pages, venue menus, or event pages. Add images, video, links, contact details, maps, and calls to action. Edit the layout, colors, and typography with a live preview.

Your page adapts to phones and desktops, with SEO, QR codes, analytics and newsletters built in. The self-hosted edition is free and MIT-licensed. One application container serves the page and dashboard, with SQLite and uploads on your server. The Docker examples include a separate update agent.

Prefer managed hosting? Explore [orbitpage.com](https://orbitpage.com). This repository contains the self-hosted application.

<p align="center">
  <img src="./docs/screenshots/orbitpage-product-loop.gif" alt="OrbitPage dashboard walkthrough: page, content, menu, additional pages, themes, newsletter, publishing and the public page" width="800" />
</p>

> **Docker Hub namespace migration:** the official image is `paoloronco/orbitpage`. Updates for the former `paueron/orbitpage` feed ended on **October 9, 2026**. Existing volumes and data are unaffected; see [Deployment](./docs/wiki/administration/Deployment.md#older-docker-hub-images).

## Contents

- [Why OrbitPage](#why-orbitpage)
- [Public repositories and packages](#public-repositories-and-packages)
- [Docker](#docker)
- [Linux installer](#linux-installer)
- [Proxmox VE](#proxmox-ve)
- [Run from source](#run-from-source)
- [Updates](#updates)
- [Data and backups](#data-and-backups)
- [Dashboard workspaces](#dashboard-workspaces)
- [Configuration & Environment](#configuration--environment)
- [Documentation](#documentation)
- [Security and contributing](#security-and-contributing)

## Why OrbitPage

- **Self-hosted.** Run OrbitPage on your server or homelab without a hosted account.
- **Visual editing.** Preview desktop and mobile layouts, try built-in themes or connect the optional [template library](./docs/wiki/dashboard/sections/theme-and-media.md#choose-and-preview-a-style).
- **Flexible content.** Add images, video, links, contact details, events, maps and venue menus. Sell digital products and services through [Shop](./docs/wiki/dashboard/sections/shop.md).
- **Sharing and discovery.** Generate QR codes, set search and social metadata, and track visits with consent-aware analytics.

## Public repositories and packages

Official OrbitPage source code, integrations, and published packages:

| Project | Links | Purpose |
| --- | --- | --- |
| OrbitPage OSS | [GitHub](https://github.com/paoloronco/OrbitPage) | Self-hosted page builder, editor, and renderer. |
| OrbitPage for n8n | [GitHub](https://github.com/paoloronco/n8n-nodes-orbitpage) · [npm](https://www.npmjs.com/package/n8n-nodes-orbitpage) | Community nodes for workflows and automation. |
| OrbitPage for Cursor | [GitHub](https://github.com/paoloronco/orbitpage-cursor-plugin) | Agent plugin for page editing, publishing, and version restore. |
| OrbitPage for ChatGPT | [GitHub](https://github.com/paoloronco/orbitpage-chatgpt-app) · [Open in ChatGPT](https://chatgpt.com/plugins/plugin_asdk_app_6a72f9db2440819182e2a20ea276ce9b?q=orbitpage) | Review and approve page edits in a conversation; includes the integration source and app promo. |

The n8n, Cursor, and ChatGPT integrations connect to the [managed OrbitPage service](https://orbitpage.com).
See their READMEs for account and access requirements.

<a id="quick-start"></a>

## Docker

Docker is the recommended deployment method. The examples start `orbitpage` and `orbitpage-updater`. Only the updater mounts the Docker socket. See [Web updates](./docs/wiki/administration/Deployment.md#web-updates) for the available update methods.

Docker Run and Compose publish port 8080 on all host interfaces. Replace `device_ip` with the Docker host's LAN address. Complete [first setup](./docs/wiki/dashboard/README.md#sign-in-and-first-page) before exposing the instance publicly. You can also [require a setup token](./docs/wiki/administration/Deployment.md#optional-setup-token).

| **Registry** | **Image** |
| --- | --- |
| Docker Hub | `paoloronco/orbitpage` |
| GitHub Container Registry | `ghcr.io/paoloronco/orbitpage` |

### Docker Run (recommended)

~~~bash
docker pull paoloronco/orbitpage:latest

docker run -d \
  --name orbitpage \
  --restart unless-stopped \
  -p 8080:8080 \
  -v orbitpage-data:/app/data \
  --security-opt no-new-privileges:true \
  paoloronco/orbitpage:latest

docker run -d \
  --name orbitpage-updater \
  --restart unless-stopped \
  --read-only --tmpfs /tmp \
  -e ORBITPAGE_WEB_UPDATE_DATA_DIR=/app/data \
  -e ORBITPAGE_WEB_UPDATE_DIRECT=1 \
  -v orbitpage-data:/app/data \
  -v orbitpage-update-state:/var/lib/orbitpage-updates \
  -v orbitpage-backups:/var/backups/orbitpage \
  -v /var/run/docker.sock:/var/run/docker.sock \
  --entrypoint python3 \
  paoloronco/orbitpage:latest \
  /app/orbitpage-update.py --serve-web-updates orbitpage
~~~

Open the [dashboard](http://device_ip:8080/dashboard/profile) and choose a password for the admin.<br>
The public page is at [http://device_ip:8080](http://device_ip:8080).<br>
Change the port or data mount in the command if needed. See the [Docker deployment guide](./docs/wiki/administration/Deployment.md#docker-image-recommended) for options.

### GHCR

~~~bash
docker pull ghcr.io/paoloronco/orbitpage:latest

docker run -d \
  --name orbitpage \
  --restart unless-stopped \
  -p 8080:8080 \
  -v orbitpage-data:/app/data \
  --security-opt no-new-privileges:true \
  ghcr.io/paoloronco/orbitpage:latest

docker run -d \
  --name orbitpage-updater \
  --restart unless-stopped \
  --read-only --tmpfs /tmp \
  -e ORBITPAGE_WEB_UPDATE_DATA_DIR=/app/data \
  -e ORBITPAGE_WEB_UPDATE_DIRECT=1 \
  -v orbitpage-data:/app/data \
  -v orbitpage-update-state:/var/lib/orbitpage-updates \
  -v orbitpage-backups:/var/backups/orbitpage \
  -v /var/run/docker.sock:/var/run/docker.sock \
  --entrypoint python3 \
  ghcr.io/paoloronco/orbitpage:latest \
  /app/orbitpage-update.py --serve-web-updates orbitpage
~~~

Open the [dashboard](http://device_ip:8080/dashboard/profile) and choose a password for the admin.<br>
The public page is at [http://device_ip:8080](http://device_ip:8080).<br>
Change the port or data mount in the command if needed. See the [Docker deployment guide](./docs/wiki/administration/Deployment.md#docker-image-recommended) for options.

### Docker Compose

Clone the repository and start the included configuration:

~~~bash
git clone https://github.com/paoloronco/OrbitPage.git
cd OrbitPage
docker compose up -d
~~~

Open the [dashboard](http://device_ip:8080/dashboard/profile) and choose a password for the admin.<br>
The public page is at [http://device_ip:8080](http://device_ip:8080).

Edit `docker-compose.yml` to change the image, port, environment, or storage path.
The included update agent makes **Edition → Instance details → Install update…** available by default. It is isolated from the application container; only the agent receives the Docker socket.

## Linux installer

Use a Debian 12/13 or Ubuntu 22.04/24.04/26.04 server, VM, or LXC on **amd64 or arm64**. Run the Proxmox installer below on a Proxmox host.

~~~bash
sudo apt-get update
sudo apt-get install -y git
git clone https://github.com/paoloronco/OrbitPage.git
cd OrbitPage
sudo ./install.sh
~~~

Open `http://SERVER_IP:8080/dashboard/profile` and choose a password for the admin.<br>
The public page is at `http://SERVER_IP:8080`.<br>
Replace `SERVER_IP` with the server's LAN address. For local-only access, see [LAN and loopback](./docs/wiki/administration/Deployment.md#lan-and-loopback).

## Proxmox VE

The installer creates a dedicated **unprivileged Debian 12 LXC** and installs OrbitPage inside it.

Use an x86-64 Proxmox VE 8+ host with patched `lxc-pve`: at least `6.0.0-2` on PVE 8, or `6.0.5-2` on PVE 9+. Run as `root`:

~~~bash
apt-get update
apt-get install -y git
git clone https://github.com/paoloronco/OrbitPage.git
cd OrbitPage
./install-pve.sh
~~~

Open `http://GUEST_IP:8080/dashboard/profile` and choose a password for the admin.<br>
The public page is at `http://GUEST_IP:8080`.<br>
Use the LXC's LAN address shown by the installer for `GUEST_IP`. For local-only access, see [LAN and loopback](./docs/wiki/administration/Deployment.md#lan-and-loopback).

### Heretek community script

The [Heretek-AI/ProxmoxVE fork](https://github.com/Heretek-AI/ProxmoxVE/blob/main/ct/orbitpage.sh) also provides an OrbitPage LXC script maintained by Heretek. It runs the official OrbitPage Linux installer inside the guest. Follow the [Heretek installation guide](./docs/wiki/administration/Deployment.md#heretek-community-script) for setup, resource requirements, backups and updates.

## Run from source

Follow [Run from source](./docs/wiki/administration/from-source.md) to install dependencies, configure a stable private environment, build the application and start it with Node.js. The guide includes Linux/macOS and Windows PowerShell setup, local addresses, persistent data, HTTPS and source updates.

## Updates

<p align="center">
  <img src="./docs/screenshots/orbitpage-update-controls.png" alt="Dashboard buttons: Check for updates and Install update" width="486" />
</p>

Open **Dashboard → Edition → Instance details** and click **Check for updates**. When a release is available, click **Install update…** as an administrator. The dialog installs it through the host update service or shows terminal instructions if the service is unavailable.

### Updating OrbitPage

<details>
<summary><strong>Linux and Proxmox</strong></summary>

For installer-managed deployments using `latest`:

~~~bash
sudo orbitpage update
~~~

From the Proxmox host:

~~~bash
pct exec CTID -- orbitpage update
~~~

</details>

<details>
<summary><strong>Docker Compose</strong></summary>

~~~bash
docker compose pull
docker compose up -d
~~~

</details>

<details>
<summary><strong>Docker Run</strong></summary>

Pull the new image and recreate the container with the **same volume, ports, and environment**:

~~~bash
docker pull paoloronco/orbitpage:latest

docker stop orbitpage
docker rm orbitpage

docker run -d \
  --name orbitpage \
  --restart unless-stopped \
  -p 8080:8080 \
  -v orbitpage-data:/app/data \
  --security-opt no-new-privileges:true \
  paoloronco/orbitpage:latest
~~~

</details>

After every update, verify on the Docker host or inside the Proxmox guest:

~~~bash
curl -fsS http://127.0.0.1:8080/health
~~~

Also verify dashboard login, the public page, and uploaded media.

For backups and rollback procedures, see [Maintenance](./docs/wiki/administration/maintenance.md).

---

## Data and backups

The data directory contains:

~~~text
orbitpage.db
uploads/
shop-files/ (private Shop delivery files, when used)
.jwt-secret (Docker-generated installations)
.instance-env.json (dashboard environment overrides, when saved)
~~~

For disaster recovery, [back up the entire data directory](./docs/wiki/administration/maintenance.md#create-and-verify-an-infrastructure-backup) before upgrades or restores. Keep the host configuration and signing or encryption keys with the protected backup. Docker uses <code>/app/data</code>. Source installations use <code>DATA_DIR</code>.

To [move a page](./docs/wiki/dashboard/sections/backups-and-demo-mode.md#move-an-orbitpage) between installations, choose **Backup → Download selected** with the default selection. The portable ZIP includes referenced images and videos. Open it during setup or under **Backup → Restore → Open backup file**. Review the sections and media before confirming. Accounts, Shop and newsletter records stay on the original installation.

For a [selective restore](./docs/wiki/dashboard/sections/backups-and-demo-mode.md#restore-selected-sections), check the format first. JSON omits public uploads. Restoring **Uploaded media** from an image ZIP replaces the uploads directory and can remove existing videos.

## Dashboard workspaces

After creating the administrator, [set up your first page](./docs/wiki/dashboard/README.md#sign-in-and-first-page) in **Profile → Style → Content**, import an existing page or skip straight to the dashboard. One **Save** keeps pending changes across Page, Content and Theme.

| Workspace | Purpose | URL path |
| --- | --- | --- |
| **Page** | Profile, image, social links, browser metadata, and footer | <code>/dashboard/editor/page</code> |
| **Content** | Main-page blocks, ordering, visibility, and scheduling | <code>/dashboard/editor/content</code> |
| **Menu** | Venue menu settings, sections, products, and design | <code>/dashboard/editor/menu/content</code> |
| **Shop** | Digital products, services, orders and owner Stripe payments; [setup guide](./docs/wiki/dashboard/sections/shop.md) | <code>/dashboard/editor/shop/products</code> |
| **Pages** | Additional public pages and their blocks | <code>/dashboard/editor/pages</code> |
| **AI Assistant** | Review proposed edits or create a preview from a screenshot with [Launch Kit](./docs/wiki/ai-assistant.md#launch-kit) | <code>/dashboard/ai</code> |
| **Theme** | Page themes, card styles, templates, fine tuning and draft comparison | <code>/dashboard/theme/page</code> |
| **Publish** | Static and scheduled QR links, sitemap, and discovery text files | <code>/dashboard/publish/QR</code> |
| **Backup** | Portable page ZIP, selective exports and restore, version history and media cleanup | <code>/dashboard/backup</code> |
| **Analytics** | Visit and content reports, plus optional GA4 | <code>/dashboard/analytics</code> |
| **Privacy** | Consent banner, legal policies, and external CMP settings | <code>/dashboard/privacy</code> |
| **Newsletter** | SMTP settings, subscribers, campaigns, scheduling, and reports | <code>/dashboard/newsletter/overview</code> |
| **Team** | Users, roles, permissions, and personal API tokens | <code>/dashboard/team</code> |
| **Account** | Account details, public page controls, password, TOTP, and admin audit log | <code>/dashboard/account/general</code> |
| **Edition** | Instance details, updates, environment settings, self-hosted features, and server responsibilities | <code>/dashboard/plan</code> |

Dashboard URLs include the interface language, for example <code>/it-IT/dashboard/account/general</code>. The paths above omit that prefix for readability. Navigation shows only the tools your role can access.

See the [dashboard guide](./docs/wiki/dashboard/README.md) for tab URLs and editing instructions.

## Configuration & Environment

Common runtime settings:

| Variable | Default | Purpose |
| --- | --- | --- |
| <code>DATA_DIR</code> | <code>app/server</code> from source; <code>/app/data</code> in Docker | Database, uploads, and saved instance settings |
| <code>OSS_JWT_SECRET</code> | Generated and saved in Docker; required from source | Stable session and encryption secret; explicit values must be at least 32 characters |
| <code>NODE_ENV</code> | Unset from source; <code>production</code> in Docker | Use <code>production</code> for deployed source installations |
| <code>PORT</code> | <code>3001</code> from source; <code>8080</code> in Docker | HTTP port |
| <code>HOST</code> | <code>127.0.0.1</code> from source; <code>0.0.0.0</code> in Docker | Listener address |
| <code>PUBLIC_SITE_URL</code> | Request origin | Public URL for metadata, QR codes, sitemap, and newsletter links |
| <code>PUBLIC_SITE_NAME</code> | <code>OrbitPage</code> | Site name in generated metadata |
| <code>SEO_INDEXING</code> | <code>true</code> | Set to <code>false</code> for staging or private instances |
| <code>UPLOAD_STORAGE_QUOTA_MB</code> | <code>1024</code> | Total upload quota in MB |
| <code>VIDEO_UPLOAD_LIMIT_MB</code> | <code>100</code> | Per-file video limit in MB |
| <code>ORBITPAGE_BACKUP_MEDIA_LIMIT_MB</code> | <code>128</code> | Total decoded media limit per backup export or restore in MB |
| <code>MEDIA_CLEANUP_ENABLED</code> | <code>true</code> outside tests and demo mode | Automatic unused-upload cleanup |
| <code>MEDIA_CLEANUP_GRACE_HOURS</code> | <code>24</code> | Minimum age of an unused upload before cleanup |
| <code>TZ</code> | <code>UTC</code> | Fallback timezone for scheduled content |
| <code>OPENAI_API_KEY</code> | Unset | Optional AI key; a key saved in AI Assistant takes precedence |
| <code>ORBITPAGE_SECRET_ENCRYPTION_KEY</code> | <code>OSS_JWT_SECRET</code> | Optional separate stable secret of at least 32 characters for the saved AI key |
| <code>NEWSLETTER_SECRET_KEY</code> | <code>OSS_JWT_SECRET</code> | Optional separate stable secret of at least 32 characters for SMTP encryption and newsletter links |
| <code>ORBITPAGE_TRUST_PROXY</code> | Disabled | Trusted proxy IPs or CIDRs; see the configuration reference before enabling |
| <code>BASE_PATH</code> | Empty | Mount path when serving under a subdirectory |

Administrators can change [supported settings](./docs/wiki/administration/Configuration.md#dashboard-environment-overrides) under **Edition → Instance details → Environment variables**. Restart the instance to apply saved changes.

To email your own subscribers, configure [Newsletter SMTP](./docs/wiki/dashboard/sections/newsletters.md). The optional [OrbitPage OSS newsletter](./docs/wiki/dashboard/sections/account-and-team.md#optional-orbitpage-oss-newsletter) sends release notes and self-hosting tips to you.

## Documentation

Start from the [documentation index](./docs/README.md).

| Task | Guide |
| --- | --- |
| Deploy, update, or use Proxmox | [Deployment](./docs/wiki/administration/Deployment.md) |
| Configure environment variables | [Configuration](./docs/wiki/administration/Configuration.md) |
| Navigate the editor | [Dashboard guide](./docs/wiki/dashboard/README.md) |
| Manage users, passwords and two-factor authentication | [Account and team](./docs/wiki/dashboard/sections/account-and-team.md) |
| Share or print a QR code | [Publishing and QR](./docs/wiki/dashboard/sections/publishing.md) |
| Build content, menus, subpages, and themes | [Content and design](./docs/wiki/dashboard/sections/content-and-design.md) |
| Export, restore, clean media, or evaluate demo mode | [Backups, media, and demo mode](./docs/wiki/dashboard/sections/backups-and-demo-mode.md) |
| Configure AI safely | [AI assistant](./docs/wiki/ai-assistant.md) |
| Configure analytics and consent | [Analytics and privacy](./docs/wiki/dashboard/sections/analytics-and-privacy.md) |
| Configure SMTP and send newsletters | [Newsletters](./docs/wiki/dashboard/sections/newsletters.md) |
| Configure search and discovery | [SEO and indexing](./docs/wiki/SEO-and-indexing.md) |
| Troubleshoot | [Troubleshooting](./docs/wiki/administration/Troubleshooting.md) |

To automate a self-hosted installation, see the [API guide](./docs/wiki/development/api.md). For pages hosted on [orbitpage.com](https://orbitpage.com), use the [n8n community node](https://github.com/paoloronco/n8n-nodes-orbitpage).

## Security and contributing

Report suspected vulnerabilities privately through a [GitHub Security Advisory](https://github.com/paoloronco/OrbitPage/security/advisories/new) or the contact in [SECURITY.md](./SECURITY.md). Do not open a public issue for an unpatched vulnerability.

Issues and focused pull requests are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) for setup, checks, compatibility expectations, and the contribution workflow. Participation follows the [Code of Conduct](./CODE_OF_CONDUCT.md).

OrbitPage's open-source edition is available under the [MIT License](./LICENSE.txt).

Created and maintained by [Paolo Ronco](https://paoloronco.it/), whose portfolio covers OrbitPage and related open-source projects.
