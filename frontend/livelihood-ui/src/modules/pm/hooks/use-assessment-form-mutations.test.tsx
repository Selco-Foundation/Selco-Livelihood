import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { DEFAULT_ASSESSMENT_FORM } from "../constants/assessment-forms/default-form";
import { createAssessmentForm, getAssessmentForm, publishAssessmentForm, updateAssessmentForm } from "../services/assessment-form";
import { useCopyAssessmentForm, usePublishAssessmentForm } from "./use-assessment-form-mutations";
import { pmKeys } from "./query-keys";

vi.mock("../services/assessment-form", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/assessment-form")>();
  return { ...actual, createAssessmentForm: vi.fn(), getAssessmentForm: vi.fn(), updateAssessmentForm: vi.fn(), publishAssessmentForm: vi.fn() };
});

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper, invalidateQueries, queryClient };
}

beforeEach(() => {
  vi.mocked(createAssessmentForm).mockReset();
  vi.mocked(updateAssessmentForm).mockReset();
  vi.mocked(publishAssessmentForm).mockReset();
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1" } });
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, user: null });
});

describe("useCopyAssessmentForm", () => {
  it("creates a new form at draft v1, caches it and refreshes the list", async () => {
    vi.mocked(getAssessmentForm).mockResolvedValue({ AssessmentForms: [DEFAULT_ASSESSMENT_FORM] });
    vi.mocked(createAssessmentForm).mockImplementation(async (form) => ({ AssessmentForms: [form] }));
    const { wrapper, invalidateQueries, queryClient } = createWrapper();
    const { result } = renderHook(() => useCopyAssessmentForm(), { wrapper });

    result.current.mutate({ source: { formCode: "LIVELIHOOD_SITE_ASSESSMENT", version: 3 }, copySuffix: "(copy)" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const copy = result.current.data!;
    expect(copy).toMatchObject({ name: "Livelihood site assessment (copy)", version: 1, status: "DRAFT" });
    expect(copy.formCode).not.toBe("LIVELIHOOD_SITE_ASSESSMENT");
    expect(vi.mocked(createAssessmentForm).mock.calls[0][1]).toBe("token-1");
    expect(queryClient.getQueryData(pmKeys.assessmentForm(copy.formCode, 1))).toEqual(copy);
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: pmKeys.assessmentFormList() });
  });
});

describe("usePublishAssessmentForm", () => {
  it("publishes a form that passes the checks (the service saves and publishes in one update)", async () => {
    const draft = { ...structuredClone(DEFAULT_ASSESSMENT_FORM), status: "DRAFT" as const };
    vi.mocked(publishAssessmentForm).mockResolvedValue({ AssessmentForms: [{ ...draft, status: "PUBLISHED" }] });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => usePublishAssessmentForm(), { wrapper });

    result.current.mutate(draft);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(publishAssessmentForm).toHaveBeenCalledWith(draft, "token-1", { uuid: "u1" });
    expect(updateAssessmentForm).not.toHaveBeenCalled();
    expect(result.current.data?.status).toBe("PUBLISHED");
  });

  it("refuses a form that fails the checks without calling the service", async () => {
    const draft = { ...structuredClone(DEFAULT_ASSESSMENT_FORM), status: "DRAFT" as const, name: "" };
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => usePublishAssessmentForm(), { wrapper });

    result.current.mutate(draft);

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("ASSESSMENT_FORM_PUBLISH_CHECKS");
    expect(publishAssessmentForm).not.toHaveBeenCalled();
  });
});
