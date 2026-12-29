import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { SAMPLE_ASSESSMENT_FORMS } from "../../constants/assessment-forms/sample-forms";
import { useAssessmentForm } from "../../hooks/use-assessment-form";
import { useSaveAssessmentFormDraft } from "../../hooks/use-assessment-form-mutations";
import type { AssessmentForm } from "../../types/assessment-form";
import { findQuestion } from "../../utils/assessment-form";
import { useFormLifecycle } from "../../hooks/use-form-lifecycle";
import { fetchAssessmentImageUrl, uploadAssessmentImage } from "../../services/assessment-form-files";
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
vi.mock("../../services/assessment-form-files", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/assessment-form-files")>();
  return { ...actual, uploadAssessmentImage: vi.fn(), fetchAssessmentImageUrl: vi.fn() };
});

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
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
  mutate.mockReset();
  vi.mocked(uploadAssessmentImage).mockReset();
  vi.mocked(fetchAssessmentImageUrl).mockReset();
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

  it("shows Add section at the bottom of every section, open or collapsed, except Review & submit", () => {
    renderPage();
    const sections = [...document.querySelectorAll<HTMLElement>("[data-section-code]")];
    const withAddSection = sections.filter((section) => within(section).queryByRole("button", { name: "+ Add section" }));
    expect(withAddSection.map((section) => section.dataset.sectionCode)).toEqual(
      sections.slice(0, -1).map((section) => section.dataset.sectionCode),
    );
    expect(sections.at(-1)?.dataset.sectionCode).toBe("REVIEW_AND_SUBMIT");
  });

  it("adds a question after the open one", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B6n / })).getByRole("button", { name: /^Edit / }));
    const profile = document.querySelector<HTMLElement>('[data-section-code="LIVELIHOOD_PROFILE"]')!;
    await user.click(within(profile).getByRole("button", { name: "+ Add question" }));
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

  it("does not offer rule controls on a locked question, even with a rule from older saved data", async () => {
    const form = structuredClone(pilotDraft);
    const i9 = findQuestion(form, "I9");
    if (i9) i9.rule = { join: "all", conditions: [{ questionId: "B4a", operator: "is", value: "NO" }] };
    vi.mocked(useAssessmentForm).mockReturnValue({ data: form, isLoading: false } as never);
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Expand all sections" }));
    await user.click(within(screen.getByRole("article", { name: /^I9 / })).getByRole("button", { name: /^Edit / }));
    expect(screen.queryByText("Show this question only when…")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Condition" })).not.toBeInTheDocument();
  });

  it("marks units as unsaved while they are typed, before the field loses focus", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Expand all sections" }));
    await user.click(within(screen.getByRole("article", { name: /^C3 / })).getByRole("button", { name: /^Edit / }));
    const units = screen.getByRole("textbox", { name: /Units the assessor can pick/ });
    await user.type(units, ", days");
    expect(units).toHaveValue("months, years, days");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(findQuestion(savedForm(), "C3")?.units).toEqual(["months", "years", "days"]);
  });

  it("uploads a question picture to filestore and keeps only its id", async () => {
    vi.mocked(uploadAssessmentImage).mockResolvedValue("fs-question-1");
    vi.mocked(fetchAssessmentImageUrl).mockResolvedValue("https://files.example/q1.png");
    useAuthStore.setState({ accessToken: "token-1" });
    try {
      const user = userEvent.setup();
      renderPage();
      await user.click(within(screen.getByRole("article", { name: /^B2 / })).getByRole("button", { name: /^Edit / }));
      await user.upload(screen.getByLabelText("Add an image"), new File(["x"], "q.png", { type: "image/png" }));
      await waitFor(() => expect(document.querySelector('img[src="https://files.example/q1.png"]')).not.toBeNull());
      await user.click(screen.getByRole("button", { name: "Save draft" }));
      expect(findQuestion(savedForm(), "B2")?.image).toBe("fs-question-1");
      expect(fetchAssessmentImageUrl).toHaveBeenCalledWith("fs-question-1", "token-1");
    } finally {
      useAuthStore.setState({ accessToken: null });
    }
  });

  it("refuses a picture over 1 MB without uploading it", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B2 / })).getByRole("button", { name: /^Edit / }));
    await user.upload(screen.getByLabelText("Add an image"), new File([new Uint8Array(1024 * 1024 + 1)], "big.png", { type: "image/png" }));
    expect(uploadAssessmentImage).not.toHaveBeenCalled();
  });

  it("drops a picture still uploading when its option is removed, even if a new option reuses the code", async () => {
    const form = structuredClone(pilotDraft);
    const d1 = findQuestion(form, "D1");
    if (d1) d1.options = ["One", "Two", "Three"].map((label, index) => ({ code: `OPT_${index + 1}`, label }));
    vi.mocked(useAssessmentForm).mockReturnValue({ data: form, isLoading: false } as never);
    let finishUpload: (fileStoreId: string) => void = () => {};
    vi.mocked(uploadAssessmentImage).mockImplementation(() => new Promise((resolve) => (finishUpload = resolve)));

    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Expand all sections" }));
    await user.click(within(screen.getByRole("article", { name: /^D1 / })).getByRole("button", { name: /^Edit / }));
    await user.upload(screen.getAllByLabelText("Add a picture")[2], new File(["x"], "three.png", { type: "image/png" }));
    await user.click(screen.getByRole("button", { name: "Remove option 3" }));
    await user.click(screen.getByRole("button", { name: "Remove option 1" }));
    await user.click(screen.getByRole("button", { name: "+ Add option" }));
    await act(async () => finishUpload("fs-late"));
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    const options = findQuestion(savedForm(), "D1")?.options ?? [];
    expect(options.map((option) => option.code)).toEqual(["OPT_2", "OPT_3"]);
    expect(options.every((option) => !option.image)).toBe(true);
  });

  it("adds a rule to a question that had none", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("article", { name: /^B4 / })).getByRole("button", { name: /^Edit / }));
    await user.click(screen.getByRole("button", { name: "+ Add a rule" }));
    expect(screen.getByText("Show this question only when…")).toBeInTheDocument();
    expect(screen.getAllByTestId("rule-condition")).toHaveLength(1);
  });

  it("offers only the operators the source question's type allows", async () => {
    const user = userEvent.setup();
    renderPage();
    // B6's default rule source is B5p, a number + unit question: only answered / not answered.
    await user.click(within(screen.getByRole("article", { name: /^B6 / })).getByRole("button", { name: /^Edit / }));
    await user.click(screen.getByRole("button", { name: "+ Add a rule" }));
    await user.click(screen.getByRole("combobox", { name: "Condition" }));
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["is answered", "is not answered"]);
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
