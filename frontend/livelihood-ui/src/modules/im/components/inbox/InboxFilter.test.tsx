import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore, useJurisdictionBoundary } from "@/shared";
import type { ImInboxFilters } from "../../types/inbox";
import { InboxFilter } from "./InboxFilter";
import { useImTicketFilterCodes } from "../../hooks/use-im-inbox-summary";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, useJurisdictionBoundary: vi.fn() };
});

vi.mock("../../hooks/use-im-inbox-summary", () => ({
  useImTicketFilterCodes: vi.fn(),
}));

// Radix Popover/Sheet/ScrollArea rely on pointer-capture and scroll APIs
// jsdom doesn't implement; stub them so the triggers can be opened via userEvent.
beforeEach(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture ?? (() => {});
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture ?? (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
});

const boundaryFixture = {
  states: [{ code: "ST1" }, { code: "ST2" }],
  districts: [
    { code: "D1", parentCode: "ST1" },
    { code: "D2", parentCode: "ST1" },
    { code: "D3", parentCode: "ST2" },
  ],
  blocks: [
    { code: "B1", parentCode: "D1" },
    { code: "B2", parentCode: "D3" },
  ],
  facilities: [
    { code: "FA1", parentCode: "B1" },
    { code: "FA2", parentCode: "B2" },
  ],
};

const filterCodesFixture = { facilityCodes: ["FA1", "FA2"], assetCodes: ["SOLAR", "MACHINE"] };

function renderFilter(overrides: Partial<React.ComponentProps<typeof InboxFilter>> = {}) {
  const onFilterChange = vi.fn();
  const props: React.ComponentProps<typeof InboxFilter> = {
    searchParams: {},
    onFilterChange,
    ...overrides,
  };
  const result = render(<InboxFilter {...props} />);
  return { ...result, onFilterChange };
}

function lastCall(onFilterChange: ReturnType<typeof vi.fn>): ImInboxFilters {
  return onFilterChange.mock.calls.at(-1)![0] as ImInboxFilters;
}

async function openDesktopFilters(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByText("Filters"));
}

describe("InboxFilter", () => {
  beforeEach(() => {
    vi.mocked(useJurisdictionBoundary).mockReturnValue({ data: boundaryFixture } as never);
    vi.mocked(useImTicketFilterCodes).mockReturnValue({ data: filterCodesFixture } as never);
    useAuthStore.setState({ user: { uuid: "user-1", roles: [{ code: "VIEWER" }] } });
  });

  describe("category switching", () => {
    it("shows the Asset category's options by default", async () => {
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      expect(screen.getByText("MACHINE")).toBeInTheDocument();
      expect(screen.getByText("SOLAR")).toBeInTheDocument();
      expect(screen.queryByText("ST1")).not.toBeInTheDocument();
    });

    it("switches to State, District, Block, End User (facility), and Ticket Status", async () => {
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      await user.click(screen.getByRole("button", { name: "State" }));
      expect(screen.getByText("ST1")).toBeInTheDocument();
      expect(screen.getByText("ST2")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "District" }));
      expect(screen.getByText("D1")).toBeInTheDocument();
      expect(screen.getByText("D3")).toBeInTheDocument();
      expect(screen.queryByText("ST1")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Block" }));
      expect(screen.getByText("B1")).toBeInTheDocument();
      expect(screen.getByText("B2")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "End User" }));
      expect(screen.getByText("FA1")).toBeInTheDocument();
      expect(screen.getByText("FA2")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Ticket Status" }));
      expect(screen.getByText("RESOLVED")).toBeInTheDocument();
      expect(screen.queryByText("FA1")).not.toBeInTheDocument();
    });

    it("hides the State/District/Block/End User categories for an end user", async () => {
      useAuthStore.setState({ user: { uuid: "user-1", roles: [{ code: "COMPLAINANT" }] } });
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      expect(screen.queryByRole("button", { name: "State" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "District" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Block" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "End User" })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Asset" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Ticket Status" })).toBeInTheDocument();
    });
  });

  describe("geo cascade", () => {
    it("narrows District options to the selected State's children", async () => {
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);
      await user.click(screen.getByRole("button", { name: "State" }));
      await user.click(screen.getByText("ST1"));

      await user.click(screen.getByRole("button", { name: "District" }));
      expect(screen.getByText("D1")).toBeInTheDocument();
      expect(screen.getByText("D2")).toBeInTheDocument();
      expect(screen.queryByText("D3")).not.toBeInTheDocument();
    });

    it("narrows Block options to the selected District's children", async () => {
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);
      await user.click(screen.getByRole("button", { name: "District" }));
      await user.click(screen.getByText("D1"));

      await user.click(screen.getByRole("button", { name: "Block" }));
      expect(screen.getByText("B1")).toBeInTheDocument();
      expect(screen.queryByText("B2")).not.toBeInTheDocument();
    });

    it("narrows End User (facility) options to the selected Block's children", async () => {
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);
      await user.click(screen.getByRole("button", { name: "Block" }));
      await user.click(screen.getByText("B1"));

      await user.click(screen.getByRole("button", { name: "End User" }));
      expect(screen.getByText("FA1")).toBeInTheDocument();
      expect(screen.queryByText("FA2")).not.toBeInTheDocument();
    });
  });

  describe("toggling an option", () => {
    it("adds the asset name to the filters when an unselected option is clicked", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();
      await openDesktopFilters(user);

      await user.click(screen.getByText("MACHINE"));

      expect(lastCall(onFilterChange).pgrfilters?.asset).toEqual([{ code: "machine", name: "MACHINE" }]);
    });

    it("removes the asset name from the filters when the same option is clicked again", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();
      await openDesktopFilters(user);

      await user.click(screen.getByText("MACHINE"));
      await user.click(screen.getByText("MACHINE"));

      expect(lastCall(onFilterChange).pgrfilters?.asset).toEqual([]);
    });

    it("keeps one category's selection untouched while another category is changed", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();
      await openDesktopFilters(user);

      await user.click(screen.getByText("MACHINE"));
      await user.click(screen.getByRole("button", { name: "State" }));
      await user.click(screen.getByText("ST1"));

      expect(lastCall(onFilterChange).pgrQuery).toEqual({ state: "ST1" });
      expect(lastCall(onFilterChange).pgrfilters?.asset).toEqual([{ code: "machine", name: "MACHINE" }]);
    });
  });

  describe("Ticket Status category", () => {
    it("toggles a status code in and out of pgrQuery", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();
      await openDesktopFilters(user);
      await user.click(screen.getByRole("button", { name: "Ticket Status" }));

      await user.click(screen.getByText("RESOLVED"));
      expect(lastCall(onFilterChange).pgrQuery).toMatchObject({ applicationStatus: "RESOLVED" });

      await user.click(screen.getByText("RESOLVED"));
      expect(lastCall(onFilterChange).pgrQuery?.applicationStatus).toBeUndefined();
    });
  });

  describe("category search", () => {
    it("narrows visible options to the search text", async () => {
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      await user.type(screen.getByPlaceholderText("Search"), "mach");

      expect(screen.getByText("MACHINE")).toBeInTheDocument();
      expect(screen.queryByText("SOLAR")).not.toBeInTheDocument();
    });

    it("shows a no-options message when nothing matches", async () => {
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      await user.type(screen.getByPlaceholderText("Search"), "zzz-no-match");

      expect(screen.getByText("No assets with tickets")).toBeInTheDocument();
    });

  });

  describe("end users with tickets", () => {
    async function openEndUsers(overrides: Partial<React.ComponentProps<typeof InboxFilter>> = {}) {
      const user = userEvent.setup();
      const result = renderFilter(overrides);
      await openDesktopFilters(user);
      await user.click(screen.getByRole("button", { name: "End User" }));
      return { user, ...result };
    }

    it("lists only the end users that have a ticket", async () => {
      vi.mocked(useImTicketFilterCodes).mockReturnValue({ data: { ...filterCodesFixture, facilityCodes: ["FA2", "NOT_IN_TREE"] } } as never);
      await openEndUsers();

      expect(screen.getByText("FA2")).toBeInTheDocument();
      expect(screen.queryByText("FA1")).not.toBeInTheDocument();
      expect(screen.queryByText("NOT_IN_TREE")).not.toBeInTheDocument();
    });

    it("asks for the codes only once Filters is open", async () => {
      const user = userEvent.setup();
      renderFilter();
      expect(useImTicketFilterCodes).toHaveBeenLastCalledWith({ enabled: false });

      await openDesktopFilters(user);
      expect(useImTicketFilterCodes).toHaveBeenLastCalledWith({ enabled: true });
    });

    it("shows Loading, and keeps the current selection, while the codes load", async () => {
      vi.mocked(useImTicketFilterCodes).mockReturnValue({ data: undefined, isLoading: true } as never);
      const { onFilterChange } = await openEndUsers({
        searchParams: { filters: { pgrfilters: { facility: [{ code: "FA1" }] } } },
      });

      expect(screen.getByText("Loading...")).toBeInTheDocument();
      expect(screen.queryByText("FA1")).not.toBeInTheDocument();
      expect(lastCall(onFilterChange).pgrQuery).toMatchObject({ facility: "FA1" });
    });

    it("lists every end user when the codes could not be loaded", async () => {
      vi.mocked(useImTicketFilterCodes).mockReturnValue({ data: undefined, isError: true } as never);
      await openEndUsers();

      expect(screen.getByText("FA1")).toBeInTheDocument();
      expect(screen.getByText("FA2")).toBeInTheDocument();
    });

    it("says there are no end users with tickets, also when a search finds none", async () => {
      const { user } = await openEndUsers();
      await user.type(screen.getByPlaceholderText("Search"), "zzz");

      expect(screen.getByText("No end users with tickets")).toBeInTheDocument();
      expect(screen.queryByText("No options found")).not.toBeInTheDocument();
    });

    it("keeps a ticked end user without tickets in the list, so it can be unticked", async () => {
      vi.mocked(useImTicketFilterCodes).mockReturnValue({ data: { ...filterCodesFixture, facilityCodes: ["FA2"] } } as never);
      const { user, onFilterChange } = await openEndUsers({
        searchParams: { filters: { pgrfilters: { facility: [{ code: "FA1" }] } } },
      });

      await user.click(screen.getByText("FA1"));

      expect(lastCall(onFilterChange).pgrQuery?.facility).toBeUndefined();
    });
  });

  describe("assets with tickets", () => {
    it("shows Loading while the names load", async () => {
      vi.mocked(useImTicketFilterCodes).mockReturnValue({ data: undefined, isLoading: true } as never);
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      expect(screen.getByText("Loading...")).toBeInTheDocument();
    });

    it("says the names could not be loaded, since there is no other list to show", async () => {
      vi.mocked(useImTicketFilterCodes).mockReturnValue({ data: undefined, isError: true } as never);
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      expect(
        screen.getByText("Could not load the filter options. Please refresh the page."),
      ).toBeInTheDocument();
    });

    it("keeps a ticked name that no longer has tickets, so it can be unticked", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter({
        searchParams: { filters: { pgrfilters: { asset: [{ code: "loom", name: "Loom" }] } } },
      });
      await openDesktopFilters(user);
      await user.click(screen.getByText("Loom"));

      expect(lastCall(onFilterChange).pgrfilters?.asset).toEqual([]);
    });

    it("drops an Asset Type kept in an old saved link", () => {
      const { onFilterChange } = renderFilter({
        searchParams: { filters: { pgrfilters: { assetType: [{ code: "SOLAR" }] } as never } },
      });

      expect(lastCall(onFilterChange).pgrQuery).toEqual({});
      expect(lastCall(onFilterChange).pgrfilters).not.toHaveProperty("assetType");
      expect(screen.getByRole("button", { name: "clear all filters" })).toBeDisabled();
    });
  });

  describe("long End User list", () => {
    let reachBottom: () => void;

    beforeEach(() => {
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback: IntersectionObserverCallback) {
            reachBottom = () =>
              act(() => callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never));
          }
          observe() {}
          disconnect() {}
        },
      );
      const facilities = Array.from({ length: 250 }, (_, index) => ({
        code: `EU${String(index).padStart(3, "0")}`,
        parentCode: "B1",
      }));
      vi.mocked(useJurisdictionBoundary).mockReturnValue({
        data: { ...boundaryFixture, facilities },
      } as never);
      vi.mocked(useImTicketFilterCodes).mockReturnValue({
        data: { ...filterCodesFixture, facilityCodes: facilities.map((facility) => facility.code) },
      } as never);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const rows = () => screen.getAllByText(/^EU\d{3}$/).map((row) => row.textContent);

    async function openLongList(selected: string[] = []) {
      const user = userEvent.setup();
      const result = renderFilter({
        searchParams: { filters: { pgrfilters: { facility: selected.map((code) => ({ code })) } } },
      });
      await openDesktopFilters(user);
      await user.click(screen.getByRole("button", { name: "End User" }));
      return { user, ...result };
    }

    it("shows 100 names and adds 100 more each time the bottom is reached", async () => {
      await openLongList();
      expect(rows()).toHaveLength(100);
      expect(screen.getByText("Showing 100 of 250 end users. Type a name to search all.")).toBeInTheDocument();

      reachBottom();
      expect(rows()).toHaveLength(200);
      expect(screen.getByText("Showing 200 of 250 end users. Type a name to search all.")).toBeInTheDocument();

      reachBottom();
      expect(rows()).toHaveLength(250);
      expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
    });

    it("searches names that are not drawn yet, and starts again from the first batch", async () => {
      const { user } = await openLongList();
      reachBottom();

      const search = screen.getByPlaceholderText("Search");
      await user.type(search, "eu249");
      expect(rows()).toEqual(["EU249"]);

      await user.clear(search);
      expect(rows()).toHaveLength(100);
    });

    it("puts already ticked names first", async () => {
      await openLongList(["EU240"]);

      expect(rows().slice(0, 2)).toEqual(["EU240", "EU000"]);
      expect(rows()).toHaveLength(100);
    });

    it("ticking a name leaves the order and the loaded names as they are", async () => {
      const { user, onFilterChange } = await openLongList();
      reachBottom();
      const before = rows();

      await user.click(screen.getByText("EU150"));

      expect(rows()).toEqual(before);
      expect(lastCall(onFilterChange).pgrQuery).toMatchObject({ facility: "EU150" });
    });
  });

  describe("boundary loading and errors", () => {
    it("shows Loading on the End User, State, District and Block tabs while the boundary tree loads", async () => {
      vi.mocked(useJurisdictionBoundary).mockReturnValue({ data: undefined, isLoading: true } as never);
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      for (const name of ["End User", "State", "District", "Block"]) {
        await user.click(screen.getByRole("button", { name }));
        expect(screen.getByText("Loading...")).toBeInTheDocument();
        expect(screen.queryByText("No options found")).not.toBeInTheDocument();
      }
    });

    it("keeps the Asset options visible while the boundary tree loads", async () => {
      vi.mocked(useJurisdictionBoundary).mockReturnValue({ data: undefined, isLoading: true } as never);
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
      expect(screen.getByText("SOLAR")).toBeInTheDocument();
    });

    it("says the options could not be loaded when the boundary tree failed with nothing cached", async () => {
      vi.mocked(useJurisdictionBoundary).mockReturnValue({ data: undefined, isError: true } as never);
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      await user.click(screen.getByRole("button", { name: "End User" }));

      expect(
        screen.getByText("Could not load the filter options. Please refresh the page."),
      ).toBeInTheDocument();
    });

    it("keeps showing cached options when a refetch fails", async () => {
      vi.mocked(useJurisdictionBoundary).mockReturnValue({ data: boundaryFixture, isError: true } as never);
      const user = userEvent.setup();
      renderFilter();
      await openDesktopFilters(user);

      await user.click(screen.getByRole("button", { name: "End User" }));

      expect(screen.getByText("FA1")).toBeInTheDocument();
      expect(screen.queryByText("Could not load the filter options. Please refresh the page.")).not.toBeInTheDocument();
    });
  });

  describe("assignedTo", () => {
    it("defaults to All Tickets and switches wfQuery.assignee to the signed-in user's uuid on My Tickets", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();
      expect(screen.getByRole("radio", { name: "All Tickets" })).toBeChecked();

      await user.click(screen.getByRole("radio", { name: "My Tickets" }));

      expect(lastCall(onFilterChange).wfQuery).toMatchObject({ assignee: "user-1" });
    });

    it("switches back to All Tickets, clearing the assignee filter", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();
      await user.click(screen.getByRole("radio", { name: "My Tickets" }));

      await user.click(screen.getByRole("radio", { name: "All Tickets" }));

      expect(lastCall(onFilterChange).wfQuery?.assignee).toBeUndefined();
    });

    // Documents current behavior: buildDefaultInboxRoleFilters scopes an
    // assignee-restricted role (e.g. COMPLAINT_RESOLVER) to "My Tickets" by
    // default, but the assignedTo radio's own initial state only looks at
    // searchParams.filters (not at that role-based default), so it always
    // starts on "All Tickets" — and the effect that syncs wfFilters from the
    // radio then overwrites the role-scoped default with an empty assignee
    // right after mount, discarding it.
    it("BUG: discards the role-scoped 'My Tickets' default for an assignee-scoped role, showing All Tickets instead", () => {
      useAuthStore.setState({ user: { uuid: "user-1", roles: [{ code: "COMPLAINT_RESOLVER" }] } });
      renderFilter();

      expect(screen.getByRole("radio", { name: "All Tickets" })).toBeChecked();
      expect(screen.getByRole("radio", { name: "My Tickets" })).not.toBeChecked();
    });
  });

  describe("clear all filters", () => {
    it("is disabled when nothing is selected", () => {
      renderFilter();
      expect(screen.getByRole("button", { name: "clear all filters" })).toBeDisabled();
    });

    it("is enabled once a filter is selected, and resets everything when clicked", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();
      await openDesktopFilters(user);
      await user.click(screen.getByText("MACHINE"));

      const clearButton = screen.getByRole("button", { name: "clear all filters" });
      expect(clearButton).toBeEnabled();

      await user.click(clearButton);

      expect(clearButton).toBeDisabled();
      expect(lastCall(onFilterChange).pgrQuery).toEqual({});
    });

    it("is enabled when only the assignedTo radio is switched to My Tickets", async () => {
      const user = userEvent.setup();
      renderFilter();

      await user.click(screen.getByRole("radio", { name: "My Tickets" }));

      expect(screen.getByRole("button", { name: "clear all filters" })).toBeEnabled();
    });
  });

  describe("mobile filter sheet", () => {
    function getMobileTrigger() {
      return screen.getAllByRole("button").find((button) => button.textContent === "")!;
    }

    it("opens as a dialog with category tabs and Apply/Clear actions, closing on Apply without resetting selections", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();

      await user.click(getMobileTrigger());
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByText("MACHINE")).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Apply filters" })).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "clear all filters" })).toBeInTheDocument();

      await user.click(within(dialog).getByText("MACHINE"));
      await user.click(screen.getByRole("button", { name: "Apply filters" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(lastCall(onFilterChange).pgrfilters?.asset).toEqual([{ code: "machine", name: "MACHINE" }]);
    });

    it("resets and closes when Clear all filters is clicked inside the sheet", async () => {
      const user = userEvent.setup();
      const { onFilterChange } = renderFilter();

      await user.click(getMobileTrigger());
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByText("MACHINE"));

      await user.click(within(dialog).getByRole("button", { name: "clear all filters" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(lastCall(onFilterChange).pgrQuery).toEqual({});
    });
  });
});
