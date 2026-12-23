import { useEffect, useRef, useState } from "react";
import { parseOrbitPageBlocks, type PageOnboardingDraft } from "@orbitpage/page-schema";
import { linksApi, profileApi, themeApi, uploadApi } from "@/lib/api-client";
import { withBasePath } from "@/lib/base-path";
import { useAppI18n } from "@/lib/i18n";
import { defaultTheme } from "@/lib/theme";
import { themePresets } from "@/lib/theme-presets";
import { PageOnboarding } from "./PageOnboarding";
import { OrbitPageBrand } from "./OrbitPageBrand";
import { OrbitLoadingState } from "./ui/orbit-loader";
import { Button } from "./ui/button";

/** Local credentials are already established before this optional page setup starts. */
export function LocalPageOnboarding({ onComplete }: { onComplete: (backup?: File) => void | Promise<void> }) {
  const { tr } = useAppI18n();
  const [initial, setInitial] = useState<PageOnboardingDraft>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const uploadedAvatar = useRef<{ file: File; url: string } | undefined>(undefined);
  useEffect(() => {
    let active = true;
    setError("");
    void Promise.all([profileApi.get(), linksApi.get(), themeApi.get()]).then(([profile, links, theme]) => {
      if (!active) return;
      const [firstName = "", ...rest] = (profile.name || "").split(/\s+/);
      setInitial({ identityType: profile.appearance?.profilePreset === "company" ? "business" : profile.appearance?.profilePreset === "studio" ? "studio" : "person",
        firstName, lastName: rest.join(" "), businessName: profile.name || "", bio: profile.bio || "", avatarUrl: profile.showAvatar ? profile.avatar || "" : "",
        socials: { instagram: profile.social_links?.instagram || "", linkedin: profile.social_links?.linkedin || "", tiktok: profile.social_links?.tiktok || "", youtube: profile.social_links?.youtube || "" },
        links: parseOrbitPageBlocks(links), themeId: theme.orbitPageAccess?.presetId || "default" });
    }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : tr("Setup could not be loaded.", "Impossibile caricare la configurazione.")); });
    return () => { active = false; };
  }, [attempt, tr]);
  return <main className="initial-setup-page">
    <header className="page-onboarding__local-header"><OrbitPageBrand /></header>
    {initial ? <PageOnboarding initial={initial} publicUrl={`${location.origin}${withBasePath("/")}`}
      onSkip={async () => { await onComplete(); }} onImport={async file => { await onComplete(file); }}
      onComplete={async (draft, avatar) => {
        let avatarUrl = draft.avatarUrl;
        if (avatar) {
          if (uploadedAvatar.current?.file === avatar) avatarUrl = uploadedAvatar.current.url;
          else {
            const upload = await uploadApi.uploadImage(avatar, "onboarding-avatar");
            avatarUrl = upload.fullUrl; uploadedAvatar.current = { file: avatar, url: avatarUrl };
          }
        }
        await profileApi.update({ name: draft.identityType === "person" ? [draft.firstName.trim(), draft.lastName.trim()].filter(Boolean).join(" ") : draft.businessName.trim(),
          bio: draft.bio, avatar: avatarUrl, showAvatar: Boolean(avatarUrl), socialLinks: draft.socials,
          appearance: { profilePreset: draft.identityType === "business" ? "company" : draft.identityType === "studio" ? "studio" : "creator" } });
        await linksApi.update(draft.links);
        await themeApi.update(themePresets.find(item => item.id === draft.themeId)?.theme || defaultTheme);
        await onComplete();
      }} /> : error ? <section role="alert"><p>{error}</p><Button onClick={() => setAttempt(value => value + 1)}>{tr("Try again", "Riprova")}</Button></section>
        : <OrbitLoadingState title={tr("Preparing your page", "Preparazione della pagina")} state="connecting" />}
  </main>;
}
