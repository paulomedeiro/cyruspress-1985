import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

/**
 * Cyrus Press — plataforma editorial multi-tenant com IA.
 * Todas as tabelas com dados relevantes carregam tenantId para sigilo entre tenants.
 */

// ---------------------------------------------------------------------------
// Tenants
// ---------------------------------------------------------------------------
export const tenants = sqliteTable("tenants", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  brand: text("brand"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------------------
// Editorias
// ---------------------------------------------------------------------------
export const editorias = sqliteTable("editorias", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  color: text("color").notNull().default("#0b4f6c"),
  order: integer("order").notNull().default(0),
});

// ---------------------------------------------------------------------------
// Users / Personas
// role: super_admin | tenant_admin | dir_redacao | chefe_redacao | editor_chefe
//     | editor_canal | jornalista | social_media | designer | analista | auditoria
// ---------------------------------------------------------------------------
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  title: text("title").notNull(),
  email: text("email").notNull(),
  team: text("team"),
  avatarColor: text("avatar_color").notNull().default("#0b4f6c"),
  // ABAC: editorias que o usuário pode ver (json array de ids); vazio = todas
  editoriaIds: text("editoria_ids", { mode: "json" }).$type<string[]>().notNull().default([]),
  // canais que o usuário atua (para editor de canal / social)
  channels: text("channels", { mode: "json" }).$type<string[]>().notNull().default([]),
  blockedForLock: integer("blocked_for_lock", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------------------
// Pautas (conteúdos coletados)
// priority: red | amber | green   status: nova | bloqueada | em_edicao
//   | em_aprovacao | aprovada | publicada | arquivada
// trend: up | down | stable
// ---------------------------------------------------------------------------
export const pautas = sqliteTable("pautas", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  title: text("title").notNull(),
  editoriaId: text("editoria_id").notNull(),
  source: text("source").notNull(),
  sourceType: text("source_type").notNull().default("externa"), // externa | interna
  collectedAt: integer("collected_at", { mode: "timestamp" }).notNull(),
  priority: text("priority").notNull().default("green"),
  score: integer("score").notNull().default(50),
  status: text("status").notNull().default("nova"),
  responsibleId: text("responsible_id"),
  suggestedChannel: text("suggested_channel"),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default([]),
  trend: text("trend").notNull().default("stable"),
  confidential: integer("confidential", { mode: "boolean" }).notNull().default(false),
  restrictedTeam: text("restricted_team"), // ABAC: apenas esse grupo acessa (investigativa)
  sensitiveTopic: integer("sensitive_topic", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------------------
// Análise da IA por pauta
// ---------------------------------------------------------------------------
export const pautaAnalysis = sqliteTable("pauta_analysis", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  pautaId: text("pauta_id").notNull().unique(),
  summary: text("summary").notNull(),
  analysis: text("analysis").notNull(),
  entities: text("entities", { mode: "json" })
    .$type<{ name: string; type: string }[]>()
    .notNull()
    .default([]),
  suggestedEditoria: text("suggested_editoria"),
  narrative: text("narrative"),
  relatedSources: text("related_sources", { mode: "json" }).$type<string[]>().notNull().default([]),
  collectionHistory: text("collection_history", { mode: "json" })
    .$type<{ at: string; source: string }[]>()
    .notNull()
    .default([]),
  trendSignals: text("trend_signals", { mode: "json" }).$type<string[]>().notNull().default([]),
  editorialRisk: text("editorial_risk"), // baixo | medio | alto + texto
  approachSuggestions: text("approach_suggestions", { mode: "json" })
    .$type<string[]>()
    .notNull()
    .default([]),
  recommendedChannels: text("recommended_channels", { mode: "json" })
    .$type<string[]>()
    .notNull()
    .default([]),
  aiModel: text("ai_model").notNull().default("mock"),
  generatedAt: integer("generated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------------------
// Bloqueio de pauta (lock)
// ---------------------------------------------------------------------------
export const locks = sqliteTable("locks", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  pautaId: text("pauta_id").notNull(),
  ownerId: text("owner_id").notNull(),
  channels: text("channels", { mode: "json" }).$type<string[]>().notNull().default([]),
  deadline: integer("deadline", { mode: "timestamp" }),
  note: text("note"),
  operationalPriority: text("operational_priority").notNull().default("normal"), // baixa | normal | alta | urgente
  editorialDestination: text("editorial_destination"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  releasedAt: integer("released_at", { mode: "timestamp" }),
});

// ---------------------------------------------------------------------------
// Peças de conteúdo (uma por canal por pauta)
// status: rascunho | em_edicao | em_aprovacao | aprovado | publicado | reprovado | devolvido
// ---------------------------------------------------------------------------
export const contentPieces = sqliteTable("content_pieces", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  pautaId: text("pauta_id").notNull(),
  channel: text("channel").notNull(),
  status: text("status").notNull().default("rascunho"),
  fields: text("fields", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
  currentVersion: integer("current_version").notNull().default(1),
  priority: text("priority").notNull().default("green"),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default([]),
  createdById: text("created_by_id").notNull(),
  approvalStep: text("approval_step"), // etapa atual quando em_aprovacao
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------------------
// Versões de conteúdo
// origin: ia | usuario   reason: motivo da mudança
// ---------------------------------------------------------------------------
export const contentVersions = sqliteTable("content_versions", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  contentPieceId: text("content_piece_id").notNull(),
  versionNumber: integer("version_number").notNull(),
  fields: text("fields", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
  authorId: text("author_id").notNull(),
  authorName: text("author_name").notNull(),
  origin: text("origin").notNull().default("usuario"),
  reason: text("reason"),
  diff: text("diff", { mode: "json" })
    .$type<{ field: string; before: string; after: string }[]>()
    .notNull()
    .default([]),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------------------
// Aprovações (workflow em camadas)
// step: jornalista | editor_editoria | editor_canal | chefe_redacao | diretor | publicacao
// status: pendente | aprovado | reprovado | devolvido | ajustes
// ---------------------------------------------------------------------------
export const approvals = sqliteTable("approvals", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  contentPieceId: text("content_piece_id").notNull(),
  step: text("step").notNull(),
  stepOrder: integer("step_order").notNull(),
  status: text("status").notNull().default("pendente"),
  reviewerId: text("reviewer_id"),
  reviewerName: text("reviewer_name"),
  comment: text("comment"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  resolvedAt: integer("resolved_at", { mode: "timestamp" }),
});

// ---------------------------------------------------------------------------
// Comentários
// ---------------------------------------------------------------------------
export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  contentPieceId: text("content_piece_id").notNull(),
  authorId: text("author_id").notNull(),
  authorName: text("author_name").notNull(),
  text: text("text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------------------
// Publicações (link final + performance)
// ---------------------------------------------------------------------------
export const publications = sqliteTable("publications", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  contentPieceId: text("content_piece_id").notNull(),
  channel: text("channel").notNull(),
  finalUrl: text("final_url"),
  publishedAt: integer("published_at", { mode: "timestamp" }),
  dueAt: integer("due_at", { mode: "timestamp" }), // prazo de 24h para link final
  registeredById: text("registered_by_id"),
  // performance pós-publicação
  views: integer("views").notNull().default(0),
  shares: integer("shares").notNull().default(0),
  comments: integer("comments").notNull().default(0),
  engagement: real("engagement").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ---------------------------------------------------------------------------
// Auditoria
// ---------------------------------------------------------------------------
export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  action: text("action").notNull(),
  actorId: text("actor_id"),
  actorName: text("actor_name"),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  detail: text("detail"),
  meta: text("meta", { mode: "json" }).$type<Record<string, unknown>>(),
  sensitive: integer("sensitive", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
