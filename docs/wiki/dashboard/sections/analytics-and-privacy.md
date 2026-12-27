# Analytics and privacy

![Analytics reports and Privacy consent settings](https://github.com/paoloronco/OrbitPage/releases/download/v4.21.74/orbitpage-feature-analytics-and-privacy-4.21.75.gif)

Configure visitor consent under **Privacy** and read reports under **Analytics**. Built-in reports and optional GA4 help you understand visits, clicks and campaign traffic.

## Built-in analytics

Choose the reporting period at the top of **Analytics**. Switch between **Visitors** and **Visits** on the traffic chart, or open **View chart data** for the daily values. **Refresh analytics** reloads the selected period. If loading fails, the dashboard shows an error and dashes for unavailable totals. Retry before treating missing data as zero.

| Report | Details |
| --- | --- |
| Period | Choose an available reporting window and compare it with the previous period |
| Traffic | Separate visitor, visit and card-click metrics, with interactive line and bar charts |
| Duration | Estimated visible time per measured visit; hidden tabs and withdrawn consent stop collection |
| AI discovery | Recognized AI referrers and UTM tags, with AI-search sources shown separately |
| Acquisition | Tagged campaigns and QR visits |
| Audience | Device breakdown; country data only when supplied by the infrastructure |

Dashboard activity is excluded. New pages have no historical data. A click count and a visitor count measure different actions; browser blockers, consent and reporting delays can affect totals.

| Edition | Reports and storage |
| --- | --- |
| **Open Source** | Events stay in the installation's SQLite database and are not sent to OrbitPage. Reports cover 7 or 30 days; event rows are retained for 62 days. |
| **SaaS** | OrbitPage manages reporting for the selected workspace. The plan controls available detail and 7-, 30- or 90-day reporting windows; check **Plan** for the current allowance. |

- Visit details require analytics consent.
- Click totals work without consent, with no visitor identifier, referrer, device, or campaign attached.
- Raw IP addresses and user-agent strings are not stored.

Duration appears only for new consented visits and cannot be reconstructed for historical rows. It is capped at four hours per page session and requires browser session storage. Visits are deduplicated within the same tab, page and query. Country data comes from the trusted hosting infrastructure; missing countries stay unknown.

AI discovery estimates visits from referrers and campaign tags. It cannot count search prompts, AI answers, crawler reads or untagged visits reliably.

## Measure useful actions

Choose the question before comparing click totals. Did a featured event receive more interest than the generic calendar? Does "View the collection" help visitors find the offer more clearly than "Shop"? Use trends and campaign tags when there is enough traffic for a useful comparison.

Collect only the visitor data needed for the decision. Document analytics providers, follow the applicable consent settings and keep personal information out of public URLs and campaign parameters. Check the available reports and controls for your edition before planning a measurement workflow.

Review the [page purpose and primary action](../../page-planning.md) alongside the reports. A change in visits alone does not show whether visitors completed the action that matters to the page.

## Campaign and QR traffic

Use tagged campaign links and QR codes from **Publish** to distinguish placements. QR reporting counts consented visits when the destination loads, not camera scans. Newly generated QR codes include a campaign marker; regenerate older codes without it to distinguish their traffic.

## Google Analytics 4

1. Configure privacy/cookie policies and consent behavior in **Privacy**.
2. Open **Analytics → Google Analytics**. On a phone, the button appears above the period and refresh controls.
3. Enter the **Measurement ID**, such as `G-XXXXXXXXXX`, and choose **Save**. Saving requires permission to edit the profile. To disconnect GA4, clear the field and save again.
4. Use a fresh browser session to test accepting and rejecting analytics.

The tag runs on public pages only and follows Google Consent Mode. It does not replace your privacy policy.

## Consent providers

Use the built-in controls or configure iubenda, CookieYes, Cookiebot, OneTrust or a custom CMP. The [consent-management guide](../../integrations/consent-management.md) explains the fields, category mappings and public-page checks. Avoid installing the same analytics tag in both OrbitPage and custom scripts or a tag manager.

Executable consent/policy snippets require administrator permission. Restored snippets stay blocked until an administrator reviews and saves Privacy settings. See [Security](../../administration/Security.md).

Consent settings do not control search indexing. Self-hosted staging installations can set `SEO_INDEXING=false`; hosted page owners use the page's indexing controls.
