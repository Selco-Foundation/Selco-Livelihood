import { getModuleOverviews } from "@/module-registry";
import {
  hasAnyRole,
  isProjectManager,
  translateOr,
  useAuthStore,
  useTranslate,
  type RoleLike,
} from "@/shared";
import { TopBar } from "@/ui";

const TICKET_HANDLER_ROLES = ["LIVELIHOOD_POC", "LIVELIHOOD_VENDOR", "COMPLAINT_RESOLVER"];

/** Overview subtitle from Figma: PM "Manage Projects", Vendor and POC "Manage tickets", End User
 *  a sentence. Other roles (IR, AMC, admin) have none. */
function overviewSubtitle(
  roles: RoleLike[] | undefined,
  t: ReturnType<typeof useTranslate>["t"],
): string | undefined {
  if (isProjectManager(roles)) {
    return translateOr(t, "ES_PM_MANAGE_PROJECTS", "Manage Projects");
  }
  // An End User login has only the EMPLOYEE and COMPLAINANT roles (same check as IM's isEndUser).
  if (roles?.length && roles.every((role) => role.code === "EMPLOYEE" || role.code === "COMPLAINANT")) {
    return translateOr(
      t,
      "CORE_HOME_END_USER_SUBTITLE",
      "Manage your issue resolution tickets and track your registered assets across the platform.",
    );
  }
  if (hasAnyRole(roles, TICKET_HANDLER_ROLES)) {
    return translateOr(t, "CORE_HOME_MANAGE_TICKETS", "Manage tickets");
  }
  return undefined;
}

export function HomePage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const { kpis, details, actions } = getModuleOverviews();
  const fullName = user?.name ?? user?.userName ?? "";
  const displayName = fullName.trim().split(/\s+/)[0];

  return (
    <div className="space-y-6">
      <TopBar
        title={
          <>
            {translateOr(t, "CORE_HOME_WELCOME", "Welcome")}
            {displayName ? <span>, {displayName}</span> : null}
          </>
        }
        description={overviewSubtitle(user?.roles, t)}
        actions={
          actions.length > 0
            ? actions.map(({ Component, moduleId }) => <Component key={moduleId} />)
            : null
        }
      />
      {kpis.length > 0 ? (
        <div className="flex gap-3 lg:flex-wrap lg:gap-4">
          {kpis.map(({ Component, moduleId }) => (
            <Component key={moduleId} />
          ))}
        </div>
      ) : null}
      {details.map(({ Component, moduleId }) => (
        <Component key={moduleId} />
      ))}
    </div>
  );
}
