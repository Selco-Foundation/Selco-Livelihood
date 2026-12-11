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
} from "@/ui";

interface RmsResumeConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function RmsResumeConfirmDialog({ open, onOpenChange, onConfirm }: Readonly<RmsResumeConfirmDialogProps>) {
  const { t } = useTranslate();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{translateOr(t, "RMS_RESUME_CONFIRM_TITLE", "Resume RMS auto-generation?")}</AlertDialogTitle>
          <AlertDialogDescription>
            {translateOr(
              t,
              "RMS_RESUME_CONFIRM_DESCRIPTION",
              "RMS tickets will be raised again for this end user from the next run.",
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{translateOr(t, "RMS_ACTION_RESUME", "Resume RMS")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
