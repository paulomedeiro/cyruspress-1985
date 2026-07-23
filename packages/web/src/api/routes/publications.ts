import { z } from "zod";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { withActor, logAudit } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { can } from "../lib/rbac";

async function enrich(a: { tenantId: string }, rows: (typeof schema.publications.$inferSelect)[]) {
  if (rows.length === 0) return [];
  const pieceIds = rows.map((r) => r.contentPieceId);
  const pieces = await db.select().from(schema.contentPieces).where(inArray(schema.contentPieces.id, pieceIds));
  const pieceMap = new Map(pieces.map((p) => [p.id, p]));
  const pautaIds = [...new Set(pieces.map((p) => p.pautaId))];
  const pautasRows = pautaIds.length ? await db.select().from(schema.pautas).where(inArray(schema.pautas.id, pautaIds)) : [];
  const pautaMap = new Map(pautasRows.map((p) => [p.id, p]));
  const now = Date.now();
  return rows.map((r) => {
    const piece = pieceMap.get(r.contentPieceId);
    const pauta = piece ? pautaMap.get(piece.pautaId) : undefined;
    const overdue = !r.finalUrl && r.dueAt ? r.dueAt.getTime() < now : false;
    return {
      id: r.id, contentPieceId: r.contentPieceId, channel: r.channel, finalUrl: r.finalUrl,
      publishedAt: r.publishedAt, dueAt: r.dueAt, overdue,
      views: r.views, shares: r.shares, comments: r.comments, engagement: r.engagement,
      pauta: pauta ? { id: pauta.id, title: pauta.title, priority: pauta.priority, editoriaId: pauta.editoriaId } : null,
    };
  });
}

export const publications = {
  // Fila de publicação: aprovados aguardando link
  queue: withActor.handler(async ({ context }) => {
    const a = context.actor;
    const rows = await db
      .select()
      .from(schema.publications)
      .where(and(eq(schema.publications.tenantId, a.tenantId), isNull(schema.publications.finalUrl)))
      .orderBy(desc(schema.publications.createdAt));
    return enrich(a, rows);
  }),

  // Publicações concluídas (com link) — performance
  published: withActor.handler(async ({ context }) => {
    const a = context.actor;
    const rows = await db
      .select()
      .from(schema.publications)
      .where(eq(schema.publications.tenantId, a.tenantId))
      .orderBy(desc(schema.publications.publishedAt));
    const enriched = await enrich(a, rows.filter((r) => r.finalUrl));
    return enriched;
  }),

  // Itens sem link final e/ou em atraso (regra das 24h)
  missingLink: withActor.handler(async ({ context }) => {
    const a = context.actor;
    const rows = await db
      .select()
      .from(schema.publications)
      .where(and(eq(schema.publications.tenantId, a.tenantId), isNull(schema.publications.finalUrl)));
    const enriched = await enrich(a, rows);
    return enriched.filter((r) => r.overdue || (r.dueAt && r.dueAt.getTime() - Date.now() < 12 * 3600_000));
  }),

  // Registrar o link final (obrigatório) — resolve a etapa de publicação
  registerLink: withActor
    .input(z.object({ id: z.string(), finalUrl: z.string().url("Informe uma URL válida.") }))
    .handler(async ({ context, input }) => {
      const a = context.actor;
      if (!can(a.role, "register_publication")) throw new ORPCError("FORBIDDEN", { message: "Sem permissão para registrar publicação." });
      const [pub] = await db
        .select()
        .from(schema.publications)
        .where(and(eq(schema.publications.id, input.id), eq(schema.publications.tenantId, a.tenantId)));
      if (!pub) throw new ORPCError("NOT_FOUND", { message: "Publicação não encontrada." });

      await db
        .update(schema.publications)
        .set({ finalUrl: input.finalUrl, publishedAt: new Date(), registeredById: a.id })
        .where(eq(schema.publications.id, pub.id));

      // Resolve a etapa de publicação e marca a peça como publicada
      await db
        .update(schema.approvals)
        .set({ status: "aprovado", reviewerId: a.id, reviewerName: a.name, resolvedAt: new Date() })
        .where(and(eq(schema.approvals.contentPieceId, pub.contentPieceId), eq(schema.approvals.step, "publicacao")));
      await db
        .update(schema.contentPieces)
        .set({ status: "publicado", updatedAt: new Date() })
        .where(eq(schema.contentPieces.id, pub.contentPieceId));

      const [piece] = await db.select().from(schema.contentPieces).where(eq(schema.contentPieces.id, pub.contentPieceId));
      if (piece) {
        const pieces = await db.select().from(schema.contentPieces).where(eq(schema.contentPieces.pautaId, piece.pautaId));
        if (pieces.every((p) => p.status === "publicado")) {
          await db.update(schema.pautas).set({ status: "publicada" }).where(eq(schema.pautas.id, piece.pautaId));
        }
        // Regra 24h: se o dono estava com pauta pendente sem link, verifica se ainda há pendências
        if (piece.createdById) {
          const owned = await db.select().from(schema.contentPieces).where(eq(schema.contentPieces.createdById, piece.createdById));
          const ownedIds = owned.map((p) => p.id);
          const stillMissing = ownedIds.length
            ? await db
                .select()
                .from(schema.publications)
                .where(and(inArray(schema.publications.contentPieceId, ownedIds), isNull(schema.publications.finalUrl)))
            : [];
          const overdueLeft = stillMissing.some((p) => p.dueAt && p.dueAt.getTime() < Date.now());
          if (!overdueLeft) {
            await db.update(schema.users).set({ blockedForLock: false }).where(eq(schema.users.id, piece.createdById));
          }
        }
      }

      await logAudit({ actor: a, action: "conteudo.publicado", entityType: "content_piece", entityId: pub.contentPieceId, detail: `Link final registrado: ${input.finalUrl}` });
      return { ok: true };
    }),
};
