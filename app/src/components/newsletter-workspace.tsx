"use client";

import { FormEvent, type ComponentType, type InputHTMLAttributes, type ReactNode, useCallback, useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Link2,
  LoaderCircle,
  Mail,
  X,
  Server,
  Trash2,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import {
  canDeleteNewsletterCampaign,
  type NewsletterCampaign,
  type NewsletterCampaignContent,
  type NewsletterDashboardData,
} from "../lib/newsletter-types";
import ColorPicker from "./ui/color-picker";
import { useDialogAccessibility } from "../lib/use-dialog-accessibility";
import { resolveSafePublicMediaUrl } from "../lib/browser-network-policy";
import NewsletterSubscriberTable, { type NewsletterTranslator } from "./newsletter-subscriber-table";
import { useNewsletterPage } from "./use-newsletter-page";

const DefaultLoadingIndicator = ({ size }: { size: number }) => <LoaderCircle aria-hidden="true" className="animate-spin" size={size} />;
function RangeSlider({ value, valueLabel, ...props }: InputHTMLAttributes<HTMLInputElement> & { value: number; valueLabel: string }) {
  return <span className="newsletter-native-range"><input {...props} type="range" value={value} /><span aria-hidden="true">{valueLabel}</span></span>;
}

export type NewsletterView = "overview" | "campaigns" | "subscribers" | "smtp";
export type NewsletterRequest = <T>(input: string, init?: RequestInit) => Promise<T>;
export type NewsletterWorkspaceProps = {
  userKey: string;
  request: NewsletterRequest;
  selectedView?: NewsletterView;
  onViewChange?: (view: NewsletterView) => void;
  smtpTest?: { send: () => Promise<unknown>; recipientLabel: string };
  requirePasswordOnConnectionChange?: boolean;
  unlimitedLabels?: { subscribers: string; sends: string };
  unavailableContent?: ReactNode;
  deliveryNotice?: ReactNode;
  loadingIndicator?: ComponentType<{ size: number }>;
  dismissOnOutsideClick?: boolean;
  subscriberTranslator?: NewsletterTranslator;
};

type CampaignDraft = {
  campaignId?: string;
  name: string;
  subject: string;
  preheader: string;
  content: NewsletterCampaignContent;
};

const EMPTY_CAMPAIGN: CampaignDraft = {
  name: "",
  subject: "",
  preheader: "",
  content: {
    eyebrow: "Latest update",
    headline: "Something worth sharing",
    body: "Write a useful update for your audience. Keep it focused, clear and easy to act on.",
    ctaLabel: "Discover more",
    ctaUrl: "",
    imageUrl: "",
    imageAlt: "",
    logoUrl: "",
    accentColor: "#2563eb",
    backgroundColor: "#eef2ff",
    contentBackgroundColor: "#ffffff",
    contentColor: "#111827",
    buttonTextColor: "#ffffff",
    fontFamily: "system",
    textAlign: "left",
    containerWidth: 640,
    cornerRadius: 8,
    buttonRadius: 6,
    footerNote: "You receive this email because you subscribed to our updates.",
  },
};

function campaignFromSaved(campaign: NewsletterCampaign): CampaignDraft {
  return {
    campaignId: campaign.campaignId,
    name: campaign.name,
    subject: campaign.subject,
    preheader: campaign.preheader,
    content: { ...EMPTY_CAMPAIGN.content, ...campaign.content },
  };
}

const DESIGN_PRESETS: Array<{
  name: string;
  values: Partial<NewsletterCampaignContent>;
}> = [
  {
    name: "Clean",
    values: {
      fontFamily: "system",
      textAlign: "left",
      containerWidth: 640,
      cornerRadius: 8,
      buttonRadius: 6,
      backgroundColor: "#eef2ff",
      contentBackgroundColor: "#ffffff",
      contentColor: "#111827",
      accentColor: "#2563eb",
      buttonTextColor: "#ffffff",
    },
  },
  {
    name: "Editorial",
    values: {
      fontFamily: "editorial",
      textAlign: "left",
      containerWidth: 640,
      cornerRadius: 0,
      buttonRadius: 0,
      backgroundColor: "#f2efe9",
      contentBackgroundColor: "#fffdf8",
      contentColor: "#27221d",
      accentColor: "#8a3b2b",
      buttonTextColor: "#ffffff",
    },
  },
  {
    name: "Centered",
    values: {
      fontFamily: "modern",
      textAlign: "center",
      containerWidth: 520,
      cornerRadius: 18,
      buttonRadius: 28,
      backgroundColor: "#e9f4f2",
      contentBackgroundColor: "#ffffff",
      contentColor: "#102b2a",
      accentColor: "#147d74",
      buttonTextColor: "#ffffff",
    },
  },
  {
    name: "Contrast",
    values: {
      fontFamily: "modern",
      textAlign: "left",
      containerWidth: 720,
      cornerRadius: 12,
      buttonRadius: 6,
      backgroundColor: "#111827",
      contentBackgroundColor: "#182235",
      contentColor: "#f8fafc",
      accentColor: "#f4c95d",
      buttonTextColor: "#111827",
    },
  },
];

function campaignFontStack(font: NewsletterCampaignContent["fontFamily"]) {
  return font === "editorial"
    ? "Georgia, 'Times New Roman', serif"
    : font === "modern"
      ? "'Trebuchet MS', Arial, sans-serif"
      : "Arial, Helvetica, sans-serif";
}

function percent(value: number, total: number) {
  return total > 0 ? `${Math.round((value / total) * 1000) / 10}%` : "0%";
}

function minimumLocalScheduleValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export default function NewsletterWorkspaceView({
  userKey, request, selectedView, onViewChange, smtpTest,
  requirePasswordOnConnectionChange = true,
  unlimitedLabels = { subscribers: "No OrbitPage limit", sends: "No OrbitPage limit" },
  unavailableContent, deliveryNotice, loadingIndicator: LoadingIndicator = DefaultLoadingIndicator,
  dismissOnOutsideClick = true,
  subscriberTranslator,
}: NewsletterWorkspaceProps) {
  const tr: NewsletterTranslator = subscriberTranslator ?? (english => english);
  const [data, setData] = useState<NewsletterDashboardData | null>(null);
  const [localView, setLocalView] = useState<NewsletterView>("overview");
  const view = selectedView ?? localView;
  const [campaignPage, setCampaignPage] = useState(1);
  const archive = useNewsletterPage(request, "/api/newsletter/campaigns/page", data?.campaigns,
    view === "overview" && data?.campaignPageSize && campaignPage > 1 ? { page: campaignPage } : null);
  const campaignTotal = archive.data?.total ?? data?.campaignCounts?.total ?? data?.campaigns.length ?? 0;
  const campaignPages = data?.campaignPageSize ? Math.ceil(campaignTotal / data.campaignPageSize) : 1;
  const currentPage = archive.data?.page ?? campaignPage;
  const setView = (next: NewsletterView) => { setLocalView(next); onViewChange?.(next); };
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [smtp, setSmtp] = useState({
    host: "",
    port: 587,
    username: "",
    password: "",
    fromName: "",
    fromEmail: "",
    replyTo: "",
    senderType: "business",
    footerText: "",
    senderAddress: "",
    privacyPolicyUrl: "",
    termsUrl: "",
  });
  const [subscriber, setSubscriber] = useState({
    email: "",
    name: "",
    consentConfirmed: false,
  });
  const smtpPasswordRequired = !data?.settings.passwordConfigured
    || (requirePasswordOnConnectionChange && (
      smtp.host.trim().toLowerCase().replace(/\.$/, "") !== data.settings.host
      || smtp.port !== data.settings.port
      || smtp.username.trim() !== data.settings.username
    ));
  const [campaign, setCampaign] = useState<CampaignDraft>({
    ...EMPTY_CAMPAIGN,
    content: { ...EMPTY_CAMPAIGN.content },
  });
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  const [report, setReport] = useState<NewsletterCampaign | null>(null);
  const scheduleTime = scheduledFor ? new Date(scheduledFor).getTime() : NaN;
  const validSchedule = scheduleTime > Date.now() && minimumLocalScheduleValue(new Date(scheduleTime)) === scheduledFor;
  const [campaignToDelete, setCampaignToDelete] =
    useState<NewsletterCampaign | null>(null);
  const deleteDialogRef = useDialogAccessibility<HTMLDivElement>(Boolean(campaignToDelete), () => { if (action === null) setCampaignToDelete(null); }, undefined, dismissOnOutsideClick && action === null);

  const load = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const result = await request<NewsletterDashboardData>("/api/newsletter",
        { method: "GET" },
      );
      setData(result);
      setCampaignPage(1);
      setSmtp({
        host: result.settings.host,
        port: result.settings.port,
        username: result.settings.username,
        password: "",
        fromName: result.settings.fromName,
        fromEmail: result.settings.fromEmail,
        replyTo: result.settings.replyTo || "",
        senderType: result.settings.senderType,
        footerText: result.settings.footerText,
        senderAddress: result.settings.senderAddress,
        privacyPolicyUrl: result.settings.privacyPolicyUrl,
        termsUrl: result.settings.termsUrl,
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Newsletter data could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void load(true);
  }, [load, userKey]);

  const [smtpTestFailed, setSmtpTestFailed] = useState(false);

  async function run<T>(name: string, task: () => Promise<T>, success: string) {
    setAction(name);
    setError("");
    setMessage("");
    try {
      const result = await task();
      if (name === "smtp-test" || name === "smtp-save") setSmtpTestFailed(false);
      setMessage(success);
      await load();
      return result;
    } catch (requestError) {
      if (name === "smtp-test") setSmtpTestFailed(true);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The action failed.",
      );
      return null;
    } finally {
      setAction(null);
    }
  }

  async function saveSmtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(
      "smtp-save",
      () =>
        request("/api/newsletter/settings", {
          method: "PUT",
          body: JSON.stringify(smtp),
        }),
      "SMTP settings saved. Verify the connection before sending.",
    );
  }

  async function testSmtp() {
    await run(
      "smtp-test",
      smtpTest?.send ?? (() =>
        request("/api/newsletter/settings/test", {
          method: "POST",
          body: JSON.stringify({ recipient: smtp.fromEmail }),
        })),
      `Connection verified. A test message was sent to ${smtpTest?.recipientLabel ?? smtp.fromEmail}.`,
    );
  }

  async function addSubscriber(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await run(
      "subscriber-add",
      () =>
        request("/api/newsletter/subscribers", {
          method: "POST",
          body: JSON.stringify({ ...subscriber, source: "manual" }),
        }),
      tr("The subscriber has been added to your list.", "L’iscritto è stato aggiunto alla tua lista."),
    );
    if (result) setSubscriber({ email: "", name: "", consentConfirmed: false });
  }

  async function removeSubscriber(id: string) {
    if (!window.confirm("Remove this subscriber from the newsletter list?"))
      return;
    await run(
      `subscriber-remove:${id}`,
      () =>
        request(`/api/newsletter/subscribers/${encodeURIComponent(id)}`,
          { method: "DELETE" },
        ),
      tr("The subscriber has been removed from your list.", "L’iscritto è stato rimosso dalla tua lista."),
    );
  }

  async function saveCampaign(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    return run(
      "campaign-save",
      () =>
        request<NewsletterCampaign>("/api/newsletter/campaigns", {
          method: "POST",
          body: JSON.stringify(campaign),
        }),
      "Campaign draft saved.",
    );
  }

  async function queueCampaign(mode: "now" | "schedule") {
    if (mode === "schedule" && (!validSchedule || scheduleTime <= Date.now())) {
      setError("Choose a future date and time.");
      return;
    }
    const saved = await saveCampaign();
    if (!saved) return;
    const id = saved.campaignId;
    setCampaign(campaignFromSaved(saved));
    if (mode === "schedule" && scheduleTime <= Date.now()) {
      setError("Choose a future date and time.");
      return;
    }
    const date = mode === "schedule" ? new Date(scheduleTime).toISOString() : null;
    const queued = await run(
      `campaign-${mode}`,
      () =>
        request(`/api/newsletter/campaigns/${encodeURIComponent(id)}/send`,
          {
            method: "POST",
            body: JSON.stringify({ scheduledFor: date }),
          },
        ),
      mode === "now" ? "Campaign queued for sending." : tr("Your newsletter campaign has been scheduled.", "La campagna newsletter è stata programmata."),
    );
    if (!queued) return;
    setCampaign({ ...EMPTY_CAMPAIGN, content: { ...EMPTY_CAMPAIGN.content } });
    setScheduledFor(null);
  }

  async function cancelCampaign(id: string) {
    await run(
      `campaign-cancel:${id}`,
      () =>
        request(`/api/newsletter/campaigns/${encodeURIComponent(id)}/send`,
          { method: "DELETE" },
        ),
      "Scheduled campaign canceled.",
    );
  }

  async function deleteCampaign() {
    if (!campaignToDelete) return;
    const deleted = await run(
      `campaign-delete:${campaignToDelete.campaignId}`,
      () =>
        request(`/api/newsletter/campaigns/${encodeURIComponent(campaignToDelete.campaignId)}`,
          { method: "DELETE" },
        ),
      "Campaign and delivery data deleted.",
    );
    if (!deleted) return;
    if (campaign.campaignId === campaignToDelete.campaignId)
      setCampaign({
        ...EMPTY_CAMPAIGN,
        content: { ...EMPTY_CAMPAIGN.content },
      });
    setCampaignToDelete(null);
  }

  function updateCampaignContent(values: Partial<NewsletterCampaignContent>) {
    setCampaign((current) => ({
      ...current,
      content: { ...current.content, ...values },
    }));
  }

  async function copySignupUrl() {
    if (!data?.signupUrl) return;
    try {
      await navigator.clipboard.writeText(data.signupUrl);
      setMessage(tr("The signup link has been copied to your clipboard.", "Il link di iscrizione è stato copiato negli appunti."));
    } catch {
      setError("The browser could not copy the signup link.");
    }
  }

  if (loading)
    return (
      <section className="newsletter-loading">
        <LoadingIndicator size={20} />
        <span>Loading newsletter workspace</span>
      </section>
    );
  if (!data)
    return (
      <section className="newsletter-empty">
        <Mail size={28} />
        <h2>Newsletter unavailable</h2>
        <p>{error || "Reload the page and try again."}</p>
        <button
          className="button secondary"
          onClick={() => void load(true)}
          type="button"
        >

          Try again
        </button>
      </section>
    );
  if (!data.available && unavailableContent) return <>{unavailableContent}</>;
  return (
    <section className="newsletter-workspace">
      <div className="newsletter-toolbar">
        <nav aria-label="Newsletter sections" className="newsletter-tabs">
          {(
            ["overview", "campaigns", "subscribers", "smtp"] as NewsletterView[]
          ).map((item) => (
            <button
              className={view === item ? "active" : ""}
              key={item}
              onClick={() => setView(item)}
              type="button"
            >
              {item === "smtp" ? "Settings" : item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </nav>
        {data.signupUrl && (
          <button
            className="button secondary compact"
            onClick={copySignupUrl}
            type="button"
          >

            Copy signup link
          </button>
        )}
      </div>
      {error && scheduledFor === null && (
        <p className="error newsletter-feedback" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success newsletter-feedback" role="status">
          <Check aria-hidden="true" size={16} />
          {message}
        </p>
      )}

      {view === "overview" && (
        <div className="newsletter-overview">
          <section
            className="newsletter-metrics"
            aria-label="Newsletter summary"
          >
            <article>
              <span>Active subscribers</span>
              <strong>{data.subscriberCounts.active}</strong>
              <small>
                {data.subscriberCounts.pending} waiting for confirmation
                {data.planId === "oss" && <> · {unlimitedLabels.subscribers}</>}
              </small>
            </article>
            <article>
              <span>Sends this month</span>
              <strong>{data.limits.sendsThisMonth}</strong>
              <small>
                {data.limits.maxSendsPerMonth === null
                  ? unlimitedLabels.sends
                  : `${data.limits.maxSendsPerMonth} monthly limit`}
              </small>
            </article>
            <article>
              <span>Campaigns</span>
              <strong>{campaignTotal}</strong>
              <small>
                {
                  data.campaignCounts?.scheduled ?? data.campaigns.filter((item) => item.status === "scheduled")
                    .length
                }{" "}
                scheduled
                {data.planId === "oss" && <> · {tr("No OrbitPage limit", "Nessun limite di OrbitPage")}</>}
              </small>
            </article>
            <article>
              <span>SMTP</span>
              <strong className="newsletter-metric-status">
                {data.settings.verifiedAt && data.settings.complianceReady
                  ? "Ready"
                  : data.settings.verifiedAt
                    ? "Complete"
                  : data.settings.configured
                    ? "Verify"
                    : "Connect"}
              </strong>
              <small>{data.settings.host || "No server configured"}</small>
            </article>
          </section>
          <section className="newsletter-recent newsletter-campaign-list">
            <header>
              <div>
                <h3>Campaign performance</h3>
              </div>
              <button className="button ghost compact" onClick={() => setView("campaigns")} type="button">Open campaigns</button>
            </header>
            {archive.error ? <p role="alert">{archive.error} <button type="button" className="button secondary" onClick={archive.retry}>{tr("Try again", "Riprova")}</button></p>
            : archive.pending ? <p role="status" className="newsletter-subscriber-scope">{tr("Loading...", "Caricamento...")}</p>
            : campaignTotal === 0 ? (
              <div className="newsletter-zero">
                <Mail size={22} />
                <div>
                  <strong>No saved campaigns</strong>
                  <span>Choose a template or start from a blank draft.</span>
                </div>
              </div>
            ) : (
              <table className="newsletter-performance" aria-label="Campaign performance">
                <thead>
                  <tr>
                    <th scope="col">Campaign</th>
                    <th scope="col">Status</th>
                    {reportLabels.map(label => <th key={label} scope="col">{label}</th>)}
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {(archive.data?.rows ?? data.campaigns).map(item => (
                    <tr className="newsletter-report" key={item.campaignId}>
                      <th scope="row">
                        <button className="newsletter-report-main" type="button" onClick={() => setReport(item)} aria-haspopup="dialog">
                          <strong>{item.name}</strong>
                          <Eye aria-hidden="true" size={15} />
                        </button>
                        <small>{campaignDate(item)}</small>
                      </th>
                      <td><span className={`newsletter-status ${item.status}`}>{item.status}</span></td>
                      {reportValues(item).map((value, i) => (
                        <td key={reportLabels[i]} className="newsletter-report-value">
                          <span aria-hidden="true">{reportLabels[i]}</span>
                          <strong>{value}</strong>
                        </td>
                      ))}
                      <td>
                        <div className="newsletter-campaign-actions">
                          {item.status === "draft" && (
                            <button
                              className="button ghost compact"
                              onClick={() => {
                                setView("campaigns");
                                setCampaign(campaignFromSaved(item));
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              type="button"
                            >
                              Edit
                            </button>
                          )}
                          {item.status === "scheduled" && (
                            <button
                              className="button ghost compact"
                              onClick={() => void cancelCampaign(item.campaignId)}
                              type="button"
                            >
                              Cancel send
                            </button>
                          )}
                          {canDeleteNewsletterCampaign(item.status) && (
                            <button
                              aria-label={`Delete ${item.name} permanently`}
                              className="newsletter-icon-button"
                              disabled={action !== null}
                              onClick={() => setCampaignToDelete(item)}
                              title="Delete campaign and delivery report"
                              type="button"
                            >
                              {action === `campaign-delete:${item.campaignId}` ? (
                                <LoadingIndicator size={14} />
                              ) : (
                                <Trash2 size={15} />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {campaignPages > 1 && <footer className="newsletter-subscriber-pagination">
              <nav aria-label="Campaign performance">
                <button type="button" className="button secondary compact" aria-label={tr("Previous page", "Pagina precedente")}
                  disabled={archive.pending || currentPage <= 1} onClick={() => setCampaignPage(currentPage - 1)}><ChevronLeft aria-hidden="true" size={16} /></button>
                <span>{tr("Page {page} of {pages}", "Pagina {page} di {pages}").replace("{page}", String(currentPage)).replace("{pages}", String(campaignPages))}</span>
                <button type="button" className="button secondary compact" aria-label={tr("Next page", "Pagina successiva")}
                  disabled={archive.pending || currentPage >= campaignPages} onClick={() => setCampaignPage(currentPage + 1)}><ChevronRight aria-hidden="true" size={16} /></button>
              </nav>
            </footer>}
          </section>
        </div>
      )}

      {view === "smtp" && (
        <div className="newsletter-smtp-layout">
          <form className="newsletter-smtp-form" onSubmit={saveSmtp}>
            <header>
              <div>
                <h3>Sender and delivery</h3>
              </div>
              <span className={`newsletter-verified ${smtpTestFailed ? "failed" : data.settings.verifiedAt ? "connected" : "pending"}`} role="status" aria-label={smtpTestFailed ? "Connection failed" : data.settings.verifiedAt ? "Connection working" : "Connection not tested"} title={smtpTestFailed ? "Connection failed. Check your settings and test again." : data.settings.verifiedAt ? "Connection working at the last successful test." : "Test the connection to check your account."}><span aria-hidden="true">{smtpTestFailed ? "×" : data.settings.verifiedAt ? "✓" : "—"}</span></span>
            </header>
            <div className="newsletter-form-grid">
              {deliveryNotice}
              <section className="newsletter-settings-group wide">
                <div className="newsletter-settings-section">
                  <strong>SMTP connection</strong>
                  <span>Connect the server that sends confirmation messages and campaigns.</span>
                </div>
                <div className="newsletter-settings-fields">
                <label className="field wide">
                <span className="label">SMTP host</span>
                <input
                  className="input"
                  onChange={(event) =>
                    setSmtp((value) => ({ ...value, host: event.target.value }))
                  }
                  placeholder="smtp.example.com"
                  required
                  value={smtp.host}
                />
              </label>
              <label className="field">
                <span className="label">Port</span>
                <select
                  className="input"
                  onChange={(event) =>
                    setSmtp((value) => ({
                      ...value,
                      port: Number(event.target.value),
                    }))
                  }
                  value={smtp.port}
                >
                  <option value={465}>465 — TLS</option>
                  <option value={587}>587 — STARTTLS</option>
                  <option value={2525}>2525 — STARTTLS</option>
                </select>
              </label>
              <label className="field">
                <span className="label">Username</span>
                <input
                  autoComplete="username"
                  className="input"
                  onChange={(event) =>
                    setSmtp((value) => ({
                      ...value,
                      username: event.target.value,
                    }))
                  }
                  required
                  value={smtp.username}
                />
              </label>
              <label className="field">
                <span className="label">Password</span>
                <input
                  autoComplete="new-password"
                  className="input"
                  onChange={(event) =>
                    setSmtp((value) => ({
                      ...value,
                      password: event.target.value,
                    }))
                  }
                  placeholder={
                    !smtpPasswordRequired
                      ? "Leave blank to keep it"
                      : "SMTP password"
                  }
                  required={smtpPasswordRequired}
                  type="password"
                  value={smtp.password}
                />
              </label>
                </div>
              </section>
              <section className="newsletter-settings-group wide">
                <div className="newsletter-settings-section">
                  <strong>Sender profile</strong>
                  <span>Shown on signup pages and used consistently in every newsletter.</span>
                </div>
                <div className="newsletter-settings-fields">
                <label className="field">
                <span className="label">Business / sender name</span>
                <input
                  className="input"
                  onChange={(event) =>
                    setSmtp((value) => ({
                      ...value,
                      fromName: event.target.value,
                    }))
                  }
                  required
                  value={smtp.fromName}
                />
              </label>
              <label className="field">
                <span className="label">Sender type</span>
                <select
                  className="input"
                  onChange={(event) => setSmtp((value) => ({ ...value, senderType: event.target.value }))}
                  value={smtp.senderType}
                >
                  <option value="individual">Individual / private</option>
                  <option value="bar">Bar / café</option>
                  <option value="restaurant">Restaurant</option>
                  <option value="creator">Creator</option>
                  <option value="business">Business / shop</option>
                  <option value="association">Association / nonprofit</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="field">
                <span className="label">Sender email</span>
                <input
                  className="input"
                  onChange={(event) =>
                    setSmtp((value) => ({
                      ...value,
                      fromEmail: event.target.value,
                    }))
                  }
                  required
                  type="email"
                  value={smtp.fromEmail}
                />
              </label>
              <label className="field">
                <span className="label">
                  Reply-to <small>optional</small>
                </span>
                <input
                  className="input"
                  onChange={(event) =>
                    setSmtp((value) => ({
                      ...value,
                      replyTo: event.target.value,
                    }))
                  }
                  type="email"
                  value={smtp.replyTo}
                />
              </label>
              <label className="field wide">
                <span className="label">Default footer text <small>optional</small></span>
                <textarea
                  className="input"
                  maxLength={500}
                  onChange={(event) => setSmtp((value) => ({ ...value, footerText: event.target.value }))}
                  placeholder="You receive this email because you subscribed to our updates."
                  rows={3}
                  value={smtp.footerText}
                />
              </label>
                </div>
              </section>
              <section className="newsletter-settings-group wide">
                <div className="newsletter-settings-section">
                  <strong>Compliance</strong>
                  <span>Required before signup forms or campaign sending can be enabled.</span>
                </div>
                <div className="newsletter-settings-fields">
              <label className="field wide">
                <span className="label">Sender address / legal details</span>
                <input
                  className="input"
                  maxLength={300}
                  onChange={(event) => setSmtp((value) => ({ ...value, senderAddress: event.target.value }))}
                  placeholder="Business name, street, city and country"
                  required
                  value={smtp.senderAddress}
                />
              </label>
              <label className="field">
                <span className="label">Privacy Policy URL</span>
                <input
                  className="input"
                  maxLength={2048}
                  onChange={(event) => setSmtp((value) => ({ ...value, privacyPolicyUrl: event.target.value }))}
                  placeholder="https://example.com/privacy"
                  required
                  type="url"
                  value={smtp.privacyPolicyUrl}
                />
              </label>
              <label className="field">
                <span className="label">Terms URL</span>
                <input
                  className="input"
                  maxLength={2048}
                  onChange={(event) => setSmtp((value) => ({ ...value, termsUrl: event.target.value }))}
                  placeholder="https://example.com/terms"
                  required
                  type="url"
                  value={smtp.termsUrl}
                />
              </label>
                </div>
              </section>
            </div>
            <footer>
              <button
                aria-busy={action === "smtp-save"}
                className="button"
                disabled={action !== null}
                type="submit"
              >
                {action === "smtp-save" ? (
                  <LoadingIndicator size={16} />
                ) : (
                  null
                )}
                Save settings
              </button>
              <button
                aria-busy={action === "smtp-test"}
                className="button secondary"
                disabled={action !== null || !data.settings.configured}
                onClick={testSmtp}
                type="button"
              >
                {action === "smtp-test" ? (
                  <LoadingIndicator size={16} />
                ) : (
                  null
                )}
                Verify and send test
              </button>
            </footer>
          </form>
          <aside className="newsletter-smtp-notes">
            <Server aria-hidden="true" size={24} />
            <h3>Before the first campaign</h3>
            <ol>
              <li>Use a sender address authorized by your SMTP provider.</li>
              <li>Configure SPF, DKIM and DMARC on the sender domain.</li>
              <li>
                Send the verification message and check that it arrives
                correctly.
              </li>
            </ol>
            <p>
              OrbitPage requires TLS and blocks private network destinations.
              Passwords are encrypted at rest and never returned to the browser.
            </p>
          </aside>
        </div>
      )}

      {view === "subscribers" && (
        <div className="newsletter-subscriber-layout">
          <section className="newsletter-subscriber-tools">
            <form onSubmit={addSubscriber}>
              <header>
                <div>
                  <h3>Add a subscriber</h3>
                </div>
                <UserRoundPlus size={21} />
              </header>
              <div className="newsletter-form-grid">
                <label className="field">
                  <span className="label">Email</span>
                  <input
                    className="input"
                    onChange={(event) =>
                      setSubscriber((value) => ({
                        ...value,
                        email: event.target.value,
                      }))
                    }
                    required
                    type="email"
                    value={subscriber.email}
                  />
                </label>
                <label className="field">
                  <span className="label">
                    Name <small>optional</small>
                  </span>
                  <input
                    className="input"
                    onChange={(event) =>
                      setSubscriber((value) => ({
                        ...value,
                        name: event.target.value,
                      }))
                    }
                    value={subscriber.name}
                  />
                </label>
              </div>
              <label className="newsletter-consent">
                <input
                  checked={subscriber.consentConfirmed}
                  onChange={(event) =>
                    setSubscriber((value) => ({
                      ...value,
                      consentConfirmed: event.target.checked,
                    }))
                  }
                  required
                  type="checkbox"
                />
                <span>
                  I confirm this person explicitly agreed to receive marketing
                  email from this workspace.
                </span>
              </label>
              <button
                aria-busy={action === "subscriber-add"}
                className="button"
                disabled={action !== null}
                type="submit"
              >
                {action === "subscriber-add" ? (
                  <LoadingIndicator size={16} />
                ) : (
                  null
                )}
                Add subscriber
              </button>
            </form>
            <aside>
              <Link2 size={20} />
              <div>
                <strong>Public signup</strong>
                <span>
                  Share a hosted form with double opt-in. New addresses stay
                  pending until they click the confirmation email.
                </span>
              </div>
              {data.signupUrl && (
                <>
                  <input
                    aria-label="Newsletter signup URL"
                    readOnly
                    value={data.signupUrl}
                  />
                  <button
                    className="button secondary compact"
                    onClick={copySignupUrl}
                    type="button"
                  >

                    Copy
                  </button>
                </>
              )}
            </aside>
          </section>
          <section className="newsletter-subscriber-list">
            <header>
              <div>
                <h3>{data.subscriberCounts.total} {data.subscriberCounts.total === 1 ? "subscriber" : "subscribers"}</h3>
              </div>
              <span>
              {data.limits.maxSubscribers === null
                  ? unlimitedLabels.subscribers
                  : `${data.subscriberCounts.active + data.subscriberCounts.pending}/${data.limits.maxSubscribers} active or pending`}
              </span>
            </header>
            {data.subscribers.length === 0 ? (
              <div className="newsletter-zero">
                <UsersRound size={22} />
                <div>
                  <strong>No subscribers yet</strong>
                  <span>
                    Add consented contacts or share the public signup form.
                  </span>
                </div>
              </div>
            ) : (
              <NewsletterSubscriberTable subscribers={data.subscribers} total={data.subscriberCounts.total} request={request} action={action} onRemove={removeSubscriber} loadingIndicator={LoadingIndicator} tr={subscriberTranslator} />
            )}
          </section>
        </div>
      )}

      {view === "campaigns" && (
        <div className="newsletter-campaign-layout">
          <form className="newsletter-composer" onSubmit={saveCampaign}>
            <header>
              <div>
                <h3>
                  {campaign.campaignId ? "Edit campaign" : "New campaign"}
                </h3>
              </div>
              {campaign.campaignId && (
                <button
                  className="button ghost compact"
                  onClick={() =>
                    setCampaign({
                      ...EMPTY_CAMPAIGN,
                      content: { ...EMPTY_CAMPAIGN.content },
                    })
                  }
                  type="button"
                >
                  New draft
                </button>
              )}
            </header>
            <div className="newsletter-composer-fields">
              <label className="field">
                <span className="label">Internal campaign name</span>
                <input
                  className="input"
                  maxLength={100}
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      name: event.target.value,
                    }))
                  }
                  required
                  value={campaign.name}
                />
              </label>
              <label className="field">
                <span className="label">Email subject</span>
                <input
                  className="input"
                  maxLength={160}
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      subject: event.target.value,
                    }))
                  }
                  required
                  value={campaign.subject}
                />
              </label>
              <label className="field">
                <span className="label">Inbox preview</span>
                <input
                  className="input"
                  maxLength={200}
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      preheader: event.target.value,
                    }))
                  }
                  value={campaign.preheader}
                />
              </label>
              <label className="field">
                <span className="label">Eyebrow</span>
                <input
                  className="input"
                  maxLength={60}
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      content: {
                        ...value.content,
                        eyebrow: event.target.value,
                      },
                    }))
                  }
                  value={campaign.content.eyebrow}
                />
              </label>
              <label className="field">
                <span className="label">Headline</span>
                <input
                  className="input"
                  maxLength={140}
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      content: {
                        ...value.content,
                        headline: event.target.value,
                      },
                    }))
                  }
                  required
                  value={campaign.content.headline}
                />
              </label>
              <label className="field">
                <span className="label">
                  Image URL <small>optional, HTTPS</small>
                </span>
                <input
                  className="input"
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      content: {
                        ...value.content,
                        imageUrl: event.target.value,
                      },
                    }))
                  }
                  type="url"
                  value={campaign.content.imageUrl}
                />
              </label>
              <label className="field">
                <span className="label">
                  Image description <small>for accessibility</small>
                </span>
                <input
                  className="input"
                  maxLength={160}
                  onChange={(event) =>
                    updateCampaignContent({ imageAlt: event.target.value })
                  }
                  value={campaign.content.imageAlt}
                />
              </label>
              <label className="field">
                <span className="label">
                  Brand logo URL <small>optional, HTTPS</small>
                </span>
                <input
                  className="input"
                  onChange={(event) =>
                    updateCampaignContent({ logoUrl: event.target.value })
                  }
                  type="url"
                  value={campaign.content.logoUrl}
                />
              </label>
              <label className="field full">
                <span className="label">Message</span>
                <textarea
                  className="input"
                  maxLength={12000}
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      content: { ...value.content, body: event.target.value },
                    }))
                  }
                  required
                  rows={7}
                  value={campaign.content.body}
                />
              </label>
              <label className="field">
                <span className="label">Button label</span>
                <input
                  className="input"
                  maxLength={60}
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      content: {
                        ...value.content,
                        ctaLabel: event.target.value,
                      },
                    }))
                  }
                  value={campaign.content.ctaLabel}
                />
              </label>
              <label className="field">
                <span className="label">
                  Button URL <small>HTTPS</small>
                </span>
                <input
                  className="input"
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      content: { ...value.content, ctaUrl: event.target.value },
                    }))
                  }
                  type="url"
                  value={campaign.content.ctaUrl}
                />
              </label>
              <label className="field">
                <span className="label">Footer note</span>
                <input
                  className="input"
                  maxLength={500}
                  onChange={(event) =>
                    setCampaign((value) => ({
                      ...value,
                      content: {
                        ...value.content,
                        footerNote: event.target.value,
                      },
                    }))
                  }
                  value={campaign.content.footerNote}
                />
              </label>
              <fieldset className="newsletter-design-panel">
                <legend>Brand &amp; layout</legend>
                <div
                  aria-label="Email design presets"
                  className="newsletter-design-presets"
                >
                  {DESIGN_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      onClick={() => updateCampaignContent(preset.values)}
                      type="button"
                    >
                      <span
                        style={{
                          background: preset.values.contentBackgroundColor,
                          borderColor: preset.values.accentColor,
                        }}
                      />
                      {preset.name}
                    </button>
                  ))}
                </div>
                <div className="newsletter-design-controls">
                  <label className="field">
                    <span className="label">Typography</span>
                    <select
                      className="input"
                      onChange={(event) =>
                        updateCampaignContent({
                          fontFamily: event.target
                            .value as NewsletterCampaignContent["fontFamily"],
                        })
                      }
                      value={campaign.content.fontFamily}
                    >
                      <option value="system">Clean sans</option>
                      <option value="editorial">Editorial serif</option>
                      <option value="modern">Modern sans</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="label">Text alignment</span>
                    <select
                      className="input"
                      onChange={(event) =>
                        updateCampaignContent({
                          textAlign: event.target
                            .value as NewsletterCampaignContent["textAlign"],
                        })
                      }
                      value={campaign.content.textAlign}
                    >
                      <option value="left">Left</option>
                      <option value="center">Centered</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="label">Email width</span>
                    <select
                      className="input"
                      onChange={(event) =>
                        updateCampaignContent({
                          containerWidth: Number(
                            event.target.value,
                          ) as NewsletterCampaignContent["containerWidth"],
                        })
                      }
                      value={campaign.content.containerWidth}
                    >
                      <option value={520}>Compact</option>
                      <option value={640}>Standard</option>
                      <option value={720}>Wide</option>
                    </select>
                  </label>
                  <label className="field newsletter-range-field">
                    <span className="label">
                      Card corners <small>{campaign.content.cornerRadius}px</small>
                    </span>
                    <RangeSlider
                      aria-label="Card corners"
                      max={24}
                      min={0}
                      onChange={(event) =>
                        updateCampaignContent({
                          cornerRadius: Number(event.target.value),
                        })
                      }
                      value={campaign.content.cornerRadius}
                      valueLabel={`${campaign.content.cornerRadius}px`}
                    />
                  </label>
                  <label className="field newsletter-range-field">
                    <span className="label">
                      Button corners <small>{campaign.content.buttonRadius}px</small>
                    </span>
                    <RangeSlider
                      aria-label="Button corners"
                      max={28}
                      min={0}
                      onChange={(event) =>
                        updateCampaignContent({
                          buttonRadius: Number(event.target.value),
                        })
                      }
                      value={campaign.content.buttonRadius}
                      valueLabel={`${campaign.content.buttonRadius}px`}
                    />
                  </label>
                </div>
                <div className="newsletter-color-fields">
                  {([
                    ["Accent", "accentColor"],
                    ["Canvas", "backgroundColor"],
                    ["Email", "contentBackgroundColor"],
                    ["Text", "contentColor"],
                    ["Button text", "buttonTextColor"],
                  ] as const).map(([label, key]) => (
                    <div className="newsletter-color-field" key={key}>
                      <span>{label}</span>
                      <ColorPicker
                        label={`${label} color`}
                        onChange={(value) => updateCampaignContent({ [key]: value })}
                        value={campaign.content[key]}
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            </div>
            <footer className="newsletter-composer-actions">
              <button
                aria-busy={action === "campaign-save"}
                className="button secondary"
                disabled={action !== null}
                type="submit"
              >
                {action === "campaign-save" ? (
                  <LoadingIndicator size={16} />
                ) : (
                  null
                )}
                Save draft
              </button>
              <button
                className="button"
                disabled={action !== null || !data.settings.verifiedAt || !data.settings.complianceReady}
                onClick={() => void queueCampaign("now")}
                type="button"
              >

                Send now
              </button>
              <button
                className="button secondary"
                disabled={
                  action !== null ||
                  !data.settings.verifiedAt ||
                  !data.settings.complianceReady
                }
                aria-haspopup="dialog"
                onClick={() => { setError(""); setScheduledFor(""); }}
                type="button"
              >

                Schedule
              </button>
            </footer>
            {(!data.settings.verifiedAt || !data.settings.complianceReady) && (
              <p className="newsletter-inline-warning">
                Complete compliance and verify the SMTP connection before sending or scheduling.
              </p>
            )}
          </form>
          <aside className="newsletter-preview-column">
            <div className="newsletter-preview-label">
              <span>Preview</span>
              <small>{campaign.subject || "Email subject"}</small>
            </div>
            <CampaignEmailPreview campaign={campaign} />
          </aside>

        </div>
      )}
      {report && (
        <CampaignDialog title={report.name} onClose={() => setReport(null)} outside={dismissOnOutsideClick}>
          <CampaignDetails campaign={report} />
        </CampaignDialog>
      )}
      {scheduledFor !== null && (
        <CampaignDialog title="Schedule campaign" onClose={() => { setError(""); setScheduledFor(null); }}
          outside={dismissOnOutsideClick} busy={action !== null}>
          <form onSubmit={event => { event.preventDefault(); void queueCampaign("schedule"); }}>
            <label className="newsletter-schedule-action">
              <span className="label">Schedule date and time</span>
              <input
                min={minimumLocalScheduleValue(new Date(Date.now() + 60_000))}
                onChange={event => { setError(""); setScheduledFor(event.target.value); }}
                type="datetime-local"
                value={scheduledFor}
                required
                disabled={action !== null}
              />
              <small>{Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
            </label>
            {(error || (scheduledFor && !validSchedule)) && (
              <p role="alert" className="newsletter-report-error">{error || "Choose a future date and time."}</p>
            )}
            <button type="submit" className="button" disabled={!validSchedule || action !== null || !data.settings.verifiedAt || !data.settings.complianceReady}>
              {action !== null && <LoadingIndicator size={16} />}
              Confirm schedule
            </button>
          </form>
        </CampaignDialog>
      )}
      {campaignToDelete && (
        <div
          aria-labelledby="delete-campaign-title"
          aria-modal="true"
          className="newsletter-dialog-backdrop"
          ref={deleteDialogRef}
          onMouseDown={(event) => {
            if (event.currentTarget === event.target && action === null)
              setCampaignToDelete(null);
          }}
          role="dialog"
          tabIndex={-1}
        >
          <div className="newsletter-delete-dialog">
            <span className="newsletter-delete-icon">
              <Trash2 aria-hidden="true" size={20} />
            </span>
            <div>
              <p className="dashboard-kicker">Permanent action</p>
              <h3 id="delete-campaign-title">Delete this campaign?</h3>
              <p>
                <strong>{campaignToDelete.name}</strong>, its delivery report,
                opens and click records will be removed. This cannot be undone.
              </p>
              {campaignToDelete.status === "scheduled" && (
                <p className="newsletter-delete-note">
                  The scheduled send will be canceled and its reserved monthly
                  allowance released.
                </p>
              )}
            </div>
            <footer>
              <button
                className="button secondary"
                disabled={action !== null}
                onClick={() => setCampaignToDelete(null)}
                type="button"
              >
                Keep campaign
              </button>
              <button
                aria-busy={action !== null}
                className="button danger-button"
                disabled={action !== null}
                onClick={() => void deleteCampaign()}
                type="button"
              >
                {action !== null ? (
                  <LoadingIndicator size={16} />
                ) : (
                  null
                )}
                Delete permanently
              </button>
            </footer>
          </div>
        </div>
      )}
    </section>
  );
}

const reportLabels = ["Accepted", "Opened", "Clicked", "Rejected"];

function campaignDate(campaign: NewsletterCampaign) {
  const date = campaign.sentAt || (campaign.status === "scheduled" && campaign.scheduledFor) || campaign.updatedAt;
  return new Date(date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function reportValues({ stats, status }: NewsletterCampaign) {
  const total = stats.accepted + stats.rejected;
  if (!total && (status === "draft" || status === "scheduled")) return reportLabels.map(() => "—");
  return [stats.accepted, percent(stats.openedUnique, stats.accepted),
    percent(stats.clickedUnique, stats.accepted), percent(stats.rejected, total)];
}

function CampaignDialog({ title, children, onClose, busy = false, outside }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  outside: boolean;
}) {
  const ref = useDialogAccessibility<HTMLDivElement>(true, () => { if (!busy) onClose(); }, undefined, outside && !busy);
  return (
    <div className="newsletter-dialog-backdrop">
      <div className="newsletter-campaign-dialog" role="dialog" aria-modal="true" aria-labelledby="campaign-title" ref={ref} tabIndex={-1}>
        <header>
          <h3 id="campaign-title">{title}</h3>
          <button type="button" className="newsletter-icon-button" onClick={onClose} disabled={busy} aria-label="Close">
            <X size={17} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

function CampaignDetails({ campaign }: { campaign: NewsletterCampaign }) {
  const { stats, status } = campaign;
  const [, opened, clicked, rejected] = reportValues(campaign);
  return (
    <div className="newsletter-campaign-details">
      <div className="newsletter-report-summary">
        <span className={`newsletter-status ${status}`}>{status}</span>
        <small>{campaignDate(campaign)}</small>
      </div>
      <dl>
        <div><dt>Recipients</dt><dd>{campaign.targetCount}</dd></div>
        <div><dt>Attempted</dt><dd>{stats.attempted}</dd></div>
        <div><dt>Accepted by SMTP</dt><dd>{stats.accepted}</dd></div>
        <div><dt>Rejected by SMTP</dt><dd>{stats.rejected} <small>{rejected}</small></dd></div>
        <div><dt>Unique opens</dt><dd>{stats.openedUnique} <small>{opened}</small></dd></div>
        <div><dt>Unique clicks</dt><dd>{stats.clickedUnique} <small>{clicked}</small></dd></div>
        <div><dt>Unsubscribed</dt><dd>{stats.unsubscribed}</dd></div>
      </dl>
      {campaign.lastError && <p className="newsletter-report-error">{campaign.lastError}</p>}
      <div className="newsletter-report-subject">
        <strong>{campaign.subject}</strong>
        {campaign.preheader && <small>{campaign.preheader}</small>}
      </div>
      <CampaignEmailPreview campaign={campaignFromSaved(campaign)} />
    </div>
  );
}

function CampaignEmailPreview({ campaign }: { campaign: CampaignDraft }) {
  return (
    <div
      className="newsletter-email-preview"
      style={{
        background: campaign.content.backgroundColor,
        color: campaign.content.contentColor,
        fontFamily: campaignFontStack(campaign.content.fontFamily),
      }}
    >
      <div
        className="newsletter-email-preview-card"
        style={{
          background: campaign.content.contentBackgroundColor,
          borderRadius: campaign.content.cornerRadius,
          maxWidth: campaign.content.containerWidth,
          textAlign: campaign.content.textAlign,
        }}
      >
        {campaign.content.imageUrl.startsWith("https://") && (
          <img
            alt={campaign.content.imageAlt}
            className="newsletter-preview-hero"
            src={resolveSafePublicMediaUrl(campaign.content.imageUrl) || undefined}
          />
        )}
        <div className="newsletter-preview-content">
          {campaign.content.logoUrl.startsWith("https://") && (
            <img
              alt=""
              className="newsletter-preview-logo"
              src={resolveSafePublicMediaUrl(campaign.content.logoUrl) || undefined}
            />
          )}
          <small style={{ color: campaign.content.accentColor }}>
            {campaign.content.eyebrow}
          </small>
          <h3>{campaign.content.headline || "Campaign headline"}</h3>
          {campaign.content.body
            .split(/\n{2,}/)
            .map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          {campaign.content.ctaLabel && (
            <span
              className="newsletter-preview-cta"
              style={{
                background: campaign.content.accentColor,
                borderRadius: campaign.content.buttonRadius,
                color: campaign.content.buttonTextColor,
              }}
            >
              {campaign.content.ctaLabel}
            </span>
          )}
          <footer>
            {campaign.content.footerNote}
            <br />
            <u>Unsubscribe</u>
          </footer>
        </div>
      </div>
    </div>
  );
}
