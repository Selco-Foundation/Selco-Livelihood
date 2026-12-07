import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn();
let mockSearch: { facilityId?: string; boundaryCode?: string } = {};

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useSearch: () => mockSearch,
}));

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  const user = { uuid: "poc-1", roles: [{ code: "LIVELIHOOD_POC" }] };
  return {
    ...actual,
    useTranslate: () => ({ t: (key: string) => key }),
    useAuthStore: (selector: (state: { user: typeof user }) => unknown) => selector({ user }),
    useBoundaryHierarchy: () => ({
      data: {
        states: [{ code: "IN_KA", parentCode: "IN" }],
        districts: [{ code: "IN_KA_KOPPAL", parentCode: "IN_KA" }],
        blocks: [{ code: "IN_KA_KOPPAL_GVT", parentCode: "IN_KA_KOPPAL" }],
        facilities: [{ code: "IN_KA_KOPPAL_GVT_F1", parentCode: "IN_KA_KOPPAL_GVT" }],
      },
    }),
  };
});

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return {
    ...actual,
    TopBar: ({ title }: { title: React.ReactNode }) => <h1>{title}</h1>,
    toast: { success: vi.fn(), error: vi.fn() },
  };
});

const mockMutate = vi.fn();
vi.mock("../../hooks/use-rms-pause", () => ({
  usePocStateCodes: () => ["IN_KA"],
  useEndUsersInBlock: () => ({
    data: [{ code: "ED/1", name: "Priya (ED/1)", facilityName: "Priya", boundaryCode: "IN_KA_KOPPAL_GVT_F1" }],
    isLoading: false,
  }),
  usePauseState: vi.fn(),
  useManageRmsPause: () => ({ mutate: mockMutate, isPending: false }),
  useRmsPauseHistory: () => ({ data: [], isLoading: false, isError: false }),
}));

import { usePauseState } from "../../hooks/use-rms-pause";
import { RmsPauseFormPage } from "./RmsPauseFormPage";

describe("RmsPauseFormPage", () => {
  beforeEach(() => {
    mockMutate.mockReset();
    mockSearch = {};
    vi.mocked(usePauseState).mockReturnValue({ data: undefined } as ReturnType<typeof usePauseState>);
  });

  it("asks for an end user, a date and a reason before pausing", () => {
    render(<RmsPauseFormPage />);

    fireEvent.click(screen.getByRole("button", { name: "Pause RMS" }));

    expect(screen.getByText("Choose a date")).toBeInTheDocument();
    expect(screen.getByText("Enter a reason")).toBeInTheDocument();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("loads a paused end user from the list and updates the pause", () => {
    mockSearch = { facilityId: "ED/1", boundaryCode: "IN_KA_KOPPAL_GVT_F1" };
    vi.mocked(usePauseState).mockReturnValue({
      data: { facilityId: "ED/1", isPaused: true, pausedUntil: "2099-12-31T18:29:59Z", reason: "Vendor visit" },
    } as ReturnType<typeof usePauseState>);

    render(<RmsPauseFormPage />);

    expect(screen.getByText(/RMS is already paused for this end user until/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Reason/)).toHaveValue("Vendor visit");

    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Site closed" } });
    fireEvent.click(screen.getByRole("button", { name: "Update pause" }));

    expect(mockMutate).toHaveBeenCalledWith(
      [expect.objectContaining({ action: "PAUSE", facilityId: "ED/1", reason: "Site closed" })],
      expect.anything(),
    );
  });

  it("resumes a paused end user after confirmation", () => {
    mockSearch = { facilityId: "ED/1", boundaryCode: "IN_KA_KOPPAL_GVT_F1" };
    vi.mocked(usePauseState).mockReturnValue({
      data: { facilityId: "ED/1", isPaused: true, pausedUntil: "2099-12-31T18:29:59Z", reason: "Vendor visit" },
    } as ReturnType<typeof usePauseState>);

    render(<RmsPauseFormPage />);
    fireEvent.click(screen.getByRole("button", { name: "Resume RMS" }));
    expect(mockMutate).not.toHaveBeenCalled();

    const confirm = screen.getAllByRole("button", { name: "Resume RMS" }).at(-1)!;
    fireEvent.click(confirm);

    expect(mockMutate).toHaveBeenCalledWith([{ action: "RESUME", facilityId: "ED/1" }], expect.anything());
  });
});
