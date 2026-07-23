import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { withActor } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { can } from "../lib/rbac";

export const audit = {
  // Trilha de auditoria — sempre escopada ao tenant do ator
  list: withActor
    .input(
      z
        .object({
          action: z.string().optional(),
          entityType: z.string().optional(),
          actorId: z.string().optional(),
          sensitiveOnly: z.boolean().optional(),
          search: z.string().optional(),
          limit: z.number().min(1).max(500).optional(),
        })
        .optional(),
    )
    .handler(async ({ context, input }) => {
      const a = context.actor;
      if (!can(a.role, "view_audit")) throw new ORPCError("FORBIDDEN", { message: "Sem permissão para ver a auditoria." });
      const f = input ?? {};
      let rows = await db
        .select()
        .from(schema.auditLogs)
        .where(eq(schema.auditLogs.tenantId, a.tenantId))
        .orderBy(desc(schema.auditLogs.createdAt));

      if (f.action) rows = rows.filter((r) => r.action === f.action);
      if (f.entityType) rows = rows.filter((r) => r.entityType === f.entityType);
      if (f.actorId) rows = rows.filter((r) => r.actorId === f.actorId);
      if (f.sensitiveOnly) rows = rows.filter((r) => r.sensitive);
      if (f.search) {
        const q = f.search.toLowerCase();
        rows = rows.filter(
          (r) =>
            r.action.toLowerCase().includes(q) ||
            (r.detail ?? "").toLowerCase().includes(q) ||
            (r.actorName ?? "").toLowerCase().includes(q) ||
            (r.entityId ?? "").toLowerCase().includes(q),
        );
      }
      return rows.slice(0, f.limit ?? 200);
    }),

  // Facetas para filtros (ações e tipos distintos)
  facets: withActor.handler(async ({ context }) => {
    const a = context.actor;
    if (!can(a.role, "view_audit")) throw new ORPCError("FORBIDDEN", { message: "Sem permissão." });
    const rows = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.tenantId, a.tenantId));
    return {
      actions: [...new Set(rows.map((r) => r.action))].sort(),
      entityTypes: [...new Set(rows.map((r) => r.entityType))].sort(),
      total: rows.length,
      sensitive: rows.filter((r) => r.sensitive).length,
    };
  }),
};
