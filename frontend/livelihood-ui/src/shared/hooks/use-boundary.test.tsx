import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "../stores/auth-store";
import { useJurisdictionStore } from "../stores/jurisdiction-store";
import { useBoundary, useBoundaryHierarchy, useJurisdictionBoundary } from "./use-boundary";

vi.mock("../api/boundary", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/boundary")>();
  return {
    ...actual,
    fetchBoundaryRelations: vi.fn(),
  };
});

import { fetchBoundaryRelations } from "../api/boundary";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper };
}

const authedUser = { uuid: "user-1" };

beforeEach(() => {
  vi.mocked(fetchBoundaryRelations).mockReset();
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, employeeTenantId: null, user: null });
  useJurisdictionStore.setState({ boundaries: null });
});

describe("useBoundary", () => {
  it("fetches boundary relations with sorted, deduped codes when enabled", async () => {
    useAuthStore.setState({ accessToken: "token-1", user: authedUser });
    vi.mocked(fetchBoundaryRelations).mockResolvedValue({ districts: [{ code: "D1", parentCode: "" }] });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useBoundary(["B2", "B1"]), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(fetchBoundaryRelations).toHaveBeenCalledWith(["B2", "B1"], "token-1", authedUser);
    expect(result.current.data).toEqual({ districts: [{ code: "D1", parentCode: "" }] });
  });

  it("does not fetch when there is no access token", async () => {
    useAuthStore.setState({ accessToken: null, user: authedUser });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useBoundary(["B1"]), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(result.current.fetchStatus).toBe("idle");
    expect(fetchBoundaryRelations).not.toHaveBeenCalled();
  });

  it("does not fetch when codes is empty", async () => {
    useAuthStore.setState({ accessToken: "token-1", user: authedUser });
    const { wrapper } = createWrapper();

    renderHook(() => useBoundary([]), { wrapper });

    await waitFor(() => expect(fetchBoundaryRelations).not.toHaveBeenCalled());
  });
});

describe("refreshBoundaryHierarchy", () => {
  it("invalidates the boundary tree now and once more after the persister delay", async () => {
    vi.useFakeTimers();
    try {
      const { QueryClient } = await import("@tanstack/react-query");
      const { refreshBoundaryHierarchy, BOUNDARY_PERSIST_DELAY_MS, BOUNDARY_HIERARCHY_QUERY_KEY } = await import(
        "./use-boundary"
      );
      const queryClient = new QueryClient();
      const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue();

      refreshBoundaryHierarchy(queryClient);
      expect(invalidate).toHaveBeenCalledTimes(1);
      expect(invalidate).toHaveBeenLastCalledWith({ queryKey: BOUNDARY_HIERARCHY_QUERY_KEY });

      vi.advanceTimersByTime(BOUNDARY_PERSIST_DELAY_MS);
      expect(invalidate).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("useBoundaryHierarchy", () => {
  it("does not fetch when disabled", async () => {
    useAuthStore.setState({ accessToken: "token-1", user: authedUser });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useBoundaryHierarchy({ enabled: false }), { wrapper });

    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"));
    expect(fetchBoundaryRelations).not.toHaveBeenCalled();
  });
});

describe("useJurisdictionBoundary", () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: "token-1", user: authedUser });
    vi.mocked(fetchBoundaryRelations).mockResolvedValue({ states: [{ code: "ST1", parentCode: "INDIA" }] });
  });

  it("fetches the whole tree, without codes, for a Country jurisdiction", async () => {
    useJurisdictionStore.setState({ boundaries: { country: ["INDIA"] } });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useJurisdictionBoundary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchBoundaryRelations).toHaveBeenCalledTimes(1);
    expect(fetchBoundaryRelations).toHaveBeenCalledWith([], "token-1", authedUser);
    expect(result.current.data).toEqual({ states: [{ code: "ST1", parentCode: "INDIA" }] });
  });

  it("uses the whole tree when the jurisdiction mixes Country with lower levels", async () => {
    useJurisdictionStore.setState({ boundaries: { country: ["INDIA"], facility: ["FA1"] } });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useJurisdictionBoundary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchBoundaryRelations).toHaveBeenCalledTimes(1);
    expect(fetchBoundaryRelations).toHaveBeenCalledWith([], "token-1", authedUser);
  });

  it("searches the jurisdiction's own codes for a state or district jurisdiction", async () => {
    useJurisdictionStore.setState({ boundaries: { state: ["ST1"], district: ["D1"] } });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useJurisdictionBoundary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchBoundaryRelations).toHaveBeenCalledTimes(1);
    expect(fetchBoundaryRelations).toHaveBeenCalledWith(["ST1", "D1"], "token-1", authedUser);
  });

  it("fetches nothing without a jurisdiction", async () => {
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useJurisdictionBoundary(), { wrapper });

    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"));
    expect(fetchBoundaryRelations).not.toHaveBeenCalled();
    expect(result.current.data).toBeUndefined();
  });
});
