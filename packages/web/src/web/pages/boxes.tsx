import { useState } from "react";
import { Link, useParams } from "wouter";
import {
  Inbox, Feather, Lock, CheckSquare, Send, Upload, AlertTriangle, Crown,
  Check, X, RotateCcw, Wrench, ExternalLink, ChevronRight,
} from "lucide-react";
import { AppShell } from "../components/shell";
import { DetailPanel } from "./index";
import {
  useBoxList, usePendingApprovals, useDecideApproval,
  usePublicationQueue, useMissingLink, useRegisterLink,
} from "../queries/workflow";
import { PriorityDot, StatusBadge, ChannelTag, Loading, Empty, Spinner } from "../components/bits";
import { CHANNEL_META, fromNow, fmtDate } from "../lib/domain";
import { cn } from "../lib/utils";

const BOX_META: Record<string, { label: string; icon: typeof Inbox; desc: string }> = {
  inbox: { label: "Entrada de pautas", icon: Inbox, desc: "Pautas novas coletadas, ainda sem responsável." },
  editorial: { label: "Minha mesa", icon: Feather, desc: "Pautas que você bloqueou e está trabalhando." },
  bloqueadas: { label: "Bloqueadas", icon: Lock, desc: "Pautas atualmente bloqueadas na redação." },
  pendentes: { label: "Aguardando minha aprovação", icon: CheckSquare, desc: "Conteúdos na etapa em que você é o revisor." },
  aprovacao: { label: "Em aprovação", icon: Send, desc: "Pautas em fluxo de aprovação hierárquica." },
  publicacao: { label: "Fila de publicação", icon: Upload, desc: "Conteúdos aprovados aguardando link final." },
  sem_link: { label: "Sem link (regra 24h)", icon: AlertTriangle, desc: "Publicados sem link final — bloqueia novos lares de pauta." },
  lideranca: { label: "Visão de liderança", icon: Crown, desc: "Panorama de aprovação e publicação da redação." },
};

function RegisterLinkRow({ id, dueOverdue }: { id: string; dueOverdue?: boolean }) {
  const [url, setUrl] = useState("");
  const reg = useRegisterLink();
  return (
    <div className="mt-2 flex gap-2">
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.correiobraziliense.com.br/…"
        className={cn("flex-1 rounded-lg border bg-background px-3 py-1.5 text-sm", dueOverdue ? "border-priority-red" : "border-border")} />
      <button onClick={() => reg.mutate({ id, finalUrl: url }, { onSuccess: () => setUrl("") })} disabled={!url || reg.isPending}
        className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50">
        {reg.isPending ? <Spinner className="size-4" /> : "Registrar link"}
      </button>
    </div>
  );
}

function PendingBox() {
  const pending = usePendingApprovals();
  const decide = useDecideApproval();
  const [comments, setComments] = useState<Record<string, string>>({});
  if (pending.isLoading) return <Loading />;
  if (!pending.data?.length) return <Empty title="Nada aguardando sua decisão" hint="Você está em dia com as aprovações da sua etapa." />;
  return (
    <div className="space-y-3">
      {pending.data.map((p) => (
        <div key={p.pieceId} className="rounded-xl border border-border bg-card p-4">
          <div className="mb-1 flex items-center gap-2">
            <PriorityDot priority={p.pauta.priority} />
            <span className="text-[11px] font-medium" style={{ color: p.editoria.color }}>{p.editoria.name}</span>
            <ChannelTag channel={p.channel} />
            <span className="ml-auto rounded bg-secondary px-1.5 py-0.5 text-[10px]">{p.stepLabel}</span>
          </div>
          <p className="font-medium leading-snug">{p.pauta.title}</p>
          <input value={comments[p.pieceId] ?? ""} onChange={(e) => setComments((c) => ({ ...c, [p.pieceId]: e.target.value }))} placeholder="Comentário (opcional)…"
            className="mt-2.5 w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm" />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {[
              { d: "aprovar", label: "Aprovar", icon: Check, cls: "bg-priority-green text-white" },
              { d: "ajustes", label: "Pedir ajustes", icon: Wrench, cls: "border border-border hover:bg-secondary" },
              { d: "devolver", label: "Devolver", icon: RotateCcw, cls: "border border-border hover:bg-secondary" },
              { d: "reprovar", label: "Reprovar", icon: X, cls: "border border-priority-red/40 text-priority-red hover:bg-priority-red/10" },
            ].map((b) => (
              <button key={b.d} disabled={decide.isPending}
                onClick={() => decide.mutate({ pieceId: p.pieceId, decision: b.d as never, comment: comments[p.pieceId] || undefined })}
                className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50", b.cls)}>
                <b.icon className="size-4" /> {b.label}
              </button>
            ))}
            <Link to={`/conteudo/${p.pieceId}`} className="ml-auto flex items-center gap-1 self-center text-sm text-brand hover:underline">Abrir editor <ChevronRight className="size-4" /></Link>
          </div>
        </div>
      ))}
    </div>
  );
}

function PubBox({ overdue }: { overdue?: boolean }) {
  const queue = usePublicationQueue();
  const missing = useMissingLink();
  const src = overdue ? missing : queue;
  if (src.isLoading) return <Loading />;
  if (!src.data?.length) return <Empty title={overdue ? "Nenhum item em atraso" : "Fila de publicação vazia"} hint={overdue ? "Todos os links foram registrados no prazo." : "Nenhum conteúdo aprovado aguardando link."} />;
  return (
    <div className="space-y-3">
      {src.data.map((p) => (
        <div key={p.id} className={cn("rounded-xl border bg-card p-4", p.overdue ? "border-priority-red/40" : "border-border")}>
          <div className="mb-1 flex items-center gap-2">
            <ChannelTag channel={p.channel} />
            <span className="text-sm text-muted-foreground">{CHANNEL_META[p.channel]?.label}</span>
            {p.overdue && <span className="inline-flex items-center gap-1 rounded bg-priority-red/10 px-1.5 py-0.5 text-[10px] font-medium text-priority-red"><AlertTriangle className="size-3" /> Atrasado</span>}
            {p.dueAt && <span className="ml-auto text-xs text-muted-foreground">Prazo {fmtDate(p.dueAt)}</span>}
          </div>
          <p className="font-medium leading-snug">{p.pauta?.title ?? p.contentPieceId}</p>
          {p.finalUrl ? (
            <a href={p.finalUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-sm text-brand hover:underline">
              <ExternalLink className="size-3.5" /> {p.finalUrl}
            </a>
          ) : (
            <RegisterLinkRow id={p.id} dueOverdue={p.overdue} />
          )}
        </div>
      ))}
    </div>
  );
}

function PautaListBox({ box }: { box: string }) {
  const list = useBoxList(box);
  const [selected, setSelected] = useState<string | null>(null);
  const active = selected ?? list.data?.[0]?.id ?? null;
  if (list.isLoading) return <Loading />;
  if (!list.data?.length) return <Empty title="Caixa vazia" hint="Nenhuma pauta neste momento." />;
  return (
    <div className="flex h-[calc(100vh-160px)] gap-4">
      <div className="w-full overflow-y-auto rounded-xl border border-border scrollbar-thin md:max-w-sm">
        <div className="divide-y divide-border">
          {list.data.map((p) => (
            <button key={p.id} onClick={() => setSelected(p.id)} className={cn("w-full px-4 py-3 text-left hover:bg-secondary/40", active === p.id && "bg-secondary/60")}>
              <div className="mb-1 flex items-center gap-2">
                <PriorityDot priority={p.priority} />
                <span className="text-[11px] font-medium" style={{ color: p.editoria.color }}>{p.editoria.name}</span>
                <span className="ml-auto text-[11px] text-muted-foreground">{fromNow(p.collectedAt)}</span>
              </div>
              <p className="line-clamp-2 text-sm font-medium leading-snug">{p.title}</p>
              <div className="mt-1.5"><StatusBadge status={p.status} /></div>
            </button>
          ))}
        </div>
      </div>
      <div className="hidden flex-1 overflow-y-auto rounded-xl border border-border scrollbar-thin md:block">
        {active ? <DetailPanel id={active} /> : null}
      </div>
    </div>
  );
}

export default function BoxesPage() {
  const { box } = useParams<{ box: string }>();
  const meta = BOX_META[box] ?? { label: "Caixa", icon: Inbox, desc: "" };
  const Icon = meta.icon;

  return (
    <AppShell>
      <div className="p-4 md:p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand"><Icon className="size-5" /></span>
          <div>
            <h1 className="font-display text-xl font-semibold">{meta.label}</h1>
            <p className="text-sm text-muted-foreground">{meta.desc}</p>
          </div>
        </div>
        {box === "pendentes" ? <PendingBox />
          : box === "publicacao" ? <PubBox />
          : box === "sem_link" ? <PubBox overdue />
          : <PautaListBox box={box} />}
      </div>
    </AppShell>
  );
}
