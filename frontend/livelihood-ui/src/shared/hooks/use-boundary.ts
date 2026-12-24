import { useQuery, type QueryClient } from "@tanstack/react-query";
import { fetchBoundaryRelations } from "../api/boundary";
import { useAuthStore } from "../stores/auth-store";
import { useJurisdictionStore } from "../stores/jurisdiction-store";
import { aggregateBoundaryCodes } from "../utils/boundary-util";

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
export function useBoundaryHierarchy({ enabled = true }: { enabled?: boolean } = {}) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: BOUNDARY_HIERARCHY_QUERY_KEY,
    enabled: enabled && Boolean(accessToken),
    queryFn: () => fetchBoundaryRelations([], accessToken!, user),
    // The whole tree rarely changes: anything that adds or changes a boundary or an
    // end user site calls refreshBoundaryHierarchy() below.
    staleTime: 30 * 60_000,
  });
}

export const BOUNDARY_HIERARCHY_QUERY_KEY = ["boundary-hierarchy"] as const;

/**
 * The boundaries under the signed-in employee's jurisdiction.
 *
 * A Country jurisdiction covers the whole tree, so it uses the shared full-tree query: asking
 * boundary-service for the country code with parents repeats every subtree under every parent
 * (on prod 56 MB instead of 2 MB, same lists). This assumes one country in the hierarchy (prod's
 * only root is INDIA). State/district/block jurisdictions keep the code search with parents, which
 * is small and is what supplies the State/District above a lower-level jurisdiction.
 */
export function useJurisdictionBoundary() {
  const boundaries = useJurisdictionStore((state) => state.boundaries);
  const isNational = Boolean(boundaries?.country?.length);

  const wholeTree = useBoundaryHierarchy({ enabled: isNational });
  const scoped = useBoundary(isNational ? [] : aggregateBoundaryCodes(boundaries));

  return isNational ? wholeTree : scoped;
}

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
