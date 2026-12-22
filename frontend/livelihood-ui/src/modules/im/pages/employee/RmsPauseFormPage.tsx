import {
  contextPath,
  employeeHomePath,
  extractApiErrorMessage,
  translateOr,
  useAuthStore,
  useBoundaryHierarchy,
  useTranslate,
} from "@/shared";
import { Button, Input, Label, RequiredMark, toast, TopBar } from "@/ui";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RmsEndUserPicker, type EndUserSelection } from "../../components/rms/RmsEndUserPicker";
import { RmsPausedNotice } from "../../components/rms/RmsPausedNotice";
import { RmsPauseHistory } from "../../components/rms/RmsPauseHistory";
import { RmsResumeConfirmDialog } from "../../components/rms/RmsResumeConfirmDialog";
import { IM_ROUTES } from "../../constants/routes";
import { useEndUsersInBlock, useManageRmsPause, usePauseState, usePocStateCodes } from "../../hooks/use-rms-pause";
import type { PauseChange } from "../../types/rms-pause";
import { canManageRmsPause } from "../../utils/access";
import {
  boundaryPathOf,
  endOfDayIso,
  minPauseDate,
  parseInstant,
  toDateInputValue,
  validatePauseForm,
} from "../../utils/rms-pause";

export interface RmsPauseRouteSearch {
  /** Opened from the paused list: the end user to show, and its facility boundary to preselect the dropdowns. */
  facilityId?: string;
  boundaryCode?: string;
}

/**
 * Pause, update or resume RMS auto-generation for one end user, picked through State → District → Block →
 * End user. An end user who is already paused loads with their current date and reason.
 */
export function RmsPauseFormPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const search = useSearch({ strict: false }) as RmsPauseRouteSearch;
  const pocStates = usePocStateCodes();
  const { data: hierarchy } = useBoundaryHierarchy();

  const [selection, setSelection] = useState<EndUserSelection>({
    state: pocStates.length === 1 ? pocStates[0] : "",
    district: "",
    block: "",
    facilityId: search.facilityId ?? "",
  });
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [confirmResume, setConfirmResume] = useState(false);

  const { data: endUsers = [], isLoading: isEndUsersLoading } = useEndUsersInBlock(selection.block);
  const { data: pauseState } = usePauseState(selection.facilityId);
  const managePause = useManageRmsPause();

  // Opened from the list: walk the facility's boundary up to preselect Block, District and State.
  useEffect(() => {
    const path = boundaryPathOf(search.boundaryCode, hierarchy);
    const { block, district } = path;
    if (!block || !district) {
      return;
    }
    // Keep the same object when nothing changes, so this effect can't re-render in a loop.
    setSelection((current) => {
      const state = path.state ?? current.state;
      if (current.block === block && current.district === district && current.state === state) {
        return current;
      }
      return { ...current, state, district, block };
    });
  }, [search.boundaryCode, hierarchy]);

  // An end user who is already paused loads with their current pause, to update or resume it.
  useEffect(() => {
    const pausedUntil = pauseState?.isPaused ? parseInstant(pauseState.pausedUntil) : null;
    setUntil(pausedUntil ? toDateInputValue(pausedUntil) : "");
    setReason(pausedUntil ? (pauseState?.reason ?? "") : "");
  }, [pauseState]);

  if (!canManageRmsPause(user?.roles)) {
    return null;
  }

  const translate = (key: string, fallback: string) => translateOr(t, key, fallback);
  const listPath = `/${contextPath()}${IM_ROUTES.rmsSettings}`;
  const isPaused = Boolean(pauseState?.isPaused);
  const minDate = minPauseDate();
  const { facilityId } = selection;
  const errors = validatePauseForm({ facilityId, until, reason }, minDate, translate);
  const shownErrors = submitted ? errors : {};

  function save(change: PauseChange, successMessage: string) {
    managePause.mutate(change, {
      onSuccess: () => {
        toast.success(successMessage);
        void navigate({ to: listPath });
      },
      onError: (error) => {
        toast.error(extractApiErrorMessage(error) ?? translate("RMS_UPDATE_FAILED", "Couldn't update RMS auto-generation"));
      },
    });
  }

  function handlePause() {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) {
      return;
    }
    const successMessage = isPaused
      ? translate("RMS_PAUSE_UPDATED", "RMS pause updated")
      : translate("RMS_PAUSED_SUCCESS", "RMS paused");
    save(
      {
        action: "PAUSE",
        facilityId,
        facilityName: endUsers.find((option) => option.code === facilityId)?.facilityName,
        pausedUntil: endOfDayIso(until),
        reason: reason.trim(),
      },
      successMessage,
    );
  }

  function handleResume() {
    setConfirmResume(false);
    save({ action: "RESUME", facilityId }, translate("RMS_RESUMED_SUCCESS", "RMS resumed"));
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={translate("RMS_PAUSE_TITLE", "Pause RMS auto-generation")}
        breadcrumbs={[
          { label: translate("CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translate("RMS_SETTINGS_TITLE", "RMS settings"), to: listPath },
          { label: translate("RMS_ACTION_PAUSE", "Pause RMS") },
        ]}
      />

      <div className="livelihood-card space-y-5 p-6">
        <RmsEndUserPicker
          value={selection}
          onChange={setSelection}
          pocStates={pocStates}
          hierarchy={hierarchy}
          endUsers={endUsers}
          isEndUsersLoading={isEndUsersLoading}
          facilityError={shownErrors.facility}
        />

        {isPaused ? (
          <RmsPausedNotice pausedUntil={parseInstant(pauseState?.pausedUntil)} reason={pauseState?.reason} />
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="mb-1" htmlFor="rms-pause-until">{translate("RMS_PAUSE_UNTIL", "Pause until")}<RequiredMark /></Label>
            <Input
              id="rms-pause-until"
              type="date"
              min={minDate}
              value={until}
              aria-invalid={Boolean(shownErrors.until)}
              onChange={(event) => setUntil(event.target.value)}
            />
            {shownErrors.until ? <p className="text-xs text-destructive">{shownErrors.until}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label className="mb-1" htmlFor="rms-pause-reason">{translate("RMS_REASON", "Reason")}<RequiredMark /></Label>
            <Input
              id="rms-pause-reason"
              maxLength={500}
              value={reason}
              aria-invalid={Boolean(shownErrors.reason)}
              onChange={(event) => setReason(event.target.value)}
            />
            {shownErrors.reason ? <p className="text-xs text-destructive">{shownErrors.reason}</p> : null}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => void navigate({ to: listPath })}>
            {translate("CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          {isPaused ? (
            <Button variant="outline" disabled={managePause.isPending} onClick={() => setConfirmResume(true)}>
              {translate("RMS_ACTION_RESUME", "Resume RMS")}
            </Button>
          ) : null}
          <Button disabled={managePause.isPending} onClick={handlePause}>
            {isPaused ? translate("RMS_ACTION_UPDATE_PAUSE", "Update pause") : translate("RMS_ACTION_PAUSE", "Pause RMS")}
          </Button>
        </div>

        {facilityId ? <RmsPauseHistory facilityId={facilityId} /> : null}
      </div>

      <RmsResumeConfirmDialog open={confirmResume} onOpenChange={setConfirmResume} onConfirm={handleResume} />
    </div>
  );
}
