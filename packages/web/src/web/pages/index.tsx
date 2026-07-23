import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  Search, Lock, Unlock, Sparkles, AlertTriangle, EyeOff, Filter, X, FileText,
  Building2, User as UserIcon, Clock, ChevronRight,
} from "lucide-react";
import { AppShell } from "../components/shell";
import { useMe, useMeta } from "../queries/session";
import { usePautas, usePauta, type PautaFilters } from "../queries/pautas";
import { useLockPauta, useReleasePauta } from "../queries/workflow";
import { PriorityDot, StatusBadge, ChannelTag, Avatar, Trend, ScoreBar, Loading, Empty, Spinner } from "../components/bits";
import { PRIORITY_META, CHANNEL_META, fromNow, fmtDate } from "../lib/domain";
import { cn } from "../lib/utils";

const CHANNELS = ["impresso", "revista", "portal", "instagram", "facebook", "youtube", "x"];

function LockModal({ pautaId, editorias, defaultEditoria, suggestedChannel, onClose }: {
  pautaId: string; editorias: { id: string; name: string }[]; defaultEditoria: string; suggestedChannel?: string | null; onClose: () => void;
}) {
  const lock = useLockPauta();
  const [channels, setChannels] = useState<string[]>(suggestedChannel ? [suggestedChannel] : []);
  const [deadline, setDeadline] = useState("");
  const [note, setNote] = useState("");
  const [op, setOp] = useState("normal");
  const [dest, setDest] = useState(defaultEditoria);

  const toggle = (c: string) => setChannels((prev) => prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Lock className="size-4 text-brand" /> Bloquear pauta</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="size-5" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Canais de destino *</span>
            <div className="flex flex-wrap gap-1.5">
              {CHANNELS.map((c) => (
                <button key={c} onClick={() => toggle(c)} className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  channels.includes(c) ? "border-brand bg-brand text-white" : "border-border bg-background hover:bg-secondary",
                )}>{CHANNEL_META[c]?.label ?? c}</button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Prazo</span>
              <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm" />
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Prioridade operacional</span>
              <select value={op} onChange={(e) => setOp(e.target.value)} className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm">
                <option value="baixa">Baixa</option><option value="normal">Normal</option><option value="alta">Alta</option><option value="urgente">Urgente</option>
              </select>
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Editoria de destino</span>
            <select value={dest} onChange={(e) => setDest(e.target.value)} className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm">
              {editorias.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observações</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Orientações para a equipe…"
              className="w-full resize-none rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm" />
          </div>
          {lock.error && <p className="rounded-lg bg-priority-red/10 px-3 py-2 text-xs text-priority-red">{lock.error.message}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={onClose} className="rounded-lg border border-border px-3.5 py-2 text-sm font-medium hover:bg-secondary">Cancelar</button>
            <button
              disabled={channels.length === 0 || lock.isPending}
              onClick={() => lock.mutate(
                { pautaId, channels: channels as never, deadline: deadline || undefined, note: note || undefined, operationalPriority: op as never, editorialDestination: dest },
                { onSuccess: onClose },
              )}
              className="flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50"
            >
              {lock.isPending ? <Spinner className="size-4" /> : <Lock className="size-4" />} Bloquear e gerar rascunhos
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DetailPanel({ id }: { id: string }) {
  const detail = usePauta(id);
  const release = useReleasePauta();
  const [showLock, setShowLock] = useState(false);
  const me = useMe();
  const caps = me.data?.capabilities ?? [];

  if (detail.isLoading) return <Loading />;
  if (detail.error) return <div className="p-6 text-sm text-priority-red">{detail.error.message}</div>;
  const d = detail.data;
  if (!d) return null;
  const { pauta, analysis, lock, lockState, responsible, pieces } = d;
  const editorias = me.data?.allEditorias ?? [];

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border p-5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <PriorityDot priority={pauta.priority} showLabel />
          <StatusBadge status={pauta.status} />
          {pauta.sensitiveTopic && <span className="inline-flex items-center gap-1 rounded-md bg-priority-red/10 px-2 py-0.5 text-[11px] font-medium text-priority-red"><AlertTriangle className="size-3" /> Sensível</span>}
          {pauta.confidential && <span className="inline-flex items-center gap-1 rounded-md bg-foreground/10 px-2 py-0.5 text-[11px] font-medium"><EyeOff className="size-3" /> Confidencial</span>}
        </div>
        <h2 className="font-display text-xl font-semibold leading-snug">{pauta.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><Building2 className="size-3.5" /> {pauta.editoria.name}</span>
          <span className="inline-flex items-center gap-1"><FileText className="size-3.5" /> {pauta.source}</span>
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /> {fromNow(pauta.collectedAt)}</span>
          <span className="inline-flex items-center gap-1"><Trend trend={pauta.trend} /> score {pauta.score}</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 scrollbar-thin">
        {/* Lock status */}
        {lock ? (
          <div className="mb-5 rounded-xl border border-brand/30 bg-brand/5 p-3.5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-sm font-medium text-brand"><Lock className="size-4" /> Bloqueada por {lock.ownerName}</p>
              {(lockState === "por_mim" || ["dir_redacao", "chefe_redacao", "tenant_admin"].includes(me.data?.actor.role ?? "")) && (
                <button onClick={() => release.mutate({ pautaId: id })} disabled={release.isPending}
                  className="flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium hover:bg-secondary disabled:opacity-50">
                  <Unlock className="size-3" /> Liberar
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">{lock.channels.map((c) => <ChannelTag key={c} channel={c} />)}</div>
            {lock.note && <p className="mt-2 text-xs text-muted-foreground">{lock.note}</p>}
            {lock.deadline && <p className="mt-1 text-xs text-muted-foreground">Prazo: {fmtDate(lock.deadline)}</p>}
          </div>
        ) : caps.includes("lock_pauta") ? (
          <button onClick={() => setShowLock(true)}
            className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-ink">
            <Lock className="size-4" /> Bloquear pauta e gerar conteúdo
          </button>
        ) : null}

        {/* Content pieces */}
        {pieces.length > 0 && (
          <div className="mb-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Conteúdos por canal</p>
            <div className="space-y-1.5">
              {pieces.map((pc) => (
                <Link key={pc.id} to={`/conteudo/${pc.id}`}
                  className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-sm transition-colors hover:border-brand hover:bg-secondary/50">
                  <span className="flex items-center gap-2"><ChannelTag channel={pc.channel} /> {CHANNEL_META[pc.channel]?.label}</span>
                  <span className="flex items-center gap-2"><StatusBadge status={pc.status} /><ChevronRight className="size-4 text-muted-foreground" /></span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* AI analysis */}
        <div className="rounded-xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
            <Sparkles className="size-4 text-brand" />
            <span className="text-sm font-semibold">Análise da IA</span>
            {analysis && <span className="ml-auto rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">{analysis.aiModel}</span>}
          </div>
          {analysis ? (
            <div className="space-y-4 p-4 text-sm">
              <Section title="Resumo">{analysis.summary}</Section>
              <Section title="Análise de contexto">{analysis.analysis}</Section>
              {analysis.narrative && <Section title="Narrativa dominante">{analysis.narrative}</Section>}
              {analysis.entities.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Entidades citadas</p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.entities.map((e, i) => (
                      <span key={i} className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-0.5 text-xs">
                        <UserIcon className="size-3 text-muted-foreground" />{e.name}<span className="text-[10px] text-muted-foreground">· {e.type}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {analysis.editorialRisk && (
                <div className="rounded-lg bg-priority-amber/10 px-3 py-2 text-xs">
                  <span className="font-semibold text-priority-amber">Risco editorial: </span>{analysis.editorialRisk}
                </div>
              )}
              {analysis.approachSuggestions.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sugestões de abordagem</p>
                  <ul className="list-inside list-disc space-y-0.5 text-sm text-foreground/90">
                    {analysis.approachSuggestions.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}
              {analysis.recommendedChannels.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Canais recomendados</p>
                  <div className="flex flex-wrap gap-1.5">{analysis.recommendedChannels.map((c) => <ChannelTag key={c} channel={c} />)}</div>
                </div>
              )}
              {analysis.trendSignals.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sinais de tendência</p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.trendSignals.map((s, i) => <span key={i} className="rounded-md bg-brand/10 px-2 py-0.5 text-xs text-brand">{s}</span>)}
                  </div>
                </div>
              )}
              {analysis.collectionHistory.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Histórico de coleta</p>
                  <div className="space-y-1">
                    {analysis.collectionHistory.map((h, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="inline-block size-1.5 rounded-full bg-border" />{h.source} · {fmtDate(h.at)}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 text-sm text-muted-foreground">Análise ainda não disponível para esta pauta.</div>
          )}
        </div>

        {responsible && (
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Avatar name={responsible.name} color={responsible.color} size={6} /> Responsável: {responsible.name}
          </div>
        )}
      </div>

      {showLock && (
        <LockModal pautaId={id} editorias={editorias} defaultEditoria={pauta.editoria.id}
          suggestedChannel={pauta.suggestedChannel} onClose={() => setShowLock(false)} />
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="leading-relaxed text-foreground/90">{children}</p>
    </div>
  );
}

export default function WorkspacePage() {
  const me = useMe();
  const meta = useMeta();
  const [filters, setFilters] = useState<PautaFilters>({});
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const effective = useMemo(() => ({ ...filters, search: search || undefined }), [filters, search]);
  const pautas = usePautas(effective, !!me.data);
  const editorias = me.data?.editorias ?? [];

  const activeSel = selected ?? pautas.data?.[0]?.id ?? null;
  const filterCount = Object.values(filters).filter(Boolean).length;

  return (
    <AppShell>
      <div className="flex h-[calc(100vh-53px)]">
        {/* List */}
        <div className="flex w-full flex-col border-r border-border md:max-w-md lg:max-w-lg">
          <div className="border-b border-border p-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar pautas, tags, entidades…"
                  className="w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm" />
              </div>
              <button onClick={() => setShowFilters((s) => !s)} className={cn(
                "relative flex size-9 items-center justify-center rounded-lg border border-border hover:bg-secondary",
                filterCount > 0 && "border-brand text-brand",
              )}>
                <Filter className="size-4" />
                {filterCount > 0 && <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-brand text-[9px] text-white">{filterCount}</span>}
              </button>
            </div>
            {showFilters && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <select value={filters.editoriaId ?? ""} onChange={(e) => setFilters((f) => ({ ...f, editoriaId: e.target.value || undefined }))}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs">
                  <option value="">Todas editorias</option>
                  {editorias.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
                <select value={filters.priority ?? ""} onChange={(e) => setFilters((f) => ({ ...f, priority: (e.target.value || undefined) as never }))}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs">
                  <option value="">Toda prioridade</option>
                  {Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
                <select value={filters.status ?? ""} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value || undefined }))}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs">
                  <option value="">Todo status</option>
                  {Object.entries(meta.data?.statusLabels ?? {}).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}
                </select>
                <select value={filters.channel ?? ""} onChange={(e) => setFilters((f) => ({ ...f, channel: e.target.value || undefined }))}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs">
                  <option value="">Todo canal</option>
                  {CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_META[c]?.label}</option>)}
                </select>
                <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={!!filters.urgentOnly} onChange={(e) => setFilters((f) => ({ ...f, urgentOnly: e.target.checked || undefined }))} /> Só urgentes</label>
                <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={!!filters.sensitiveOnly} onChange={(e) => setFilters((f) => ({ ...f, sensitiveOnly: e.target.checked || undefined }))} /> Só sensíveis</label>
                {filterCount > 0 && <button onClick={() => setFilters({})} className="col-span-2 text-left text-xs text-brand hover:underline">Limpar filtros</button>}
              </div>
            )}
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-thin">
            {pautas.isLoading ? <Loading /> : pautas.data?.length === 0 ? <Empty title="Nenhuma pauta encontrada" hint="Ajuste os filtros ou aguarde novas coletas." /> : (
              <div className="divide-y divide-border">
                {pautas.data?.map((p) => (
                  <button key={p.id} onClick={() => setSelected(p.id)} className={cn(
                    "w-full px-4 py-3 text-left transition-colors hover:bg-secondary/40",
                    activeSel === p.id && "bg-secondary/60",
                  )}>
                    <div className="mb-1 flex items-center gap-2">
                      <PriorityDot priority={p.priority} />
                      <span className="text-[11px] font-medium" style={{ color: p.editoria.color }}>{p.editoria.name}</span>
                      <span className="ml-auto text-[11px] text-muted-foreground">{fromNow(p.collectedAt)}</span>
                    </div>
                    <p className="line-clamp-2 text-sm font-medium leading-snug">{p.title}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <StatusBadge status={p.status} />
                      {p.sensitiveTopic && <AlertTriangle className="size-3.5 text-priority-red" />}
                      {p.confidential && <EyeOff className="size-3.5 text-muted-foreground" />}
                      {p.lockedBy && <Lock className={cn("size-3.5", p.lockedBy.byMe ? "text-brand" : "text-muted-foreground")} />}
                      <span className="ml-auto"><ScoreBar score={p.score} /></span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Detail */}
        <div className="hidden flex-1 md:block">
          {activeSel ? <DetailPanel id={activeSel} /> : <Empty title="Selecione uma pauta" hint="Escolha uma pauta na lista para ver a análise da IA e agir." />}
        </div>
      </div>
    </AppShell>
  );
}
