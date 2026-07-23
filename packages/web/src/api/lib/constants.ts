// Cyrus Press — constantes de domínio compartilhadas

export const CHANNELS = [
  "impresso",
  "revista",
  "portal",
  "instagram",
  "facebook",
  "youtube",
  "x",
] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  impresso: "Jornal Impresso",
  revista: "Revista",
  portal: "Portal",
  instagram: "Instagram",
  facebook: "Facebook",
  youtube: "YouTube",
  x: "X / Twitter",
};

// Campos mínimos por mídia (chave -> rótulo). Determina o que a IA gera e o editor mostra.
export const CHANNEL_FIELDS: Record<Channel, { key: string; label: string; type: "text" | "textarea" | "tags" }[]> = {
  impresso: [
    { key: "titulo", label: "Título", type: "text" },
    { key: "linhaFina", label: "Linha fina", type: "text" },
    { key: "corpo", label: "Corpo do texto", type: "textarea" },
    { key: "chamadas", label: "Chamadas de capa", type: "textarea" },
    { key: "sugestaoFormato", label: "Sugestão de formato/diagramação", type: "text" },
  ],
  revista: [
    { key: "titulo", label: "Título", type: "text" },
    { key: "linhaFina", label: "Linha fina", type: "text" },
    { key: "corpo", label: "Reportagem (long-form)", type: "textarea" },
    { key: "chamadas", label: "Chamadas / olho", type: "textarea" },
    { key: "sugestaoFormato", label: "Sugestão de formato editorial", type: "text" },
  ],
  portal: [
    { key: "titulo", label: "Título", type: "text" },
    { key: "subtitulo", label: "Subtítulo", type: "text" },
    { key: "corpo", label: "Corpo do texto", type: "textarea" },
    { key: "cta", label: "CTA", type: "text" },
    { key: "metaDescription", label: "Meta description (SEO)", type: "text" },
    { key: "tags", label: "Tags", type: "tags" },
  ],
  instagram: [
    { key: "legenda", label: "Legenda", type: "textarea" },
    { key: "roteiro", label: "Roteiro (carrossel/reels)", type: "textarea" },
    { key: "cta", label: "CTA", type: "text" },
    { key: "hashtags", label: "Hashtags", type: "tags" },
    { key: "sugestaoFormato", label: "Formato sugerido", type: "text" },
  ],
  facebook: [
    { key: "texto", label: "Texto do post", type: "textarea" },
    { key: "cta", label: "CTA", type: "text" },
    { key: "descricao", label: "Descrição do link", type: "text" },
    { key: "hashtags", label: "Hashtags", type: "tags" },
  ],
  youtube: [
    { key: "titulo", label: "Título do vídeo", type: "text" },
    { key: "descricao", label: "Descrição", type: "textarea" },
    { key: "roteiro", label: "Roteiro", type: "textarea" },
    { key: "cta", label: "CTA", type: "text" },
    { key: "tags", label: "Tags", type: "tags" },
  ],
  x: [
    { key: "texto", label: "Thread / post", type: "textarea" },
    { key: "cta", label: "CTA", type: "text" },
    { key: "hashtags", label: "Hashtags", type: "tags" },
  ],
};

export const PRIORITIES = ["red", "amber", "green"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<Priority, string> = {
  red: "Urgente",
  amber: "Importante",
  green: "Opcional",
};

export const PAUTA_STATUSES = [
  "nova",
  "bloqueada",
  "em_edicao",
  "em_aprovacao",
  "aprovada",
  "publicada",
  "arquivada",
] as const;
export type PautaStatus = (typeof PAUTA_STATUSES)[number];
export const PAUTA_STATUS_LABELS: Record<PautaStatus, string> = {
  nova: "Nova",
  bloqueada: "Bloqueada",
  em_edicao: "Em edição",
  em_aprovacao: "Em aprovação",
  aprovada: "Aprovada",
  publicada: "Publicada",
  arquivada: "Arquivada",
};

// Cadeia de aprovação hierárquica (ordem)
export const APPROVAL_STEPS = [
  "editor_editoria",
  "editor_canal",
  "chefe_redacao",
  "diretor",
  "publicacao",
] as const;
export type ApprovalStep = (typeof APPROVAL_STEPS)[number];
export const APPROVAL_STEP_LABELS: Record<ApprovalStep, string> = {
  editor_editoria: "Editor da editoria",
  editor_canal: "Editor de canal",
  chefe_redacao: "Chefe de redação",
  diretor: "Diretor de redação",
  publicacao: "Caixa de publicação",
};

export const ROLES = [
  "super_admin",
  "tenant_admin",
  "dir_redacao",
  "chefe_redacao",
  "editor_chefe",
  "editor_canal",
  "jornalista",
  "social_media",
  "designer",
  "analista",
  "auditoria",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin da plataforma",
  tenant_admin: "Admin do tenant",
  dir_redacao: "Diretor de redação",
  chefe_redacao: "Chefe de redação",
  editor_chefe: "Editor-chefe de editoria",
  editor_canal: "Editor de canal",
  jornalista: "Jornalista / Repórter",
  social_media: "Social media",
  designer: "Designer / Editor de arte",
  analista: "Analista de performance",
  auditoria: "Auditoria / Compliance",
};
