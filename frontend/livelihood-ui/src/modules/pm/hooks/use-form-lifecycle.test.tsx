import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { installFakeMdmsForms } from "@/test/fake-mdms-forms";
import { SAMPLE_ASSESSMENT_FORMS } from "../constants/assessment-forms/sample-forms";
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

let mdms: ReturnType<typeof installFakeMdmsForms>;
const newRecords = () => [...mdms.records.values()].slice(SAMPLE_ASSESSMENT_FORMS.length);

beforeEach(() => {
  mdms = installFakeMdmsForms(SAMPLE_ASSESSMENT_FORMS);
  navigate.mockReset();
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1" } });
});

afterEach(() => {
  mdms.post.mockRestore();
});

describe("useFormLifecycle (against a fake MDMS)", () => {
  it("creates a near-blank draft and opens it", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    act(() => result.current.createForm());

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    const [created] = newRecords();
    expect(created.data).toMatchObject({ status: "DRAFT", version: 0, draft: { name: "New assessment form", version: 1 } });
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ search: { formCode: created.data.formCode, version: 1 } }));
  });

  it("duplicates a published form as a new form at draft v1", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    act(() => result.current.copyForm({ formCode: "LIVELIHOOD_SITE_ASSESSMENT", version: 3 }));

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    const [copy] = newRecords();
    expect(copy.data).toMatchObject({ base: { formCode: "LIVELIHOOD_SITE_ASSESSMENT", version: 3 }, draft: { name: "Livelihood site assessment (copy)", version: 1 } });
    expect(toast.success).toHaveBeenCalledWith("Copy created. Click any question to edit it.");
  });

  it("edits a published form: opens the draft of its next version in the same record", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    act(() => result.current.editForm("AGRI_PROCESSING_QUICK_ASSESSMENT"));

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ search: { formCode: "AGRI_PROCESSING_QUICK_ASSESSMENT", version: 2 } }));
    expect(newRecords()).toHaveLength(0);
  });

  it("does not edit the default form", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    act(() => result.current.editForm("LIVELIHOOD_SITE_ASSESSMENT"));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(navigate).not.toHaveBeenCalled();
  });

  it("publishes a draft", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    const done = vi.fn();
    act(() => result.current.publishForm(SAMPLE_ASSESSMENT_FORMS[1], done));
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith("Form published as v4");
    expect(mdms.records.get("LIVELIHOOD_SITE_ASSESSMENT_KA_PILOT")?.data).toMatchObject({ status: "PUBLISHED", version: 4, draft: null });
  });

  it("discards a draft and goes back to the list", async () => {
    const { result } = renderHook(() => useFormLifecycle(), { wrapper });
    const done = vi.fn();
    act(() => result.current.discardForm(SAMPLE_ASSESSMENT_FORMS[1], done));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/livelihood-ui/employee/pm/assessment-forms" }));
    expect(mdms.records.get("LIVELIHOOD_SITE_ASSESSMENT_KA_PILOT")?.isActive).toBe(false);
  });
});
