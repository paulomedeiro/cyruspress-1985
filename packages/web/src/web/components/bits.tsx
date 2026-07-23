import { cn } from "../lib/utils";
import { PRIORITY_META, STATUS_META, CHANNEL_META, initials, fmtNum } from "../lib/domain";
import { TrendingUp, TrendingDown, Minus, Loader2 } from "lucide-react";

export function PriorityDot({ priority, showLabel }: { priority: string; showLabel?: boolean }) {
  const m = PRIORITY_META[priority] ?? PRIORITY_META.green;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("inline-block size-2 rounded-full", m.dot)} />
      {showLabel && <span className={cn("text-xs font-medium", m.color)}>{m.label}</span>}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const m = STATUS_META[status] ?? { label: status, className: "bg-secondary text-secondary-foreground" };
  return <span className={cn("inline-block rounded-md px-2 py-0.5 text-[11px] font-medium", m.className)}>{m.label}</span>;
}

export function ChannelTag({ channel }: { channel: string }) {
  const m = CHANNEL_META[channel] ?? { label: channel, short: channel };
  return <span className="inline-block rounded border border-border bg-secondary/60 px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground" title={m.label}>{m.short}</span>;
}

export function Avatar({ name, color, size = 8 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="flex items-center justify-center rounded-full font-bold text-white"
      style={{ background: color, width: `${size * 4}px`, height: `${size * 4}px`, fontSize: `${size * 1.5}px` }}
    >
      {initials(name)}
    </span>
  );
}

export function Trend({ trend }: { trend: string }) {
  if (trend === "up") return <TrendingUp className="size-3.5 text-priority-green" />;
  if (trend === "down") return <TrendingDown className="size-3.5 text-priority-red" />;
  return <Minus className="size-3.5 text-muted-foreground" />;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-4 animate-spin", className)} />;
}

export function Loading({ label = "Carregando…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
      <Spinner /> {label}
    </div>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 px-6 py-16 text-center">
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-sm text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ScoreBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-brand" style={{ width: `${score}%` }} />
      </div>
      <span className="font-mono-nums text-[11px] text-muted-foreground">{score}</span>
    </div>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string | number; tone?: "brand" | "red" | "green" | "amber" }) {
  const toneCls =
    tone === "red" ? "text-priority-red" : tone === "green" ? "text-priority-green" : tone === "amber" ? "text-priority-amber" : "text-brand";
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("mt-1 font-display text-2xl font-semibold font-mono-nums", toneCls)}>
        {typeof value === "number" ? fmtNum(value) : value}
      </p>
    </div>
  );
}
