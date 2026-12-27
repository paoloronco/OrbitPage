# Account and team

![Team members and Account instance settings](https://github.com/paoloronco/OrbitPage/releases/download/v4.21.74/orbitpage-feature-account-and-team-4.21.75.gif)

Manage local accounts under **Team** and your own security under **Account → Security**. Available tools depend on your role.

## Add or change a local user

1. Sign in as the installation administrator and open **Team**.
2. Select **Add user**, enter a 3–32 character username (letters, numbers,
   underscores and hyphens), choose a non-admin role, and enter and confirm a
   strong password.
3. Select **Create user** and verify the result in the member list.
4. Give the person their own credentials through a protected channel. They
   sign in to this installation and configure their own authenticator.

The role selector saves a role change immediately. Use the pencil action to
replace a user's password, or Delete and its confirmation to remove a user.
Deletion cannot be undone. The first `admin` account cannot be deleted or reassigned; new users receive non-admin roles.
Changing roles also changes the permissions of existing personal API tokens.

## Password and two-factor authentication

Open **Account → Security** for the signed-in user's password and authenticator.
For password changes, enter the current password, then the new password and its
confirmation. The information icon beside **New password** shows the strength
requirements on hover, keyboard focus or tap.

To enable TOTP:

1. Enter the current password and select **Set up authenticator**.
2. Scan the QR with a TOTP app, or enter the displayed key manually.
3. Enter its six-digit code before the setup expires and select **Verify and enable**.
4. Save the one-time recovery codes immediately in a password manager; they
   are displayed only at creation. Use one at sign-in if the authenticator is unavailable.

**Replace recovery codes** needs the current password and an authentication or
recovery code; replacement invalidates the previous set. **Disable 2FA** needs
the same checks and confirmation and revokes older sessions. If all access is
lost, follow [Administrator recovery](../../administration/recovery.md).
Never send setup keys or recovery codes in support requests.

Below the authenticator, **Recent sign-ins > View sign-ins** opens a table of
your last 20 successful sign-ins, newest first. It shows the time, authentication
method and a coarse browser/device label when recognized. Recording starts when
this feature is installed; failed attempts and raw user agents/IP addresses are
not retained. Records belong to the local account identity, are bounded to 20,
and are removed with that account. Personal API tokens cannot read this history.

## Personal API tokens

1. As an administrator, open **Team → Personal API tokens** and give the token a recognizable name.
2. Choose **Full workspace API access**, **Read-only workspace access** or **Links only**, and select an expiry (30, 90, 365 days or never).
3. Enter your current password and choose **Create token**. Copy the secret immediately, as OrbitPage displays it once.

Keep the token in a secret store and send it only as an HTTPS bearer credential. Each local account can have up to ten active tokens.

Full access remains bounded by the account's current role and never permits
user management. **Links only** includes permission to change blocks. Revoke a token
from the same panel when it is no longer needed or might be exposed; deleting
the account also deletes its tokens. See [the API guide](../../development/api.md) for the
request example and supported automation boundaries.

## Audit and instance operations

Administrators can open **Account → Audit log**, enter search text, a user, an action or a date range and choose **Apply filters**. **Load more** retrieves older matching events. **Reset filters** returns to the full list. The log stores the time, user and action for successful changes in SQLite. Infrastructure backups include these records.

Under **Account → General**, administrators can open **Import or export your page** to go to [Backup](./backups-and-demo-mode.md). Make a verified [infrastructure backup](../../administration/maintenance.md#create-and-verify-an-infrastructure-backup) before using either removal control.

- **Remove personal page** deletes public content, page versions and uploaded media. The administrator login and two-factor settings remain active.
- **Delete account** resets the installation, including administrator accounts, content, uploads and settings. To remove an individual team member, use **Team**.

**Edition → Instance details** exposes version, instance checks, environment variables and update actions.
See [Deployment](../../administration/Deployment.md#update-safely) for updates and [Maintenance](../../administration/maintenance.md) for backup, rollback, and removal,
and [Configuration](../../administration/Configuration.md#dashboard-environment-overrides) before
changing runtime environment overrides. Restart after saving environment overrides.

## Optional OrbitPage OSS newsletter

Under **Account → General → OrbitPage OSS newsletter**, enter your email, select the
optional consent checkbox and choose **Confirm by email**. An OrbitPage tab
shows the result. Open the confirmation email and confirm the subscription;
the form alone does not activate it. No hosted account is required.
The same card links to the [public OrbitPage newsletter page](https://orbitpage.com/newsletter?edition=oss),
where visitors can subscribe without an OrbitPage installation or account.

Only the email, language, OSS source and consent are submitted to the public OrbitPage
service when you choose to continue. Local account credentials, page content
and instance configuration are not submitted. There are no newsletter API keys
or private automation endpoints to configure in your installation. Normal
self-hosted editing works without this optional external service.

The checkbox starts a subscription request; it is not a cached subscription
status. To stop an existing subscription, use the unsubscribe link in an OSS
newsletter. This opt-in covers releases and self-hosting tips only. It never
enrolls the address in the SaaS newsletter. Your own site's **Newsletter** workspace and SMTP remain separate.
