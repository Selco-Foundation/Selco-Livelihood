import { employeeHomePath, isProjectManager, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Badge, Button, Notice, Skeleton, TopBar, toast } from "@/ui";
import { useBlocker, useSearch } from "@tanstack/react-router";
import { Copy, Eye, Pencil, Save, Send, Trash2 } from "lucide-react";
import { type Dispatch, useCallback, useEffect, useRef, useState } from "react";
import { DeleteQuestionDialog } from "../../components/assessment-form/DeleteQuestionDialog";
import { DiscardDraftDialog, PublishFormDialog, UnsavedChangesDialog } from "../../components/assessment-form/FormActionDialogs";
import { FormHeaderBar } from "../../components/assessment-form/FormHeaderBar";
import { FormPreviewSheet } from "../../components/assessment-form/FormPreviewSheet";
import { FormSectionCard } from "../../components/assessment-form/FormSectionCard";
import { FormTitleCard } from "../../components/assessment-form/FormTitleCard";
import { FormConfigContext, useFormConfig } from "../../components/assessment-form/form-config-context";
import { useAssessmentForm } from "../../hooks/use-assessment-form";
import { useAssessmentFormConfig } from "../../hooks/use-assessment-form-config";
import { useFormBuilder } from "../../hooks/use-form-builder";
import { useFormLifecycle } from "../../hooks/use-form-lifecycle";
import type { AssessmentFormRouteSearch } from "../../routes";
import type { AssessmentForm } from "../../types/assessment-form";
import { publishProblemText, questionsUsing, validateForPublish } from "../../utils/assessment-form";
import type { BuilderAction } from "../../utils/form-builder";
import { pmAssessmentFormsPath } from "../../utils/paths";

/** PM > Assessment Forms > one form: read mode for published forms, the builder for drafts. */
export function AssessmentFormPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const { formCode, version } = useSearch({ strict: false }) as AssessmentFormRouteSearch;
  const { data: form, isLoading } = useAssessmentForm(formCode || undefined, version || undefined);
  const config = useAssessmentFormConfig();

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
        <FormConfigContext.Provider value={config}>
          {form.status === "DRAFT" ? <FormBuilderView key={`${form.formCode}-${form.version}`} form={form} /> : <FormReadView form={form} />}
        </FormConfigContext.Provider>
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
  const { copyForm, editForm, isCopying, isStartingEdit } = useFormLifecycle();

  return (
    <div className="space-y-6">
      <FormHeaderBar
        form={form}
        actions={
          <>
            <PreviewButton onClick={() => setPreviewOpen(true)} />
            {form.isDefault ? null : (
              <Button variant="outline" disabled={isStartingEdit} onClick={() => editForm(form.formCode)}>
                <Pencil />
                {translateOr(t, "ES_PM_ASSESSMENT_EDIT", "Edit")}
              </Button>
            )}
            <Button disabled={isCopying} onClick={() => copyForm(form)}>
              <Copy />
              {translateOr(t, "ES_PM_ASSESSMENT_DUPLICATE", "Duplicate")}
            </Button>
          </>
        }
      />
      <Notice variant="info">
        {form.isDefault
          ? translateOr(t, "ES_PM_ASSESSMENT_DEFAULT_READ_ONLY", "This is the default form, so it cannot be changed. Duplicate it to make your own form.")
          : translateOr(
              t,
              "ES_PM_ASSESSMENT_PUBLISHED_READ_ONLY",
              "This version is published, so it cannot be changed. Edit makes the next version; plans that use this version keep their own copy.",
            )}
      </Notice>
      <FormTitleCard form={form} onExpandAll={sections.expandAll} onCollapseAll={sections.collapseAll} />
      <FormSections form={form} sections={sections} />
      <FormPreviewSheet form={form} open={previewOpen} onOpenChange={setPreviewOpen} sectionIndex={previewSection} onSectionChange={setPreviewSection} />
    </div>
  );
}

function FormBuilderView({ form: loaded }: Readonly<{ form: AssessmentForm }>) {
  const { t } = useTranslate();
  const config = useFormConfig();
  const { state, dispatch, save, isSaving } = useFormBuilder(loaded, config);
  const { form, selectedId, dirty } = state;
  const sections = useOpenSections(form);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSection, setPreviewSection] = useState(1);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"publish" | "discard" | null>(null);
  const [checksShown, setChecksShown] = useState(false);
  const knownSections = useRef(new Set(loaded.sections.map((section) => section.code)));
  const leaving = useRef(false);
  const { open } = sections;
  const lifecycle = useFormLifecycle();
  const tr = (key: string, fallback: string) => translateOr(t, key, fallback);
  // The checks run again on every edit once they have been shown, so the list shrinks as problems are fixed.
  const problems = checksShown ? validateForPublish(form, config) : [];

  // Warn before leaving the page with unsaved changes (in-app links and closing the tab).
  const blocker = useBlocker({ shouldBlockFn: () => dirty && !leaving.current, enableBeforeUnload: () => dirty && !leaving.current, withResolver: true });

  const goTo = (problem: (typeof problems)[number]) => {
    if (problem.code === "FORM_NO_NAME") {
      const name = document.querySelector<HTMLInputElement>("[data-form-name]");
      name?.scrollIntoView({ block: "center", behavior: "smooth" });
      name?.focus({ preventScroll: true });
    } else if (problem.questionId) {
      dispatch({ type: "select", questionId: problem.questionId });
      // After the section opens and the editor renders: bring it into view, cursor in the text box.
      const id = problem.questionId;
      setTimeout(() => {
        const card = document.querySelector(`[data-question-id="${id}"]`);
        card?.scrollIntoView({ block: "center", behavior: "smooth" });
        if (problem.code === "QUESTION_NO_TEXT") card?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
      }, 0);
    }
    else {
      open(problem.sectionCode);
      document.querySelector(`[data-section-code="${problem.sectionCode}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  };

  const tryPublish = () => {
    const found = validateForPublish(form, config);
    if (found.length > 0) {
      setChecksShown(true);
      goTo(found[0]);
      toast.error(`${tr("ES_PM_ASSESSMENT_CANNOT_PUBLISH", "Cannot publish yet:")} ${publishProblemText(form, found[0], tr)}`);
      return;
    }
    setConfirm("publish");
  };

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
            <Button variant="destructive-outline" onClick={() => setConfirm("discard")}>
              <Trash2 />
              {tr("ES_PM_ASSESSMENT_DISCARD_DRAFT", "Discard draft")}
            </Button>
            <PreviewButton onClick={() => setPreviewOpen(true)} />
            <Button variant="outline" disabled={!dirty || isSaving} onClick={save}>
              <Save />
              {translateOr(t, "ES_PM_ASSESSMENT_SAVE_DRAFT", "Save draft")}
            </Button>
            <Button disabled={lifecycle.isPublishing} onClick={tryPublish}>
              <Send />
              {tr("ES_PM_ASSESSMENT_PUBLISH", "Publish")}
            </Button>
          </>
        }
      />
      {problems.length > 0 ? (
        <Notice variant="error">
          <p className="font-medium">
            {tr("ES_PM_ASSESSMENT_FIX_BEFORE_PUBLISH", "Fix these before publishing:")}
          </p>
          <ul className="mt-1 space-y-0.5">
            {problems.map((problem, index) => (
              <li key={`${problem.code}-${problem.questionId ?? problem.sectionCode}-${index}`}>
                <button type="button" className="livelihood-link-button" onClick={() => goTo(problem)}>
                  {publishProblemText(form, problem, tr)}
                </button>
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}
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
      <PublishFormDialog
        open={confirm === "publish"}
        busy={lifecycle.isPublishing}
        version={form.version}
        onCancel={() => setConfirm(null)}
        onConfirm={() => lifecycle.publishForm(form, () => setConfirm(null))}
      />
      <DiscardDraftDialog
        open={confirm === "discard"}
        busy={lifecycle.isDiscarding}
        name={form.name || loaded.name}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          leaving.current = true;
          lifecycle.discardForm(
            form,
            () => setConfirm(null),
            () => {
              leaving.current = false;
            },
          );
        }}
      />
      <UnsavedChangesDialog
        open={blocker.status === "blocked"}
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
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
