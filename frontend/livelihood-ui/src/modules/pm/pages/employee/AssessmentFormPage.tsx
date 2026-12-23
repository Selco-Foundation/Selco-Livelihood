import { employeeHomePath, isProjectManager, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Badge, Button, Notice, Skeleton, TopBar } from "@/ui";
import { useSearch } from "@tanstack/react-router";
import { Eye, Save } from "lucide-react";
import { type Dispatch, useCallback, useEffect, useRef, useState } from "react";
import { DeleteQuestionDialog } from "../../components/assessment-form/DeleteQuestionDialog";
import { FormHeaderBar } from "../../components/assessment-form/FormHeaderBar";
import { FormPreviewSheet } from "../../components/assessment-form/FormPreviewSheet";
import { FormSectionCard } from "../../components/assessment-form/FormSectionCard";
import { FormTitleCard } from "../../components/assessment-form/FormTitleCard";
import { useAssessmentForm } from "../../hooks/use-assessment-form";
import { useFormBuilder } from "../../hooks/use-form-builder";
import type { AssessmentFormRouteSearch } from "../../routes";
import type { AssessmentForm } from "../../types/assessment-form";
import { questionsUsing } from "../../utils/assessment-form";
import type { BuilderAction } from "../../utils/form-builder";
import { pmAssessmentFormsPath } from "../../utils/paths";

/** PM > Assessment Forms > one form: read mode for published forms, the builder for drafts. */
export function AssessmentFormPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const { formCode, version } = useSearch({ strict: false }) as AssessmentFormRouteSearch;
  const { data: form, isLoading } = useAssessmentForm(formCode || undefined, version || undefined);

  if (!isProjectManager(user?.roles)) {
    return null;
  }

  const listLabel = translateOr(t, "ES_PM_ASSESSMENT_FORMS", "Assessment Forms");
  const breadcrumbs = [
    { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
    { label: listLabel, to: pmAssessmentFormsPath() },
    { label: form?.name || "…" },
  ];

  return (
    <div className="space-y-6">
      <TopBar title={form?.name || listLabel} breadcrumbs={breadcrumbs} />
      {isLoading ? (
        <div className="livelihood-card p-6">
          <Skeleton className="h-64 w-full" />
        </div>
      ) : form ? (
        form.status === "DRAFT" ? (
          <FormBuilderView key={`${form.formCode}-${form.version}`} form={form} />
        ) : (
          <FormReadView form={form} />
        )
      ) : (
        <Notice variant="error">{translateOr(t, "ES_PM_ASSESSMENT_FORM_NOT_FOUND", "This form could not be found.")}</Notice>
      )}
    </div>
  );
}

/** Which sections are open; the first section after the end user details starts open (as in the prototype). */
function useOpenSections(form: AssessmentForm) {
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set(form.sections[1] ? [form.sections[1].code] : []));
  const toggle = (code: string) =>
    setOpenSections((current) => {
      const next = new Set(current);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  const open = useCallback((code: string) => setOpenSections((current) => (current.has(code) ? current : new Set(current).add(code))), []);
  return {
    openSections,
    toggle,
    open,
    expandAll: () => setOpenSections(new Set(form.sections.map((section) => section.code))),
    collapseAll: () => setOpenSections(new Set()),
  };
}

function PreviewButton({ onClick }: Readonly<{ onClick: () => void }>) {
  const { t } = useTranslate();
  return (
    <Button variant="outline" onClick={onClick}>
      <Eye />
      {translateOr(t, "ES_PM_ASSESSMENT_PREVIEW", "Preview")}
    </Button>
  );
}

function FormSections({
  form,
  sections,
  builder,
}: Readonly<{
  form: AssessmentForm;
  sections: ReturnType<typeof useOpenSections>;
  builder?: { selectedId: string | null; dispatch: Dispatch<BuilderAction>; onDeleteQuestion: (id: string) => void };
}>) {
  return (
    <>
      {form.sections.map((section, index) => (
        <FormSectionCard
          key={section.code}
          form={form}
          section={section}
          index={index}
          open={sections.openSections.has(section.code)}
          onToggle={() => sections.toggle(section.code)}
          builder={builder}
        />
      ))}
    </>
  );
}

function FormReadView({ form }: Readonly<{ form: AssessmentForm }>) {
  const { t } = useTranslate();
  const sections = useOpenSections(form);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSection, setPreviewSection] = useState(1);

  return (
    <div className="space-y-6">
      <FormHeaderBar form={form} actions={<PreviewButton onClick={() => setPreviewOpen(true)} />} />
      {form.status === "PUBLISHED" ? (
        <Notice variant="info">
          {translateOr(t, "ES_PM_ASSESSMENT_PUBLISHED_READ_ONLY", "This form is published, so it cannot be changed. To change it, customise a copy.")}
        </Notice>
      ) : null}
      <FormTitleCard form={form} onExpandAll={sections.expandAll} onCollapseAll={sections.collapseAll} />
      <FormSections form={form} sections={sections} />
      <FormPreviewSheet form={form} open={previewOpen} onOpenChange={setPreviewOpen} sectionIndex={previewSection} onSectionChange={setPreviewSection} />
    </div>
  );
}

function FormBuilderView({ form: loaded }: Readonly<{ form: AssessmentForm }>) {
  const { t } = useTranslate();
  const { state, dispatch, save, isSaving } = useFormBuilder(loaded);
  const { form, selectedId, dirty } = state;
  const sections = useOpenSections(loaded);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSection, setPreviewSection] = useState(1);
  const [deleting, setDeleting] = useState<string | null>(null);
  const knownSections = useRef(new Set(loaded.sections.map((section) => section.code)));
  const { open } = sections;

  // Open the section of the question being edited, and any section that was just added.
  useEffect(() => {
    for (const section of form.sections) {
      if (!knownSections.current.has(section.code)) {
        knownSections.current.add(section.code);
        open(section.code);
      }
      if (selectedId && section.questions.some((question) => question.id === selectedId)) open(section.code);
    }
  }, [form.sections, selectedId, open]);

  return (
    <div className="space-y-6">
      <FormHeaderBar
        form={form}
        actions={
          <>
            {dirty ? <Badge variant="warning">{translateOr(t, "ES_PM_ASSESSMENT_UNSAVED", "Unsaved changes")}</Badge> : null}
            <PreviewButton onClick={() => setPreviewOpen(true)} />
            <Button variant="outline" disabled={!dirty || isSaving} onClick={save}>
              <Save />
              {translateOr(t, "ES_PM_ASSESSMENT_SAVE_DRAFT", "Save draft")}
            </Button>
          </>
        }
      />
      <Notice variant="info">
        {translateOr(t, "ES_PM_ASSESSMENT_DRAFT_HINT", "This is a draft. Click a question to edit it. Changes are kept only after Save draft.")}
      </Notice>
      <FormTitleCard
        form={form}
        onChange={(text) => dispatch({ type: "setFormText", ...text })}
        onExpandAll={sections.expandAll}
        onCollapseAll={sections.collapseAll}
      />
      <FormSections form={form} sections={sections} builder={{ selectedId, dispatch, onDeleteQuestion: setDeleting }} />
      <FormPreviewSheet form={form} open={previewOpen} onOpenChange={setPreviewOpen} sectionIndex={previewSection} onSectionChange={setPreviewSection} />
      <DeleteQuestionDialog
        questionId={deleting}
        usedBy={deleting ? questionsUsing(form, deleting) : []}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) dispatch({ type: "deleteQuestion", questionId: deleting });
          setDeleting(null);
        }}
      />
    </div>
  );
}
