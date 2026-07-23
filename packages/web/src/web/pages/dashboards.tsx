import { BarChart3, Sparkles, Clock, Users } from "lucide-react";
import { AppShell } from "../components/shell";
import { useDashboard } from "../queries/insights";
import { Avatar, Loading, Stat } from "../components/bits";
import { fmtNum } from "../lib/domain";
import { cn } from "../lib/utils";

function Bar({ value, max, color = "var(--brand)" }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

function Card({ title, icon: Icon, children }: { title: string; icon: typeof BarChart3; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 text-brand" /> {title}</p>
      {children}
    </div>
  );
}

export default function DashboardsPage() {
  const dash = useDashboard();
  if (dash.isLoading) return <AppShell><Loading /></AppShell>;
  if (dash.error) return <AppShell><div className="p-6 text-sm text-priority-red">{dash.error.message}</div></AppShell>;
  const d = dash.data!;
  const maxUser = Math.max(1, ...d.byUser.map((u) => u.created + u.edits));
  const maxEd = Math.max(1, ...d.byEditoria.map((e) => e.pautas));
  const maxCh = Math.max(1, ...d.byChannel.map((c) => c.views));

  return (
    <AppShell>
      <div className="p-4 md:p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand"><BarChart3 className="size-5" /></span>
          <div>
            <h1 className="font-display text-xl font-semibold">Dashboards &amp; Inteligência</h1>
            <p className="text-sm text-muted-foreground">Produtividade, performance, prazo, uso de IA e impacto.</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-8">
          <Stat label="Pautas" value={d.kpis.pautas} />
          <Stat label="Bloqueadas" value={d.kpis.bloqueadas} tone="amber" />
          <Stat label="Em aprovação" value={d.kpis.emAprovacao} />
          <Stat label="Publicadas" value={d.kpis.publicadas} tone="green" />
          <Stat label="Peças" value={d.kpis.pecas} />
          <Stat label="Publicações" value={d.kpis.publicacoes} tone="green" />
          <Stat label="Sem link" value={d.kpis.semLink} tone="amber" />
          <Stat label="Atrasadas" value={d.kpis.atrasadas} tone="red" />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card title="Impacto pós-publicação" icon={Sparkles}>
            <div className="grid grid-cols-4 gap-3">
              <div><p className="text-xs text-muted-foreground">Views</p><p className="font-display text-lg font-semibold font-mono-nums">{fmtNum(d.impacto.views)}</p></div>
              <div><p className="text-xs text-muted-foreground">Compart.</p><p className="font-display text-lg font-semibold font-mono-nums">{fmtNum(d.impacto.shares)}</p></div>
              <div><p className="text-xs text-muted-foreground">Coment.</p><p className="font-display text-lg font-semibold font-mono-nums">{fmtNum(d.impacto.comments)}</p></div>
              <div><p className="text-xs text-muted-foreground">Engaj. médio</p><p className="font-display text-lg font-semibold font-mono-nums">{d.impacto.engagementMedio}%</p></div>
            </div>
          </Card>

          <Card title="Uso de IA vs. edição humana" icon={Sparkles}>
            <div className="flex items-center gap-4">
              <div className="relative flex size-24 items-center justify-center">
                <svg viewBox="0 0 36 36" className="size-24 -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--secondary)" strokeWidth="3.5" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--brand)" strokeWidth="3.5"
                    strokeDasharray={`${d.ai.proporcaoIA} ${100 - d.ai.proporcaoIA}`} strokeLinecap="round" />
                </svg>
                <span className="absolute font-display text-lg font-semibold font-mono-nums">{d.ai.proporcaoIA}%</span>
              </div>
              <div className="space-y-1 text-sm">
                <p><span className="font-mono-nums font-semibold">{d.ai.geracoes}</span> gerações por IA</p>
                <p><span className="font-mono-nums font-semibold">{d.ai.versoesIA}</span> versões de IA</p>
                <p><span className="font-mono-nums font-semibold">{d.ai.versoesHumanas}</span> versões humanas</p>
              </div>
            </div>
          </Card>

          <Card title="Produtividade por pessoa" icon={Users}>
            <div className="space-y-2.5">
              {d.byUser.slice(0, 8).map((u) => (
                <div key={u.id} className="flex items-center gap-2.5">
                  <Avatar name={u.name} color={u.color} size={6} />
                  <span className="w-28 shrink-0 truncate text-sm">{u.name}</span>
                  <Bar value={u.created + u.edits} max={maxUser} />
                  <span className="w-24 shrink-0 text-right text-[11px] text-muted-foreground font-mono-nums">{u.created}p · {u.edits}e · {u.approvalsDone}a</span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Produtividade por editoria" icon={BarChart3}>
            <div className="space-y-2.5">
              {d.byEditoria.slice(0, 8).map((e) => (
                <div key={e.id} className="flex items-center gap-2.5">
                  <span className="w-32 shrink-0 truncate text-sm" style={{ color: e.color }}>{e.name}</span>
                  <Bar value={e.pautas} max={maxEd} color={e.color} />
                  <span className="w-20 shrink-0 text-right text-[11px] text-muted-foreground font-mono-nums">{e.pautas}p · {e.publicadas}pub</span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Performance por canal" icon={BarChart3}>
            <div className="space-y-2.5">
              {d.byChannel.map((c) => (
                <div key={c.channel} className="flex items-center gap-2.5">
                  <span className="w-24 shrink-0 truncate text-sm">{c.label}</span>
                  <Bar value={c.views} max={maxCh} />
                  <span className="w-28 shrink-0 text-right text-[11px] text-muted-foreground font-mono-nums">{fmtNum(c.views)} · {c.engagement}%</span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Cumprimento de prazo (24h)" icon={Clock}>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="flex h-3 overflow-hidden rounded-full bg-secondary">
                  <div className="bg-priority-green" style={{ width: `${d.prazo.total ? (d.prazo.noPrazo / d.prazo.total) * 100 : 0}%` }} />
                  <div className="bg-priority-red" style={{ width: `${d.prazo.total ? (d.prazo.foraPrazo / d.prazo.total) * 100 : 0}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-xs">
                  <span className="text-priority-green">No prazo: {d.prazo.noPrazo}</span>
                  <span className="text-priority-red">Fora do prazo: {d.prazo.foraPrazo}</span>
                </div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              {Object.entries(d.pendencias).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-secondary/50 p-2">
                  <p className="font-display text-base font-semibold font-mono-nums">{v}</p>
                  <p className="text-[10px] text-muted-foreground">{k}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="mt-4" />
        <Card title="Conteúdos de maior impacto" icon={Sparkles}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th className="py-2 font-semibold">Título</th><th className="py-2 font-semibold">Canal</th><th className="py-2 text-right font-semibold">Views</th><th className="py-2 text-right font-semibold">Compart.</th><th className="py-2 text-right font-semibold">Engaj.</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {d.topContent.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-2"><span className="line-clamp-1">{t.title}</span></td>
                    <td className="py-2"><span className="rounded border border-border bg-secondary/60 px-1.5 py-0.5 text-[10px]">{t.channelLabel}</span></td>
                    <td className="py-2 text-right font-mono-nums">{fmtNum(t.views)}</td>
                    <td className="py-2 text-right font-mono-nums">{fmtNum(t.shares)}</td>
                    <td className={cn("py-2 text-right font-mono-nums", t.engagement >= 4 ? "text-priority-green" : "")}>{t.engagement}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
