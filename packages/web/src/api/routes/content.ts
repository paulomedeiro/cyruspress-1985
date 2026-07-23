import { z } from "zod";
import { and, asc, desc, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { withActor, logAudit } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { can } from "../lib/rbac";
import { generateChannelContent } from "../lib/ai";
import { makeApprovalChainSteps } from "../lib/workflow";
import { type Channel } from "../lib/constants";

async function loadPiece(tenantId: string, id: string) {
  const [piece] = await db.select().from(schema.contentPieces).where(and(eq(schema.contentPieces.id, id), eq(schema.contentPieces.tenantId, tenantId)));
  if (!piece) throw new ORPCError("NOT_FOUND", { message: "Conteúdo não encontrado." });
  return piece;
}

export const content = {
  get: withActor.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    const a = context.actor;
    const piece = await loadPiece(a.tenantId, input.id);
    const [pauta] = await db.select().from(schema.pautas).where(eq(schema.pautas.id, piece.pautaId));
    const versions = await db.select().from(schema.contentVersions).where(eq(schema.contentVersions.contentPieceId, piece.id)).orderBy(desc(schema.contentVersions.versionNumber));
    const cmts = await db.select().from(schema.comments).where(eq(schema.comments.contentPieceId, piece.id)).orderBy(asc(schema.comments.createdAt));
    const aps = await db.select().from(schema.approvals).where(eq(schema.approvals.contentPieceId, piece.id)).orderBy(asc(schema.approvals.stepOrder));
    const [pub] = await db.select().from(schema.publications).where(eq(schema.publications.contentPieceId, piece.id));
    return { piece, pauta, versions, comments: cmts, approvals: aps, publication: pub ?? null };
  }),

  // Editar conteúdo -> cria nova versão
  update: withActor
    .input(z.object({
      id: z.string(),
      fields: z.record(z.string(), z.any()),
      priority: z.enum(["red", "amber", "green"]).optional(),
      tags: z.array(z.string()).optional(),
      reason: z.string().optional(),
    }))
    .handler(async ({ context, input }) => {
      const a = context.actor;
      if (!can(a.role, "edit_content")) throw new ORPCError("FORBIDDEN", { message: "Sem permissão para editar." });
      const piece = await loadPiece(a.tenantId, input.id);

      const before = piece.fields as Record<string, unknown>;
      const diff: { field: string; before: string; after: string }[] = [];
      for (const key of Object.keys(input.fields)) {
        const b = JSON.stringify(before[key] ?? "");
        const af = JSON.stringify(input.fields[key] ?? "");
        if (b !== af) diff.push({ field: key, before: String(before[key] ?? ""), after: String(input.fields[key] ?? "") });
      }

      const nextVersion = piece.currentVersion + 1;
      await db.insert(schema.contentVersions).values({
        id: `${piece.id}-v${nextVersion}`, tenantId: a.tenantId, contentPieceId: piece.id, versionNumber: nextVersion,
        fields: input.fields, authorId: a.id, authorName: a.name, origin: "usuario",
        reason: input.reason ?? "Edição manual", diff,
      });
      await db.update(schema.contentPieces).set({
        fields: input.fields, currentVersion: nextVersion, status: "em_edicao",
        priority: input.priority ?? piece.priority, tags: input.tags ?? piece.tags, updatedAt: new Date(),
      }).where(eq(schema.contentPieces.id, piece.id));
      await db.update(schema.pautas).set({ status: "em_edicao" }).where(and(eq(schema.pautas.id, piece.pautaId), eq(schema.pautas.status, "bloqueada")));
      await logAudit({ actor: a, action: "conteudo.editado", entityType: "content_piece", entityId: piece.id, detail: input.reason ?? "Nova versão", meta: { versao: nextVersion } });
      return { versionNumber: nextVersion };
    }),

  // Regenerar conteúdo do canal com IA
  regenerate: withActor.input(z.object({ id: z.string(), instruction: z.string().optional() })).handler(async ({ context, input }) => {
    const a = context.actor;
    if (!can(a.role, "generate_content")) throw new ORPCError("FORBIDDEN", { message: "Sem permissão para gerar." });
    const piece = await loadPiece(a.tenantId, input.id);
    const [pauta] = await db.select().from(schema.pautas).where(eq(schema.pautas.id, piece.pautaId));
    const [ed] = await db.select().from(schema.editorias).where(eq(schema.editorias.id, pauta.editoriaId));
    const [an] = await db.select().from(schema.pautaAnalysis).where(eq(schema.pautaAnalysis.pautaId, pauta.id));
    const gen = await generateChannelContent({
      title: pauta.title, editoria: ed?.name ?? pauta.editoriaId,
      summary: `${an?.summary ?? pauta.title}${input.instruction ? ` — Instrução: ${input.instruction}` : ""}`,
      tags: pauta.tags, channel: piece.channel as Channel,
    });
    const nextVersion = piece.currentVersion + 1;
    await db.insert(schema.contentVersions).values({
      id: `${piece.id}-v${nextVersion}`, tenantId: a.tenantId, contentPieceId: piece.id, versionNumber: nextVersion,
      fields: gen.fields, authorId: "ia", authorName: "IA Cyrus", origin: "ia",
      reason: input.instruction ? `Regeração com instrução: ${input.instruction}` : "Regeração por IA", diff: [],
    });
    await db.update(schema.contentPieces).set({ fields: gen.fields, currentVersion: nextVersion, updatedAt: new Date() }).where(eq(schema.contentPieces.id, piece.id));
    await logAudit({ actor: a, action: "conteudo.gerado", entityType: "content_piece", entityId: piece.id, detail: "Regeração por IA", meta: { model: gen.model, prompt: input.instruction ?? null } });
    return { versionNumber: nextVersion, fields: gen.fields };
  }),

  restore: withActor.input(z.object({ id: z.string(), versionId: z.string() })).handler(async ({ context, input }) => {
    const a = context.actor;
    const piece = await loadPiece(a.tenantId, input.id);
    const [v] = await db.select().from(schema.contentVersions).where(eq(schema.contentVersions.id, input.versionId));
    if (!v) throw new ORPCError("NOT_FOUND", { message: "Versão não encontrada." });
    const nextVersion = piece.currentVersion + 1;
    await db.insert(schema.contentVersions).values({
      id: `${piece.id}-v${nextVersion}`, tenantId: a.tenantId, contentPieceId: piece.id, versionNumber: nextVersion,
      fields: v.fields, authorId: a.id, authorName: a.name, origin: "usuario",
      reason: `Restaurada versão ${v.versionNumber}`, diff: [],
    });
    await db.update(schema.contentPieces).set({ fields: v.fields, currentVersion: nextVersion, updatedAt: new Date() }).where(eq(schema.contentPieces.id, piece.id));
    await logAudit({ actor: a, action: "conteudo.restaurado", entityType: "content_piece", entityId: piece.id, detail: `Restaurou v${v.versionNumber}` });
    return { versionNumber: nextVersion };
  }),

  comment: withActor.input(z.object({ id: z.string(), text: z.string().min(1) })).handler(async ({ context, input }) => {
    const a = context.actor;
    await loadPiece(a.tenantId, input.id);
    const cid = crypto.randomUUID();
    await db.insert(schema.comments).values({ id: cid, tenantId: a.tenantId, contentPieceId: input.id, authorId: a.id, authorName: a.name, text: input.text });
    await logAudit({ actor: a, action: "comentario.adicionado", entityType: "content_piece", entityId: input.id, detail: input.text.slice(0, 80) });
    return { id: cid };
  }),

  // Enviar para aprovação (cria a cadeia)
  submit: withActor.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    const a = context.actor;
    if (!can(a.role, "submit_approval")) throw new ORPCError("FORBIDDEN", { message: "Sem permissão para enviar à aprovação." });
    const piece = await loadPiece(a.tenantId, input.id);
    const [pauta] = await db.select().from(schema.pautas).where(eq(schema.pautas.id, piece.pautaId));
    const existing = await db.select().from(schema.approvals).where(eq(schema.approvals.contentPieceId, piece.id));
    if (existing.length === 0) {
      const steps = makeApprovalChainSteps(pauta.sensitiveTopic || pauta.confidential);
      await db.insert(schema.approvals).values(steps.map((step, idx) => ({
        id: `${piece.id}-ap-${step}`, tenantId: a.tenantId, contentPieceId: piece.id, step, stepOrder: idx, status: "pendente" as const,
      })));
      await db.update(schema.contentPieces).set({ status: "em_aprovacao", approvalStep: steps[0], updatedAt: new Date() }).where(eq(schema.contentPieces.id, piece.id));
    } else {
      await db.update(schema.contentPieces).set({ status: "em_aprovacao", updatedAt: new Date() }).where(eq(schema.contentPieces.id, piece.id));
    }
    await db.update(schema.pautas).set({ status: "em_aprovacao" }).where(eq(schema.pautas.id, piece.pautaId));
    await logAudit({ actor: a, action: "conteudo.enviado_aprovacao", entityType: "content_piece", entityId: piece.id, detail: "Enviado ao fluxo de aprovação" });
    return { ok: true };
  }),

  // Solicitar gráfico/imagem (somente sob pedido explícito)
  requestMedia: withActor.input(z.object({ id: z.string(), kind: z.enum(["imagem", "grafico"]), brief: z.string() })).handler(async ({ context, input }) => {
    const a = context.actor;
    if (!can(a.role, "request_media")) throw new ORPCError("FORBIDDEN", { message: "Sem permissão para solicitar mídia." });
    await loadPiece(a.tenantId, input.id);
    await logAudit({ actor: a, action: "midia.solicitada", entityType: "content_piece", entityId: input.id, detail: `${input.kind}: ${input.brief}`, meta: { kind: input.kind }, sensitive: false });
    return { ok: true, message: `Solicitação de ${input.kind} registrada e encaminhada à Editoria de Arte.` };
  }),
};
