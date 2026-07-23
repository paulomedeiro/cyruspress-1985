import { ORPCError } from "@orpc/server";
import { eq } from "drizzle-orm";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";
import type { Actor } from "../lib/rbac";
import type { Role } from "../lib/constants";

/**
 * Autenticação mockada por persona: o cliente envia o header `x-persona-id`
 * com o id do usuário/persona ativo. Carregamos o ator e o expomos no contexto,
 * garantindo sigilo por tenant em todas as queries.
 */
export const withActor = base.use(async ({ context, next }) => {
  const personaId = context.headers.get("x-persona-id");
  if (!personaId) {
    throw new ORPCError("UNAUTHORIZED", { message: "Persona não selecionada." });
  }
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, personaId));
  if (!user) {
    throw new ORPCError("UNAUTHORIZED", { message: "Persona inválida." });
  }
  const actor: Actor = {
    id: user.id,
    tenantId: user.tenantId,
    name: user.name,
    role: user.role as Role,
    title: user.title,
    team: user.team,
    editoriaIds: user.editoriaIds,
    channels: user.channels,
    blockedForLock: user.blockedForLock,
  };
  return next({ context: { actor } });
});

/** Registra uma ação na trilha de auditoria (sempre escopada ao tenant do ator). */
export async function logAudit(params: {
  actor: Actor;
  action: string;
  entityType: string;
  entityId?: string;
  detail?: string;
  meta?: Record<string, unknown>;
  sensitive?: boolean;
}) {
  await db.insert(schema.auditLogs).values({
    id: crypto.randomUUID(),
    tenantId: params.actor.tenantId,
    action: params.action,
    actorId: params.actor.id,
    actorName: params.actor.name,
    entityType: params.entityType,
    entityId: params.entityId ?? null,
    detail: params.detail ?? null,
    meta: params.meta ?? null,
    sensitive: params.sensitive ?? false,
  });
}
