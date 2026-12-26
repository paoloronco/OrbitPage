import type { AdminTab } from "../lib/admin-navigation";
import {
  BarChart3, Bot, CircleUserRound, Cookie, CreditCard, Database, Mail,
  Palette, Share2, UserRound, UsersRound, type MaterialIcon,
} from "./ui/material-icons";

type DashboardTab = { value: AdminTab; icon: MaterialIcon; iconName: string };

export const pageTabs = [
  { value: "profile", icon: UserRound, iconName: "person-outline" },
  { value: "ai", icon: Bot, iconName: "smart-toy-outlined" },
  { value: "theme", icon: Palette, iconName: "palette-outlined" },
  { value: "publish", icon: Share2, iconName: "share-outlined" },
  { value: "backup", icon: Database, iconName: "storage-outlined" },
  { value: "analytics", icon: BarChart3, iconName: "bar-chart-outlined" },
  { value: "privacy", icon: Cookie, iconName: "cookie-outlined" },
] as const satisfies readonly DashboardTab[];

export const workspaceTabs = [
  { value: "newsletter", icon: Mail, iconName: "mail-outline" },
  { value: "team", icon: UsersRound, iconName: "group-outlined" },
  { value: "account", icon: CircleUserRound, iconName: "account-circle-outlined" },
  { value: "plan", icon: CreditCard, iconName: "credit-card-outlined" },
] as const satisfies readonly DashboardTab[];
