import { useQuery, type QueryClient } from "@tanstack/react-query";
import { fetchBoundaryRelations } from "../api/boundary";
import { useAuthStore } from "../stores/auth-store";

export function useBoundary(codes: string[]) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stableCodes = codes.filter(Boolean).sort().join(",");

  return useQuery({
    queryKey: ["boundary", stableCodes],
    enabled: Boolean(accessToken) && codes.length > 0,
    queryFn: () => fetchBoundaryRelations(codes, accessToken!, user),
  });
}

/**
 * The full tenant boundary tree (every state/district/block), for cascading
 * selects that let the user pick any state rather than starting from one
 * already known (e.g. a facility-create form) — see `useBoundary` above for
 * the "children of a known code" case.
 */
export function useBoundaryHierarchy() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: BOUNDARY_HIERARCHY_QUERY_KEY,
    enabled: Boolean(accessToken),
    queryFn: () => fetchBoundaryRelations([], accessToken!, user),
    // The whole tree rarely changes: anything that adds or changes a boundary or an
    // end user site calls refreshBoundaryHierarchy() below.
    staleTime: 30 * 60_000,
  });
}

export const BOUNDARY_HIERARCHY_QUERY_KEY = ["boundary-hierarchy"] as const;

/** boundary-service saves new boundaries through Kafka and the persister, a moment after it answers. */
export const BOUNDARY_PERSIST_DELAY_MS = 10_000;

/**
 * Refetches the full boundary tree after a boundary or end user site was added or changed: now,
 * and once more after BOUNDARY_PERSIST_DELAY_MS so a refetch that ran before the persister saved
 * the new boundary does not stay cached for the whole staleTime. Runs in the background.
 */
export function refreshBoundaryHierarchy(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: BOUNDARY_HIERARCHY_QUERY_KEY });
  setTimeout(() => {
    void queryClient.invalidateQueries({ queryKey: BOUNDARY_HIERARCHY_QUERY_KEY });
  }, BOUNDARY_PERSIST_DELAY_MS);
}
