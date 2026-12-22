import { translateOr, useTranslate } from "@/shared";
import { Pagination, Skeleton } from "@/ui";
import type { UnregisteredCaller } from "../../types/unregistered-request";
import { formatReceivedAt, languageName } from "../../utils/unregistered-request";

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
        <div className="livelihood-card livelihood-table-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="livelihood-table min-w-[960px]">
              <thead>
                <tr>
                  <th>{translateOr(t, "EU_IVR_RECEIVED_ON", "Received On")}</th>
                  <th>{translateOr(t, "EU_IVR_PHONE_NUMBER", "Phone Number")}</th>
                  <th>{translateOr(t, "CS_STATE", "State")}</th>
                  <th>{translateOr(t, "CS_DISTRICT", "District")}</th>
                  <th>{translateOr(t, "EU_IVR_LANGUAGE", "Language")}</th>
                  <th>{translateOr(t, "EU_IVR_QUERY", "Query")}</th>
                </tr>
              </thead>
              <tbody>
                {callers.map((caller) => (
                  <tr
                    key={caller.id}
                    tabIndex={0}
                    className="cursor-pointer hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                    onClick={() => onSelect(caller)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(caller);
                      }
                    }}
                  >
                    <td className="whitespace-nowrap">{formatReceivedAt(caller.receivedAt)}</td>
                    <td>
                      <div>{caller.phoneNumber || "-"}</div>
                      {caller.enteredPhoneNumber && caller.enteredPhoneNumber !== caller.phoneNumber ? (
                        <div className="text-xs font-normal text-muted-foreground">
                          {translateOr(t, "EU_IVR_ENTERED", "Entered")} {caller.enteredPhoneNumber}
                        </div>
                      ) : null}
                    </td>
                    <td>{caller.state ?? "-"}</td>
                    <td>{caller.district ?? "-"}</td>
                    <td>{languageName(caller.language)}</td>
                    <td className="max-w-[380px]">
                      <p className="line-clamp-2 wrap-anywhere">{caller.query ?? "-"}</p>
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
