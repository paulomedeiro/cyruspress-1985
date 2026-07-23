import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { withActor, logAudit } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { can } from "../lib/rbac";
import { generateChannelContent } from "../lib/ai";
import { CHANNELS, type Channel } from "../lib/constants";

export const locks = {
  // Bloquear (pegar) uma pauta
  lock: withActor
    .input(
      z.object({
        pautaId: z.string(),
        channels: z.array(z.enum(CHANNELS)).min(1, "Selecione ao menos um canal de destino."),
        deadline: z.string().optional(),
        note: z.string().optional(),
        operationalPriority: z.enum(["baixa", "normal", "alta", "urgente"]).default("normal"),
        editorialDestination: z.string().optional(),
      }),
    )
    .handler(async ({ context, input }) => {
      const a = context.actor;
      if (!can(a.role, "lock_pauta")) {
        throw new ORPCError("FORBIDDEN", { message: "Seu papel não permite bloquear pautas." });
      }
      // Regra: sem link final em 24h impede novo bloqueio
      const [self] = await db.select().from(schema.users).where(eq(schema.users.id, a.id));
      if (self?.blockedForLock) {
        throw new ORPCError("FORBIDDEN", {
          message: "Você tem pauta publicada sem link final há mais de 24h. Registre o link antes de bloquear nova pauta.",
        });
      }

      const [p] = await db.select().from(schema.pautas).where(and(eq(schema.pautas.id, input.pautaId), eq(schema.pautas.tenantId, a.tenantId)));
      if (!p) throw new ORPCError("NOT_FOUND", { message: "Pauta não encontrada." });

      const [existing] = await db.select().from(schema.locks).where(and(eq(schema.locks.pautaId, input.pautaId), eq(schema.locks.active, true)));
      if (existing && existing.ownerId !== a.id) {
        throw new ORPCError("CONFLICT", { message: "Pauta já bloqueada por outro usuário." });
      }

      const lockId = existing?.id ?? crypto.randomUUID();
      if (!existing) {
        await db.insert(schema.locks).values({
          id: lockId, tenantId: a.tenantId, pautaId: input.pautaId, ownerId: a.id,
          channels: input.channels, deadline: input.deadline ? new Date(input.deadline) : null,
          note: input.note ?? null, operationalPriority: input.operationalPriority,
          editorialDestination: input.editorialDestination ?? p.editoriaId, active: true,
        });
      }

      await db.update(schema.pautas).set({ status: "bloqueada", responsibleId: a.id }).where(eq(schema.pautas.id, input.pautaId));

      await logAudit({
        actor: a, action: "pauta.bloqueada", entityType: "pauta", entityId: input.pautaId,
        detail: `Bloqueada para: ${input.channels.join(", ")}`, meta: { channels: input.channels },
      });

      // Gera conteúdo inicial por canal
      const [ed] = await db.select().from(schema.editorias).where(eq(schema.editorias.id, p.editoriaId));
      const [an] = await db.select().from(schema.pautaAnalysis).where(eq(schema.pautaAnalysis.pautaId, p.id));
      const created: string[] = [];
      for (const channel of input.channels as Channel[]) {
        const pieceId = `cp-${p.id}-${channel}`;
        const [pieceExists] = await db.select().from(schema.contentPieces).where(eq(schema.contentPieces.id, pieceId));
        if (pieceExists) { created.push(pieceId); continue; }
        const gen = await generateChannelContent({
          title: p.title, editoria: ed?.name ?? p.editoriaId, summary: an?.summary ?? p.title, tags: p.tags, channel,
        });
        await db.insert(schema.contentPieces).values({
          id: pieceId, tenantId: a.tenantId, pautaId: p.id, channel, status: "rascunho",
          fields: gen.fields, currentVersion: 1, priority: p.priority, tags: p.tags, createdById: a.id,
        });
        await db.insert(schema.contentVersions).values({
          id: `${pieceId}-v1`, tenantId: a.tenantId, contentPieceId: pieceId, versionNumber: 1,
          fields: gen.fields, authorId: "ia", authorName: "IA Cyrus", origin: "ia",
          reason: "Rascunho inicial gerado por IA", diff: [],
        });
        await logAudit({
          actor: a, action: "conteudo.gerado", entityType: "content_piece", entityId: pieceId,
          detail: `Conteúdo gerado para ${channel}`, meta: { model: gen.model },
        });
        created.push(pieceId);
      }
      return { lockId, pieces: created };
    }),

  // Liberar pauta
  release: withActor.input(z.object({ pautaId: z.string() })).handler(async ({ context, input }) => {
    const a = context.actor;
    const [lock] = await db.select().from(schema.locks).where(and(eq(schema.locks.pautaId, input.pautaId), eq(schema.locks.active, true)));
    if (!lock) throw new ORPCError("NOT_FOUND", { message: "Pauta não está bloqueada." });
    const isLeadership = ["dir_redacao", "chefe_redacao", "tenant_admin"].includes(a.role);
    if (lock.ownerId !== a.id && !isLeadership) {
      throw new ORPCError("FORBIDDEN", { message: "Apenas o dono ou a liderança podem liberar a pauta." });
    }
    await db.update(schema.locks).set({ active: false, releasedAt: new Date() }).where(eq(schema.locks.id, lock.id));
    await db.update(schema.pautas).set({ status: "nova", responsibleId: null }).where(eq(schema.pautas.id, input.pautaId));
    await logAudit({ actor: a, action: "pauta.liberada", entityType: "pauta", entityId: input.pautaId, detail: "Bloqueio removido" });
    return { ok: true };
  }),
};
