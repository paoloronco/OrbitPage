import { useState } from 'react';
import { Mail } from '@/components/ui/material-icons';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEMO_MODE } from '@/lib/config';
import { useAppI18n } from '@/lib/i18n';

export function MarketingNewsletterSignup() {
  const { tr, locale } = useAppI18n();
  const [consent, setConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  return <Card className="glass-card p-6 account-panel account-marketing-card">
    <div className="account-section-heading">
      <div><h2>{tr('OrbitPage OSS newsletter', 'Newsletter OrbitPage OSS')}</h2><p className="muted">{tr('Release notes and practical tips for your self-hosted installation. No hosted account required.', 'Novità sulle versioni e consigli per la tua installazione self-hosted. Non serve un account SaaS.')}</p></div>
      <Mail aria-hidden="true" className="h-6 w-6" />
    </div>
    <p className="muted"><a href="https://orbitpage.com/newsletter?edition=oss" target="_blank" rel="noopener noreferrer">{tr('Open newsletter signup page', 'Apri la pagina di iscrizione alla newsletter')} ↗</a></p>
    <form className="account-marketing-form" action="https://orbitpage.com/api/marketing/subscribe" method="post" target="_blank" rel="noopener noreferrer" onSubmit={(event) => { if (DEMO_MODE) event.preventDefault(); else setSubmitted(true); }}>
      <div className="space-y-2"><Label htmlFor="orbitpage-marketing-email">Email</Label><Input id="orbitpage-marketing-email" name="email" type="email" autoComplete="email" maxLength={254} required disabled={DEMO_MODE} /></div>
      <input type="hidden" name="source" value="oss" />
      <input type="hidden" name="locale" value={locale} />
      <label className="marketing-preference-check"><input type="checkbox" name="consent" value="true" checked={consent} required disabled={DEMO_MODE} onChange={(event) => { setConsent(event.target.checked);setSubmitted(false); }} /><span>{tr('Email me OrbitPage OSS releases and self-hosting tips. I can unsubscribe anytime.', 'Desidero ricevere via email le novità di OrbitPage OSS e consigli per il self-hosting. Posso disiscrivermi in qualsiasi momento.')}</span></label>
      <p className="muted">{tr('Only your email, language, OSS selection and consent are sent to OrbitPage when you continue. Confirm using the email link to activate your subscription. Use the unsubscribe link in an OSS newsletter to stop it.', 'Solo email, lingua, scelta OSS e consenso vengono inviati a OrbitPage quando continui. Conferma dal link ricevuto via email per attivare l’iscrizione. Per revocarla usa il link in una newsletter OSS.')} <a href="https://orbitpage.com/en-US/privacy" target="_blank" rel="noopener noreferrer">{tr('Privacy policy', 'Informativa privacy')}</a></p>
      <div className="account-marketing-footer">
        {submitted && <p className="muted" role="status">{tr('Continue in the OrbitPage tab to check the result. A request alone does not activate your subscription.', 'Continua nella scheda OrbitPage per verificare l’esito. La sola richiesta non attiva l’iscrizione.')}</p>}
        <Button className="account-marketing-action" variant="outline" type="submit" disabled={!consent || DEMO_MODE}>{tr('Confirm by email', 'Conferma via email')}</Button>
      </div>
    </form>
  </Card>;
}
