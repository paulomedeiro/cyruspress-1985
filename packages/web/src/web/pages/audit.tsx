import { useState } from "react";
import { ShieldCheck, Search, Lock } from "lucide-react";
import { AppShell } from "../components/shell";
import { useAudit, useAuditFacets, type AuditFilters } from "../queries/insights";
import { Avatar, Loading, Empty, Stat } from "../components/bits";
import { fmtDate } from "../lib/domain";
import { cn } from "../lib/utils";

export default function AuditPage() {
  const [filters, setFilters] = useState<AuditFilters>({});
  const [search, setSearch] = useState("");
  const facets = useAuditFacets();
  const logs = useAudit({ ...filters, search: search || undefined });

  return (
    <AppShell>
      <div className="p-4 md:p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand"><ShieldCheck className="size-5" /></span>
          <div>
            <h1 className="font-display text-xl font-semibold">Auditoria &amp; Logs</h1>
            <p className="text-sm text-muted-foreground">Trilha imutável de ações — escopada ao seu tenant.</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Eventos" value={facets.data?.total ?? 0} />
          <Stat label="Sensíveis" value={facets.data?.sensitive ?? 0} tone="red" />
          <Stat label="Tipos de ação" value={facets.data?.actions.length ?? 0} />
          <Stat label="Entidades" value={facets.data?.entityTypes.length ?? 0} />
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por ação, ator, detalhe…"
              className="w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm" />
          </div>
          <select value={filters.action ?? ""} onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value || undefined }))}
            className="rounded-lg border border-border bg-background px-2.5 py-2 text-sm">
            <option value="">Todas as ações</option>
            {facets.data?.actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={filters.entityType ?? ""} onChange={(e) => setFilters((f) => ({ ...f, entityType: e.target.value || undefined }))}
            className="rounded-lg border border-border bg-background px-2.5 py-2 text-sm">
            <option value="">Todas entidades</option>
            {facets.data?.entityTypes.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <label className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-2 text-sm">
            <input type="checkbox" checked={!!filters.sensitiveOnly} onChange={(e) => setFilters((f) => ({ ...f, sensitiveOnly: e.target.checked || undefined }))} /> Só sensíveis
          </label>
        </div>

        <div className="overflow-hidden rounded-xl border border-border">
          {logs.isLoading ? <Loading /> : !logs.data?.length ? <Empty title="Nenhum evento" /> : (
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Quando</th>
                  <th className="px-4 py-2.5 font-semibold">Ator</th>
                  <th className="px-4 py-2.5 font-semibold">Ação</th>
                  <th className="px-4 py-2.5 font-semibold">Detalhe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.data.map((l) => (
                  <tr key={l.id} className={cn("hover:bg-secondary/30", l.sensitive && "bg-priority-red/[0.03]")}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">{fmtDate(l.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-2">
                        <Avatar name={l.actorName ?? "Sistema"} color="#6b7a8f" size={5} />
                        <span className="text-xs">{l.actorName ?? "Sistema"}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5">
                        <code className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-mono-nums">{l.action}</code>
                        {l.sensitive && <Lock className="size-3 text-priority-red" />}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  );
}
