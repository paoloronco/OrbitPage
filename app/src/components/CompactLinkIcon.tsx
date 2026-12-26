import type { ComponentType } from "react";
import { FileText, Globe2, Link2, Mail } from "lucide-react";
import type { SocialLinkPlatform } from "@/lib/link-blocks";
import { detectCompactLinkPlatform } from "@/lib/compact-links";
import { profileSocialFields } from "./social-platforms";

type IconComponent = ComponentType<{ className?: string }>;

const platformIcons: Partial<Record<Exclude<SocialLinkPlatform, "auto">, IconComponent>> = {
  page: FileText,
  link: Link2,
  website: Globe2,
  ...Object.fromEntries(profileSocialFields.map(({ id, icon }) => [id === "twitter" ? "x" : id, icon])),
  email: Mail,
};

export function CompactLinkIcon({ platform = "auto", url, customIcon, className = "h-5 w-5" }: { platform?: SocialLinkPlatform; url: string; customIcon?: string; className?: string }) {
  if (customIcon) return <span className="compact-link-custom-icon" aria-hidden="true">{customIcon}</span>;
  const resolved = platform === "auto" ? detectCompactLinkPlatform(url) : platform;
  const Icon = platformIcons[resolved] || Link2;
  return <Icon className={className} aria-hidden="true" />;
}
