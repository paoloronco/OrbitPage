import { useEffect, useState } from "react";
import type { OrbitPageTheme } from "@orbitpage/page-schema";
import { apiRequest } from "@/lib/api-client";
import { useAppI18n } from "@/lib/i18n";
import { normalizeTheme, type ThemeConfig } from "@/lib/theme";
import { Button } from "./ui/button";
import { SamplePage } from "./ThemeSample";

type Catalog = {
  enabled: boolean;
  unavailable?: boolean;
  templates: { id: string; name: string; author: string; theme: OrbitPageTheme }[];
  next: string | null;
};

export function ThemeLibrary({ canManage, onPreview }: {
  canManage: boolean;
  onPreview: (theme: ThemeConfig) => void;
}) {
  const { tr } = useAppI18n();
  const [catalog, setCatalog] = useState<Catalog>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string>();

  async function load(after?: string, enabled?: boolean, signal?: AbortSignal) {
    setBusy(true);
    setError(false);
    try {
      if (enabled !== undefined) {
        await apiRequest("/theme/templates/settings", { method: "PUT", body: JSON.stringify({ enabled }) });
        setCatalog({ enabled, templates: [], next: null });
      }
      const result = await apiRequest<Catalog>("/theme/templates" + (after ? "?after=" + encodeURIComponent(after) : ""), { signal });
      if (signal?.aborted) return;
      setError(Boolean(result.unavailable));
      setCatalog(previous => {
        if (!after || !previous || !result.enabled) return result;
        if (result.unavailable) return previous;
        return { ...result, templates: [...previous.templates, ...result.templates] };
      });
    } catch {
      if (!signal?.aborted) setError(true);
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(undefined, undefined, controller.signal);
    return () => controller.abort();
  }, []);

  return <section className="theme-style-group space-y-4" aria-busy={busy}>
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-semibold">{tr("OrbitPage templates", "Template OrbitPage")}</h2>
      {canManage && catalog?.enabled && <Button variant="outline" size="sm" disabled={busy} onClick={() => load(undefined, false)}>
        {tr("Disconnect", "Disconnetti")}
      </Button>}
    </header>
    {catalog && !catalog.enabled && <>
      <p className="text-sm">{canManage
        ? tr("Connect this installation to orbitpage.com to browse public templates in the editor and AI assistant. Access is read-only.",
          "Collega questa installazione a orbitpage.com per consultare i template pubblici nell’editor e nell’assistente AI. L’accesso è in sola lettura.")
        : tr("An administrator can enable the public library.", "Un amministratore può attivare la libreria pubblica.")}</p>
      {canManage && <Button size="sm" disabled={busy} onClick={() => load(undefined, true)}>
        {tr("Connect library", "Collega libreria")}
      </Button>}
    </>}
    {catalog?.enabled && <div className="theme-library-grid">
      {catalog.templates.map(item => <button key={item.id} type="button" aria-pressed={selected === item.id}
        onClick={() => { setSelected(item.id); onPreview(normalizeTheme(item.theme)); }}>
        <SamplePage theme={item.theme} tr={tr} />
        <span className="block p-3 text-sm font-semibold">{item.name}
          <span className="block text-xs font-normal">{item.author}</span>
        </span>
      </button>)}
    </div>}
    {error && <p role="alert" className="text-sm">{tr("Could not load the library.", "Impossibile caricare la libreria.")}</p>}
    {busy ? <p role="status">{tr("Loading…", "Caricamento…")}</p> : (error || catalog?.next) &&
      <Button variant="outline" size="sm" onClick={() => load(catalog?.next ?? undefined)}>
        {error ? tr("Retry", "Riprova") : tr("Load more", "Carica altri")}
      </Button>}
  </section>;
}
