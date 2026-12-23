import { employeeHomePath, isProjectManager, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Button, Notice, Skeleton, TopBar } from "@/ui";
import { useSearch } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { useState } from "react";
import { FormHeaderBar } from "../../components/assessment-form/FormHeaderBar";
import { FormPreviewSheet } from "../../components/assessment-form/FormPreviewSheet";
import { FormSectionCard } from "../../components/assessment-form/FormSectionCard";
import { FormTitleCard } from "../../components/assessment-form/FormTitleCard";
import { useAssessmentForm } from "../../hooks/use-assessment-form";
import type { AssessmentFormRouteSearch } from "../../routes";
import type { AssessmentForm } from "../../types/assessment-form";
import { pmAssessmentFormsPath } from "../../utils/paths";

/** PM > Assessment Forms > one form. S4: read mode (the builder for drafts comes in S5). */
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
    { label: form?.name ?? "…" },
  ];

  return (
    <div className="space-y-6">
      <TopBar title={form?.name ?? listLabel} breadcrumbs={breadcrumbs} />
      {isLoading ? (
        <div className="livelihood-card p-6">
          <Skeleton className="h-64 w-full" />
        </div>
      ) : form ? (
        <FormView form={form} />
      ) : (
        <Notice variant="error">{translateOr(t, "ES_PM_ASSESSMENT_FORM_NOT_FOUND", "This form could not be found.")}</Notice>
      )}
    </div>
  );
}

function FormView({ form }: Readonly<{ form: AssessmentForm }>) {
  const { t } = useTranslate();
  // Like the prototype: the first section after the end user details starts open.
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set(form.sections[1] ? [form.sections[1].code] : []));
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSection, setPreviewSection] = useState(1);

  const toggle = (code: string) =>
    setOpenSections((current) => {
      const next = new Set(current);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  return (
    <div className="space-y-6">
      <FormHeaderBar
        form={form}
        actions={
          <Button variant="outline" onClick={() => setPreviewOpen(true)}>
            <Eye />
            {translateOr(t, "ES_PM_ASSESSMENT_PREVIEW", "Preview")}
          </Button>
        }
      />
      {form.status === "PUBLISHED" ? (
        <Notice variant="info">
          {translateOr(
            t,
            "ES_PM_ASSESSMENT_PUBLISHED_READ_ONLY",
            "This form is published, so it cannot be changed. To change it, customise a copy.",
          )}
        </Notice>
      ) : null}
      <FormTitleCard
        form={form}
        onExpandAll={() => setOpenSections(new Set(form.sections.map((section) => section.code)))}
        onCollapseAll={() => setOpenSections(new Set())}
      />
      {form.sections.map((section, index) => (
        <FormSectionCard
          key={section.code}
          form={form}
          section={section}
          index={index}
          open={openSections.has(section.code)}
          onToggle={() => toggle(section.code)}
        />
      ))}
      <FormPreviewSheet
        form={form}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        sectionIndex={previewSection}
        onSectionChange={setPreviewSection}
      />
    </div>
  );
}
