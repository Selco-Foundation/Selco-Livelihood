import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULT_ASSESSMENT_FORM } from "../../constants/assessment-forms/default-form";
import type { FieldType, FormQuestion } from "../../types/assessment-form";
import { allQuestions, findQuestion } from "../../utils/assessment-form";
import { QuestionControlPreview } from "./QuestionControlPreview";

const q = (id: string) => findQuestion(DEFAULT_ASSESSMENT_FORM, id)!;

describe("QuestionControlPreview", () => {
  it("renders every question of the default form without crashing", () => {
    for (const question of allQuestions(DEFAULT_ASSESSMENT_FORM)) {
      const { unmount } = render(<QuestionControlPreview question={question} />);
      expect(screen.getByTestId("question-control-preview")).toBeInTheDocument();
      unmount();
    }
  });

  it("covers all 16 field types plus auto", () => {
    const types: FieldType[] = ["auto", "text", "longtext", "number", "numunit", "qty", "dims", "single", "multi", "dropdown", "grouped", "picture", "yesno", "photodet", "photo", "slots", "equip"];
    for (const type of types) {
      const question: FormQuestion = { id: "X1", type, label: "L", shown: true, required: false, options: [{ code: "A", label: "Alpha" }, { code: "B", label: "Beta" }] };
      const { unmount } = render(<QuestionControlPreview question={question} />);
      expect(screen.getByTestId("question-control-preview")).toBeInTheDocument();
      unmount();
    }
  });

  it("is read-only but stays readable: no controls, option labels visible to screen readers", () => {
    render(<QuestionControlPreview question={q("B4a")} />);
    const preview = screen.getByTestId("question-control-preview");
    expect(preview).not.toHaveAttribute("inert");
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByRole("list")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(2);
  });

  it("shows the Other text box for grouped and dropdown questions", () => {
    for (const type of ["grouped", "dropdown"] as const) {
      const question: FormQuestion = { ...q("B4"), type };
      const { unmount } = render(<QuestionControlPreview question={question} />);
      expect(screen.getByText("Please say what")).toBeInTheDocument();
      unmount();
    }
  });

  it("shows options with Other and its text box", () => {
    render(<QuestionControlPreview question={q("B4")} />);
    expect(screen.getByText("Self only")).toBeInTheDocument();
    expect(screen.getByText("Other")).toBeInTheDocument();
    expect(screen.getByText("Please say what")).toBeInTheDocument();
  });

  it("names the sector list for options that follow the sector", () => {
    render(<QuestionControlPreview question={q("B1b")} />);
    expect(screen.getByText(/List comes from:/)).toBeInTheDocument();
  });

  it("lists photo tags with their counts", () => {
    render(<QuestionControlPreview question={q("C8")} />);
    expect(screen.getByText("Machine / Loads")).toBeInTheDocument();
    expect(screen.getByText("1 – 12 photos")).toBeInTheDocument();
    expect(screen.getAllByText("exactly 2 photos")).toHaveLength(2);
  });

  it("shows number limits", () => {
    render(<QuestionControlPreview question={q("B2")} />);
    expect(screen.getByText("Asks to check above 80")).toBeInTheDocument();
  });
});
