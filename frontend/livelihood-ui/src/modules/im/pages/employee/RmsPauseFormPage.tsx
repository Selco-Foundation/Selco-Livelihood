import {
  contextPath,
  employeeHomePath,
  extractApiErrorMessage,
  translateOr,
  useAuthStore,
  useBoundaryHierarchy,
  useTranslate,
} from "@/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Input,
  Label,
  SearchableSelect,
  toast,
  TopBar,
} from "@/ui";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { useEffect, useState } from "react";
import { RmsPauseHistory } from "../../components/rms/RmsPauseHistory";
import { IM_ROUTES } from "../../constants/routes";
import { useEndUsersInBlock, useManageRmsPause, usePauseState, usePocStateCodes } from "../../hooks/use-rms-pause";
import type { PauseChange } from "../../types/rms-pause";
import { canManageRmsPause } from "../../utils/access";
import { formatEpochToDate } from "../../utils/date-format";
import { childCodes, endOfDayIso, minPauseDate, parentCode, parseInstant, toDateInputValue } from "../../utils/rms-pause";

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

  const [state, setState] = useState(pocStates.length === 1 ? pocStates[0] : "");
  const [district, setDistrict] = useState("");
  const [block, setBlock] = useState("");
  const [facilityId, setFacilityId] = useState(search.facilityId ?? "");
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [confirmResume, setConfirmResume] = useState(false);

  const { data: endUsers = [], isLoading: isEndUsersLoading } = useEndUsersInBlock(block);
  const { data: pauseState } = usePauseState(facilityId);
  const managePause = useManageRmsPause();

  // Opened from the list: walk the facility's boundary up to preselect Block, District and State.
  useEffect(() => {
    if (!search.boundaryCode || !hierarchy) {
      return;
    }
    const blockCode = parentCode(hierarchy.facilities, search.boundaryCode);
    const districtCode = parentCode(hierarchy.blocks, blockCode);
    const stateCode = parentCode(hierarchy.districts, districtCode);
    if (blockCode && districtCode) {
      setBlock(blockCode);
      setDistrict(districtCode);
      if (stateCode) {
        setState(stateCode);
      }
    }
  }, [search.boundaryCode, hierarchy]);

  // An end user who is already paused loads with their current pause, to update or resume it.
  useEffect(() => {
    const pausedUntil = parseInstant(pauseState?.pausedUntil);
    if (pauseState?.isPaused && pausedUntil) {
      setUntil(toDateInputValue(pausedUntil));
      setReason(pauseState.reason ?? "");
    } else {
      setUntil("");
      setReason("");
    }
  }, [pauseState]);

  if (!canManageRmsPause(user?.roles)) {
    return null;
  }

  const listPath = `/${contextPath()}${IM_ROUTES.rmsSettings}`;
  const boundaryName = (code: string) => translateOr(t, `BOUNDARY_${code}`, code);
  const toOptions = (codes: string[]) => codes.map((code) => ({ code, name: boundaryName(code) }));
  const isPaused = Boolean(pauseState?.isPaused);
  const pausedUntil = parseInstant(pauseState?.pausedUntil);
  const minDate = minPauseDate();
  const endUser = endUsers.find((option) => option.code === facilityId);

  const errors = {
    facility: !facilityId ? translateOr(t, "RMS_SELECT_END_USER", "Select an end user") : undefined,
    until: !until
      ? translateOr(t, "RMS_ENTER_PAUSE_UNTIL", "Choose a date")
      : until < minDate
        ? translateOr(t, "RMS_PAUSE_UNTIL_FUTURE", "Choose a date after today")
        : undefined,
    reason: !reason.trim() ? translateOr(t, "RMS_ENTER_REASON", "Enter a reason") : undefined,
  };

  function save(change: PauseChange, successMessage: string) {
    managePause.mutate([change], {
      onSuccess: () => {
        toast.success(successMessage);
        void navigate({ to: listPath });
      },
      onError: (error) => {
        toast.error(
          extractApiErrorMessage(error) ?? translateOr(t, "RMS_UPDATE_FAILED", "Couldn't update RMS auto-generation"),
        );
      },
    });
  }

  function handlePause() {
    setSubmitted(true);
    if (errors.facility || errors.until || errors.reason) {
      return;
    }
    save(
      {
        action: "PAUSE",
        facilityId,
        facilityName: endUser?.facilityName,
        pausedUntil: endOfDayIso(until),
        reason: reason.trim(),
      },
      isPaused
        ? translateOr(t, "RMS_PAUSE_UPDATED", "RMS pause updated")
        : translateOr(t, "RMS_PAUSED_SUCCESS", "RMS paused"),
    );
  }

  function handleResume() {
    setConfirmResume(false);
    save({ action: "RESUME", facilityId }, translateOr(t, "RMS_RESUMED_SUCCESS", "RMS resumed"));
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={translateOr(t, "RMS_PAUSE_TITLE", "Pause RMS auto-generation")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translateOr(t, "RMS_SETTINGS_TITLE", "RMS settings"), to: listPath },
          { label: translateOr(t, "RMS_ACTION_PAUSE", "Pause RMS") },
        ]}
      />

      <div className="livelihood-card space-y-5 p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <SearchableSelect
            label={translateOr(t, "CS_STATE", "State")}
            required
            value={state}
            options={toOptions(pocStates)}
            disabled={pocStates.length <= 1}
            onChange={(option) => {
              setState(option?.code ?? "");
              setDistrict("");
              setBlock("");
              setFacilityId("");
            }}
          />
          <SearchableSelect
            label={translateOr(t, "CS_DISTRICT", "District")}
            required
            value={district}
            options={toOptions(childCodes(hierarchy?.districts, state ? [state] : []))}
            disabled={!state}
            onChange={(option) => {
              setDistrict(option?.code ?? "");
              setBlock("");
              setFacilityId("");
            }}
          />
          <SearchableSelect
            label={translateOr(t, "CS_BLOCK", "Block")}
            required
            value={block}
            options={toOptions(childCodes(hierarchy?.blocks, district ? [district] : []))}
            disabled={!district}
            onChange={(option) => {
              setBlock(option?.code ?? "");
              setFacilityId("");
            }}
          />
          <SearchableSelect
            label={translateOr(t, "RMS_END_USER", "End user")}
            required
            value={facilityId}
            options={endUsers}
            disabled={!block}
            isSearching={isEndUsersLoading && Boolean(block)}
            error={submitted ? errors.facility : undefined}
            onChange={(option) => setFacilityId(option?.code ?? "")}
          />
        </div>

        {isPaused ? (
          <div className="flex items-start gap-2 rounded-md bg-warning px-4 py-3 text-sm text-ink-950">
            <Info className="mt-0.5 size-4 shrink-0 text-warning-foreground" aria-hidden="true" />
            <span>
              {translateOr(t, "RMS_ALREADY_PAUSED", "RMS is already paused for this end user until")}{" "}
              {pausedUntil ? formatEpochToDate(pausedUntil.getTime()) : "-"}
              {pauseState?.reason ? ` (${pauseState.reason})` : ""}.
            </span>
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="rms-pause-until">
              {translateOr(t, "RMS_PAUSE_UNTIL", "Pause until")} *
            </Label>
            <Input
              id="rms-pause-until"
              type="date"
              min={minDate}
              value={until}
              aria-invalid={submitted && Boolean(errors.until)}
              onChange={(event) => setUntil(event.target.value)}
            />
            {submitted && errors.until ? <p className="text-xs text-destructive">{errors.until}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rms-pause-reason">
              {translateOr(t, "RMS_REASON", "Reason")} *
            </Label>
            <Input
              id="rms-pause-reason"
              maxLength={500}
              value={reason}
              aria-invalid={submitted && Boolean(errors.reason)}
              onChange={(event) => setReason(event.target.value)}
            />
            {submitted && errors.reason ? <p className="text-xs text-destructive">{errors.reason}</p> : null}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => void navigate({ to: listPath })}>
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          {isPaused ? (
            <Button variant="outline" disabled={managePause.isPending} onClick={() => setConfirmResume(true)}>
              {translateOr(t, "RMS_ACTION_RESUME", "Resume RMS")}
            </Button>
          ) : null}
          <Button disabled={managePause.isPending} onClick={handlePause}>
            {isPaused
              ? translateOr(t, "RMS_ACTION_UPDATE_PAUSE", "Update pause")
              : translateOr(t, "RMS_ACTION_PAUSE", "Pause RMS")}
          </Button>
        </div>

        {facilityId ? <RmsPauseHistory facilityId={facilityId} /> : null}
      </div>

      <AlertDialog open={confirmResume} onOpenChange={setConfirmResume}>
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
            <AlertDialogAction onClick={handleResume}>
              {translateOr(t, "RMS_ACTION_RESUME", "Resume RMS")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
