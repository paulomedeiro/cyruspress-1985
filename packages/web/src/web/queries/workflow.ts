import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";

function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: orpc.pautas.key() });
    qc.invalidateQueries({ queryKey: orpc.content.key() });
    qc.invalidateQueries({ queryKey: orpc.boxes.key() });
    qc.invalidateQueries({ queryKey: orpc.approvals.key() });
    qc.invalidateQueries({ queryKey: orpc.publications.key() });
    qc.invalidateQueries({ queryKey: orpc.dashboards.key() });
  };
}

// ---- Locks ----
export function useLockPauta() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.locks.lock.mutationOptions({ onSuccess: invalidate }));
}
export function useReleasePauta() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.locks.release.mutationOptions({ onSuccess: invalidate }));
}

// ---- Content ----
export function useContent(id: string | null) {
  return useQuery(orpc.content.get.queryOptions({ input: { id: id ?? "" }, enabled: !!id }));
}
export function useUpdateContent() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.content.update.mutationOptions({ onSuccess: invalidate }));
}
export function useRegenerateContent() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.content.regenerate.mutationOptions({ onSuccess: invalidate }));
}
export function useRestoreVersion() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.content.restore.mutationOptions({ onSuccess: invalidate }));
}
export function useAddComment() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.content.comment.mutationOptions({ onSuccess: invalidate }));
}
export function useSubmitApproval() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.content.submit.mutationOptions({ onSuccess: invalidate }));
}
export function useRequestMedia() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.content.requestMedia.mutationOptions({ onSuccess: invalidate }));
}

// ---- Approvals ----
export function usePendingApprovals() {
  return useQuery(orpc.approvals.pending.queryOptions());
}
export function useDecideApproval() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.approvals.decide.mutationOptions({ onSuccess: invalidate }));
}

// ---- Publications ----
export function usePublicationQueue() {
  return useQuery(orpc.publications.queue.queryOptions());
}
export function usePublished() {
  return useQuery(orpc.publications.published.queryOptions());
}
export function useMissingLink() {
  return useQuery(orpc.publications.missingLink.queryOptions());
}
export function useRegisterLink() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.publications.registerLink.mutationOptions({ onSuccess: invalidate }));
}

// ---- Boxes ----
export function useBoxCounts() {
  return useQuery(orpc.boxes.counts.queryOptions({ staleTime: 5_000 }));
}
export function useBoxList(box: string) {
  return useQuery(orpc.boxes.list.queryOptions({ input: { box: box as never } }));
}
