# Backups, media, and demo mode

![Backup workspace with local version history and selective export and restore](https://github.com/paoloronco/OrbitPage/releases/download/v4.21.74/orbitpage-feature-backups-and-demo-mode-4.21.75.png)

Use dashboard exports to move selected content. Back up the complete data directory and host configuration to recover an installation.

| Format | When to choose it | What it contains |
| --- | --- | --- |
| Portable page ZIP | [Move a page](#move-an-orbitpage) with the default selection | Page sections and the uploaded images and videos they reference |
| JSON | [Export selected sections](#export-a-dashboard-backup) without public uploads | Selected data and media references. Selecting Shop also includes its private files. |
| Image ZIP | Include uploaded images with a partial export or an export containing accounts or Shop | Selected data and all supported uploaded images, including unused ones. Videos are excluded. |
| Infrastructure backup | Full disaster recovery | Entire `DATA_DIR`, including `orbitpage.db`, `uploads/`, private `shop-files/`, and the deployment configuration/secrets needed to start the same instance |

Follow the [infrastructure backup and restore runbook](../../administration/maintenance.md#create-and-verify-an-infrastructure-backup) for production recovery.

## Move an OrbitPage

1. On the source installation, open **Backup**. Keep the default page sections and **Include media (ZIP)** checked. Leave **Admin accounts** and **Shop** unchecked where offered. Choose **Download selected** and keep the resulting `orbitpage-page-YYYY-MM-DD.zip` private.
2. On the destination, choose the ZIP during [first setup](../README.md#sign-in-and-first-page) or go to **Backup → Restore → Open backup file**.
3. In **Review your page**, check the sections, file count and compatibility messages. Deselect sections you want to keep unchanged. Keep **Uploaded media** selected if the chosen sections reference files. OrbitPage skips files used only by unchecked sections.
4. Choose **Confirm import**. Check your public page, privacy settings, analytics, external links and integrations. Keep the original site available until you have verified the move.

You can move a page between two self-hosted installations or between OrbitPage Cloud and a self-hosted installation in either direction. The archive covers the profile, blocks, campaign links, subpages, theme, menu, privacy and discovery settings, and referenced images and videos. External URLs remain linked. The destination keeps its accounts, credentials, domains, billing, Shop and newsletter records. Review any links to these services. Self-hosted privacy scripts require review before activation.

A self-hosted page import writes the required files to a new directory under `uploads/` and updates the imported references. Existing uploads stay in place. If the directory name is already in use, even by a broken link, the import stops.

The archive limit is 256 MB and 500 media files. If the preview reports insufficient space, check both the remaining upload quota and `ORBITPAGE_BACKUP_MEDIA_LIMIT_MB` (128 MB by default) in [Configuration](../../administration/Configuration.md#server-and-storage). Missing files can block confirmation. Recheck **Uploaded media** or download a fresh portable ZIP from the source. Cloud imports also apply plan limits and optimize images larger than 2 MB.

## Export a dashboard backup

1. Open **Backup** with an administrator account. You can also use **Account → General → Import or export your page**.
2. Select the sections you need.
3. Keep **Include media (ZIP)** selected for a portable page backup. For a partial selection or an export with Admin accounts or Shop, choose **Include images (ZIP)** if you need uploaded images. Uncheck the ZIP option for JSON.
4. Select **Download selected**.
5. Store the file outside the OrbitPage host and record which instance and version produced it.
6. Confirm that a JSON download opens as JSON or that a ZIP contains `backup.json`. Any included public media appears under `uploads/`. A page without uploaded media can have a ZIP with only `backup.json`.

The self-hosted backup sections are:

| Section | Contents |
| --- | --- |
| Profile & page | Identity, social links, browser metadata, and profile appearance |
| Blocks & links | Main-page blocks, order, visibility, scheduling, counters, block settings and campaign links |
| Subpages | Slugs, page descriptions, publication state, and subpage blocks |
| Theme & appearance | Shared colors, typography, card system, layout, and background |
| Venue menu | Menu identity, categories, items, prices, and independent appearance |
| Privacy & consent | Cookie banner, policies, consent mode, and provider settings |
| Discovery files | Sitemap state and built-in or custom text files |
| Admin accounts | Self-hosted users, roles, and stored credential records |
| Shop | Catalog, orders, customers, bookings, queued emails, encrypted settings and private file bytes |

**Select all** also checks **Admin accounts** and **Shop** on a self-hosted installation. This changes the export format. For a portable page, keep just the seven page sections and **Include media (ZIP)** selected.

Keep exports private. They can contain page data, click counters, password hashes, customer details, encrypted Shop credentials and private purchased files. Keep the original signing and encryption secrets for a working [Shop restore](./shop.md#storage-backup-and-updates). Page version history excludes commerce. Backups without Shop leave current Shop data intact. Preserve AI keys, newsletter records and SMTP settings through an infrastructure backup.

Managed OrbitPage SaaS backups with schema versions 1–3 can also be opened here. OrbitPage restores the supported page, block, subpage, theme, menu, privacy, and discovery data into the self-hosted schema. SaaS-only data such as tenants, plans, billing, managed accounts, and custom-domain state is not imported. For a transfer that must retain images, download the portable ZIP at the source and open that ZIP at the destination.

## Restore a recent local version

**Dashboard > Backup > Version history** keeps the latest 25 page snapshots in the instance's local SQLite database. OrbitPage records the current state before page, block, smart-campaign, theme, menu, subpage, privacy, or discovery changes and captures the current revision when version history is opened. Restoring a snapshot creates a new current revision instead of overwriting history in place.

These snapshots stay only in the instance's `DATA_DIR/orbitpage.db`; they are not uploaded to OrbitPage SaaS or another service. They are convenient for undoing an edit, but they are not a disaster-recovery backup because losing the database also loses the history.

## Restore selected sections

Use **Restore selected** for a dashboard JSON or image ZIP. If the panel says **Review your page** and offers **Confirm import**, follow [Move an OrbitPage](#move-an-orbitpage) instead.

> **Before restoring an image ZIP**, check **Uploaded media**. Leaving it selected replaces the entire `uploads/` directory with the archived images. This can remove videos and files used by sections you leave unchecked. Clear it to preserve the directory, then verify that any restored references still resolve.

> **Admin accounts** replaces the local accounts, deletes existing personal API tokens and can end your session. Make sure you can sign in with a restored account and plan to replace tokens used by scripts.

1. Create and verify an infrastructure backup of the current `DATA_DIR`.
2. Go to **Backup → Restore → Open backup file**.
3. Review the detected source and available sections.
4. Select only the sections that should replace current data.
5. Choose **Restore selected**, confirm the section list and wait for the dashboard to reload.
6. Sign in again if account records were restored.
7. Check the public profile, Home blocks, subpages, menu, theme, legal routes, and uploaded media that were in scope.

After restoring **Privacy & consent**, review and save the Privacy settings as an administrator to enable any restored scripts.

Restore only trusted files: they can replace public content and accounts. If restoration or verification fails, stop editing and recover from the pre-change infrastructure backup.

## Export only the main-page blocks

In **Backup**, choose **Clear**, select **Blocks & links**, leave **Include images (ZIP)** unchecked if shown and choose **Download selected**. The JSON includes campaign links and references to media. To move the files too, export the [portable page ZIP](#move-an-orbitpage) and select just **Blocks & links** and **Uploaded media** during import.

For the block list alone, the [self-hosted API](../../development/api.md#authentication) exports `links-export.json`. This file uses a separate format from dashboard backups.

## Clean unused media

Removing an image or video from the editor removes its database reference but does not immediately delete the file. OrbitPage protects referenced files, files referenced by retained local versions, and recent unreferenced uploads during cleanup.

1. Create a verified infrastructure backup that includes unused files and videos.
2. Select **Check unused media** to run a dry inspection.
3. Review the scanned, protected, unused, and reclaimable-space totals.
4. Select **Clean now** only when the unused count is expected.
5. Reload the public page and check images, video blocks, menu images, and the background.

Cleanup deletes files from storage and cannot be undone in the dashboard. Recovery requires a backup. The grace period and automatic cleanup can be configured with `MEDIA_CLEANUP_ENABLED` and `MEDIA_CLEANUP_GRACE_HOURS`; see [Configuration](../../administration/Configuration.md).

## Demo mode

Demo mode is part of the self-hosted application, but it is intended only for a disposable evaluation instance. It takes an initial snapshot of the application tables and uploads, then restores that state every five minutes.

Assume that every change made in demo mode will be lost. Some editing actions can be explored temporarily, while high-risk or misleading actions are disabled, including backup restore, media cleanup, password and recovery changes, AI changes, menu and subpage changes, privacy configuration, sitemap generation, and discovery-file edits. The interface marks unavailable controls and keeps a persistent demo notice visible.

Demo mode uses fixed public policy pages and keeps OrbitPage attribution visible. Enable it only with disposable data.

The server and frontend demo settings must describe the same deployment. Use the [Configuration reference](../../administration/Configuration.md) for `DEMO_MODE` and `VITE_DEMO_MODE`, then verify the reset with disposable content before making the instance reachable by others.
