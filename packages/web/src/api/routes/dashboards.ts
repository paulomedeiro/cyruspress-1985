import { eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { withActor } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { can } from "../lib/rbac";
import { CHANNEL_LABELS, type Channel } from "../lib/constants";

export const dashboards = {
  overview: withActor.handler(async ({ context }) => {
    const a = context.actor;
    if (!can(a.role, "view_dashboards")) throw new ORPCError("FORBIDDEN", { message: "Sem permissão para ver dashboards." });

    const [pautas, editorias, users, pieces, versions, approvals, pubs, audits] = await Promise.all([
      db.select().from(schema.pautas).where(eq(schema.pautas.tenantId, a.tenantId)),
      db.select().from(schema.editorias).where(eq(schema.editorias.tenantId, a.tenantId)),
      db.select().from(schema.users).where(eq(schema.users.tenantId, a.tenantId)),
      db.select().from(schema.contentPieces).where(eq(schema.contentPieces.tenantId, a.tenantId)),
      db.select().from(schema.contentVersions).where(eq(schema.contentVersions.tenantId, a.tenantId)),
      db.select().from(schema.approvals).where(eq(schema.approvals.tenantId, a.tenantId)),
      db.select().from(schema.publications).where(eq(schema.publications.tenantId, a.tenantId)),
      db.select().from(schema.auditLogs).where(eq(schema.auditLogs.tenantId, a.tenantId)),
    ]);

    const pautaMap = new Map(pautas.map((p) => [p.id, p]));
    const now = Date.now();

    // KPIs
    const publishedPubs = pubs.filter((p) => p.finalUrl);
    const kpis = {
      pautas: pautas.length,
      bloqueadas: pautas.filter((p) => p.status === "bloqueada").length,
      emAprovacao: pautas.filter((p) => p.status === "em_aprovacao").length,
      publicadas: pautas.filter((p) => p.status === "publicada").length,
      pecas: pieces.length,
      publicacoes: publishedPubs.length,
      semLink: pubs.filter((p) => !p.finalUrl).length,
      atrasadas: pubs.filter((p) => !p.finalUrl && p.dueAt && p.dueAt.getTime() < now).length,
    };

    // Produtividade individual (peças criadas + versões autorais)
    const byUser = users
      .filter((u) => !["super_admin", "auditoria"].includes(u.role))
      .map((u) => {
        const created = pieces.filter((p) => p.createdById === u.id).length;
        const edits = versions.filter((v) => v.authorId === u.id && v.origin === "usuario").length;
        const approvalsDone = approvals.filter((ap) => ap.reviewerId === u.id).length;
        const published = publishedPubs.filter((p) => p.registeredById === u.id).length;
        return { id: u.id, name: u.name, color: u.avatarColor, title: u.title, created, edits, approvalsDone, published };
      })
      .filter((u) => u.created || u.edits || u.approvalsDone || u.published)
      .sort((x, y) => y.created + y.edits - (x.created + x.edits));

    // Produtividade por editoria
    const byEditoria = editorias
      .map((e) => {
        const eds = pautas.filter((p) => p.editoriaId === e.id);
        const pcs = pieces.filter((p) => pautaMap.get(p.pautaId)?.editoriaId === e.id);
        return {
          id: e.id, name: e.name, color: e.color,
          pautas: eds.length, pecas: pcs.length,
          publicadas: eds.filter((p) => p.status === "publicada").length,
        };
      })
      .filter((e) => e.pautas > 0)
      .sort((x, y) => y.pautas - x.pautas);

    // Produtividade + performance por canal
    const byChannel = (Object.keys(CHANNEL_LABELS) as Channel[]).map((ch) => {
      const pcs = pieces.filter((p) => p.channel === ch);
      const chPubs = publishedPubs.filter((p) => p.channel === ch);
      const views = chPubs.reduce((s, p) => s + p.views, 0);
      const shares = chPubs.reduce((s, p) => s + p.shares, 0);
      const eng = chPubs.length ? chPubs.reduce((s, p) => s + p.engagement, 0) / chPubs.length : 0;
      return { channel: ch, label: CHANNEL_LABELS[ch], pecas: pcs.length, publicadas: chPubs.length, views, shares, engagement: Number(eng.toFixed(1)) };
    }).filter((c) => c.pecas > 0);

    // Performance pós-publicação (top conteúdos)
    const topContent = publishedPubs
      .map((p) => {
        const piece = pieces.find((pc) => pc.id === p.contentPieceId);
        const pauta = piece ? pautaMap.get(piece.pautaId) : undefined;
        return {
          id: p.id, title: pauta?.title ?? p.contentPieceId, channel: p.channel, channelLabel: CHANNEL_LABELS[p.channel as Channel] ?? p.channel,
          views: p.views, shares: p.shares, comments: p.comments, engagement: p.engagement, finalUrl: p.finalUrl,
        };
      })
      .sort((x, y) => y.views - x.views)
      .slice(0, 8);

    // Uso de IA
    const aiGen = audits.filter((l) => l.action === "conteudo.gerado").length;
    const aiVersions = versions.filter((v) => v.origin === "ia").length;
    const humanVersions = versions.filter((v) => v.origin === "usuario").length;

    // Pendências
    const pendencias = {
      emAprovacao: pieces.filter((p) => p.status === "em_aprovacao").length,
      devolvidos: pieces.filter((p) => p.status === "devolvido").length,
      reprovados: pieces.filter((p) => p.status === "reprovado").length,
      naFila: pubs.filter((p) => !p.finalUrl).length,
    };

    // Prazo (cumprimento das 24h)
    const withDue = pubs.filter((p) => p.dueAt);
    const noPrazo = withDue.filter((p) => p.finalUrl && p.publishedAt && p.dueAt && p.publishedAt.getTime() <= p.dueAt.getTime()).length;
    const foraPrazo = withDue.filter((p) => (!p.finalUrl && p.dueAt && p.dueAt.getTime() < now) || (p.publishedAt && p.dueAt && p.publishedAt.getTime() > p.dueAt.getTime())).length;

    // Impacto total
    const impacto = {
      views: publishedPubs.reduce((s, p) => s + p.views, 0),
      shares: publishedPubs.reduce((s, p) => s + p.shares, 0),
      comments: publishedPubs.reduce((s, p) => s + p.comments, 0),
      engagementMedio: publishedPubs.length ? Number((publishedPubs.reduce((s, p) => s + p.engagement, 0) / publishedPubs.length).toFixed(1)) : 0,
    };

    return {
      kpis,
      byUser,
      byEditoria,
      byChannel,
      topContent,
      ai: { geracoes: aiGen, versoesIA: aiVersions, versoesHumanas: humanVersions, proporcaoIA: aiVersions + humanVersions ? Number(((aiVersions / (aiVersions + humanVersions)) * 100).toFixed(0)) : 0 },
      pendencias,
      prazo: { noPrazo, foraPrazo, total: withDue.length },
      impacto,
    };
  }),
};
