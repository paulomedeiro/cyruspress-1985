import { Link, useLocation } from "wouter";
import { useState } from "react";
import {
  LayoutGrid, Inbox, CheckSquare, BarChart3, ShieldCheck, Settings,
  Moon, Sun, ChevronDown, Feather, Lock, Send, Upload, AlertTriangle, Crown,
} from "lucide-react";
import { useApp } from "./provider";
import { usePersonas, useMe } from "../queries/session";
import { useBoxCounts } from "../queries/workflow";
import { cn } from "../lib/utils";
import { initials } from "../lib/domain";

const BOXES: { id: string; label: string; icon: typeof Inbox }[] = [
  { id: "inbox", label: "Entrada de pautas", icon: Inbox },
  { id: "editorial", label: "Minha mesa", icon: Feather },
  { id: "bloqueadas", label: "Bloqueadas", icon: Lock },
  { id: "pendentes", label: "Aguardando minha aprovação", icon: CheckSquare },
  { id: "aprovacao", label: "Em aprovação", icon: Send },
  { id: "publicacao", label: "Fila de publicação", icon: Upload },
  { id: "sem_link", label: "Sem link (24h)", icon: AlertTriangle },
  { id: "lideranca", label: "Visão de liderança", icon: Crown },
];

function PersonaSwitcher() {
  const [open, setOpen] = useState(false);
  const { setPersona, personaId } = useApp();
  const personas = usePersonas();
  const list = personas.data?.personas ?? [];
  const current = list.find((p) => p.id === personaId);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm hover:bg-secondary transition-colors"
      >
        {current && (
          <span className="flex size-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: current.avatarColor }}>
            {initials(current.name)}
          </span>
        )}
        <span className="hidden text-left sm:block">
          <span className="block font-medium leading-tight">{current?.name ?? "Selecionar persona"}</span>
          <span className="block text-[11px] leading-tight text-muted-foreground">{current?.roleLabel}</span>
        </span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Fechar menu" className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 max-h-[70vh] w-72 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 shadow-xl scrollbar-thin">
            <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Trocar persona (demo)</p>
            {list.map((p) => (
              <button
                key={p.id}
                onClick={() => { setPersona(p.id); setOpen(false); }}
                className={cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-secondary", p.id === personaId && "bg-secondary")}
              >
                <span className="flex size-8 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: p.avatarColor }}>
                  {initials(p.name)}
                </span>
                <span>
                  <span className="block font-medium leading-tight">{p.name}</span>
                  <span className="block text-[11px] leading-tight text-muted-foreground">{p.title}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function PersonaGate({ children }: { children: React.ReactNode }) {
  const { personaId, setPersona } = useApp();
  const personas = usePersonas();

  if (personaId) return <>{children}</>;

  const list = personas.data?.personas ?? [];
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex max-w-5xl flex-col items-center px-6 py-16">
        <div className="mb-2 flex items-center gap-2 text-brand">
          <Feather className="size-7" />
          <span className="font-display text-3xl font-semibold tracking-tight">Cyrus Press</span>
        </div>
        <p className="mb-1 text-sm text-muted-foreground">Correio Braziliense · Redação inteligente</p>
        <h1 className="mt-8 font-display text-2xl font-medium">Entrar como…</h1>
        <p className="mb-8 text-sm text-muted-foreground">Selecione uma persona para explorar os papéis, permissões e fluxos.</p>
        <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <button
              key={p.id}
              onClick={() => setPersona(p.id)}
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-brand hover:shadow-md"
            >
              <span className="flex size-11 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: p.avatarColor }}>
                {initials(p.name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{p.title}</span>
                <span className="mt-1 inline-block rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">{p.roleLabel}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useApp();
  const [location] = useLocation();
  const me = useMe();
  const counts = useBoxCounts();
  const caps = me.data?.capabilities ?? [];

  const nav = [
    { to: "/", label: "Workspace", icon: LayoutGrid, show: true },
    { to: "/dashboards", label: "Dashboards", icon: BarChart3, show: caps.includes("view_dashboards") },
    { to: "/auditoria", label: "Auditoria", icon: ShieldCheck, show: caps.includes("view_audit") },
    { to: "/admin", label: "Administração", icon: Settings, show: caps.includes("manage_admin") },
  ];

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="flex items-center gap-2 border-b border-sidebar-border px-5 py-4 text-brand">
          <Feather className="size-6" />
          <div className="leading-tight">
            <span className="block font-display text-xl font-semibold tracking-tight">Cyrus Press</span>
            <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">Redação inteligente</span>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 scrollbar-thin">
          <div className="space-y-0.5">
            {nav.filter((n) => n.show).map((n) => (
              <Link key={n.to} to={n.to} className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                location === n.to ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-foreground/80 hover:bg-secondary",
              )}>
                <n.icon className="size-4" />{n.label}
              </Link>
            ))}
          </div>
          <p className="px-3 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Caixas</p>
          <div className="space-y-0.5">
            {BOXES.map((b) => {
              const to = `/caixas/${b.id}`;
              const n = counts.data?.[b.id as keyof typeof counts.data] ?? 0;
              const active = location === to;
              return (
                <Link key={b.id} to={to} className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                  active ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "text-foreground/75 hover:bg-secondary",
                )}>
                  <b.icon className="size-4 shrink-0" />
                  <span className="flex-1 truncate">{b.label}</span>
                  {n > 0 && (
                    <span className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-semibold font-mono-nums",
                      b.id === "sem_link" ? "bg-priority-red/15 text-priority-red" : "bg-secondary text-secondary-foreground",
                    )}>{n}</span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-background/85 px-4 py-2.5 backdrop-blur md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <Feather className="size-5 text-brand" />
            <span className="font-display text-lg font-semibold">Cyrus Press</span>
          </div>
          <div className="hidden items-center gap-2 text-sm text-muted-foreground md:flex">
            <span className="inline-block size-2 rounded-full bg-brand" />
            {me.data?.tenant?.name ?? "Correio Braziliense"}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="flex size-9 items-center justify-center rounded-lg border border-border bg-card hover:bg-secondary transition-colors" title="Alternar tema">
              {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </button>
            <PersonaSwitcher />
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
