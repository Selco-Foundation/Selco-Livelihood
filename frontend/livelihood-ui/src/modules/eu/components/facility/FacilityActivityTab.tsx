import { componentTypeLabel, extractApiErrorMessage, translateOr, useTranslate } from "@/shared";
import { Pagination, Skeleton } from "@/ui";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { CategoryFilterPopover, type FilterCategoryDef } from "../CategoryFilterPopover";
import { useActivityTypeOptions } from "../../hooks/use-activity-type-options";
import { useFacilityActivities } from "../../hooks/use-facility-activities";
import { EMPTY_ACTIVITY_FILTERS, type ActivityFilters } from "../../types/activity";
import { euActivityDetailPath } from "../../utils/paths";

const DEFAULT_PAGE_SIZE = 10;

interface FacilityActivityTabProps {
  facilityId: string;
  facilityBoundaryCode: string | undefined;
}

export function FacilityActivityTab({ facilityId, facilityBoundaryCode }: FacilityActivityTabProps) {
  const { t } = useTranslate();
  const [filters, setFilters] = useState<ActivityFilters>(EMPTY_ACTIVITY_FILTERS);
  const [pageOffset, setPageOffset] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const { activityTypes } = useActivityTypeOptions();
  const { data, isLoading, isError, error } = useFacilityActivities(
    facilityBoundaryCode,
    filters,
    pageSize,
    pageOffset,
  );

  const categories: FilterCategoryDef[] = [
    { key: "activityCode", label: translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type"), options: activityTypes },
  ];

  function toggleOption(categoryKey: string, code: string) {
    const current = filters.activityCode;
    setFilters({
      ...filters,
      [categoryKey]: current.includes(code) ? current.filter((value) => value !== code) : [...current, code],
    });
    setPageOffset(0);
  }

  const activities = data?.activities ?? [];
  const totalCount = data?.total ?? 0;
  const currentPage = Math.floor(pageOffset / pageSize);

  return (
    <div className="space-y-5">
      <CategoryFilterPopover
        categories={categories}
        selected={filters}
        onToggle={toggleOption}
        onClearAll={() => {
          setFilters(EMPTY_ACTIVITY_FILTERS);
          setPageOffset(0);
        }}
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-destructive wrap-anywhere">
          {extractApiErrorMessage(error) ??
            translateOr(t, "CS_ACTIVITIES_FETCH_FAILED", "Failed to load activities")}
        </div>
      ) : activities.length === 0 ? (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-muted-foreground">
          {translateOr(t, "CS_NO_ACTIVITIES_FOUND", "No activities found")}
        </div>
      ) : (
        <div className="livelihood-card livelihood-table-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="livelihood-table min-w-[900px]">
              <thead>
                <tr>
                  <th>
                    {translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type")}
                  </th>
                  <th>
                    {translateOr(t, "ASSET_TYPE", "Asset Type")}
                  </th>
                  <th>
                    {translateOr(t, "PROJECT_ID", "Project ID")}
                  </th>
                  <th>
                    {translateOr(t, "ACTIVITY_ID", "Activity ID")}
                  </th>
                  <th>
                    {translateOr(t, "ACTIVITY_START_DATE", "Start Date")}
                  </th>
                  <th>
                    {translateOr(t, "ACTIVITY_END_DATE", "End Date")}
                  </th>
                  <th>
                    {translateOr(t, "ACTIVITY_REPORT", "Report")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {activities.map((activity) => {
                  const detailsPath = euActivityDetailPath(facilityId, activity.id);

                  return (
                    <tr
                      key={activity.id}
                    >
                      <td>{activity.activityType || "-"}</td>
                      <td>{componentTypeLabel(activity.componentType, t)}</td>
                      <td>{activity.projectCode || "-"}</td>
                      <td>{activity.fieldPlanCode || "-"}</td>
                      <td>{activity.activityStartDate || "-"}</td>
                      <td>{activity.activityEndDate || "-"}</td>
                      <td>
                        <Link to={detailsPath} className="text-primary hover:underline">
                          {translateOr(t, "VIEW_REPORTS", "View Reports")}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {totalCount > 0 ? (
        <Pagination
          currentPage={currentPage}
          totalRecords={totalCount}
          pageSizeLimit={pageSize}
          onNextPage={() => setPageOffset(pageOffset + pageSize)}
          onPrevPage={() => setPageOffset(Math.max(0, pageOffset - pageSize))}
          onPageChange={(page) => setPageOffset(page * pageSize)}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPageOffset(0);
          }}
        />
      ) : null}
    </div>
  );
}
