# AI assistant

Open **AI Assistant** for the full conversation, provider settings and [Launch Kit](#launch-kit). To ask for a change while editing, choose **Edit with AI**. On phones, the assistant icon stays in the top bar as you scroll. Manual editing works without a provider.

## Configure

| Edition | Provider and allowance |
| --- | --- |
| **Open Source** | An administrator can save an OpenAI API key in **AI Assistant** or set `OPENAI_API_KEY` on the server. A key saved in the assistant takes precedence until removed. Usage charges belong to the API-key owner. |
| **SaaS** | The managed service supplies the provider configuration; you do not need to enter an OpenAI API key. Requests use the workspace's AI allowance shown in **Plan**. |

In OSS, the dashboard key is encrypted in SQLite, never returned to the browser, and excluded from JSON exports. Keep `OSS_JWT_SECRET` stable, or set a separate stable `ORBITPAGE_SECRET_ENCRYPTION_KEY` of at least 32 characters.

For self-hosted model selection, `OPENAI_PAGE_AGENT_MODEL` supplies the default when no selection is saved; see [Configuration](./administration/Configuration.md#variables).

On phones, use **Chat** for the full-width conversation and **Tools** for usage or provider settings and Launch Kit. Switching views keeps your draft and pending approval. Starting Launch Kit opens Chat to show progress and the result. Desktop keeps both areas side by side.

## Describe the change

Say which content or design you want to change and include the exact text and destination links that matter. OrbitPage reads the current page and checks supported fields, your permissions and applicable limits. Use the normal editor for direct changes that do not need an AI request.

With permission to edit themes and the [template library](./dashboard/sections/theme-and-media.md#choose-and-preview-a-style) connected, ask for a recommendation by color or style, then ask to preview a design by name. You can also request a custom palette or a targeted change such as “Make only the Booking card dark blue with white text.”

## Review and apply

1. Describe the change.
2. Review the proposed operations.
3. Confirm to apply them.

Generation does not save page changes. Confirmation checks input, permissions, and the page revision again. Proposals expire after ten minutes or become invalid if the page changed; request a new proposal in that case.

The conversation, suggested next steps, and pending preview with its Apply/Discard controls are saved in this browser for the current page. Reloading does not renew the ten-minute approval window. The preview uses the same phone and desktop/browser mockups as Site Editor and starts in a compact mobile view; switch to the 16:9 desktop view beside Apply changes when needed. On narrow screens, the phone frame, camera and side buttons scale together. Drag the two-arrow divider, or focus it and use the arrow keys, to compare before and after. The conversation scrolls to new replies and loaded previews, while manual scrolling lets you read earlier messages.

AI-generated next-step prompts appear above the composer. Selecting one sends it directly as your next message; it does not approve a proposal.

Use the trash button to clear the visible conversation and saved history.

## Data sent to the provider

The self-hosted server sends your request, conversation context and selected page data to the OpenAI Responses API with `store: false`. Launch Kit also sends the selected screenshot. Remove secrets and private information from prompts and images before sending them.

## Launch Kit

1. In **AI Assistant**, open **Launch Kit** under **Tools** on a phone or beside the conversation on desktop. For self-hosted OrbitPage, configure the OpenAI key first.
2. Select **Choose screenshot** and pick a PNG, JPEG or WebP up to 4 MB. Confirm that you have the right to use the content.
3. Select **Create preview**. Review the proposed text, card order and design in Chat. Check destination URLs separately, since a screenshot may show only a button label.
4. Choose **Apply changes** or **Discard**. Upload final images through the editor. Launch Kit cannot create Shop products or menu dishes. Request those separately in Chat.

The dashboard assistant and the [SaaS ChatGPT integration](https://orbitpage.com/en-US/docs/ai-and-chatgpt) are separate interfaces. Connecting ChatGPT requires its own approved application connection.

## Problems

| Message | Check |
| --- | --- |
| Configuration unavailable | Stable encryption secret of at least 32 characters |
| Provider error | Key, supported model, provider access, and outbound HTTPS |
| Proposal expired or page changed | Generate from the current page again |
| Operation not allowed | Account permissions or the requested action |
| SaaS allowance reached | Check workspace usage in **Plan**, or edit directly in the dashboard |

## Draft Shop products

Users with the required Shop and AI permissions can propose digital or service products with a title, description
and price in the configured Shop currency. Confirming creates drafts only: no files, booking/Cal.com URL
or delivery instructions are added, and products cannot be bought. Complete
[Shop setup](./dashboard/sections/shop.md#required-setup-and-ai-drafts) first,
then finish delivery details manually and make the product available when ready.
Proposals still check permission, catalog limits and revision on confirmation.

## Menu dishes

Ask for dishes with their names and prices in the menu currency. The assistant can add them to an existing section even while the Menu is private. Review the names, descriptions, section and amounts, then apply: visibility and homepage routing stay as configured. Ingredient, allergen and dietary claims are not invented. Required role permissions and plan limits still apply.
