import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchFileUrls, useAuthStore } from "@/shared";
import { searchUnregisteredRequests } from "../services/unregistered-request";
import { EMPTY_UNREGISTERED_REQUEST_FILTERS } from "../types/unregistered-request";
import { useRecordingUrl, useUnregisteredRequests } from "./use-unregistered-requests";

vi.mock("../services/unregistered-request", () => ({ searchUnregisteredRequests: vi.fn() }));
vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, fetchFileUrls: vi.fn(), tenantId: () => "livelihood" };
});

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1", roles: [{ code: "END_USER_ADMIN" }] } });
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, user: null });
});

describe("useUnregisteredRequests", () => {
  it("searches with the filled filters and maps the rows", async () => {
    vi.mocked(searchUnregisteredRequests).mockResolvedValue({
      UnregisteredRequests: [{ id: "r1", callId: "c1", phoneNumber: "7338689003", transcriptOriginal: "Hello" }],
      totalCount: 7,
    });

    const { result } = renderHook(
      () => useUnregisteredRequests({ ...EMPTY_UNREGISTERED_REQUEST_FILTERS, state: "Kerala" }, 10, 20),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchUnregisteredRequests).toHaveBeenCalledWith(
      { tenantId: "livelihood", state: "Kerala" },
      { limit: 10, offset: 20 },
      "token-1",
      expect.objectContaining({ uuid: "u1" }),
    );
    expect(result.current.data?.total).toBe(7);
    expect(result.current.data?.callers[0]).toMatchObject({ id: "r1", query: "Hello" });
  });
});

describe("useRecordingUrl", () => {
  it("returns the signed link for the recording", async () => {
    vi.mocked(fetchFileUrls).mockResolvedValue({ fileStoreIds: [{ id: "fs-1", url: "https://files/rec.wav" }] });

    const { result } = renderHook(() => useRecordingUrl("fs-1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchFileUrls).toHaveBeenCalledWith(["fs-1"], "livelihood", "token-1", expect.anything());
    expect(result.current.data).toBe("https://files/rec.wav");
  });

  it("does not fetch when there is no recording", () => {
    vi.mocked(fetchFileUrls).mockClear();

    const { result } = renderHook(() => useRecordingUrl(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
    expect(fetchFileUrls).not.toHaveBeenCalled();
  });
});
