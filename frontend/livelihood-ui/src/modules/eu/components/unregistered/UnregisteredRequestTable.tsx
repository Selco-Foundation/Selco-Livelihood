import { translateOr, useTranslate } from "@/shared";
import { Pagination, Skeleton } from "@/ui";
import type { UnregisteredCaller } from "../../types/unregistered-request";
import { formatReceivedAt, languageName } from "../../utils/unregistered-request";
import { UnregisteredStatusBadge } from "./UnregisteredStatusBadge";

interface UnregisteredRequestTableProps {
  readonly callers: UnregisteredCaller[];
  readonly isLoading: boolean;
  readonly currentPage: number;
  readonly totalRecords: number;
  readonly pageSizeLimit: number;
  readonly onSelect: (caller: UnregisteredCaller) => void;
  readonly onNextPage: () => void;
  readonly onPrevPage: () => void;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (size: number) => void;
}

const HEADER_CLASS = "px-5 py-3 text-left text-sm font-semibold text-ink-950";
const CELL_CLASS = "px-5 py-4 text-foreground";

export function UnregisteredRequestTable({
  callers,
  isLoading,
  currentPage,
  totalRecords,
  pageSizeLimit,
  onSelect,
  onNextPage,
  onPrevPage,
  onPageChange,
  onPageSizeChange,
}: UnregisteredRequestTableProps) {
  const { t } = useTranslate();

  if (isLoading) {
    return (
      <div className="livelihood-card p-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {callers.length === 0 ? (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-muted-foreground">
          {translateOr(t, "EU_IVR_NO_UNREGISTERED_USERS", "No calls from unregistered numbers found")}
        </div>
      ) : (
        <div className="livelihood-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className={HEADER_CLASS}>{translateOr(t, "EU_IVR_RECEIVED_ON", "Received On")}</th>
                  <th className={HEADER_CLASS}>{translateOr(t, "EU_IVR_PHONE_NUMBER", "Phone Number")}</th>
                  <th className={HEADER_CLASS}>{translateOr(t, "CS_STATE", "State")}</th>
                  <th className={HEADER_CLASS}>{translateOr(t, "CS_DISTRICT", "District")}</th>
                  <th className={HEADER_CLASS}>{translateOr(t, "EU_IVR_LANGUAGE", "Language")}</th>
                  <th className={HEADER_CLASS}>{translateOr(t, "EU_IVR_QUERY", "Query")}</th>
                  <th className={HEADER_CLASS}>{translateOr(t, "EU_IVR_STATUS", "Status")}</th>
                </tr>
              </thead>
              <tbody>
                {callers.map((caller, index) => (
                  <tr
                    key={caller.id}
                    tabIndex={0}
                    className={
                      "cursor-pointer hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none " +
                      (index % 2 === 1 ? "border-b border-border/70 bg-accent" : "border-b border-border/70")
                    }
                    onClick={() => onSelect(caller)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(caller);
                      }
                    }}
                  >
                    <td className={`${CELL_CLASS} whitespace-nowrap`}>{formatReceivedAt(caller.receivedAt)}</td>
                    <td className={`${CELL_CLASS} font-semibold`}>
                      <div>{caller.phoneNumber || "-"}</div>
                      {caller.enteredPhoneNumber && caller.enteredPhoneNumber !== caller.phoneNumber ? (
                        <div className="text-xs font-normal text-muted-foreground">
                          {translateOr(t, "EU_IVR_ENTERED", "Entered")} {caller.enteredPhoneNumber}
                        </div>
                      ) : null}
                    </td>
                    <td className={CELL_CLASS}>{caller.state ?? "-"}</td>
                    <td className={CELL_CLASS}>{caller.district ?? "-"}</td>
                    <td className={CELL_CLASS}>{languageName(caller.language)}</td>
                    <td className={`${CELL_CLASS} max-w-[320px]`}>
                      <p className="line-clamp-2 wrap-anywhere">{caller.query ?? "-"}</p>
                    </td>
                    <td className={CELL_CLASS}>
                      <UnregisteredStatusBadge status={caller.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {totalRecords > 0 ? (
        <Pagination
          currentPage={currentPage}
          totalRecords={totalRecords}
          pageSizeLimit={pageSizeLimit}
          onNextPage={onNextPage}
          onPrevPage={onPrevPage}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      ) : null}
    </div>
  );
}
