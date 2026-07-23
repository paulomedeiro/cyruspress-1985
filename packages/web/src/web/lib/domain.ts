// Espelhos client-side de rótulos e cores do domínio Cyrus Press.

export const PRIORITY_META: Record<string, { label: string; color: string; dot: string }> = {
  red: { label: "Urgente", color: "text-priority-red", dot: "bg-priority-red" },
  amber: { label: "Importante", color: "text-priority-amber", dot: "bg-priority-amber" },
  green: { label: "Opcional", color: "text-priority-green", dot: "bg-priority-green" },
};

export const STATUS_META: Record<string, { label: string; className: string }> = {
  nova: { label: "Nova", className: "bg-secondary text-secondary-foreground" },
  bloqueada: { label: "Bloqueada", className: "bg-brand/15 text-brand" },
  em_edicao: { label: "Em edição", className: "bg-priority-amber/15 text-priority-amber" },
  em_aprovacao: { label: "Em aprovação", className: "bg-accent/15 text-accent" },
  aprovada: { label: "Aprovada", className: "bg-priority-green/15 text-priority-green" },
  publicada: { label: "Publicada", className: "bg-priority-green/20 text-priority-green" },
  arquivada: { label: "Arquivada", className: "bg-muted text-muted-foreground" },
  rascunho: { label: "Rascunho", className: "bg-secondary text-secondary-foreground" },
  aprovado: { label: "Aprovado", className: "bg-priority-green/15 text-priority-green" },
  publicado: { label: "Publicado", className: "bg-priority-green/20 text-priority-green" },
  reprovado: { label: "Reprovado", className: "bg-priority-red/15 text-priority-red" },
  devolvido: { label: "Devolvido", className: "bg-priority-amber/15 text-priority-amber" },
};

export const CHANNEL_META: Record<string, { label: string; short: string }> = {
  impresso: { label: "Jornal Impresso", short: "Impresso" },
  revista: { label: "Revista", short: "Revista" },
  portal: { label: "Portal", short: "Portal" },
  instagram: { label: "Instagram", short: "IG" },
  facebook: { label: "Facebook", short: "FB" },
  youtube: { label: "YouTube", short: "YT" },
  x: { label: "X / Twitter", short: "X" },
};

export function fromNow(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  const abs = Math.abs(diff);
  const m = Math.round(abs / 60000);
  const h = Math.round(abs / 3600000);
  const day = Math.round(abs / 86400000);
  const suffix = diff >= 0 ? "atrás" : "";
  const prefix = diff < 0 ? "em " : "";
  if (m < 60) return `${prefix}${m} min ${suffix}`.trim();
  if (h < 24) return `${prefix}${h}h ${suffix}`.trim();
  return `${prefix}${day}d ${suffix}`.trim();
}

export function fmtDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function initials(name: string): string {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}
