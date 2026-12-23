import {
  employeeHomePath,
  translateOr,
  useAuthStore,
  useDebouncedValue,
  useTranslate,
} from "@/shared";
import { Pagination, Skeleton, TopBar } from "@/ui";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  AmcProjectFilter,
  EMPTY_AMC_PROJECT_FILTERS,
  type AmcProjectFilterState,
} from "../../components/AmcProjectFilter";
import { useAmcProjects } from "../../hooks/use-amc-projects";
import { hasAmcReviewerAccess } from "../../utils/access";
import { amcProjectReportsPath } from "../../utils/paths";

function joinOrDash(values: string[]) {
  return values.length ? values.join(", ") : "-";
}

/** Project-Specific view (PRD 5.5.3): one row per project, opening that project's AMC reports. */
export function AmcProjectsPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [pageSize, setPageSize] = useState(10);
  const [filters, setFilters] = useState<AmcProjectFilterState>(EMPTY_AMC_PROJECT_FILTERS);
  const [searchText, setSearchText] = useState("");
  const projectName = useDebouncedValue(searchText).trim();
  // The page belongs to the search it was chosen for: when the debounced name changes, the new
  // search starts on the first page even if Next was clicked while the name was still pending.
  const [paging, setPaging] = useState({ projectName: "", page: 0 });
  const currentPage = paging.projectName === projectName ? paging.page : 0;
  const setCurrentPage = (page: number) => setPaging({ projectName, page });
  const { data, isLoading } = useAmcProjects({
    projectName: projectName || undefined,
    states: filters.states,
    districts: filters.districts,
    blocks: filters.blocks,
    offset: currentPage * pageSize,
    limit: pageSize,
  });
  const projects = data?.projects ?? [];
  const filtered =
    Boolean(projectName) || filters.states.length > 0 || filters.districts.length > 0 || filters.blocks.length > 0;

  if (!hasAmcReviewerAccess(user?.roles)) return null;

  const columns = [
    translateOr(t, "ES_AMC_PROJECT_NAME", "Project name"),
    translateOr(t, "CS_STATE", "State"),
    translateOr(t, "CS_DISTRICT", "District"),
    translateOr(t, "CS_BLOCK", "Block"),
    translateOr(t, "ES_AMC_PENDING_REVIEW", "Pending review"),
    translateOr(t, "ES_AMC_SLA_BREACHED", "SLA Breached"),
    translateOr(t, "ES_AMC_TAB_AUTO_APPROVED", "Auto-Approved"),
  ];

  return (
    <div className="w-full space-y-6">
      <TopBar
        title={translateOr(t, "ES_AMC_PROJECTS", "AMC Projects")}
        breadcrumbs={[
          {
            label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"),
            to: employeeHomePath(),
          },
          { label: translateOr(t, "ES_AMC_PROJECTS", "AMC Projects") },
        ]}
      />

      <AmcProjectFilter
        filters={filters}
        onFilterChange={(next) => {
          setFilters(next);
          setCurrentPage(0);
        }}
        searchText={searchText}
        onSearchTextChange={(text) => {
          setSearchText(text);
          setCurrentPage(0);
        }}
      />

      {isLoading ? (
        <div className="livelihood-card p-6">
          <Skeleton className="h-48 w-full" />
        </div>
      ) : null}
      {!isLoading && projects.length === 0 ? (
        <div className="livelihood-card px-6 py-12 text-center text-sm text-muted-foreground">
          {filtered
            ? translateOr(t, "ES_AMC_NO_PROJECTS_MATCH", "No projects match these filters")
            : translateOr(
                t,
                "ES_AMC_NO_PROJECTS",
                "No projects with AMC reports yet",
              )}
        </div>
      ) : null}
      {!isLoading && projects.length > 0 ? (
        <div className="space-y-4">
          <div className="livelihood-card livelihood-table-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="livelihood-table min-w-[900px]">
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th
                        key={column}
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr
                      key={project.projectId}
                      onClick={() =>
                        void navigate({
                          to: amcProjectReportsPath(project.projectId),
                        })
                      }
                      className="cursor-pointer"
                    >
                      <td className="text-primary">
                        {project.projectName}
                      </td>
                      <td>
                        {joinOrDash(project.states)}
                      </td>
                      <td>
                        {joinOrDash(project.districts)}
                      </td>
                      <td>
                        {joinOrDash(project.blocks)}
                      </td>
                      <td>
                        {project.pendingCount}
                      </td>
                      <td>
                        {project.breachedCount > 0 ? (
                          <span className="livelihood-sla-badge-urgent">
                            {project.breachedCount}
                          </span>
                        ) : (
                          <span className="livelihood-sla-badge-muted">0</span>
                        )}
                      </td>
                      <td>
                        {project.autoApprovedCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination
            currentPage={currentPage}
            totalRecords={data?.totalCount ?? 0}
            pageSizeLimit={pageSize}
            onNextPage={() => setCurrentPage(currentPage + 1)}
            onPrevPage={() => setCurrentPage(Math.max(0, currentPage - 1))}
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(0);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
