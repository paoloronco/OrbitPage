import type { OrbitPageBlock } from "./blocks";

/** Page answers shared by local setup and applications embedding the editor. */
export type PageOnboardingDraft = {
  identityType: "person" | "business" | "studio";
  firstName: string;
  lastName: string;
  businessName: string;
  bio: string;
  avatarUrl: string;
  socials: Record<"instagram" | "linkedin" | "tiktok" | "youtube", string>;
  themeId: string;
  links: OrbitPageBlock[];
};

export type PageOnboardingOptions = {
  initial: PageOnboardingDraft;
  publicUrl: string;
  themeIds?: string[];
  maxBlocks?: number | null;
  schedulingEnabled?: boolean;
  videoUploadsEnabled?: boolean;
  maxVideoUploadBytes?: number | null;
  nativeMenuEnabled?: boolean;
  addressComplete?: boolean;
  onComplete: (draft: PageOnboardingDraft, avatar?: File) => Promise<void>;
  onSkip: () => Promise<void>;
  onImport: (file: File) => Promise<void>;
  onLaunchKit?: () => void;
};
