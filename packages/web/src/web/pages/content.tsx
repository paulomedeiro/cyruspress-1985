import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowLeft, Sparkles, Save, Send, History, MessageSquare, RotateCcw,
  Image as ImageIcon, CheckCircle2, Clock,
} from "lucide-react";
import { AppShell } from "../components/shell";
import { useMe, useMeta } from "../queries/session";
import {
  useContent, useUpdateContent, useRegenerateContent, useRestoreVersion,
  useAddComment, useSubmitApproval, useRequestMedia,
} from "../queries/workflow";
import { StatusBadge, ChannelTag, Avatar, Loading, Spinner } from "../components/bits";
import { CHANNEL_META, fmtDate, fromNow } from "../lib/domain";
import { cn } from "../lib/utils";

type Field = { key: string; label: string; type: "text" | "textarea" | "tags" };

function ApprovalTimeline({ approvals, meta }: { approvals: { step: string; status: string; reviewerName: string | null; comment: string | null }[]; meta: Record<string, string> }) {
  return (
    <div className="space-y-2">
      {approvals.map((ap) => {
        const done = ap.status === "aprovado";
        const bad = ["reprovado", "devolvido", "ajustes"].includes(ap.status);
        return (
          <div key={ap.step} className="flex items-start gap-2.5">
            <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-white",
              done ? "bg-priority-green" : bad ? "bg-priority-red" : "bg-border")}>
              {done ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3 text-muted-foreground" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{meta[ap.step] ?? ap.step}</p>
              <p className="text-xs text-muted-foreground">
                {done ? `Aprovado por ${ap.reviewerName}` : bad ? `${ap.status} por ${ap.reviewerName}` : "Pendente"}
                {ap.comment && ` — ${ap.comment}`}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ContentPage() {
  const { id } = useParams<{ id: string }>();
  const detail = useContent(id);
  const me = useMe();
  const meta = useMeta();
  const update = useUpdateContent();
  const regen = useRegenerateContent();
  const restore = useRestoreVersion();
  const addComment = useAddComment();
  const submit = useSubmitApproval();
  const requestMedia = useRequestMedia();

  const caps = me.data?.capabilities ?? [];
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<"editor" | "versoes" | "aprovacao">("editor");
  const [commentText, setCommentText] = useState("");
  const [instruction, setInstruction] = useState("");
  const [showRegen, setShowRegen] = useState(false);
  const [mediaBrief, setMediaBrief] = useState("");
  const [showMedia, setShowMedia] = useState(false);

  const piece = detail.data?.piece;
  const fields: Field[] = useMemo(() => {
    const ch = meta.data?.channels.find((c) => c.key === piece?.channel);
    return (ch?.fields ?? []) as Field[];
  }, [meta.data, piece?.channel]);

  // Redefine o rascunho apenas quando a peça (id/versão) muda — evita resetar edições em refetch.
  const lastKeyRef = useRef<string>("");
  useEffect(() => {
    if (!piece) return;
    const key = `${piece.id}:${piece.currentVersion}`;
    if (lastKeyRef.current === key) return;
    lastKeyRef.current = key;
    setDraft(piece.fields as Record<string, unknown>);
    setDirty(false);
  }, [piece]);

  if (detail.isLoading) return <AppShell><Loading /></AppShell>;
  if (detail.error || !detail.data) return <AppShell><div className="p-6 text-sm text-priority-red">{detail.error?.message ?? "Conteúdo não encontrado."}</div></AppShell>;

  const { pauta, versions, comments, approvals } = detail.data;
  const setField = (k: string, v: unknown) => { setDraft((d) => ({ ...d, [k]: v })); setDirty(true); };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl p-4 md:p-6">
        <Link to="/" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Voltar ao workspace</Link>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-1.5 flex items-center gap-2">
              <ChannelTag channel={piece!.channel} />
              <span className="text-sm text-muted-foreground">{CHANNEL_META[piece!.channel]?.label}</span>
              <StatusBadge status={piece!.status} />
              <span className="text-xs text-muted-foreground">v{piece!.currentVersion}</span>
            </div>
            <h1 className="font-display text-xl font-semibold leading-snug">{pauta?.title}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {caps.includes("generate_content") && (
              <button onClick={() => setShowRegen((s) => !s)} className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-secondary">
                <Sparkles className="size-4 text-brand" /> Regenerar IA
              </button>
            )}
            {caps.includes("request_media") && (
              <button onClick={() => setShowMedia((s) => !s)} className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-secondary">
                <ImageIcon className="size-4" /> Solicitar mídia
              </button>
            )}
            {caps.includes("submit_approval") && piece!.status !== "em_aprovacao" && (
              <button onClick={() => submit.mutate({ id: id! })} disabled={submit.isPending}
                className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50">
                {submit.isPending ? <Spinner className="size-4" /> : <Send className="size-4" />} Enviar à aprovação
              </button>
            )}
          </div>
        </div>

        {showRegen && (
          <div className="mb-4 rounded-xl border border-border bg-card p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Instrução para a IA (opcional)</p>
            <div className="flex gap-2">
              <input value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Ex.: tom mais analítico, foco no impacto local…"
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <button onClick={() => regen.mutate({ id: id!, instruction: instruction || undefined }, { onSuccess: () => { setShowRegen(false); setInstruction(""); } })} disabled={regen.isPending}
                className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50">
                {regen.isPending ? <Spinner className="size-4" /> : <Sparkles className="size-4" />} Gerar
              </button>
            </div>
          </div>
        )}
        {showMedia && (
          <div className="mb-4 rounded-xl border border-border bg-card p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Solicitar imagem/gráfico à Editoria de Arte</p>
            <div className="flex gap-2">
              <input value={mediaBrief} onChange={(e) => setMediaBrief(e.target.value)} placeholder="Descreva o material desejado…"
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <button onClick={() => requestMedia.mutate({ id: id!, kind: "grafico", brief: mediaBrief }, { onSuccess: () => { setShowMedia(false); setMediaBrief(""); } })} disabled={requestMedia.isPending || !mediaBrief}
                className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50">Enviar pedido</button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">Gráficos/imagens só são produzidos sob pedido explícito. Este pedido fica registrado na auditoria.</p>
          </div>
        )}

        <div className="mb-4 flex gap-1 border-b border-border">
          {([["editor", "Editor", null], ["versoes", "Versões", versions.length], ["aprovacao", "Aprovação", approvals.length]] as const).map(([t, label, n]) => (
            <button key={t} onClick={() => setTab(t)} className={cn(
              "flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              tab === t ? "border-brand text-brand" : "border-transparent text-muted-foreground hover:text-foreground",
            )}>
              {label}{n != null && <span className="rounded bg-secondary px-1.5 text-[10px]">{n}</span>}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {tab === "editor" && (
              <div className="space-y-4">
                {fields.map((f) => (
                  <div key={f.key}>
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{f.label}</span>
                    {f.type === "textarea" ? (
                      <textarea value={String(draft[f.key] ?? "")} onChange={(e) => setField(f.key, e.target.value)} rows={6} disabled={!caps.includes("edit_content")}
                        className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed disabled:opacity-70" />
                    ) : f.type === "tags" ? (
                      <input value={Array.isArray(draft[f.key]) ? (draft[f.key] as string[]).join(", ") : String(draft[f.key] ?? "")}
                        onChange={(e) => setField(f.key, e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} disabled={!caps.includes("edit_content")}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-70" placeholder="separe por vírgula" />
                    ) : (
                      <input value={String(draft[f.key] ?? "")} onChange={(e) => setField(f.key, e.target.value)} disabled={!caps.includes("edit_content")}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-70" />
                    )}
                  </div>
                ))}
                {caps.includes("edit_content") && (
                  <div className="flex items-center gap-2">
                    <button onClick={() => update.mutate({ id: id!, fields: draft, reason: "Edição manual" }, { onSuccess: () => setDirty(false) })} disabled={!dirty || update.isPending}
                      className="flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50">
                      {update.isPending ? <Spinner className="size-4" /> : <Save className="size-4" />} Salvar nova versão
                    </button>
                    {dirty && <span className="text-xs text-priority-amber">Alterações não salvas</span>}
                  </div>
                )}
              </div>
            )}

            {tab === "versoes" && (
              <div className="space-y-2">
                {versions.map((v) => (
                  <div key={v.id} className="rounded-xl border border-border bg-card p-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-medium", v.origin === "ia" ? "bg-brand/10 text-brand" : "bg-secondary text-secondary-foreground")}>
                          {v.origin === "ia" ? "IA" : "Humano"}
                        </span>
                        <span className="text-sm font-medium">v{v.versionNumber} · {v.authorName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{fromNow(v.createdAt)}</span>
                        {caps.includes("edit_content") && v.versionNumber !== piece!.currentVersion && (
                          <button onClick={() => restore.mutate({ id: id!, versionId: v.id })} disabled={restore.isPending}
                            className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-secondary"><RotateCcw className="size-3" /> Restaurar</button>
                        )}
                      </div>
                    </div>
                    {v.reason && <p className="mt-1.5 text-xs text-muted-foreground">{v.reason}</p>}
                    {v.diff.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {v.diff.map((d, i) => (
                          <p key={i} className="text-xs"><span className="font-medium">{d.field}:</span> <span className="text-priority-red line-through">{d.before}</span> → <span className="text-priority-green">{d.after}</span></p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === "aprovacao" && (
              <div className="rounded-xl border border-border bg-card p-4">
                {approvals.length > 0 ? <ApprovalTimeline approvals={approvals} meta={meta.data?.approvalStepLabels ?? {}} />
                  : <p className="text-sm text-muted-foreground">Conteúdo ainda não enviado ao fluxo de aprovação.</p>}
              </div>
            )}
          </div>

          {/* Comments sidebar */}
          <div>
            <div className="rounded-xl border border-border bg-card">
              <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
                <MessageSquare className="size-4 text-brand" /><span className="text-sm font-semibold">Comentários</span>
              </div>
              <div className="max-h-80 space-y-3 overflow-y-auto p-4 scrollbar-thin">
                {comments.length === 0 && <p className="text-xs text-muted-foreground">Nenhum comentário.</p>}
                {comments.map((c) => (
                  <div key={c.id} className="flex gap-2">
                    <Avatar name={c.authorName} color="#0b4f6c" size={6} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">{c.authorName} <span className="font-normal text-muted-foreground">· {fromNow(c.createdAt)}</span></p>
                      <p className="text-sm">{c.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-border p-3">
                <div className="flex gap-2">
                  <input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Comentar…"
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-sm" />
                  <button onClick={() => addComment.mutate({ id: id!, text: commentText }, { onSuccess: () => setCommentText("") })} disabled={!commentText || addComment.isPending}
                    className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50">Enviar</button>
                </div>
              </div>
            </div>

            {detail.data.publication && (
              <div className="mt-4 rounded-xl border border-border bg-card p-4 text-sm">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><History className="size-3.5" /> Publicação</p>
                {detail.data.publication.finalUrl ? (
                  <a href={detail.data.publication.finalUrl} target="_blank" rel="noreferrer" className="break-all text-brand hover:underline">{detail.data.publication.finalUrl}</a>
                ) : (
                  <p className="text-muted-foreground">Na fila — link final pendente {detail.data.publication.dueAt && `(prazo ${fmtDate(detail.data.publication.dueAt)})`}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
