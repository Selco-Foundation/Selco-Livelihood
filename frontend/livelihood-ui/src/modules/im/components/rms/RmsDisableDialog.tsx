import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from "@/ui";
import { useState } from "react";
import { minPauseDate } from "../../utils/rms-pause";

interface RmsDisableDialogProps {
  open: boolean;
  count: number;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  /** `until` is the chosen local date (yyyy-MM-dd). */
  onConfirm: (until: string, reason: string) => void;
}

/** Asks how long to disable RMS auto-generation for the selected end users, and why. */
export function RmsDisableDialog({ open, count, isSubmitting, onOpenChange, onConfirm }: RmsDisableDialogProps) {
  const { t } = useTranslate();
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");
  const minDate = minPauseDate();
  const isValid = until !== "" && until >= minDate;

  function handleOpenChange(next: boolean) {
    if (!next) {
      setUntil("");
      setReason("");
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{translateOr(t, "RMS_DISABLE_TITLE", "Disable RMS auto-generation")}</DialogTitle>
          <DialogDescription>
            {translateOr(
              t,
              "RMS_DISABLE_DESCRIPTION",
              "No RMS ticket will be raised for the selected end users until the chosen date.",
            )}{" "}
            ({count} {translateOr(t, "RMS_SELECTED_END_USERS", "selected")})
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rms-disable-until">{translateOr(t, "RMS_DISABLE_UNTIL", "Disable until")}</Label>
            <Input
              id="rms-disable-until"
              type="date"
              min={minDate}
              value={until}
              onChange={(event) => setUntil(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rms-disable-reason">{translateOr(t, "RMS_DISABLE_REASON", "Reason")}</Label>
            <Input
              id="rms-disable-reason"
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isSubmitting}>
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button onClick={() => onConfirm(until, reason.trim())} disabled={!isValid || isSubmitting}>
            {translateOr(t, "RMS_ACTION_DISABLE", "Disable")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
