import { useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import { useApp } from "../components/provider";

export function usePersonas() {
  return useQuery(orpc.session.personas.queryOptions({ staleTime: 60_000 }));
}

export function useMe() {
  const { personaId } = useApp();
  return useQuery(orpc.session.me.queryOptions({ enabled: !!personaId, staleTime: 30_000 }));
}

export function useMeta() {
  return useQuery(orpc.session.meta.queryOptions({ staleTime: Infinity }));
}
