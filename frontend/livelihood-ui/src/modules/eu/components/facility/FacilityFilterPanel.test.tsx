import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FacilityFilterPanel } from "./FacilityFilterPanel";

const emptyFilters = { state: [], district: [], block: [], facility: [] };

function renderPanel(props: Partial<Parameters<typeof FacilityFilterPanel>[0]> = {}) {
  return render(
    <FacilityFilterPanel
      boundaryData={undefined}
      filters={emptyFilters}
      onFilterChange={vi.fn()}
      onAddFacility={vi.fn()}
      onBulkAdd={vi.fn()}
      {...props}
    />,
  );
}

async function openFilter() {
  await userEvent.setup().click(screen.getByRole("button", { name: /^filter$/i }));
}

describe("FacilityFilterPanel", () => {
  it("says Loading while the boundary tree is still loading, not 'No options found'", async () => {
    renderPanel({ isBoundaryLoading: true });
    await openFilter();

    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(screen.queryByText("No options found")).not.toBeInTheDocument();
  });

  it("shows an error when the boundary tree failed to load", async () => {
    renderPanel({ isBoundaryError: true });
    await openFilter();

    expect(screen.getByText(/could not load the filter options/i)).toBeInTheDocument();
    expect(screen.queryByText("No options found")).not.toBeInTheDocument();
  });

  it("keeps showing cached options when a later background refetch fails", async () => {
    renderPanel({ isBoundaryError: true, boundaryData: { states: [{ code: "KA", parentCode: "IN" }] } });
    await openFilter();

    expect(screen.getByText("KA")).toBeInTheDocument();
    expect(screen.queryByText(/could not load the filter options/i)).not.toBeInTheDocument();
  });

  it("lists the boundary options once loaded", async () => {
    renderPanel({ boundaryData: { states: [{ code: "KA", parentCode: "IN" }] } });
    await openFilter();

    expect(screen.getByText("KA")).toBeInTheDocument();
  });
});
