import {
  contextPath,
  isProjectManager,
  PROJECT_MANAGER_ROLE,
  translateOr,
  useAuthStore,
  useModuleI18n,
  useTranslate,
} from "@/shared";
import type { AnyRoute } from "@tanstack/react-router";
import { createRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { ClipboardList, FolderKanban } from "lucide-react";
import { PmKpis } from "./components/PmKpis";
import { PmOverview } from "./components/PmOverview";
import { PM_ROUTES } from "./constants/routes";
import { AssessmentFormPage } from "./pages/employee/AssessmentFormPage";
import { AssessmentFormsPage } from "./pages/employee/AssessmentFormsPage";
import { CreateInstallationPlanPage } from "./pages/employee/CreateInstallationPlanPage";
import { CreateProjectPage } from "./pages/employee/CreateProjectPage";
import { EditAmcPage } from "./pages/employee/EditAmcPage";
import { MyProjectsPage } from "./pages/employee/MyProjectsPage";
import { ProjectDetailsPage } from "./pages/employee/ProjectDetailsPage";

export interface CreateProjectRouteSearch {
  projectId?: string;
  step?: number;
}

export interface ProjectDetailsRouteSearch {
  projectId: string;
}

export interface InstallationPlanRouteSearch {
  projectId: string;
  planId?: string;
  step?: number;
}

export interface AssessmentFormRouteSearch {
  formCode: string;
  version: number;
}

export interface EditAmcRouteSearch {
  projectId: string;
  planId: string;
}

function toStepNumber(value: unknown, maxStep: number): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= maxStep ? parsed : undefined;
}

/**
 * Parent route component for all PM pages.
 * Blocks rendering until the rainmaker-pm translation module is loaded
 * (either from localStorage cache or fetched from the API on first visit).
 */
function PmModuleWrapper() {
  const { isLoading } = useModuleI18n("pm");
  const { t } = useTranslate();

  if (isLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center text-sm text-muted-foreground">
        {translateOr(t, "CORE_COMMON_LOADING", "Loading...")}
      </div>
    );
  }

  return <Outlet />;
}

function createPmRoutes(employeeLayoutRoute: AnyRoute) {
  const basePath = contextPath();
  const pmRootPath = `/${basePath}${PM_ROUTES.pmRoot}`;
  const myProjectsPath = `/${basePath}${PM_ROUTES.myProjects}`;
  const createProjectPath = `/${basePath}${PM_ROUTES.createProject}`;
  const projectDetailsPath = `/${basePath}${PM_ROUTES.projectDetails}`;
  const createInstallationPlanPath = `/${basePath}${PM_ROUTES.createInstallationPlan}`;
  const editAmcPath = `/${basePath}${PM_ROUTES.editAmc}`;
  const assessmentFormsPath = `/${basePath}${PM_ROUTES.assessmentForms}`;
  const assessmentFormPath = `/${basePath}${PM_ROUTES.assessmentForm}`;
  const homePath = `/${basePath}/employee`;

  // Parent route — loads rainmaker-pm translations and gates the whole PM
  // subtree behind the PROJECT_MANAGER role before any PM page renders.
  const pmParentRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    id: "pm-module",
    component: PmModuleWrapper,
    beforeLoad: () => {
      const user = useAuthStore.getState().user;
      if (!isProjectManager(user?.roles)) {
        throw redirect({ to: homePath });
      }
    },
  });

  const pmIndexRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: pmRootPath,
    // TanStack Router's fuzzy matching runs this beforeLoad for any
    // unmatched path under pmRootPath too, not just the exact path — without
    // this guard it would hijack those into the projects list instead of
    // letting the app's not-found handling (redirect to Overview) take over.
    beforeLoad: ({ location }) => {
      if (location.pathname !== pmRootPath) {
        throw notFound();
      }
      throw redirect({ to: myProjectsPath });
    },
  });

  const myProjectsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: myProjectsPath,
    component: MyProjectsPage,
  });

  const createProjectRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: createProjectPath,
    validateSearch: (search: Record<string, unknown>): CreateProjectRouteSearch => ({
      projectId: typeof search.projectId === "string" ? search.projectId : undefined,
      step: toStepNumber(search.step, 3),
    }),
    component: CreateProjectPage,
  });

  const projectDetailsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: projectDetailsPath,
    validateSearch: (search: Record<string, unknown>): ProjectDetailsRouteSearch => ({
      projectId: typeof search.projectId === "string" ? search.projectId : "",
    }),
    component: ProjectDetailsPage,
  });

  const createInstallationPlanRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: createInstallationPlanPath,
    validateSearch: (search: Record<string, unknown>): InstallationPlanRouteSearch => ({
      projectId: typeof search.projectId === "string" ? search.projectId : "",
      planId: typeof search.planId === "string" ? search.planId : undefined,
      step: toStepNumber(search.step, 4),
    }),
    component: CreateInstallationPlanPage,
  });

  const editAmcRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: editAmcPath,
    validateSearch: (search: Record<string, unknown>): EditAmcRouteSearch => ({
      projectId: typeof search.projectId === "string" ? search.projectId : "",
      planId: typeof search.planId === "string" ? search.planId : "",
    }),
    component: EditAmcPage,
  });

  const assessmentFormsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: assessmentFormsPath,
    component: AssessmentFormsPage,
  });

  const assessmentFormRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: assessmentFormPath,
    validateSearch: (search: Record<string, unknown>): AssessmentFormRouteSearch => ({
      formCode: typeof search.formCode === "string" ? search.formCode : "",
      version: Number.isInteger(Number(search.version)) && Number(search.version) > 0 ? Number(search.version) : 0,
    }),
    component: AssessmentFormPage,
  });

  return {
    routes: [
      pmParentRoute,
      pmIndexRoute,
      myProjectsRoute,
      createProjectRoute,
      projectDetailsRoute,
      createInstallationPlanRoute,
      editAmcRoute,
      assessmentFormsRoute,
      assessmentFormRoute,
    ],
    navItems: [
      {
        id: "pm-my-projects",
        label: "My Projects",
        labelKey: "ES_PM_MY_PROJECTS",
        to: myProjectsPath,
        icon: FolderKanban,
        matchPrefixes: [createProjectPath],
        roles: [PROJECT_MANAGER_ROLE],
      },
      {
        id: "pm-assessment-forms",
        label: "Assessment Forms",
        labelKey: "ES_PM_ASSESSMENT_FORMS",
        to: assessmentFormsPath,
        icon: ClipboardList,
        matchPrefixes: [assessmentFormPath],
        roles: [PROJECT_MANAGER_ROLE],
      },
    ],
  };
}

export function createPmModule(_rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const { routes, navItems } = createPmRoutes(employeeLayoutRoute);

  return {
    id: "pm",
    order: 0,
    routes,
    navItems,
    overview: { kpis: PmKpis, actions: PmOverview },
  };
}
