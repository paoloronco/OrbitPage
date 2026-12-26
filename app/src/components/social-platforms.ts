import { ORBITPAGE_SOCIAL_PLATFORMS } from "@orbitpage/page-schema";
import type { IconType } from "react-icons";
import { FaLinkedin } from "react-icons/fa6";
import {
  SiDiscord, SiFacebook, SiGithub, SiInstagram, SiMastodon, SiTelegram,
  SiTiktok, SiWhatsapp, SiX, SiYoutube,
} from "react-icons/si";

export type ProfileSocialPlatform = typeof ORBITPAGE_SOCIAL_PLATFORMS[number];

type SocialField = {
  label: string;
  publicLabel: string;
  placeholder: string;
  inputMode?: "tel";
  icon: IconType;
};

const platforms: Record<ProfileSocialPlatform, SocialField> = {
  linkedin: { label: "LinkedIn", publicLabel: "LinkedIn profile", placeholder: "username", icon: FaLinkedin },
  github: { label: "GitHub", publicLabel: "GitHub profile", placeholder: "username", icon: SiGithub },
  instagram: { label: "Instagram", publicLabel: "Instagram profile", placeholder: "username", icon: SiInstagram },
  facebook: { label: "Facebook", publicLabel: "Facebook profile", placeholder: "username", icon: SiFacebook },
  twitter: { label: "X / Twitter", publicLabel: "X/Twitter profile", placeholder: "username", icon: SiX },
  youtube: { label: "YouTube", publicLabel: "YouTube channel", placeholder: "channel", icon: SiYoutube },
  tiktok: { label: "TikTok", publicLabel: "TikTok profile", placeholder: "username", icon: SiTiktok },
  discord: { label: "Discord", publicLabel: "Discord profile", placeholder: "invite code", icon: SiDiscord },
  telegram: { label: "Telegram", publicLabel: "Telegram profile", placeholder: "username", icon: SiTelegram },
  whatsapp: { label: "WhatsApp", publicLabel: "WhatsApp profile", placeholder: "+39 123 456 7890", inputMode: "tel", icon: SiWhatsapp },
  mastodon: { label: "Mastodon", publicLabel: "Mastodon profile", placeholder: "@username@mastodon.social", icon: SiMastodon },
};

export const profileSocialFields = ORBITPAGE_SOCIAL_PLATFORMS.map(id => ({ id, ...platforms[id] }));
