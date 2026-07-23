import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { withActor } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { canSeePauta } from "../lib/rbac";

const filterSchema = z
  .object({
    editoriaId: z.string().optional(),
    priority: z.enum(["red", "amber", "green"]).optional(),
    channel: z.string().optional(),
    status: z.string().optional(),
    responsibleId: z.string().optional(),
    entity: z.string().optional(),
    narrative: z.string().optional(),
    source: z.string().optional(),
    periodHours: z.number().optional(),
    urgentOnly: z.boolean().optional(),
    sensitiveOnly: z.boolean().optional(),
    search: z.string().optional(),
  })
  .optional();

export const pautas = {
  list: withActor.input(filterSchema).handler(async ({ context, input }) => {
    const a = context.actor;
    const f = input ?? {};
    const [rows, editorias, users, locks, analyses] = await Promise.all([
      db.select().from(schema.pautas).where(eq(schema.pautas.tenantId, a.tenantId)),
      db.select().from(schema.editorias).where(eq(schema.editorias.tenantId, a.tenantId)),
      db.select().from(schema.users).where(eq(schema.users.tenantId, a.tenantId)),
      db.select().from(schema.locks).where(and(eq(schema.locks.tenantId, a.tenantId), eq(schema.locks.active, true))),
      db.select().from(schema.pautaAnalysis).where(eq(schema.pautaAnalysis.tenantId, a.tenantId)),
    ]);

    const edMap = new Map(editorias.map((e) => [e.id, e]));
    const userMap = new Map(users.map((u) => [u.id, u]));
    const lockMap = new Map(locks.map((l) => [l.pautaId, l]));
    const anMap = new Map(analyses.map((an) => [an.pautaId, an]));

    let items = rows.filter((p) =>
      canSeePauta(a, { editoriaId: p.editoriaId, confidential: p.confidential, restrictedTeam: p.restrictedTeam }),
    );

    if (f.editoriaId) items = items.filter((p) => p.editoriaId === f.editoriaId);
    if (f.priority) items = items.filter((p) => p.priority === f.priority);
    if (f.status) items = items.filter((p) => p.status === f.status);
    if (f.responsibleId) items = items.filter((p) => p.responsibleId === f.responsibleId);
    if (f.source) items = items.filter((p) => p.source.toLowerCase().includes(f.source!.toLowerCase()));
    if (f.urgentOnly) items = items.filter((p) => p.priority === "red");
    if (f.sensitiveOnly) items = items.filter((p) => p.sensitiveTopic);
    if (f.channel) items = items.filter((p) => (anMap.get(p.id)?.recommendedChannels ?? []).includes(f.channel!) || p.suggestedChannel === f.channel);
    if (f.periodHours) {
      const cutoff = Date.now() - f.periodHours * 3600_000;
      items = items.filter((p) => p.collectedAt.getTime() >= cutoff);
    }
    if (f.entity) {
      const q = f.entity.toLowerCase();
      items = items.filter((p) => (anMap.get(p.id)?.entities ?? []).some((e) => e.name.toLowerCase().includes(q)));
    }
    if (f.narrative) {
      const q = f.narrative.toLowerCase();
      items = items.filter((p) => (anMap.get(p.id)?.narrative ?? "").toLowerCase().includes(q));
    }
    if (f.search) {
      const q = f.search.toLowerCase();
      items = items.filter((p) =>
        p.title.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        (anMap.get(p.id)?.summary ?? "").toLowerCase().includes(q),
      );
    }

    items.sort((x, y) => y.score - x.score);

    return items.map((p) => {
      const lock = lockMap.get(p.id);
      const owner = p.responsibleId ? userMap.get(p.responsibleId) : undefined;
      const ed = edMap.get(p.editoriaId);
      return {
        id: p.id, title: p.title,
        editoria: { id: p.editoriaId, name: ed?.name ?? p.editoriaId, color: ed?.color ?? "#0b4f6c" },
        source: p.source, sourceType: p.sourceType, collectedAt: p.collectedAt,
        priority: p.priority, score: p.score, status: p.status, trend: p.trend,
        suggestedChannel: p.suggestedChannel, tags: p.tags,
        sensitiveTopic: p.sensitiveTopic, confidential: p.confidential,
        responsible: owner ? { id: owner.id, name: owner.name, color: owner.avatarColor } : null,
        lockedBy: lock ? { ownerId: lock.ownerId, byMe: lock.ownerId === a.id } : null,
      };
    });
  }),

  get: withActor.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    const a = context.actor;
    const [p] = await db.select().from(schema.pautas).where(and(eq(schema.pautas.id, input.id), eq(schema.pautas.tenantId, a.tenantId)));
    if (!p) throw new ORPCError("NOT_FOUND", { message: "Pauta não encontrada." });
    if (!canSeePauta(a, { editoriaId: p.editoriaId, confidential: p.confidential, restrictedTeam: p.restrictedTeam })) {
      throw new ORPCError("FORBIDDEN", { message: "Sem acesso a esta pauta (ABAC)." });
    }
    const [an] = await db.select().from(schema.pautaAnalysis).where(eq(schema.pautaAnalysis.pautaId, p.id));
    const [ed] = await db.select().from(schema.editorias).where(eq(schema.editorias.id, p.editoriaId));
    const [lock] = await db.select().from(schema.locks).where(and(eq(schema.locks.pautaId, p.id), eq(schema.locks.active, true)));
    const owner = p.responsibleId ? (await db.select().from(schema.users).where(eq(schema.users.id, p.responsibleId)))[0] : undefined;
    const pieces = await db.select().from(schema.contentPieces).where(eq(schema.contentPieces.pautaId, p.id));

    // Estado do painel em relação ao ator
    let lockState: "livre" | "por_outro" | "por_mim" = "livre";
    if (lock) lockState = lock.ownerId === a.id ? "por_mim" : "por_outro";

    return {
      pauta: {
        id: p.id, title: p.title, editoria: { id: p.editoriaId, name: ed?.name ?? "", color: ed?.color ?? "#0b4f6c" },
        source: p.source, sourceType: p.sourceType, collectedAt: p.collectedAt, priority: p.priority,
        score: p.score, status: p.status, trend: p.trend, tags: p.tags, suggestedChannel: p.suggestedChannel,
        sensitiveTopic: p.sensitiveTopic, confidential: p.confidential, restrictedTeam: p.restrictedTeam,
      },
      analysis: an ?? null,
      lock: lock ? {
        id: lock.id, ownerId: lock.ownerId, ownerName: owner?.name ?? lock.ownerId,
        channels: lock.channels, deadline: lock.deadline, note: lock.note,
        operationalPriority: lock.operationalPriority, editorialDestination: lock.editorialDestination,
      } : null,
      lockState,
      responsible: owner ? { id: owner.id, name: owner.name, color: owner.avatarColor } : null,
      pieces: pieces.map((pc) => ({ id: pc.id, channel: pc.channel, status: pc.status, currentVersion: pc.currentVersion })),
    };
  }),
};
