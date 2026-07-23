import { useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";

export type PautaFilters = {
  editoriaId?: string;
  priority?: "red" | "amber" | "green";
  channel?: string;
  status?: string;
  responsibleId?: string;
  entity?: string;
  narrative?: string;
  source?: string;
  periodHours?: number;
  urgentOnly?: boolean;
  sensitiveOnly?: boolean;
  search?: string;
};

export function usePautas(filters: PautaFilters, enabled = true) {
  return useQuery(orpc.pautas.list.queryOptions({ input: filters, enabled }));
}

export function usePauta(id: string | null) {
  return useQuery(orpc.pautas.get.queryOptions({ input: { id: id ?? "" }, enabled: !!id }));
}
