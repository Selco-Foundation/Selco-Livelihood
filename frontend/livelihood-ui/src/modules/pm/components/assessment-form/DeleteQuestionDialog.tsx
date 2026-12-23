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

interface DeleteQuestionDialogProps {
  questionId: string | null;
  usedBy: string[];
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirms deleting a question, and warns which rules lose a condition. */
export function DeleteQuestionDialog({ questionId, usedBy, onCancel, onConfirm }: Readonly<DeleteQuestionDialogProps>) {
  const { t } = useTranslate();
  return (
    <AlertDialog open={questionId !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {translateOr(t, "ES_PM_ASSESSMENT_DELETE_TITLE", "Delete question")} {questionId}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {usedBy.length > 0
              ? `${translateOr(t, "ES_PM_ASSESSMENT_DELETE_USED_BY", "The rules of these questions use it and will lose that condition:")} ${usedBy.join(", ")}.`
              : translateOr(t, "ES_PM_ASSESSMENT_DELETE_DESCRIPTION", "The question is removed from this draft.")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>{translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}</AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={onConfirm}>
            {translateOr(t, "ES_PM_ASSESSMENT_DELETE", "Delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
