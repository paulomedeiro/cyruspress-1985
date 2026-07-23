import type { Role, ApprovalStep, Channel } from "./constants";

// ---------------------------------------------------------------------------
// RBAC — capacidades por papel
// ---------------------------------------------------------------------------
export type Capability =
  | "view_workspace"
  | "lock_pauta"
  | "generate_content"
  | "edit_content"
  | "submit_approval"
  | "approve"
  | "register_publication"
  | "view_audit"
  | "view_dashboards"
  | "manage_admin"
  | "view_all_tenants"
  | "request_media"; // solicitar gráfico/imagem

const CAP: Record<Role, Capability[]> = {
  super_admin: ["view_all_tenants", "manage_admin", "view_audit", "view_dashboards", "view_workspace"],
  tenant_admin: ["manage_admin", "view_audit", "view_dashboards", "view_workspace"],
  dir_redacao: [
    "view_workspace",
    "approve",
    "view_dashboards",
    "view_audit",
    "edit_content",
    "register_publication",
  ],
  chefe_redacao: [
    "view_workspace",
    "approve",
    "view_dashboards",
    "edit_content",
    "register_publication",
    "lock_pauta",
    "generate_content",
    "submit_approval",
    "request_media",
  ],
  editor_chefe: [
    "view_workspace",
    "approve",
    "edit_content",
    "generate_content",
    "lock_pauta",
    "submit_approval",
    "view_dashboards",
    "request_media",
  ],
  editor_canal: [
    "view_workspace",
    "approve",
    "edit_content",
    "generate_content",
    "lock_pauta",
    "submit_approval",
    "register_publication",
    "request_media",
  ],
  jornalista: [
    "view_workspace",
    "lock_pauta",
    "generate_content",
    "edit_content",
    "submit_approval",
    "register_publication",
    "request_media",
  ],
  social_media: [
    "view_workspace",
    "lock_pauta",
    "generate_content",
    "edit_content",
    "submit_approval",
    "register_publication",
    "request_media",
  ],
  designer: ["view_workspace", "request_media", "edit_content"],
  analista: ["view_dashboards", "view_workspace"],
  auditoria: ["view_audit", "view_workspace"],
};

export function can(role: Role, cap: Capability): boolean {
  return CAP[role]?.includes(cap) ?? false;
}

export function capabilitiesFor(role: Role): Capability[] {
  return CAP[role] ?? [];
}

// ---------------------------------------------------------------------------
// ABAC — visibilidade de editorias e pautas
// ---------------------------------------------------------------------------

// Papéis que enxergam todas as editorias do tenant
const SEES_ALL_EDITORIAS: Role[] = [
  "super_admin",
  "tenant_admin",
  "dir_redacao",
  "chefe_redacao",
  "auditoria",
  "analista",
];

export interface Actor {
  id: string;
  tenantId: string;
  name: string;
  role: Role;
  title: string;
  team: string | null;
  editoriaIds: string[];
  channels: string[];
  blockedForLock: boolean;
}

export function seesAllEditorias(role: Role): boolean {
  return SEES_ALL_EDITORIAS.includes(role);
}

/** Editoria permitida para o ator (ABAC por editoria). */
export function canSeeEditoria(actor: Actor, editoriaId: string): boolean {
  if (seesAllEditorias(actor.role)) return true;
  if (actor.editoriaIds.length === 0) return true;
  return actor.editoriaIds.includes(editoriaId);
}

/** Visibilidade de uma pauta considerando editoria, confidencialidade e equipe. */
export function canSeePauta(
  actor: Actor,
  pauta: { editoriaId: string; confidential: boolean; restrictedTeam: string | null },
): boolean {
  if (!canSeeEditoria(actor, pauta.editoriaId)) return false;
  // Pauta investigativa restrita a um grupo específico
  if (pauta.restrictedTeam) {
    const leadership: Role[] = ["dir_redacao", "chefe_redacao", "tenant_admin", "auditoria"];
    if (leadership.includes(actor.role)) return true;
    return actor.team === pauta.restrictedTeam;
  }
  if (pauta.confidential) {
    const trusted: Role[] = [
      "dir_redacao",
      "chefe_redacao",
      "editor_chefe",
      "tenant_admin",
      "auditoria",
    ];
    return trusted.includes(actor.role);
  }
  return true;
}

/** Um editor só aprova a etapa correspondente ao seu papel. */
const STEP_ROLES: Record<ApprovalStep, Role[]> = {
  editor_editoria: ["editor_chefe", "chefe_redacao", "dir_redacao"],
  editor_canal: ["editor_canal", "chefe_redacao", "dir_redacao"],
  chefe_redacao: ["chefe_redacao", "dir_redacao"],
  diretor: ["dir_redacao"],
  publicacao: ["chefe_redacao", "editor_canal", "dir_redacao", "jornalista", "social_media"],
};

export function canApproveStep(
  actor: Actor,
  step: ApprovalStep,
  ctx?: { editoriaId?: string; channel?: Channel },
): boolean {
  const roles = STEP_ROLES[step] ?? [];
  if (!roles.includes(actor.role)) return false;
  // Editor-chefe só aprova sua própria editoria
  if (step === "editor_editoria" && actor.role === "editor_chefe" && ctx?.editoriaId) {
    return canSeeEditoria(actor, ctx.editoriaId);
  }
  // Editor de canal só aprova seus canais
  if (step === "editor_canal" && actor.role === "editor_canal" && ctx?.channel) {
    return actor.channels.length === 0 || actor.channels.includes(ctx.channel);
  }
  return true;
}
