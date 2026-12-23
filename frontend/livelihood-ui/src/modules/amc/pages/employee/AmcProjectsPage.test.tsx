import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { useAmcProjects } from "../../hooks/use-amc-projects";
import { AmcProjectsPage } from "./AmcProjectsPage";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-amc-projects", () => ({ useAmcProjects: vi.fn() }));

// Lets a test hold the debounced search value ("" while held) to act inside the debounce window.
const debounce = vi.hoisted(() => ({ hold: false }));
vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    useDebouncedValue: <T,>(value: T) => (debounce.hold ? ("" as T) : value),
  };
});

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
function page() {
  return (
    <QueryClientProvider client={queryClient}>
      <AmcProjectsPage />
    </QueryClientProvider>
  );
}
function renderPage() {
  return render(page());
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1", roles: [{ code: "AMC_REVIEWER" }] } });
  vi.mocked(useAmcProjects).mockReturnValue({
    data: {
      totalCount: 1,
      projects: [
        {
          projectId: "amc-proj-1",
          projectName: "JUS-12345-26-26",
          states: ["Assam"],
          districts: ["Kamrup", "Barpeta"],
          blocks: ["Rangia"],
          pendingCount: 3,
          breachedCount: 1,
          autoApprovedCount: 2,
          reviewerApprovedCount: 0,
          reworkCount: 0,
        },
      ],
    },
    isLoading: false,
  } as never);
});

afterEach(() => {
  debounce.hold = false;
  useAuthStore.setState({ accessToken: null, user: null });
});

describe("AmcProjectsPage", () => {
  it("lists each project with its geography and counts", () => {
    renderPage();

    expect(screen.getByText("JUS-12345-26-26")).toBeInTheDocument();
    expect(screen.getByText("Kamrup, Barpeta")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("opens the project's AMC reports when a row is clicked", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByText("JUS-12345-26-26"));

    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining("/employee/amc/projects/amc-proj-1") });
  });

  it("searches by project name and resets to the first page", async () => {
    renderPage();
    await userEvent.type(screen.getByRole("textbox", { name: "Search project name" }), "JUS-1");
    await waitFor(() =>
      expect(vi.mocked(useAmcProjects)).toHaveBeenLastCalledWith(
        expect.objectContaining({ projectName: "JUS-1", states: [], districts: [], blocks: [], offset: 0 }),
      ),
    );
  });

  it("starts a new name search on the first page even after Next was clicked", async () => {
    vi.mocked(useAmcProjects).mockReturnValue({
      data: {
        totalCount: 25,
        projects: [
          {
            projectId: "amc-proj-1",
            projectName: "JUS-12345-26-26",
            states: [],
            districts: [],
            blocks: [],
            pendingCount: 0,
            breachedCount: 0,
            autoApprovedCount: 0,
            reviewerApprovedCount: 0,
            reworkCount: 0,
          },
        ],
      },
      isLoading: false,
    } as never);
    debounce.hold = true;
    const user = userEvent.setup();
    const view = renderPage();
    await user.type(screen.getByRole("textbox", { name: "Search project name" }), "JUS");
    // Next while the typed name is still pending
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(vi.mocked(useAmcProjects)).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 10 }));
    debounce.hold = false;
    view.rerender(page());
    expect(vi.mocked(useAmcProjects)).toHaveBeenLastCalledWith(expect.objectContaining({ projectName: "JUS", offset: 0 }));
  });
});

