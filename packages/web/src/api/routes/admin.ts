import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { withActor, logAudit } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { can, capabilitiesFor } from "../lib/rbac";
import { CHANNELS, CHANNEL_LABELS, ROLES, ROLE_LABELS, type Channel, type Role } from "../lib/constants";

function ensureAdmin(role: Role) {
  if (!can(role, "manage_admin")) throw new ORPCError("FORBIDDEN", { message: "Apenas administradores do tenant." });
}

export const admin = {
  // Visão geral do tenant + matriz RBAC/ABAC
  overview: withActor.handler(async ({ context }) => {
    const a = context.actor;
    ensureAdmin(a.role);
    const [users, editorias, tenant] = await Promise.all([
      db.select().from(schema.users).where(eq(schema.users.tenantId, a.tenantId)),
      db.select().from(schema.editorias).where(eq(schema.editorias.tenantId, a.tenantId)),
      db.select().from(schema.tenants).where(eq(schema.tenants.id, a.tenantId)),
    ]);
    const edMap = new Map(editorias.map((e) => [e.id, e]));
    return {
      tenant: tenant[0] ?? null,
      channels: CHANNELS.map((c) => ({ key: c, label: CHANNEL_LABELS[c] })),
      roles: ROLES.map((r) => ({ key: r, label: ROLE_LABELS[r], capabilities: capabilitiesFor(r) })),
      editorias: editorias.sort((x, y) => x.order - y.order),
      users: users.map((u) => ({
        id: u.id, name: u.name, email: u.email, role: u.role, roleLabel: ROLE_LABELS[u.role as Role] ?? u.role,
        title: u.title, team: u.team, avatarColor: u.avatarColor, blockedForLock: u.blockedForLock,
        channels: u.channels, channelLabels: u.channels.map((c) => CHANNEL_LABELS[c as Channel] ?? c),
        editoriaIds: u.editoriaIds, editoriaNames: u.editoriaIds.map((id) => edMap.get(id)?.name ?? id),
      })),
    };
  }),

  // Atualiza papel + escopo (editorias/canais) de um usuário
  updateUser: withActor
    .input(
      z.object({
        id: z.string(),
        role: z.enum(ROLES).optional(),
        title: z.string().optional(),
        editoriaIds: z.array(z.string()).optional(),
        channels: z.array(z.enum(CHANNELS)).optional(),
        blockedForLock: z.boolean().optional(),
      }),
    )
    .handler(async ({ context, input }) => {
      const a = context.actor;
      ensureAdmin(a.role);
      const [user] = await db.select().from(schema.users).where(and(eq(schema.users.id, input.id), eq(schema.users.tenantId, a.tenantId)));
      if (!user) throw new ORPCError("NOT_FOUND", { message: "Usuário não encontrado." });
      const patch: Partial<typeof schema.users.$inferInsert> = {};
      if (input.role) patch.role = input.role;
      if (input.title !== undefined) patch.title = input.title;
      if (input.editoriaIds) patch.editoriaIds = input.editoriaIds;
      if (input.channels) patch.channels = input.channels;
      if (input.blockedForLock !== undefined) patch.blockedForLock = input.blockedForLock;
      await db.update(schema.users).set(patch).where(eq(schema.users.id, input.id));
      await logAudit({
        actor: a, action: "permissao.alterada", entityType: "user", entityId: input.id,
        detail: `Atualização de acesso de ${user.name}`, meta: patch as Record<string, unknown>, sensitive: true,
      });
      return { ok: true };
    }),

  // Cria/renomeia editoria
  saveEditoria: withActor
    .input(z.object({ id: z.string().optional(), name: z.string().min(2), color: z.string().optional() }))
    .handler(async ({ context, input }) => {
      const a = context.actor;
      ensureAdmin(a.role);
      if (input.id) {
        await db.update(schema.editorias).set({ name: input.name, color: input.color ?? "#0b4f6c" }).where(and(eq(schema.editorias.id, input.id), eq(schema.editorias.tenantId, a.tenantId)));
        await logAudit({ actor: a, action: "editoria.atualizada", entityType: "editoria", entityId: input.id, detail: input.name });
        return { id: input.id };
      }
      const id = `ed-${crypto.randomUUID().slice(0, 8)}`;
      const count = (await db.select().from(schema.editorias).where(eq(schema.editorias.tenantId, a.tenantId))).length;
      await db.insert(schema.editorias).values({ id, tenantId: a.tenantId, name: input.name, slug: id, color: input.color ?? "#0b4f6c", order: count });
      await logAudit({ actor: a, action: "editoria.criada", entityType: "editoria", entityId: id, detail: input.name });
      return { id };
    }),
};
