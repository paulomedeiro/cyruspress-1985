import { useState } from "react";
import { Settings, Users, Layers, ShieldCheck, Plus, Check } from "lucide-react";
import { AppShell } from "../components/shell";
import { useAdminOverview, useUpdateUser, useSaveEditoria } from "../queries/insights";
import { Avatar, Loading, Spinner } from "../components/bits";
import { cn } from "../lib/utils";

type Tab = "usuarios" | "editorias" | "rbac";

function UserEditor({ user, roles, editorias, channels }: {
  user: any; roles: { key: string; label: string }[];
  editorias: { id: string; name: string }[]; channels: { key: string; label: string }[];
}) {
  const save = useUpdateUser();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState(user.role);
  const [eds, setEds] = useState<string[]>(user.editoriaIds);
  const [chs, setChs] = useState<string[]>(user.channels);

  const toggle = (arr: string[], set: (v: string[]) => void, v: string) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <>
      <tr className="hover:bg-secondary/30">
        <td className="px-4 py-2.5">
          <span className="flex items-center gap-2">
            <Avatar name={user.name} color={user.avatarColor} size={6} />
            <span><span className="block text-sm font-medium">{user.name}</span><span className="block text-xs text-muted-foreground">{user.title}</span></span>
          </span>
        </td>
        <td className="px-4 py-2.5"><span className="rounded bg-secondary px-2 py-0.5 text-xs">{user.roleLabel}</span></td>
        <td className="px-4 py-2.5 text-xs text-muted-foreground">{user.editoriaNames.length ? user.editoriaNames.join(", ") : "Todas"}</td>
        <td className="px-4 py-2.5 text-xs text-muted-foreground">{user.channelLabels.length ? user.channelLabels.join(", ") : "—"}</td>
        <td className="px-4 py-2.5 text-right">
          <button onClick={() => setOpen((o) => !o)} className="rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-secondary">Editar</button>
        </td>
      </tr>
      {open && (
        <tr className="bg-secondary/20">
          <td colSpan={5} className="px-4 py-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Papel (RBAC)</span>
                <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm">
                  {roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                </select>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Editorias (ABAC)</span>
                <div className="flex flex-wrap gap-1.5">
                  {editorias.map((e) => (
                    <button key={e.id} onClick={() => toggle(eds, setEds, e.id)} className={cn("rounded-md border px-2 py-1 text-[11px]", eds.includes(e.id) ? "border-brand bg-brand text-white" : "border-border hover:bg-secondary")}>{e.name}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Canais (ABAC)</span>
                <div className="flex flex-wrap gap-1.5">
                  {channels.map((c) => (
                    <button key={c.key} onClick={() => toggle(chs, setChs, c.key)} className={cn("rounded-md border px-2 py-1 text-[11px]", chs.includes(c.key) ? "border-brand bg-brand text-white" : "border-border hover:bg-secondary")}>{c.label}</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button onClick={() => save.mutate({ id: user.id, role, editoriaIds: eds, channels: chs as never }, { onSuccess: () => setOpen(false) })} disabled={save.isPending}
                className="flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50">
                {save.isPending ? <Spinner className="size-4" /> : <Check className="size-4" />} Salvar acesso
              </button>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function AdminPage() {
  const data = useAdminOverview();
  const saveEd = useSaveEditoria();
  const [tab, setTab] = useState<Tab>("usuarios");
  const [newEd, setNewEd] = useState("");

  if (data.isLoading) return <AppShell><Loading /></AppShell>;
  if (data.error) return <AppShell><div className="p-6 text-sm text-priority-red">{data.error.message}</div></AppShell>;
  const d = data.data!;

  return (
    <AppShell>
      <div className="p-4 md:p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand"><Settings className="size-5" /></span>
          <div>
            <h1 className="font-display text-xl font-semibold">Administração · {d.tenant?.name}</h1>
            <p className="text-sm text-muted-foreground">Usuários, editorias, canais e matriz RBAC/ABAC.</p>
          </div>
        </div>

        <div className="mb-4 flex gap-1 border-b border-border">
          {([["usuarios", "Usuários", Users], ["editorias", "Editorias", Layers], ["rbac", "RBAC / ABAC", ShieldCheck]] as const).map(([t, label, Icon]) => (
            <button key={t} onClick={() => setTab(t)} className={cn("flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium",
              tab === t ? "border-brand text-brand" : "border-transparent text-muted-foreground hover:text-foreground")}>
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>

        {tab === "usuarios" && (
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th className="px-4 py-2.5 font-semibold">Usuário</th><th className="px-4 py-2.5 font-semibold">Papel</th><th className="px-4 py-2.5 font-semibold">Editorias</th><th className="px-4 py-2.5 font-semibold">Canais</th><th className="px-4 py-2.5" /></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {d.users.map((u) => <UserEditor key={u.id} user={u} roles={d.roles} editorias={d.editorias} channels={d.channels} />)}
              </tbody>
            </table>
          </div>
        )}

        {tab === "editorias" && (
          <div>
            <div className="mb-3 flex gap-2">
              <input value={newEd} onChange={(e) => setNewEd(e.target.value)} placeholder="Nova editoria…"
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <button onClick={() => saveEd.mutate({ name: newEd }, { onSuccess: () => setNewEd("") })} disabled={!newEd || saveEd.isPending}
                className="flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-ink disabled:opacity-50">
                {saveEd.isPending ? <Spinner className="size-4" /> : <Plus className="size-4" />} Criar
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {d.editorias.map((e) => (
                <div key={e.id} className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3">
                  <span className="size-4 rounded" style={{ background: e.color }} />
                  <span className="text-sm font-medium">{e.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "rbac" && (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th className="px-4 py-2.5 font-semibold">Papel</th><th className="px-4 py-2.5 font-semibold">Capacidades</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {d.roles.map((r) => (
                  <tr key={r.key}>
                    <td className="px-4 py-2.5 align-top"><span className="text-sm font-medium">{r.label}</span></td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {r.capabilities.map((c) => <code key={c} className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-mono-nums">{c}</code>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
