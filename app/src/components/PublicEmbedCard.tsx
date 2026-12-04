import { lazy, Suspense, useEffect, useState } from "react";
import { Code2, Mail, MapPinned, Play, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { consentManager } from "@/lib/consent-manager";
import { apiPath } from "@/lib/base-path";
import { hasStaticPublicSnapshot } from "@/lib/public-runtime";
import {
  getEmbedData,
  getKnownEmbedUrl,
  getEmbedProviderPlaceholder,
  getEmbedProviderLabel,
  getTypeformFormReference,
  resolveEmbedProvider,
  type EmbedProvider,
} from "@/lib/link-blocks";
import { brandServiceColors, isBrandServiceProvider } from "@/lib/service-brand";
import { ServiceBrandIcon } from "./ServiceBrandIcon";
import {
  getPublicAccentStyle,
  getPublicBlockPadding,
  getPublicBlockStyle,
  getPublicButtonStyle,
  getPublicIconContent,
  getPublicTextColor,
} from "@/lib/public-block-style";
import type { LinkData } from "./LinkCard";

const TypeformWidget = lazy(() => import("@typeform/embed-react").then(({ Widget }) => ({ default: Widget })));

interface PublicEmbedCardProps {
  link: LinkData;
}

const getProviderIcon = (provider: Exclude<EmbedProvider, 'auto'>) => {
  if (isBrandServiceProvider(provider)) return <ServiceBrandIcon provider={provider} className="h-5 w-5" />;
  if (provider === 'google_maps') return <MapPinned className="h-5 w-5" />;
  if (provider === 'newsletter') return <Mail className="h-5 w-5" />;
  return <Code2 className="h-5 w-5" />;
};

export const PublicEmbedCard = ({ link }: PublicEmbedCardProps) => {
  const embed = getEmbedData(link.content);
  const provider = resolveEmbedProvider(embed.provider, embed.snippet);
  const category = embed.consentCategory || 'marketing';
  const [isGranted, setIsGranted] = useState(() => consentManager.isGranted(category));
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  useEffect(() => {
    const syncConsent = () => setIsGranted(consentManager.isGranted(category));
    syncConsent();
    return consentManager.onConsentChange(syncConsent);
  }, [category]);

  useEffect(() => {
    if (!isGranted) setPlayingUrl(null);
  }, [isGranted]);

  const textColor = getPublicTextColor(link);
  const secondaryStyle = textColor ? { color: textColor, opacity: 0.72 } : undefined;
  const providerLabel = getEmbedProviderLabel(provider);
  const embedderUrl = typeof window === 'undefined' ? undefined : window.location.href;
  const knownProviderUrl = getKnownEmbedUrl(provider, embed.snippet, embedderUrl);
  const youtubeVideoId = provider === 'youtube' ? knownProviderUrl?.match(/\/embed\/([\w-]{11})(?:\?|$)/)?.[1] : null;
  const showYouTubePreview = Boolean(youtubeVideoId && playingUrl !== knownProviderUrl);
  const playerUrl = provider === 'youtube' && knownProviderUrl && playingUrl === knownProviderUrl
    ? `${knownProviderUrl}${knownProviderUrl.includes('?') ? '&' : '?'}autoplay=1`
    : knownProviderUrl;
  const typeformReference = provider === 'typeform' ? getTypeformFormReference(embed.snippet) : null;
  const requiresAllowlistedUrl = provider !== 'custom' && provider !== 'newsletter';
  const invalidProviderUrl = Boolean(embed.snippet) && requiresAllowlistedUrl && !knownProviderUrl;
  const staticCustomEmbedUnavailable = !requiresAllowlistedUrl && !knownProviderUrl && hasStaticPublicSnapshot();
  const brandColor = isBrandServiceProvider(provider) ? brandServiceColors[provider] : undefined;
  const usesResponsiveVideoFrame = provider === 'youtube' || provider === 'vimeo' || provider === 'loom';
  const showHeader = provider !== 'youtube' || Boolean(link.title.trim() || link.description.trim());
  const embedViewportStyle = usesResponsiveVideoFrame
    ? { aspectRatio: '16 / 9', minHeight: '200px' }
    : { height: `${embed.height || 360}px` };

  if (!embed.snippet) {
    return (
      <Card className="glass-card p-0" style={getPublicBlockStyle(link)}>
        <div className={getPublicBlockPadding(link.size)}>
          <div className="rounded-xl border border-dashed border-current/25 px-4 py-7 text-center text-sm font-medium opacity-70">
            Paste a {providerLabel} URL from Edit to configure this block.
            <span className="mt-2 block text-xs font-normal">{getEmbedProviderPlaceholder(provider)}</span>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="glass-card overflow-hidden p-0" style={getPublicBlockStyle(link)}>
      {showHeader && <div className={`public-block-header ${getPublicBlockPadding(link.size)}`}>
        <span data-block-icon className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/15" style={{ ...getPublicAccentStyle(link), ...(!link.icon && brandColor ? { color: brandColor } : {}) }}>
          {getPublicIconContent(link, getProviderIcon(provider))}
        </span>
        <div className="public-block-copy">
          <div className="public-block-header">
            <p className="w-full font-semibold leading-tight">{link.title || providerLabel}</p>
            <span className="rounded-full border border-current/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] opacity-65">{providerLabel}</span>
          </div>
          {link.description ? <p className="mt-1 text-sm leading-relaxed" style={secondaryStyle}>{link.description}</p> : null}
        </div>
      </div>}

      {invalidProviderUrl ? (
        <div className={`border-t border-current/10 ${getPublicBlockPadding(link.size)}`}>
          <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-5 py-7 text-center">
            {getProviderIcon(provider)}
            <p className="mt-3 text-sm font-semibold">Invalid {providerLabel} URL</p>
            <p className="mt-1 max-w-sm text-xs leading-5" style={secondaryStyle}>
              Paste a public URL from the official {providerLabel} website. Shortened and unrelated domains are not loaded.
            </p>
          </div>
        </div>
      ) : isGranted && staticCustomEmbedUnavailable ? (
        <div className={`border-t border-current/10 ${getPublicBlockPadding(link.size)}`}>
          <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-current/15 bg-current/[0.04] px-5 py-7 text-center">
            <Code2 className="h-7 w-7 opacity-65" />
            <p className="mt-3 text-sm font-semibold">Custom embed unavailable</p>
            <p className="mt-1 max-w-sm text-xs leading-5" style={secondaryStyle}>
              This published page does not load custom embed code from the account API.
            </p>
          </div>
        </div>
      ) : isGranted ? (
        <div className="relative w-full overflow-hidden border-t border-current/10 bg-slate-950/10" style={embedViewportStyle}>
          {showYouTubePreview ? (
            <button
              type="button"
              aria-label={`Play YouTube video${link.title ? `: ${link.title}` : ''}`}
              onClick={() => setPlayingUrl(knownProviderUrl)}
              className="group relative block h-full w-full overflow-hidden bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
            >
              <img
                src={`https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/15 transition-colors group-hover:bg-black/25">
                <span className="flex h-12 w-[68px] items-center justify-center rounded-xl bg-[#ff0000] shadow-lg">
                  <Play aria-hidden="true" className="h-7 w-7 fill-white text-white" />
                </span>
              </span>
            </button>
          ) : typeformReference ? (
            <Suspense fallback={<div className="flex h-full items-center justify-center text-sm font-medium opacity-65">Loading Typeform...</div>}>
              <TypeformWidget
                id={typeformReference.id}
                region={typeformReference.region}
                className="h-full w-full"
                style={{ height: '100%', width: '100%' }}
                lazy
                inlineOnMobile
                disableTracking
                redirectTarget="_self"
                iframeProps={{
                  title: `${providerLabel}: ${link.title || 'embedded form'}`,
                  loading: 'lazy',
                  referrerPolicy: 'strict-origin-when-cross-origin',
                }}
              />
            </Suspense>
          ) : (
            <iframe
              src={playerUrl || apiPath(`/embed/${encodeURIComponent(link.id)}`)}
              title={`${providerLabel}: ${link.title || 'embedded content'}`}
              className={`h-full w-full border-0 ${provider === 'instagram' || provider === 'facebook' ? 'mx-auto block max-w-[540px]' : ''}`}
              loading="lazy"
              referrerPolicy="origin"
              sandbox={knownProviderUrl
                ? "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation allow-top-navigation-by-user-activation"
                : "allow-scripts allow-forms allow-popups allow-presentation"}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          )}
        </div>
      ) : (
        <div className={`border-t border-current/10 ${getPublicBlockPadding(link.size)}`}>
          <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-current/15 bg-current/[0.04] px-5 py-8 text-center">
            <ShieldCheck className="h-8 w-8 opacity-70" />
            <p className="mt-3 text-sm font-semibold">Third-party content blocked</p>
            <p className="mt-1 max-w-sm text-xs leading-5" style={secondaryStyle}>
              {providerLabel} will load only after {category} consent. No request has been sent to the provider yet.
            </p>
            <button
              type="button"
              onClick={() => {
                consentManager.showBanner();
                consentManager.openPreferences();
              }}
              className="mt-4 inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition-smooth hover:bg-primary/90"
              style={getPublicButtonStyle(link)}
            >
              Manage cookie preferences
            </button>
          </div>
        </div>
      )}
    </Card>
  );
};
