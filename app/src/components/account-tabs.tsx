import { ADMIN_SUBSECTIONS } from "../lib/admin-navigation";
import { CircleUserRound, History, ShieldCheck } from "./ui/material-icons";

type AccountView = typeof ADMIN_SUBSECTIONS.account[number];
const icons = { general: CircleUserRound, security: ShieldCheck, audit: History };

export function AccountTabs({ label, labels, selected, canReadAudit, onSelect }: {
  label: string;
  labels: Record<AccountView, string>;
  selected: AccountView;
  canReadAudit: boolean;
  onSelect: (view: AccountView) => void;
}) {
  return (
    <nav aria-label={label} className="account-tabs">
      {ADMIN_SUBSECTIONS.account.map(view => {
        if (view === "audit" && !canReadAudit) return null;
        const Icon = icons[view];
        return (
          <button key={view} aria-current={selected === view ? "page" : undefined}
            className={selected === view ? "active" : ""} onClick={() => onSelect(view)} type="button">
            <Icon aria-hidden="true" size={16} />{labels[view]}
          </button>
        );
      })}
    </nav>
  );
}
