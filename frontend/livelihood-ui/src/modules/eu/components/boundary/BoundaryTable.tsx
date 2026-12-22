import { translateOr, useTranslate } from "@/shared";
import { Pagination, Skeleton } from "@/ui";
import { boundaryDisplayName } from "../../utils/boundary";
import type { BoundaryRow } from "../../types/boundary";

interface BoundaryTableProps {
  boundaries: BoundaryRow[];
  isLoading: boolean;
  currentPage: number;
  totalRecords: number;
  pageSizeLimit: number;
  onNextPage: () => void;
  onPrevPage: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function BoundaryTable({
  boundaries,
  isLoading,
  currentPage,
  totalRecords,
  pageSizeLimit,
  onNextPage,
  onPrevPage,
  onPageChange,
  onPageSizeChange,
}: BoundaryTableProps) {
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
      {boundaries.length === 0 ? (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-muted-foreground">
          {translateOr(t, "CORE_COMMON_NO_BOUNDARIES_FOUND", "No boundaries found")}
        </div>
      ) : (
        <div className="livelihood-card livelihood-table-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="livelihood-table min-w-[800px]">
              <thead>
                <tr>
                  <th>
                    {translateOr(t, "CS_COUNTRY", "Country")}
                  </th>
                  <th>
                    {translateOr(t, "CS_STATE", "State")}
                  </th>
                  <th>
                    {translateOr(t, "CS_DISTRICT", "District")}
                  </th>
                  <th>
                    {translateOr(t, "CS_BLOCK", "Block")}
                  </th>
                  <th>
                    {translateOr(t, "CS_CODE", "Code")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {boundaries.map((boundary) => (
                  <tr
                    key={boundary.code}
                  >
                    <td>
                      {boundary.countryCode ? boundaryDisplayName(boundary.countryCode, t) : "-"}
                    </td>
                    <td>
                      {boundary.stateCode ? boundaryDisplayName(boundary.stateCode, t) : "-"}
                    </td>
                    <td>
                      {boundary.districtCode ? boundaryDisplayName(boundary.districtCode, t) : "-"}
                    </td>
                    <td>
                      {boundary.blockCode ? boundaryDisplayName(boundary.blockCode, t) : "-"}
                    </td>
                    <td>{boundary.code || "-"}</td>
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
