import { translateOr, useTranslate } from "@/shared";
import { Skeleton } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { InstallationPlan } from "../../types/installation-plan";
import { irActivitiesPath } from "../../utils/paths";

interface InstallationPlanTableProps {
  plans: InstallationPlan[];
  isLoading: boolean;
}

export function InstallationPlanTable({ plans, isLoading }: InstallationPlanTableProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();

  const columns = [
    { key: "plan", label: translateOr(t, "ES_IR_INSTALLATION_PLAN", "Installation Plan") },
    { key: "endUserSite", label: translateOr(t, "ES_IR_TOTAL_ACTIVITIES", "Activities") },
    { key: "startDate", label: translateOr(t, "ES_IR_START_DATE", "Start Date") },
    { key: "endDate", label: translateOr(t, "ES_IR_END_DATE", "End Date") },
    { key: "pending", label: translateOr(t, "ES_IR_PENDING_REVIEW", "Pending Review") },
    { key: "completion", label: translateOr(t, "ES_IR_COMPLETION", "Completion") },
  ] as const;

  if (isLoading) {
    return (
      <div className="livelihood-card p-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (plans.length === 0) {
    return (
      <div className="livelihood-card px-6 py-16 text-center text-sm text-muted-foreground">
        {translateOr(t, "ES_IR_NO_PLANS", "No installation plans to review")}
      </div>
    );
  }

  return (
    <div className="livelihood-card livelihood-table-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="livelihood-table min-w-[1100px]">
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plans.map((plan) => {
              const entriesPath = irActivitiesPath(plan.planId);

              return (
                <tr
                  key={plan.planId}
                  className="cursor-pointer hover:bg-muted/40"
                  onClick={() => {
                    navigate({ to: entriesPath }).catch(() => {});
                  }}
                >
                  <td>
                    <Link
                      to={entriesPath}
                      className="text-foreground hover:text-primary hover:underline"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {plan.planName}
                    </Link>
                  </td>
                  <td>{plan.totalFacilities}</td>
                  <td>{plan.startDate}</td>
                  <td>{plan.endDate}</td>
                  <td>
                    <span className="livelihood-sla-badge">{plan.pendingReviewCount}</span>
                  </td>
                  <td>{plan.completionRate}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
