# Newsletters

![Newsletter campaign editor with a fictional message and its preview](https://github.com/paoloronco/OrbitPage/releases/download/v4.21.74/orbitpage-feature-newsletters-4.21.75.png)

As an installation administrator, open **Newsletter** to manage your site's subscribers and send campaigns through your own SMTP server. To receive release notes and self-hosting tips yourself, use the separate [OrbitPage OSS newsletter](./account-and-team.md#optional-orbitpage-oss-newsletter) in **Account → General**.

Use [SMTP email setup](../../integrations/smtp.md) to choose a provider that allows marketing email. Shop has separate credentials. Before inviting readers, send a test and try the public signup link with an address you control.

In **Settings**, the locked **SaaS only** card explains how hosted workspaces can send from **@orbitpage.net**. On a self-hosted installation, configure your own SMTP server below the card.

OrbitPage sets no quota on self-hosted subscribers, drafts, scheduled campaigns or sends per month. **Sends this month** is an activity count. Your own SMTP provider may apply sending limits or charges. Your server provides the storage and processing capacity.

## Configure SMTP

1. Open **Settings**.
2. Enter the SMTP host, port, username and password.
3. Set the sender name and type, an authorized sender email, a monitored reply address and the footer.
4. Add the sender’s postal address and public links to your Privacy Policy and Terms.
5. Select **Save settings**, then **Verify and send test**. The test goes to the sender address. Check the inbox and spam folder before sending a campaign.

| Port | Connection |
| --- | --- |
| `465` | TLS from connection start |
| `587`, `2525` | STARTTLS required |

The saved password is encrypted. Leave it blank to reuse it only when the host, port and username are unchanged. Private network SMTP destinations are blocked. Configure SPF, DKIM and DMARC with your provider.

Set `PUBLIC_SITE_URL` to the public HTTPS address including the mount path. Keep `OSS_JWT_SECRET` stable or set a stable `NEWSLETTER_SECRET_KEY` of at least 32 characters. Losing the key makes saved SMTP credentials unreadable and invalidates signed email links.

## Subscribers

Share the signup link from **Overview**. A public signup stays pending until the reader follows the confirmation link within 48 hours. Keep a record of how and when each person opted in. A purchase alone does not give permission to send marketing messages.

Each campaign includes an unsubscribe link. Respect withdrawals across any other lists you maintain. Removing a contact and recording an unsubscribe are different actions.

## Manage subscribers

In **Subscribers**, add an email and optional name only after collecting consent and confirming the address. Search by email or name, filter by status, source or tracking choice, and select a column heading to sort. **Clear filters** restores the full list.

Search, filters and sorting cover the entire audience. Choose 10, 25 or 50 rows per page and use the arrows to browse results. The page size has no effect on who receives a campaign.

## Campaigns

1. In **Campaigns**, create a draft with an internal name, subject and inbox preview.
2. Write the message and add any images, logo or call to action. Check the preview, links and alternative text.
3. Choose **Save draft**, **Send now** or **Schedule**. For a schedule, check the displayed time zone, choose a future date and time and select **Confirm schedule**.
4. Open **Overview → Campaign performance** to edit a draft, cancel a scheduled campaign before it starts or inspect the results. Use the arrows below the table to reach older campaigns. The totals include every page.

Keep the instance running. The scheduler checks for work every 10 seconds and processes up to three batches of 50 active subscribers per pass. These are batch sizes. Actual throughput depends on the SMTP connection, provider limits and server load. If a campaign is still sending, check its progress before creating another copy.

## Delivery reports

Open a campaign name in **Overview → Campaign performance** to see its subject, preview and results. An accepted message reached the sending provider. Inbox placement and later bounces depend on the receiving system. Check the sending provider’s logs before retrying a failed campaign.

| Metric | How to read it |
| --- | --- |
| Accepted and rejected | The provider’s immediate response or a sending error. A later bounce can follow acceptance. |
| Unique opens and clicks | First recorded event of each kind per recipient and campaign. Rates use accepted messages as the denominator. |
| Unsubscribed | Readers who used the campaign’s unsubscribe link. |

Tracking is optional and separate from signup. Readers can change their choice from an email without unsubscribing. Without tracking consent, messages use direct links and omit remote images. Image blocking, proxies and automated link checks can affect results. A missing open is inconclusive.

## Delivery history

Campaigns and individual delivery records are stored in the local SQLite database. A delivery can include a recipient address, provider message ID, error and tracking timestamps. There is no automatic 90-day purge. Decide how long you need this information and include backup copies in your retention policy.

Deleting a campaign removes its report and associated delivery records. It cannot recall sent messages. Cancel a pending schedule first and wait for any active send to finish. Deleting a subscriber alone does not erase their previous delivery records.

## Backups and problems

Dashboard page exports exclude newsletter audiences, campaigns and SMTP credentials. Back up `DATA_DIR/orbitpage.db` using [Backups and maintenance](../../administration/maintenance.md) and keep the encryption secret separately. Demo mode disables newsletter changes.

| Problem | Check |
| --- | --- |
| Connection rejected | Check the host, TLS port, login, sender permissions and public DNS. |
| Sending disabled | Save the required sender and policy details and complete the connection test. |
| Scheduled campaign is waiting | Check the running instance, scheduler logs and provider limits. Avoid queuing the same send twice. |
| Missing opens | Check consent and image blocking before assuming delivery failed. |

See [Configuration](../../administration/Configuration.md#variables) for public URLs and encryption keys.
