# Content and design

![Page, content blocks, menu, additional pages and theme in the site editor](https://github.com/paoloronco/OrbitPage/releases/download/v4.21.74/orbitpage-feature-content-and-design-4.21.75.gif)

Edit your public identity, content blocks, menu, additional pages and appearance in **Page**, **Content**, **Menu**, **Pages**, and **Theme**:

1. Set the public identity in **Page**.
2. Open **Site editor → Content** to add and arrange main-page blocks.
3. Add a menu or additional pages if needed.
4. Set colors, fonts, and background in **Theme**.
5. Select **Save** to keep pending Page, Content and Theme changes together. Open the public page from the OrbitPage logo and check the result at mobile and desktop widths.

The dashboard preview uses the public renderer, but the public URL is the final check for browser metadata, external embeds, consent behavior, and public navigation.

## Page identity

Use **Page** for profile and browser settings:

- review the creator, company, or studio profile type;
- set the page name, description, role or activity, and location;
- upload a profile image, then choose its visibility, shape, and size;
- add supported social profiles;
- set the browser title, favicon, search description, and footer;
- optionally override the profile-card surface, border, colors, shadow, and typography.

The selected profile type changes the labels for the two detail fields; it does not create a separate kind of public page. Both editions offer the type during page setup; it remains editable in Page. The favicon may be different from the profile image. The centered footer sits at the bottom of short pages and follows the content on longer pages, including in both device previews.

The profile image's border color controls appear only while **Image border** is enabled. Turning the border off preserves the selected color for when it is enabled again.

In **Social links**, enter the username for each network; OrbitPage builds the public profile link automatically. YouTube uses a channel handle, Discord an invite code, WhatsApp a phone number, and Mastodon a full `@username@instance` handle. Leave a field empty to hide that social icon. Existing saved links remain editable.

Most profile-card settings inherit from **Theme**. An explicit value in **Page** takes precedence. Use **Use theme** or reset the card appearance when you want it to inherit the shared design again.

Changes in Page remain a draft in the browser until you select **Save**. This saves pending Page, Content and Theme changes together. Switching screens keeps these drafts, including both responsive arrangements. **Revert** discards their unsaved changes; the timed confirmation offers a separate revert of the completed save.

### Arrange the layout

Select **Arrange** (the pencil button) in a desktop browser to move or resize whole cards. Phone browsers keep the preview and item editing controls but do not show Arrange.

#### Move and resize content cards

Card edges and rows snap automatically within 8 pixels. Whole cards keep at least 24px of vertical space wherever their horizontal ranges overlap, leaving room for their rounded edges and Arrange handles. Larger saved gaps and independent columns are preserved. The gutter remains in place after dragging, resizing, text wrapping and saving, and matches the public page. Adjacent columns offer a small width adjustment when needed to fit; hold Alt while dragging for free placement. Arrow keys adjust by one pixel, or ten with Shift. Escape cancels the current drag.

Card text wraps and the card grows to keep it readable. Content cards can be narrowed to 12% of the desktop canvas or 24% of the mobile canvas; saved compact widths stay independent for each device. Existing vertical gaps are preserved when text needs more height. Icons, titles, descriptions and URLs use the automatic card layout; choose Left, Center or Right in the card's **Alignment** setting. Old saved text coordinates are ignored.

Content blocks use matching outer insets, reduced to 8px in arranged cards no wider than 240px. Link cards reserve side space only for visible icons and copy buttons; Center balances those slots to use the card's exact center. Left and Right use all remaining row width. Large icons scale down within narrow rows to leave room for readable text. Text and bulleted-list cards keep the title beside the icon, with the body below that row, including cards with a cover image. Very narrow cards stack their contents to keep text readable. Font size, font family, colors and card surface do not change the alignment. The same rules apply in the editor preview and on the public page. Internal navigation lists and buttons also keep icons beside their labels; the Grid option retains its tile layout. Explicit card heights remain minimum sizes, with navigation items grouped at the top rather than stretched through the empty space.

#### Arrange the profile elements

The profile card grows and shrinks with its visible image, name, description, details and social links. In Arrange, move and resize the image, name, work, location and social links independently. Click an element to keep its controls visible, or focus it with Tab. Move, resize and text-alignment buttons retain a usable size when the preview is scaled down. The selected element's alignment toolbar appears below it when there is too little room above; Escape or clicking empty canvas dismisses the selection. A visible 8px grid guides placement, and nearby edges align within six screen pixels; hold Alt while dragging for free movement. Arrow keys move an element by one pixel, or eight with Shift. Escape cancels the current drag. Alignment buttons set the text alignment within an element. Work and location start on the same baseline, and text wraps within the chosen width.

Names and locations wrap only between words separated by spaces. Resizing stops at the longest word's width, including the location icon and its gap. Letters and hyphenated words stay together. Older narrow boxes expand within the profile canvas and overlapping neighbors make room. Text scales down only when a single word is wider than the entire available canvas. These rules also apply after saving and on the public page.

Moving an element fits the text and social-link boxes to their visible content, releasing unused space from older resized boxes while preserving their positions. Work, location and social links can sit directly below the name. Snapping does not create a collision in an otherwise clear gap; genuine overlaps make nearby elements move aside. A click or slight pointer movement selects an element without changing its layout. Resizing can still reserve extra height, and Escape restores the complete arrangement before the drag.

The profile image resizes proportionally from either axis, down to 56px where the canvas permits. Its arrangement box follows the visible square instead of keeping empty portrait-shaped space. Text growth uses a compact 6px clearance when it needs to move overlapping profile elements; spacing between whole cards is unchanged.

The **Size** slider and Arrange handles control the same visible image box. The slider shows the current arranged size, updates the selected preview's image coordinates and saves with the profile. A small avatar remains supported on wide desktop canvases; text boxes keep their existing minimum widths.

In desktop preview, Arrange shows four profile mockups below the preview: **Centered**, **Image left**, **Image right** and **Compact**. Selecting one adapts the preview to the current name, optional details, visible image and connected social links without saving. Try as many as you like, then select **Save** to keep your preferred arrangement with the current draft. **Revert** restores the saved version. A blue border marks the selected arrangement and remains after saving and reloading. Moving profile elements manually or resetting their desktop arrangement clears the template selection. These choices do not generate or replace mobile layouts and are unavailable on phones or in mobile preview. If saving fails, the profile stays in the draft and can be retried with **Save**.

Work and location saved side by side on the same row move together when an earlier element or either detail needs more height. Their first text lines and icons stay aligned whenever the complete words fit side by side, including on existing pages, without a save or reset. Default profiles also use two equal detail columns on phones; legacy grid layouts retain paired rows and ordering when space permits. Details deliberately placed at different vertical positions keep their independent arrangement. These automatic adjustments do not rewrite saved coordinates and recalculate when the available width or content changes.

The bio always follows the arranged elements, centered at full width. It has no move, resize or alignment handles; older saved bio coordinates are ignored. Growing elements move the bio and following cards down automatically. **Reset profile arrangement** restores the default internal arrangement for the selected device as an unsaved change; mobile and desktop remain independent. Existing custom positions for the other profile elements remain supported.

#### Content growth and overlapping cards

Resizing the whole profile card vertically sets its minimum height; longer content can still expand it. Automatic content growth moves the following cards while preserving their gaps. Saving a layout keeps the manual minimum separate from the measured content height. The footer follows the last visible card even when an older layout retains unused canvas height. Card positions, minimum sizes and the gaps between cards remain unchanged.

Dragging a card into an occupied area moves intersecting neighbors down with a 24px gap. Cards in the same vertical column exchange order as the dragged card crosses their centers, closing the vacated slot. Independent columns and larger existing gaps remain unchanged. Narrowing a description grows its card and makes room below it. Pointer, touch and keyboard changes all prevent overlap.

Escape or a cancelled touch restores the entire arrangement. A gesture can continue through occupied space without releasing the handle. Only the page's storage limits can reject a move, with a **Change not applied: layout limit reached** notice; an invalid final drop keeps the previous arrangement. Existing touching or overlapping layouts are repaired at render time without rewriting saved data. No per-page reset is required.

| Control | Behavior |
| --- | --- |
| Device toggle | Mobile and desktop have independent layouts; edit each separately |
| Profile and content cards | Use the top handle to move the whole card; profile elements have separate handles, while content-block text uses automatic layout |
| Card placement | Snap to nearby rows and edges; intersecting cards make room automatically |
| Mobile cards | Cards start full-width. The minimum width is 44% for the profile card and 24% for content cards. |
| **Move up / Move down** | With mobile preview selected in Content, save that card's mobile order immediately |
| Resize controls | Drag the lower corner continuously or use arrow keys; text sets the minimum visible height |
| **Reset** while arranging | Restore the standard layout as an unsaved change |

Horizontal coordinates scale with the available page width. On touchscreens, drag the handles; swipe elsewhere to scroll. The preview scrolls when a dragged handle reaches its upper or lower edge.

Select **Done**, then **Save** to keep both layouts.

## Main-page blocks

<a id="internal-page-navigation"></a>
<a id="edit-and-arrange-blocks"></a>
<a id="visibility-and-scheduling"></a>
<a id="embeds-and-consent"></a>
Use the [Content blocks](./content-blocks.md#main-page-blocks) guide for the complete steps.

## Menu

Use the [Menu](./menu.md#preview-and-navigation) guide for the complete steps.

## Additional pages

Use **Site editor > Pages** for destinations that need their own URL and block list, such as services, an event program, or a portfolio section. Every subpage has:

- a unique lowercase slug made from letters, numbers, and hyphens;
- a title and short description;
- its own ordered blocks;
- a Published or Hidden state.

The main page is permanent. The self-hosted edition has no plan-based page quota. Pages uses the same preview size, device mockup and left/right workspace as Page and Content, stacked on phones. The full-width **Add page** action creates a hidden draft and opens **Edit page**. Two horizontal tabs separate the **Pages** hierarchy from **Edit page**. The tree shows the main page and active sections, followed by additional pages and their ordered blocks. Main-page blocks stay in **Content** and are omitted from this tree. The selected page reflects unsaved titles and blocks.

Select a page in the tree to edit it. The **Pages** heading matches **Content block**, with the saved public URL and **Open** beside it. Select the URL to copy it; **Open** is available after the page is published. Field labels identify the page details, while **Page content** introduces its blocks. Switching between the two tabs keeps unsaved fields and blocks. The preview follows the selected page and shows the main page before an additional page exists. Subpages reuse the installation's profile and theme, while their title, description, and blocks remain independent. Their blocks follow the profile in normal vertical order; the main page's custom card positions apply only to the main page.

Select **Save settings** after changing the slug, title, description, or publication state. Select **Save** in the content toolbar after editing or reordering blocks; this also saves any pending page settings. If blocks have unsaved changes, save them before using **Save settings**. Switching pages asks for confirmation before discarding unsaved work. Deleting a subpage removes its public URL.

When linking to a subpage, prefer **Internal page navigation** instead of typing a second copy of the URL. Compact links can still provide icon-only shortcuts. After changing a slug, check every navigation block, external bookmark or QR code that used the old path.

## Theme and background

Use the [Theme and media](./theme-and-media.md#theme-and-background) guide for the complete steps.

## Media lifecycle

Use the [Theme and media](./theme-and-media.md#media-lifecycle) guide for the complete steps.
