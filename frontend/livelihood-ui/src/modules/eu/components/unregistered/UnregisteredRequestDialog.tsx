import { translateOr, useTranslate } from "@/shared";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Skeleton } from "@/ui";
import { Download } from "lucide-react";
import { useRecordingUrl } from "../../hooks/use-unregistered-requests";
import type { UnregisteredCaller } from "../../types/unregistered-request";
import { formatReceivedAt, languageName } from "../../utils/unregistered-request";
import { UnregisteredStatusBadge } from "./UnregisteredStatusBadge";

interface UnregisteredRequestDialogProps {
  readonly caller: UnregisteredCaller | null;
  readonly onClose: () => void;
}

function DetailRow({ label, children }: { readonly label: string; readonly children: React.ReactNode }) {
  return (
    <div className="space-y-0.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground wrap-anywhere">{children}</dd>
    </div>
  );
}

function Recording({ fileStoreId }: { readonly fileStoreId: string | undefined }) {
  const { t } = useTranslate();
  const { data: url, isLoading, isError } = useRecordingUrl(fileStoreId);

  if (!fileStoreId) {
    return (
      <p className="text-sm text-muted-foreground">
        {translateOr(t, "EU_IVR_NO_RECORDING", "No recording available")}
      </p>
    );
  }
  if (isLoading) {
    return <Skeleton className="h-10 w-full" />;
  }
  if (isError || !url) {
    return (
      <p className="text-sm text-destructive">
        {translateOr(t, "EU_IVR_RECORDING_LOAD_FAILED", "Could not load the recording")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <audio controls preload="metadata" src={url} className="w-full" aria-label={translateOr(t, "EU_IVR_RECORDING", "Recording")}>
        <track kind="captions" />
      </audio>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        download
        className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <Download className="size-4" />
        {translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
      </a>
    </div>
  );
}

function Transcript({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-sm font-semibold text-foreground">{label}</h3>
      <p className="whitespace-pre-wrap rounded-md border border-border bg-muted/30 p-3 text-sm text-foreground wrap-anywhere">
        {value}
      </p>
    </div>
  );
}

export function UnregisteredRequestDialog({ caller, onClose }: UnregisteredRequestDialogProps) {
  const { t } = useTranslate();
  const yes = translateOr(t, "CORE_COMMON_YES", "Yes");
  const no = translateOr(t, "CORE_COMMON_NO", "No");
  const showEnglish = Boolean(caller?.transcriptEnglish && caller.transcriptEnglish !== caller.transcriptOriginal);

  return (
    <Dialog open={Boolean(caller)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{translateOr(t, "EU_IVR_CALLER_DETAILS", "Caller Details")}</DialogTitle>
          <DialogDescription>{caller ? formatReceivedAt(caller.receivedAt) : null}</DialogDescription>
        </DialogHeader>
        {caller ? (
          <div className="space-y-5">
            <dl className="grid gap-4 sm:grid-cols-3">
              <DetailRow label={translateOr(t, "EU_IVR_PHONE_NUMBER", "Phone Number")}>{caller.phoneNumber || "-"}</DetailRow>
              <DetailRow label={translateOr(t, "EU_IVR_ENTERED_NUMBER", "Entered Number")}>
                {caller.enteredPhoneNumber ?? "-"}
              </DetailRow>
              <DetailRow label={translateOr(t, "EU_IVR_KNOWS_SELCO", "Knows SELCO")}>
                {caller.knowsSelco === undefined ? "-" : caller.knowsSelco ? yes : no}
              </DetailRow>
              <DetailRow label={translateOr(t, "CS_STATE", "State")}>{caller.state ?? "-"}</DetailRow>
              <DetailRow label={translateOr(t, "CS_DISTRICT", "District")}>{caller.district ?? "-"}</DetailRow>
              <DetailRow label={translateOr(t, "EU_IVR_PINCODE", "PIN Code")}>{caller.pincode ?? "-"}</DetailRow>
              <DetailRow label={translateOr(t, "EU_IVR_LANGUAGE", "Language")}>{languageName(caller.language)}</DetailRow>
              <DetailRow label={translateOr(t, "EU_IVR_STATUS", "Status")}>
                <UnregisteredStatusBadge status={caller.status} />
              </DetailRow>
              {caller.failureReason ? (
                <DetailRow label={translateOr(t, "EU_IVR_FAILURE_REASON", "Failure Reason")}>{caller.failureReason}</DetailRow>
              ) : null}
            </dl>

            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-foreground">{translateOr(t, "EU_IVR_RECORDING", "Recording")}</h3>
              <Recording fileStoreId={caller.recordingFileStoreId} />
            </div>

            {caller.transcriptOriginal ? (
              <Transcript label={translateOr(t, "EU_IVR_TRANSCRIPT", "Transcript")} value={caller.transcriptOriginal} />
            ) : null}
            {showEnglish ? (
              <Transcript
                label={translateOr(t, "EU_IVR_TRANSCRIPT_ENGLISH", "Transcript (English)")}
                value={caller.transcriptEnglish!}
              />
            ) : null}
            {!caller.transcriptOriginal && !caller.transcriptEnglish ? (
              <p className="text-sm text-muted-foreground">
                {translateOr(t, "EU_IVR_NO_TRANSCRIPT", "No transcript available")}
              </p>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
