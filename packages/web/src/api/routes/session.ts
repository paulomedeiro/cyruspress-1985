import { eq } from "drizzle-orm";
import { base } from "../__core/app";
import { withActor } from "../middleware/actor";
import { db } from "../database";
import * as schema from "../database/schema";
import { capabilitiesFor, seesAllEditorias } from "../lib/rbac";
import {
  CHANNELS, CHANNEL_LABELS, CHANNEL_FIELDS, ROLE_LABELS,
  PRIORITY_LABELS, PAUTA_STATUS_LABELS, APPROVAL_STEP_LABELS,
  type Role,
} from "../lib/constants";

export const session = {
  // Lista de personas para o seletor (sem exigir persona ativa)
  personas: base.handler(async () => {
    const users = await db.select().from(schema.users);
    const [tenant] = await db.select().from(schema.tenants);
    return {
      tenant,
      personas: users.map((u) => ({
        id: u.id, name: u.name, role: u.role, roleLabel: ROLE_LABELS[u.role as Role] ?? u.role,
        title: u.title, avatarColor: u.avatarColor, team: u.team,
      })),
    };
  }),

  // Ator atual + capacidades + metadados de domínio
  me: withActor.handler(async ({ context }) => {
    const a = context.actor;
    const editorias = await db.select().from(schema.editorias).where(eq(schema.editorias.tenantId, a.tenantId));
    const visibleEditorias = seesAllEditorias(a.role)
      ? editorias
      : a.editoriaIds.length === 0
        ? editorias
        : editorias.filter((e) => a.editoriaIds.includes(e.id));
    const [tenant] = await db.select().from(schema.tenants).where(eq(schema.tenants.id, a.tenantId));
    return {
      actor: a,
      roleLabel: ROLE_LABELS[a.role] ?? a.role,
      capabilities: capabilitiesFor(a.role),
      tenant,
      editorias: visibleEditorias.sort((x, y) => x.order - y.order),
      allEditorias: editorias.sort((x, y) => x.order - y.order),
    };
  }),

  // Metadados estáticos de domínio (canais, campos, rótulos)
  meta: base.handler(async () => ({
    channels: CHANNELS.map((c) => ({ key: c, label: CHANNEL_LABELS[c], fields: CHANNEL_FIELDS[c] })),
    priorityLabels: PRIORITY_LABELS,
    statusLabels: PAUTA_STATUS_LABELS,
    approvalStepLabels: APPROVAL_STEP_LABELS,
    roleLabels: ROLE_LABELS,
  })),
};
