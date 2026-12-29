import { translateOr, useTranslate } from "@/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  buttonVariants,
} from "@/ui";
import type { ReactNode } from "react";

interface ConfirmProps {
  open: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

function Confirm({
  open,
  busy,
  onCancel,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive,
}: Readonly<ConfirmProps & { title: ReactNode; description: ReactNode; confirmLabel: string; cancelLabel?: string; destructive?: boolean }>) {
  const { t } = useTranslate();
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} onClick={onCancel}>
            {cancelLabel ?? translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={destructive ? buttonVariants({ variant: "destructive" }) : undefined}
            onClick={(event) => {
              // Keep the dialog open while the action runs; the caller closes it.
              event.preventDefault();
              onConfirm();
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** "Publish": a published version can never change again. */
export function PublishFormDialog({ version, ...props }: Readonly<ConfirmProps & { version: number }>) {
  const { t } = useTranslate();
  return (
    <Confirm
      {...props}
      title={`${translateOr(t, "ES_PM_ASSESSMENT_PUBLISH_TITLE", "Publish this form as")} v${version}?`}
      description={translateOr(
        t,
        "ES_PM_ASSESSMENT_PUBLISH_DESCRIPTION",
        "Once published, this version cannot be changed. It can then be picked when creating an assessment plan.",
      )}
      confirmLabel={translateOr(t, "ES_PM_ASSESSMENT_PUBLISH", "Publish")}
    />
  );
}

/** "Discard draft": deletes the draft and all its changes. */
export function DiscardDraftDialog({ name, ...props }: Readonly<ConfirmProps & { name: string }>) {
  const { t } = useTranslate();
  return (
    <Confirm
      {...props}
      destructive
      title={`${translateOr(t, "ES_PM_ASSESSMENT_DISCARD_TITLE", "Discard")} "${name}"?`}
      description={translateOr(
        t,
        "ES_PM_ASSESSMENT_DISCARD_DESCRIPTION",
        "This draft and all its changes will be deleted. Published forms are not affected.",
      )}
      confirmLabel={translateOr(t, "ES_PM_ASSESSMENT_DISCARD_DRAFT", "Discard draft")}
    />
  );
}

/** Leaving the builder with unsaved changes. */
export function UnsavedChangesDialog(props: Readonly<ConfirmProps>) {
  const { t } = useTranslate();
  return (
    <Confirm
      {...props}
      destructive
      title={translateOr(t, "ES_PM_ASSESSMENT_LEAVE_TITLE", "Leave without saving?")}
      description={translateOr(t, "ES_PM_ASSESSMENT_LEAVE_DESCRIPTION", "Your changes to this draft have not been saved and will be lost.")}
      confirmLabel={translateOr(t, "ES_PM_ASSESSMENT_LEAVE", "Leave without saving")}
      cancelLabel={translateOr(t, "ES_PM_ASSESSMENT_KEEP_EDITING", "Keep editing")}
    />
  );
}
