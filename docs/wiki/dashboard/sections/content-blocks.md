# Content blocks

Add and arrange links, text, media and connected services, control their visibility and connect pages through internal navigation.

Part of [Content and design](./content-and-design.md).

## Choose a content format

Use a link when its label and destination give visitors enough information to act. Choose a richer block when context, media, location or timing affects their decision:

- a text block introduces a project;
- an image or video shows the work;
- a map helps someone plan a visit;
- an event combines a date with its booking link;
- contact details and social profiles provide a direct next step.

Use fewer, more informative blocks rather than filling the page with every available format. Start with the [page purpose and content order](../../page-planning.md), then add the blocks that support it.

## Main-page blocks

Open **Content > Link**, then select **Add content**. The library groups the available blocks by purpose:

Quick-add shortcuts include Instagram, WhatsApp, Facebook and TikTok. Forms & tools includes Calendly, Google Forms, Typeform, Google Calendar, GitHub and Loom; the full library remains available through **Add content**.

| Group | Blocks and presets |
| --- | --- |
| Essentials | Link, internal page navigation, compact links, contact, and CTA |
| Connected services | Social posts, media players, scheduling, forms, WhatsApp, and GitHub presets |
| Writing and structure | Heading, text, list, and separator |
| Media and embeds | Image, uploaded video, generic embed, and map |
| Engagement | Event, callout, and the native venue-menu card |

A list is a preconfigured text block. Connected-service entries create either a link or a consent-aware embed with provider-specific defaults. The page supports one compact-links row; edit the existing row to add, remove, or reorder its destinations.

List bodies use the full card width below the icon/title row. Bullets have a shared inset inside the card, with or without an icon; item labels and wrapped URLs share the same text edge.

Separators have three graphical **Line position** buttons: **Above text**, **Beside text**, or **Below text**. Use the adjacent **Text alignment** buttons (Left, Center, Right): beside centered text, the line appears on both sides; beside left- or right-aligned text, it fills the remaining side. Above and below use a full-width line. These choices work with both transparent and full backgrounds, in preview and on the public page. Existing separators keep their beside-text layout.

Main pages and additional pages have no block count quota. Large pages are still subject to request and storage limits.

## Internal page navigation

Use **Internal page navigation** to connect the current block-based page to any other active destination without copying its public URL. The picker includes enabled Home, Menu and Shop destinations, plus published additional pages. It is available both in Content > Link and inside every additional page. Choose **Horizontal menu** for a single row of page tabs like Home, Shop, About, and Contact.

Each navigation block can contain up to 12 destinations. Choose a horizontal menu, full-width cards, two or three side-by-side cards, or small wrapping buttons. Labels, supporting descriptions and symbols are editable; descriptions and icons can be hidden, while filled, outline and minimal appearances inherit the active theme and any block-level color overrides.

Internal paths are resolved from the OrbitPage root, so navigation remains correct on custom domains and self-hosted subfolder installations. If an additional-page slug changes, reopen any navigation block that points to it and select the renamed destination again.

## Edit and arrange blocks

Each block has its own edit panel. The available fields depend on the block type and can include:

- title, description, destination, icon, and cover media;
- alignment, size, typography, colors, and surface style;
- contact details or social destinations;
- video playback, event, map, callout, or embed settings;
- CTA intent such as booking, contact, download, subscription, or purchase;
- visibility, availability, status, campaign label, and schedule.

The floating **Save** button in Content saves edits from open cards together with additions and reordering. **Revert** discards the current unsaved content changes. The **Unsaved changes** badge identifies pending work.

**Icon** offers three separate choices: bundled preset icons, searchable Google Emoji, and **Upload custom**. Presets are served by OrbitPage; Google's emoji images load from the picker's CDN. **Icon size (px)** sets the displayed size independently of the card size, from 16 to 96 px; the default is 32 px for every source. Custom raster images up to 10 MB are optimized to fit within 256 × 256 pixels, removing transparent outer padding and keeping the artwork's proportions. Animated GIFs keep their animation and full frame, and must already fit the 256 KB icon upload limit. Use **Remove icon** to clear any choice. Cover images remain separate.

Enter a website as `example.com` or `www.example.com/path`; OrbitPage adds `https://` when saving and uses the same destination in the preview. Existing HTTP(S), email, telephone and internal-page links remain supported.

Link cards without a description use compact vertical padding. In **Arrange**, resize them down to their actual content height; adding a description makes enough room for the new text automatically. Cards and profile elements can touch without an enforced gap. Profile elements move in one-pixel steps without a compulsory grid; arrow keys give precise placement and holding Alt while dragging bypasses alignment guides.

Link cards hide the copy button by default, including existing cards after an update. Enable **Show copy button** next to **Show URL on card** to let visitors copy that card's destination. These controls are independent: hiding the displayed URL keeps the card clickable and does not disable an enabled copy button.

The toolbar can also export only the Link blocks to `links-export.json`. Importing that format validates the file and replaces the current Link block list. Create a full backup before importing if the existing list may be needed later.

## Visibility and scheduling

These controls have different effects:

- Turning a block off hides it.
- `Draft` and `Expired` blocks are not rendered; `Live` blocks can be rendered.
- A start or end date and time limits a live block to that window in the selected IANA timezone, such as `Europe/Rome`.
- **Available now** keeps an actionable card visible but disables its destination when unavailable.
- Empty blocks that have no renderable content are omitted from the public page.

After changing a schedule, test once before the start, once during the active window, and once after the end. When the block has no timezone, the server uses its `TZ` setting and then UTC. An invalid timezone falls back to UTC, so use a recognized IANA timezone when local time matters.

## Embeds and consent

### Maps

Add a Map block and enter a place, address, Google Maps link or OpenStreetMap
link. Addresses and full Google Maps URLs preview immediately. Short Google
Maps links are expanded when you save; their result is stored with the block
and reused after reload and publication. Saving also resolves maps imported
without coordinates. An invalid short link leaves your changes unsaved so you
can correct it or replace it with an address.

Coordinates display an OpenStreetMap preview; text locations and Google shared
embeds display Google Maps. Map previews load only after Preferences consent
when consent management is enabled. No API key, geocoding service or paid Maps
API is required. Google's website embeds depend on that provider's availability;
they do not carry the Maps Platform API service guarantee.

### Other embeds

Use a provider preset when one is available. OrbitPage converts supported public share URLs to the provider's official embedded form and rejects unrelated hosts. Custom snippets run in a sandbox.

See [External modules](../../integrations/external-modules.md) for accepted URLs and provider settings, and [Consent management](../../integrations/consent-management.md) for CMP installation.

For any category other than **Necessary**, the provider is not contacted until the visitor grants that consent category. Mark an embed Necessary only when it performs no tracking and is required for the requested page function. See [Analytics and privacy](./analytics-and-privacy.md) before publishing third-party content.
