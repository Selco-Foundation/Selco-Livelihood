import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { SAMPLE_ASSESSMENT_FORMS } from "../../constants/assessment-forms/sample-forms";
import { useAssessmentForm } from "../../hooks/use-assessment-form";
import { useFormLifecycle } from "../../hooks/use-form-lifecycle";
import { AssessmentFormPage } from "./AssessmentFormPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useSearch: () => ({ formCode: "F", version: 1 }),
  useBlocker: () => ({ status: "idle" }),
}));
vi.mock("../../hooks/use-form-lifecycle", () => ({ useFormLifecycle: vi.fn() }));

vi.mock("../../hooks/use-assessment-form", () => ({ useAssessmentForm: vi.fn() }));

const [defaultForm, pilotDraft] = SAMPLE_ASSESSMENT_FORMS;

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AssessmentFormPage />
    </QueryClientProvider>,
  );
}

const lifecycle = {
  createForm: vi.fn(),
  copyForm: vi.fn(),
  editForm: vi.fn(),
  publishForm: vi.fn(),
  discardForm: vi.fn(),
  isCreating: false,
  isCopying: false,
  isStartingEdit: false,
  isPublishing: false,
  isDiscarding: false,
};

beforeEach(() => {
  Object.values(lifecycle).forEach((value) => typeof value === "function" && value.mockReset());
  vi.mocked(useFormLifecycle).mockReturnValue(lifecycle);
  useAuthStore.setState({ user: { roles: [{ code: "PROJECT_MANAGER" }] } });
  vi.mocked(useAssessmentForm).mockReturnValue({ data: defaultForm, isLoading: false } as never);
});

describe("AssessmentFormPage (read mode)", () => {
  it("renders nothing for a non-Project-Manager", () => {
    useAuthStore.setState({ user: { roles: [{ code: "OTHER" }] } });
    const { container } = renderPage();
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the header counts, the published notice and all 10 sections", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Livelihood site assessment" })).toBeInTheDocument();
    expect(screen.getByText("10 sections · 62 questions on · 21 required · used in 3 plan(s)")).toBeInTheDocument();
    expect(screen.getByText(/This is the default form, so it cannot be changed/)).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(10);
  });

  it("opens only the first section after the end user details, and expands all on request", async () => {
    renderPage();
    expect(screen.getAllByRole("article")).toHaveLength(13);

    await userEvent.click(screen.getByRole("button", { name: "Expand all sections" }));
    expect(screen.getAllByRole("article")).toHaveLength(62);

    await userEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(screen.queryAllByRole("article")).toHaveLength(0);
  });

  it("shows the ID, Locked and rule chips on a question", () => {
    renderPage();
    const b1 = within(screen.getByRole("article", { name: /^B1 Primary livelihood type/ }));
    expect(b1.getByText("B1")).toBeInTheDocument();
    expect(b1.getByText("Only when B4a is Yes")).toBeInTheDocument();
    const b4a = within(screen.getByRole("article", { name: /^B4a / }));
    expect(b4a.getByText("Locked")).toBeInTheDocument();
  });

  it("marks switched-off questions on a draft and has no published notice", async () => {
    vi.mocked(useAssessmentForm).mockReturnValue({ data: pilotDraft, isLoading: false } as never);
    renderPage();
    expect(screen.queryByText(/This form is published/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Expand all sections" }));
    const f1 = within(screen.getByRole("article", { name: /^F1 / }));
    expect(f1.getByText("Not shown")).toBeInTheDocument();
  });

  it("previews a section without its switched-off questions", async () => {
    vi.mocked(useAssessmentForm).mockReturnValue({ data: pilotDraft, isLoading: false } as never);
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText("Livelihood profile")).toBeInTheDocument();

    await userEvent.click(sheet.getByRole("button", { name: "Next section" }));
    expect(sheet.getByText("Productivity indicators")).toBeInTheDocument();
    expect(sheet.queryByText("Busiest months of the year")).not.toBeInTheDocument();
    expect(sheet.getByText("Current average output volume (off-peak)")).toBeInTheDocument();
  });

  it("offers Duplicate but not Edit on the default form", async () => {
    renderPage();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(lifecycle.copyForm).toHaveBeenCalledWith(defaultForm);
  });

  it("offers Edit (the next version) and Duplicate on another published form", async () => {
    const quick = SAMPLE_ASSESSMENT_FORMS[2];
    vi.mocked(useAssessmentForm).mockReturnValue({ data: quick, isLoading: false } as never);
    renderPage();
    expect(screen.getByText(/Edit makes the next version; plans that use this version keep their own copy/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(lifecycle.editForm).toHaveBeenCalledWith(quick.formCode);
    await userEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(lifecycle.copyForm).toHaveBeenCalledWith(quick);
  });

  it("says when the form does not exist", () => {
    vi.mocked(useAssessmentForm).mockReturnValue({ data: null, isLoading: false } as never);
    renderPage();
    expect(screen.getByText("This form could not be found.")).toBeInTheDocument();
  });
});
