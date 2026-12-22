import { translateOr, useTranslate } from "@/shared";
import { Pagination, Skeleton } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { Organisation } from "../../types/organisation";
import { orgDetailPath } from "../../utils/paths";
import { OrgStatusBadge } from "../OrgStatusBadge";

interface OrganisationTableProps {
  organisations: Organisation[];
  isLoading: boolean;
  isSearching: boolean;
  currentPage: number;
  totalRecords: number;
  pageSizeLimit: number;
  onNextPage: () => void;
  onPrevPage: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}


export function OrganisationTable({
  organisations,
  isLoading,
  isSearching,
  currentPage,
  totalRecords,
  pageSizeLimit,
  onNextPage,
  onPrevPage,
  onPageChange,
  onPageSizeChange,
}: OrganisationTableProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="livelihood-card p-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {organisations.length === 0 ? (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-muted-foreground">
          {isSearching
            ? translateOr(t, "ORG_NO_SEARCH_RESULTS", "No organisations match your search")
            : translateOr(t, "CS_NO_ORGANIZATIONS_FOUND", "No organisations found")}
        </div>
      ) : (
        <div className="livelihood-card livelihood-table-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="livelihood-table min-w-[720px]">
              <thead>
                <tr>
                  <th>{translateOr(t, "ORG_NAME", "Organisation Name")}</th>
                  <th>{translateOr(t, "ORG_CODE", "Organisation Code")}</th>
                  <th>{translateOr(t, "ORG_STATUS", "Status")}</th>
                  <th>{translateOr(t, "ORG_POC_NAME", "PoC Name")}</th>
                </tr>
              </thead>
              <tbody>
                {organisations.map((organisation) => {
                  const detailPath = orgDetailPath(organisation.id);
                  return (
                    <tr
                      key={organisation.id}
                      className="cursor-pointer"
                      onClick={() => {
                        navigate({ to: detailPath }).catch(() => {});
                      }}
                    >
                      <td>
                        <Link
                          to={detailPath}
                          className="hover:underline"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {organisation.name || "-"}
                        </Link>
                      </td>
                      <td>{organisation.code || "-"}</td>
                      <td>
                        <OrgStatusBadge status={organisation.status} />
                      </td>
                      <td>{organisation.pocName || "-"}</td>
                    </tr>
                  );
                })}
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
