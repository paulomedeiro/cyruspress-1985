import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { withActor } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { canApproveStep, canSeePauta, can } from "../lib/rbac";
import { type ApprovalStep, type Channel } from "../lib/constants";

const BOX_IDS = [
  "inbox",
  "editorial",
  "bloqueadas",
  "pendentes",
  "aprovacao",
  "publicacao",
  "sem_link",
  "lideranca",
] as const;
type BoxId = (typeof BOX_IDS)[number];

export const boxes = {
  // Contadores por caixa (para a sidebar)
  counts: withActor.handler(async ({ context }) => {
    const a = context.actor;
    const [pautas, pieces, locks, pubs] = await Promise.all([
      db.select().from(schema.pautas).where(eq(schema.pautas.tenantId, a.tenantId)),
      db.select().from(schema.contentPieces).where(eq(schema.contentPieces.tenantId, a.tenantId)),
      db.select().from(schema.locks).where(and(eq(schema.locks.tenantId, a.tenantId), eq(schema.locks.active, true))),
      db.select().from(schema.publications).where(eq(schema.publications.tenantId, a.tenantId)),
    ]);
    const pautaMap = new Map(pautas.map((p) => [p.id, p]));
    const visible = pautas.filter((p) => canSeePauta(a, { editoriaId: p.editoriaId, confidential: p.confidential, restrictedTeam: p.restrictedTeam }));
    const visibleIds = new Set(visible.map((p) => p.id));
    const lockByMe = locks.filter((l) => l.ownerId === a.id && visibleIds.has(l.pautaId));

    const pendingForMe = pieces.filter((pc) => {
      if (pc.status !== "em_aprovacao") return false;
      const pauta = pautaMap.get(pc.pautaId);
      if (!pauta || !visibleIds.has(pauta.id)) return false;
      const step = pc.approvalStep as ApprovalStep | null;
      if (!step || step === "publicacao") return false;
      return canApproveStep(a, step, { editoriaId: pauta.editoriaId, channel: pc.channel as Channel });
    });

    const missingLink = pubs.filter((p) => !p.finalUrl && p.dueAt && p.dueAt.getTime() < Date.now());
    const queue = pubs.filter((p) => !p.finalUrl);

    const counts: Record<BoxId, number> = {
      inbox: visible.filter((p) => p.status === "nova").length,
      editorial: lockByMe.length,
      bloqueadas: locks.filter((l) => visibleIds.has(l.pautaId)).length,
      pendentes: pendingForMe.length,
      aprovacao: visible.filter((p) => p.status === "em_aprovacao").length,
      publicacao: queue.length,
      sem_link: missingLink.length,
      lideranca: can(a.role, "view_dashboards") ? visible.filter((p) => ["em_aprovacao", "aprovada"].includes(p.status)).length : 0,
    };
    return counts;
  }),

  // Itens de uma caixa específica (lista de pautas resumidas)
  list: withActor.input(z.object({ box: z.enum(BOX_IDS) })).handler(async ({ context, input }) => {
    const a = context.actor;
    const [pautas, editorias, users, locks, pieces] = await Promise.all([
      db.select().from(schema.pautas).where(eq(schema.pautas.tenantId, a.tenantId)),
      db.select().from(schema.editorias).where(eq(schema.editorias.tenantId, a.tenantId)),
      db.select().from(schema.users).where(eq(schema.users.tenantId, a.tenantId)),
      db.select().from(schema.locks).where(and(eq(schema.locks.tenantId, a.tenantId), eq(schema.locks.active, true))),
      db.select().from(schema.contentPieces).where(eq(schema.contentPieces.tenantId, a.tenantId)),
    ]);
    const edMap = new Map(editorias.map((e) => [e.id, e]));
    const userMap = new Map(users.map((u) => [u.id, u]));
    const lockMap = new Map(locks.map((l) => [l.pautaId, l]));
    const pautaMap = new Map(pautas.map((p) => [p.id, p]));

    const visible = pautas.filter((p) => canSeePauta(a, { editoriaId: p.editoriaId, confidential: p.confidential, restrictedTeam: p.restrictedTeam }));
    const visibleIds = new Set(visible.map((p) => p.id));

    let selected: typeof visible = [];
    switch (input.box) {
      case "inbox":
        selected = visible.filter((p) => p.status === "nova");
        break;
      case "editorial": {
        const mine = new Set(locks.filter((l) => l.ownerId === a.id).map((l) => l.pautaId));
        selected = visible.filter((p) => mine.has(p.id));
        break;
      }
      case "bloqueadas":
        selected = visible.filter((p) => lockMap.has(p.id));
        break;
      case "aprovacao":
        selected = visible.filter((p) => p.status === "em_aprovacao");
        break;
      case "pendentes": {
        const pautaIdsForMe = new Set(
          pieces
            .filter((pc) => {
              if (pc.status !== "em_aprovacao") return false;
              const pauta = pautaMap.get(pc.pautaId);
              if (!pauta || !visibleIds.has(pauta.id)) return false;
              const step = pc.approvalStep as ApprovalStep | null;
              if (!step || step === "publicacao") return false;
              return canApproveStep(a, step, { editoriaId: pauta.editoriaId, channel: pc.channel as Channel });
            })
            .map((pc) => pc.pautaId),
        );
        selected = visible.filter((p) => pautaIdsForMe.has(p.id));
        break;
      }
      case "publicacao":
        selected = visible.filter((p) => ["aprovada"].includes(p.status));
        break;
      case "sem_link": {
        const pubs = await db.select().from(schema.publications).where(eq(schema.publications.tenantId, a.tenantId));
        const overdue = new Set(
          pubs.filter((p) => !p.finalUrl && p.dueAt && p.dueAt.getTime() < Date.now()).map((p) => p.contentPieceId),
        );
        const pautaIds = new Set(pieces.filter((pc) => overdue.has(pc.id)).map((pc) => pc.pautaId));
        selected = visible.filter((p) => pautaIds.has(p.id));
        break;
      }
      case "lideranca":
        selected = visible.filter((p) => ["em_aprovacao", "aprovada", "publicada"].includes(p.status));
        break;
    }

    selected.sort((x, y) => y.score - x.score);
    return selected.map((p) => {
      const lock = lockMap.get(p.id);
      const owner = p.responsibleId ? userMap.get(p.responsibleId) : undefined;
      const ed = edMap.get(p.editoriaId);
      return {
        id: p.id, title: p.title,
        editoria: { id: p.editoriaId, name: ed?.name ?? p.editoriaId, color: ed?.color ?? "#0b4f6c" },
        source: p.source, collectedAt: p.collectedAt, priority: p.priority, score: p.score,
        status: p.status, trend: p.trend, tags: p.tags, sensitiveTopic: p.sensitiveTopic, confidential: p.confidential,
        responsible: owner ? { id: owner.id, name: owner.name, color: owner.avatarColor } : null,
        lockedBy: lock ? { ownerId: lock.ownerId, byMe: lock.ownerId === a.id } : null,
      };
    });
  }),
};
