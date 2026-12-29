import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { ASSESSMENT_FORMS_STORAGE_KEY, SAMPLE_ASSESSMENT_FORMS } from "../constants/assessment-forms/sample-forms";
import { searchAssessmentForms } from "../services/assessment-form";
import { useFormLifecycle } from "./use-form-lifecycle";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return { ...actual, toast: { success: vi.fn(), error: vi.fn() } };
});

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  localStorage.removeItem(ASSESSMENT_FORMS_STORAGE_KEY);
  navigate.mockReset();
  vi.mocked(toast.success).mockReset();
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1" } });
});

describe("useFormLifecycle (against the static store)", () => {
  it("creates a near-blank draft and opens it", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    act(() => result.current.createForm());

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    const { AssessmentForms } = await searchAssessmentForms();
    const created = AssessmentForms[3];
    expect(created).toMatchObject({ name: "New assessment form", version: 1, status: "DRAFT" });
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ search: { formCode: created.formCode, version: 1 } }));
  });

  it("copies a published form as a draft one version up", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    act(() => result.current.copyForm({ formCode: "LIVELIHOOD_SITE_ASSESSMENT", version: 3 }));

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    const { AssessmentForms } = await searchAssessmentForms();
    expect(AssessmentForms[3]).toMatchObject({ name: "Livelihood site assessment (copy)", version: 4, status: "DRAFT" });
    expect(toast.success).toHaveBeenCalledWith("Copy created. Click any question to edit it.");
  });

  it("publishes a draft and discards another", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    const done = vi.fn();
    act(() => result.current.publishForm(SAMPLE_ASSESSMENT_FORMS[1], done));
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith("Form published as v4");

    const { AssessmentForms } = await searchAssessmentForms();
    expect(AssessmentForms[1].status).toBe("PUBLISHED");
  });

  it("discards a draft and goes back to the list", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    const done = vi.fn();
    act(() => result.current.discardForm(SAMPLE_ASSESSMENT_FORMS[1], done));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/livelihood-ui/employee/pm/assessment-forms" }));
    expect((await searchAssessmentForms()).AssessmentForms).toHaveLength(2);
  });
});
