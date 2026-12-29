import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { SAMPLE_ASSESSMENT_FORMS } from "../constants/assessment-forms/sample-forms";
import { getAssessmentForm } from "../services/assessment-form";
import { useAssessmentForm } from "./use-assessment-form";
import { pmKeys } from "./query-keys";

vi.mock("../services/assessment-form", () => ({ getAssessmentForm: vi.fn() }));

const draft = SAMPLE_ASSESSMENT_FORMS[1];

function setup(cached?: typeof draft) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (cached) queryClient.setQueryData(pmKeys.assessmentForm(draft.formCode, draft.version), cached);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  return renderHook(() => useAssessmentForm(draft.formCode, draft.version), { wrapper });
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1" } });
});

afterEach(() => {
  vi.mocked(getAssessmentForm).mockReset();
});

describe("useAssessmentForm with a lagging MDMS search", () => {
  it("keeps the newer copy a save cached instead of an older one from the search", async () => {
    const saved = { ...draft, name: "Just saved", lastModifiedTime: draft.lastModifiedTime + 1000 };
    vi.mocked(getAssessmentForm).mockResolvedValue({ AssessmentForms: [draft] });
    const { result } = setup(saved);
    await waitFor(() => expect(getAssessmentForm).toHaveBeenCalled());
    await waitFor(() => expect(result.current.isFetching).toBe(false));
    expect(result.current.data?.name).toBe("Just saved");
  });

  it("keeps a just-created form the search cannot find yet", async () => {
    vi.mocked(getAssessmentForm).mockRejectedValue(new Error("ASSESSMENT_FORM_NOT_FOUND"));
    const { result } = setup(draft);
    await waitFor(() => expect(getAssessmentForm).toHaveBeenCalled());
    await waitFor(() => expect(result.current.isFetching).toBe(false));
    expect(result.current.data).toEqual(draft);
  });

  it("is null when the form does not exist", async () => {
    vi.mocked(getAssessmentForm).mockRejectedValue(new Error("ASSESSMENT_FORM_NOT_FOUND"));
    const { result } = setup();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });
});
