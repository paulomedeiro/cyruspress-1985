import { z } from "zod";
import { and, asc, eq, inArray } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { withActor, logAudit } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { canApproveStep, canSeePauta } from "../lib/rbac";
import { APPROVAL_STEP_LABELS, type ApprovalStep, type Channel } from "../lib/constants";

/** Etapa editorial imediatamente após a atual (ignora "publicacao", que é fila). */
function nextEditorialStep(steps: ApprovalStep[], current: ApprovalStep): ApprovalStep | null {
  const idx = steps.indexOf(current);
  if (idx < 0 || idx + 1 >= steps.length) return null;
  return steps[idx + 1];
}

export const approvals = {
  // Itens pendentes de decisão para o ator (respeitando etapa + ABAC)
  pending: withActor.handler(async ({ context }) => {
    const a = context.actor;
    const pieces = await db
      .select()
      .from(schema.contentPieces)
      .where(and(eq(schema.contentPieces.tenantId, a.tenantId), eq(schema.contentPieces.status, "em_aprovacao")));
    if (pieces.length === 0) return [];

    const pautaIds = [...new Set(pieces.map((p) => p.pautaId))];
    const pautasRows = await db.select().from(schema.pautas).where(inArray(schema.pautas.id, pautaIds));
    const pautaMap = new Map(pautasRows.map((p) => [p.id, p]));
    const editorias = await db.select().from(schema.editorias).where(eq(schema.editorias.tenantId, a.tenantId));
    const edMap = new Map(editorias.map((e) => [e.id, e]));

    const out: {
      pieceId: string; channel: string; step: ApprovalStep; stepLabel: string;
      pauta: { id: string; title: string; priority: string; sensitiveTopic: boolean };
      editoria: { id: string; name: string; color: string };
    }[] = [];

    for (const piece of pieces) {
      const pauta = pautaMap.get(piece.pautaId);
      if (!pauta) continue;
      if (!canSeePauta(a, { editoriaId: pauta.editoriaId, confidential: pauta.confidential, restrictedTeam: pauta.restrictedTeam })) continue;
      const step = piece.approvalStep as ApprovalStep | null;
      if (!step || step === "publicacao") continue;
      if (!canApproveStep(a, step, { editoriaId: pauta.editoriaId, channel: piece.channel as Channel })) continue;
      const ed = edMap.get(pauta.editoriaId);
      out.push({
        pieceId: piece.id, channel: piece.channel, step, stepLabel: APPROVAL_STEP_LABELS[step],
        pauta: { id: pauta.id, title: pauta.title, priority: pauta.priority, sensitiveTopic: pauta.sensitiveTopic },
        editoria: { id: pauta.editoriaId, name: ed?.name ?? pauta.editoriaId, color: ed?.color ?? "#0b4f6c" },
      });
    }
    return out;
  }),

  // Decisão do revisor sobre a etapa atual
  decide: withActor
    .input(
      z.object({
        pieceId: z.string(),
        decision: z.enum(["aprovar", "reprovar", "devolver", "ajustes"]),
        comment: z.string().optional(),
      }),
    )
    .handler(async ({ context, input }) => {
      const a = context.actor;
      const [piece] = await db
        .select()
        .from(schema.contentPieces)
        .where(and(eq(schema.contentPieces.id, input.pieceId), eq(schema.contentPieces.tenantId, a.tenantId)));
      if (!piece) throw new ORPCError("NOT_FOUND", { message: "Conteúdo não encontrado." });
      if (piece.status !== "em_aprovacao") throw new ORPCError("CONFLICT", { message: "Conteúdo não está em aprovação." });

      const [pauta] = await db.select().from(schema.pautas).where(eq(schema.pautas.id, piece.pautaId));
      const step = piece.approvalStep as ApprovalStep | null;
      if (!step || step === "publicacao") throw new ORPCError("CONFLICT", { message: "Etapa atual não é aprovável." });
      if (!canApproveStep(a, step, { editoriaId: pauta.editoriaId, channel: piece.channel as Channel })) {
        throw new ORPCError("FORBIDDEN", { message: "Você não pode decidir sobre esta etapa." });
      }

      const chain = (
        await db.select().from(schema.approvals).where(eq(schema.approvals.contentPieceId, piece.id)).orderBy(asc(schema.approvals.stepOrder))
      ).map((r) => r.step as ApprovalStep);

      const statusMap = { aprovar: "aprovado", reprovar: "reprovado", devolver: "devolvido", ajustes: "ajustes" } as const;
      const newStatus = statusMap[input.decision];

      await db
        .update(schema.approvals)
        .set({ status: newStatus, reviewerId: a.id, reviewerName: a.name, comment: input.comment ?? null, resolvedAt: new Date() })
        .where(and(eq(schema.approvals.contentPieceId, piece.id), eq(schema.approvals.step, step)));

      if (input.decision === "aprovar") {
        const next = nextEditorialStep(chain, step);
        if (next && next !== "publicacao") {
          await db.update(schema.contentPieces).set({ approvalStep: next, updatedAt: new Date() }).where(eq(schema.contentPieces.id, piece.id));
        } else {
          // Passou por toda a cadeia editorial → aprovado, entra na fila de publicação
          await db.update(schema.contentPieces).set({ status: "aprovado", approvalStep: "publicacao", updatedAt: new Date() }).where(eq(schema.contentPieces.id, piece.id));
          const [existingPub] = await db.select().from(schema.publications).where(eq(schema.publications.contentPieceId, piece.id));
          if (!existingPub) {
            await db.insert(schema.publications).values({
              id: `pub-${piece.id}`, tenantId: a.tenantId, contentPieceId: piece.id, channel: piece.channel,
              finalUrl: null, publishedAt: null, dueAt: new Date(Date.now() + 24 * 3600_000), registeredById: null,
            });
          }
          // Se todas as peças da pauta estão aprovadas/publicadas, marca pauta como aprovada
          const pieces = await db.select().from(schema.contentPieces).where(eq(schema.contentPieces.pautaId, piece.pautaId));
          if (pieces.every((p) => ["aprovado", "publicado"].includes(p.status))) {
            await db.update(schema.pautas).set({ status: "aprovada" }).where(eq(schema.pautas.id, piece.pautaId));
          }
        }
      } else {
        // Reprovado/devolvido/ajustes → volta para edição
        const pieceStatus = input.decision === "reprovar" ? "reprovado" : "devolvido";
        await db.update(schema.contentPieces).set({ status: pieceStatus, updatedAt: new Date() }).where(eq(schema.contentPieces.id, piece.id));
        await db.update(schema.pautas).set({ status: "em_edicao" }).where(eq(schema.pautas.id, piece.pautaId));
      }

      await logAudit({
        actor: a, action: `aprovacao.${input.decision}`, entityType: "content_piece", entityId: piece.id,
        detail: `${APPROVAL_STEP_LABELS[step]} — ${input.decision}${input.comment ? `: ${input.comment}` : ""}`,
        meta: { step, decision: input.decision }, sensitive: pauta?.sensitiveTopic ?? false,
      });
      return { ok: true };
    }),
};
