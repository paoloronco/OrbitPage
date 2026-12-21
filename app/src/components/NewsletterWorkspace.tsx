"use client";

import { LockKeyhole, Mail } from "lucide-react";
import { newsletterRequest } from "../lib/api-client";
import NewsletterWorkspaceView, { type NewsletterWorkspaceProps } from "./newsletter-workspace";
import { useAppI18n } from "../lib/i18n";

type NewsletterUser = { uid: string; email?: string };

export default function NewsletterWorkspace({ user, ...props }: {
  user: NewsletterUser;
} & Pick<NewsletterWorkspaceProps, "selectedView" | "onViewChange">) {
  const { tr } = useAppI18n();
  const unlimited = tr("No OrbitPage limit", "Nessun limite di OrbitPage");
  return (
    <NewsletterWorkspaceView
      {...props}
      userKey={user.uid}
      request={newsletterRequest}
      unlimitedLabels={{ subscribers: unlimited, sends: unlimited }}
      subscriberTranslator={tr}
      deliveryNotice={
        <section className="newsletter-mail-notice wide" aria-label="OrbitPage Mail" aria-disabled="true">
          <Mail aria-hidden="true" size={20} />
          <div>
            <div className="newsletter-mail-title">
              <strong>OrbitPage Mail</strong>
              <span><LockKeyhole aria-hidden="true" size={12} />{tr("SaaS only", "Solo SaaS")}</span>
            </div>
            <p>{tr("Send from @orbitpage.net without setting up a server.", "Invia da @orbitpage.net senza configurare un server.")}</p>
          </div>
        </section>
      }
    />
  );
}
