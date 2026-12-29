import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { SAMPLE_ASSESSMENT_FORMS } from "../../constants/assessment-forms/sample-forms";
import { useAssessmentForm } from "../../hooks/use-assessment-form";
import { useSaveAssessmentFormDraft } from "../../hooks/use-assessment-form-mutations";
import type { AssessmentForm } from "../../types/assessment-form";
import { findQuestion } from "../../utils/assessment-form";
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
vi.mock("../../hooks/use-assessment-form-mutations", () => ({ useSaveAssessmentFormDraft: vi.fn() }));

const pilotDraft = SAMPLE_ASSESSMENT_FORMS[1];
const mutate = vi.fn();

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AssessmentFormPage />
    </QueryClientProvider>,
  );
}

const savedForm = () => mutate.mock.calls.at(-1)?.[0] as AssessmentForm;

const lifecycle = {
  createForm: vi.fn(),
  copyForm: vi.fn(),
  publishForm: vi.fn(),
  discardForm: vi.fn(),
  isCreating: false,
  isCopying: false,
  isPublishing: false,
  isDiscarding: false,
};

beforeEach(() => {
  Object.values(lifecycle).forEach((value) => typeof value === "function" && value.mockReset());
  vi.mocked(useFormLifecycle).mockReturnValue(lifecycle);
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
  mutate.mockReset();
  useAuthStore.setState({ user: { roles: [{ code: "PROJECT_MANAGER" }] } });
  vi.mocked(useAssessmentForm).mockReturnValue({ data: pilotDraft, isLoading: false } as never);
  vi.mocked(useSaveAssessmentFormDraft).mockReturnValue({ mutate, isPending: false } as never);
});

describe("AssessmentFormPage builder (drafts)", () => {
  it("shows editable name and section titles, and Save draft starts disabled", () => {
    renderPage();
    expect(screen.getByRole("textbox", { name: "Form name" })).toHaveValue(pilotDraft.name);
    expect(screen.getByRole("textbox", { name: "Section title 2" })).toHaveValue("Livelihood profile");
    expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
  });

  it("opens a question, edits its text and saves the draft", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B2 / })).getByRole("button", { name: /^Edit / }));

    const text = screen.getByRole("textbox", { name: "Question text" });
    await user.clear(text);
    await user.type(text, "Years in this work");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(findQuestion(savedForm(), "B2")?.label).toBe("Years in this work");
  });

  it("adds a question after the open one", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B6n / })).getByRole("button", { name: /^Edit / }));
    await user.click(screen.getByRole("button", { name: "+ Add question" }));
    await user.type(screen.getByRole("textbox", { name: "Question text" }), "New question");
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    const section = savedForm().sections[1].questions.map((q) => q.id);
    expect(section.slice(-2)).toEqual(["B6n", "X1"]);
    expect(findQuestion(savedForm(), "X1")).toMatchObject({ label: "New question", type: "single" });
  });

  it("asks before deleting and names the rules that use the question", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B6 / })).getByRole("button", { name: /^Edit / }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByText(/B6r, B6n/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    expect(findQuestion(savedForm(), "B6")).toBeUndefined();
    expect(findQuestion(savedForm(), "B6r")?.rule).toBeUndefined();
  });

  it("does not offer delete, type change or switches for a locked question", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B4a / })).getByRole("button", { name: /^Edit / }));
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Answer type" })).toBeDisabled();
    expect(screen.getAllByRole("switch").every((item) => item.hasAttribute("disabled"))).toBe(true);
  });

  it("adds a rule to a question that had none", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B4 / })).getByRole("button", { name: /^Edit / }));
    await user.click(screen.getByRole("button", { name: "+ Add a rule" }));
    expect(screen.getByText("Show this question only when…")).toBeInTheDocument();
    expect(screen.getAllByTestId("rule-condition")).toHaveLength(1);
  });

  it("lists the publish problems, jumps to them and publishes after confirming once fixed", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B6n / })).getByRole("button", { name: /^Edit / }));
    await user.clear(screen.getByRole("textbox", { name: "Question text" }));
    await user.click(screen.getByRole("button", { name: "Publish" }));

    expect(screen.getByText("Fix these before publishing:")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "B6n has no question text" })).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: "Question text" }), "Group name");
    expect(screen.queryByText("Fix these before publishing:")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Publish" }));
    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByText("Publish this form as v4?")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Publish" }));
    const published = lifecycle.publishForm.mock.calls[0][0] as AssessmentForm;
    expect(findQuestion(published, "B6n")?.label).toBe("Group name");
  });

  it("discards the draft after confirming", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Discard draft" }));
    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByText(`Discard "${pilotDraft.name}"?`)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Discard draft" }));
    expect(lifecycle.discardForm).toHaveBeenCalledTimes(1);
  });

  it("warns before leaving again when the discard fails", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Discard draft" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Discard draft" }));
    const onFailed = vi.mocked(lifecycle.discardForm).mock.calls.at(-1)?.[2];
    expect(onFailed).toBeTypeOf("function");
  });

  it("keeps published forms read-only", () => {
    vi.mocked(useAssessmentForm).mockReturnValue({ data: SAMPLE_ASSESSMENT_FORMS[0], isLoading: false } as never);
    renderPage();
    expect(screen.queryByRole("textbox", { name: "Form name" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save draft" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edit / })).not.toBeInTheDocument();
  });
});
