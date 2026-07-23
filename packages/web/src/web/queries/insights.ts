import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";

// ---- Audit ----
export type AuditFilters = {
  action?: string;
  entityType?: string;
  actorId?: string;
  sensitiveOnly?: boolean;
  search?: string;
  limit?: number;
};
export function useAudit(filters: AuditFilters) {
  return useQuery(orpc.audit.list.queryOptions({ input: filters }));
}
export function useAuditFacets() {
  return useQuery(orpc.audit.facets.queryOptions({ staleTime: 30_000 }));
}

// ---- Dashboards ----
export function useDashboard() {
  return useQuery(orpc.dashboards.overview.queryOptions({ staleTime: 15_000 }));
}

// ---- Admin ----
export function useAdminOverview() {
  return useQuery(orpc.admin.overview.queryOptions());
}
export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation(
    orpc.admin.updateUser.mutationOptions({
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: orpc.admin.key() });
        qc.invalidateQueries({ queryKey: orpc.session.key() });
      },
    }),
  );
}
export function useSaveEditoria() {
  const qc = useQueryClient();
  return useMutation(
    orpc.admin.saveEditoria.mutationOptions({
      onSuccess: () => qc.invalidateQueries({ queryKey: orpc.admin.key() }),
    }),
  );
}
