import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { DEFAULT_ASSESSMENT_FORM } from "../../constants/assessment-forms/default-form";
import { SAMPLE_ASSESSMENT_FORMS } from "../../constants/assessment-forms/sample-forms";
import { useAssessmentForms } from "../../hooks/use-assessment-forms";
import { sortFormSummaries, toFormSummary } from "../../utils/assessment-form";
import { useFormLifecycle } from "../../hooks/use-form-lifecycle";
import userEvent from "@testing-library/user-event";
import { AssessmentFormsPage } from "./AssessmentFormsPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("../../hooks/use-assessment-forms", () => ({ useAssessmentForms: vi.fn() }));
vi.mock("../../hooks/use-form-lifecycle", () => ({ useFormLifecycle: vi.fn() }));

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AssessmentFormsPage />
    </QueryClientProvider>,
  );
}

const rows = sortFormSummaries(SAMPLE_ASSESSMENT_FORMS.map(toFormSummary));

const createForm = vi.fn();
const copyForm = vi.fn();

beforeEach(() => {
  createForm.mockReset();
  copyForm.mockReset();
  vi.mocked(useFormLifecycle).mockReturnValue({ createForm, copyForm, isCreating: false, isCopying: false } as never);
  useAuthStore.setState({ user: { roles: [{ code: "PROJECT_MANAGER" }] } });
  vi.mocked(useAssessmentForms).mockReturnValue({ data: rows, isLoading: false } as never);
});

describe("AssessmentFormsPage", () => {
  it("renders nothing for a non-Project-Manager", () => {
    useAuthStore.setState({ user: { roles: [{ code: "OTHER" }] } });
    const { container } = renderPage();
    expect(container).toBeEmptyDOMElement();
  });

  it("lists the forms with version, status, counts and the default form first", () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "Assessment Forms" })).toBeInTheDocument();
    const bodyRows = screen.getAllByRole("row").slice(1);
    expect(bodyRows).toHaveLength(3);

    const first = within(bodyRows[0]);
    expect(first.getByText(DEFAULT_ASSESSMENT_FORM.name)).toBeInTheDocument();
    expect(first.getByText("Default")).toBeInTheDocument();
    expect(first.getByText("v3")).toBeInTheDocument();
    expect(first.getByText("Published")).toBeInTheDocument();
    expect(first.getByText("of 62")).toBeInTheDocument();

    const pilot = within(bodyRows[1]);
    expect(pilot.getByText("Draft")).toBeInTheDocument();
    expect(pilot.getByText("Copy of Livelihood site assessment v3")).toBeInTheDocument();
    expect(pilot.getByText("58")).toBeInTheDocument();
  });

  it("creates a new form and copies published forms only", async () => {
    renderPage();
    await userEvent.click(screen.getAllByRole("button", { name: /Create new form/ })[0]);
    expect(createForm).toHaveBeenCalledTimes(1);

    const bodyRows = screen.getAllByRole("row").slice(1);
    await userEvent.click(within(bodyRows[0]).getByRole("button", { name: "Customise a copy" }));
    expect(copyForm).toHaveBeenCalledWith(expect.objectContaining({ formCode: "LIVELIHOOD_SITE_ASSESSMENT", version: 3 }));
    expect(within(bodyRows[1]).queryByRole("button", { name: "Customise a copy" })).not.toBeInTheDocument();
    expect(within(bodyRows[1]).getByRole("link", { name: "Edit" })).toBeInTheDocument();
  });

  it("shows an empty state", () => {
    vi.mocked(useAssessmentForms).mockReturnValue({ data: [], isLoading: false } as never);
    renderPage();
    expect(screen.getByText("No assessment forms yet")).toBeInTheDocument();
  });
});
