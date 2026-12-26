import { auditLogApi } from '@/lib/api-client';
import AuditLogView, { type AuditFilters } from './audit-log-view';

function loadPage(filters: AuditFilters, cursor: number | null, signal: AbortSignal) {
  return auditLogApi.list({ ...filters, before: cursor === null ? '' : String(cursor) }, signal);
}

export function AuditLog({ tr }: { tr: (english: string, italian: string) => string }) {
  return <AuditLogView tr={tr} loadPage={loadPage}
    retention={tr('Changes to this installation are kept for its lifetime.', 'Le modifiche a questa installazione vengono conservate per tutta la sua durata.')} />;
}
