import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchableSelect, type SearchableSelectOption } from "./searchable-select";
import { TooltipProvider } from "./ui/tooltip";

const options: SearchableSelectOption[] = [
  { code: "org-1", name: "Vendor One" },
  { code: "org-2", name: "Vendor Two" },
];

beforeEach(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture ?? (() => {});
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture ?? (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
});

describe("SearchableSelect", () => {
  it("shows the placeholder when nothing is selected", () => {
    render(<SearchableSelect label="Vendor" value="" options={options} onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: /^Vendor/ })).toHaveTextContent("Select");
  });

  it("shows the selected option's name when value matches an option", () => {
    render(<SearchableSelect label="Vendor" value="org-1" options={options} onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: /Vendor Vendor One/ })).toBeInTheDocument();
  });

  it("uses ariaLabel as the accessible name when no visible label is given", () => {
    render(<SearchableSelect ariaLabel="Vendor, Site One" value="" options={options} onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Vendor, Site One" })).toBeInTheDocument();
  });

  it("opens the option list and calls onChange with the picked option", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchableSelect label="Vendor" value="" options={options} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: /^Vendor/ }));
    await user.click(screen.getByText("Vendor Two"));

    expect(onChange).toHaveBeenCalledWith(options[1]);
  });

  it("filters the option list by the search text", async () => {
    const user = userEvent.setup();
    render(<SearchableSelect label="Vendor" value="" options={options} onChange={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /^Vendor/ }));
    await user.type(screen.getByPlaceholderText("Search"), "two");

    expect(screen.getByText("Vendor Two")).toBeInTheDocument();
    expect(screen.queryByText("Vendor One")).not.toBeInTheDocument();
  });

  it("keeps the given order when asked to", async () => {
    const user = userEvent.setup();
    const ordered: SearchableSelectOption[] = [
      { code: "1", name: "1 month" },
      { code: "6", name: "6 months" },
      { code: "12", name: "1 year" },
    ];
    render(<SearchableSelect label="Frequency" value="" options={ordered} keepOrder onChange={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /Frequency/ }));

    const names = screen.getAllByRole("button").map((button) => button.textContent);
    expect(names.filter((name) => ordered.some((option) => option.name === name))).toEqual(["1 month", "6 months", "1 year"]);
  });

  it("renders options sorted by name, ascending, regardless of the input order", async () => {
    const user = userEvent.setup();
    const unsorted: SearchableSelectOption[] = [
      { code: "org-3", name: "Charlie" },
      { code: "org-1", name: "Alpha" },
      { code: "org-2", name: "Beta" },
    ];
    render(<SearchableSelect label="Vendor" value="" options={unsorted} onChange={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /^Vendor/ }));

    const optionButtons = screen
      .getAllByRole("button")
      .filter((button) => unsorted.some((option) => button.textContent?.includes(option.name)));
    expect(optionButtons.map((button) => button.textContent)).toEqual(["Alpha", "Beta", "Charlie"]);
  });

  it("shows a no-options message when nothing matches the search", async () => {
    const user = userEvent.setup();
    render(<SearchableSelect label="Vendor" value="" options={options} onChange={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /^Vendor/ }));
    await user.type(screen.getByPlaceholderText("Search"), "zzz");

    expect(screen.getByText("No options found")).toBeInTheDocument();
  });

  it("disables the trigger when disabled", () => {
    render(<SearchableSelect label="Vendor" value="" options={options} onChange={vi.fn()} disabled />);

    expect(screen.getByRole("button", { name: /^Vendor/ })).toBeDisabled();
  });

  it("shows the error message when given one", () => {
    render(<SearchableSelect label="Vendor" value="" options={options} onChange={vi.fn()} error="Required" />);

    expect(screen.getByText("Required")).toBeInTheDocument();
  });

  it("resets the search query after picking an option", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SearchableSelect label="Vendor" value="" options={options} onChange={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /^Vendor/ }));
    await user.type(screen.getByPlaceholderText("Search"), "two");
    await user.click(screen.getByText("Vendor Two"));

    // The component is controlled: selecting closes the popover, but the trigger only reflects
    // the new value once the parent re-renders with it (as a real caller's onChange handler would).
    rerender(<SearchableSelect label="Vendor" value="org-2" options={options} onChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /Vendor Two/ }));

    expect(screen.getByPlaceholderText("Search")).toHaveValue("");
  });

  it("with errorAsTooltip the message is on an icon, not printed below the field", () => {
    render(
      <TooltipProvider>
        <SearchableSelect ariaLabel="Vendor" value="" options={options} onChange={vi.fn()} error="No staff" errorAsTooltip />
      </TooltipProvider>,
    );

    expect(screen.getByLabelText("No staff")).toBeInTheDocument();
    expect(screen.queryByText("No staff")).not.toBeInTheDocument();
  });

  describe("server-side search (onSearchChange)", () => {
    it("passes the typed text to onSearchChange and does not filter the options itself", async () => {
      const user = userEvent.setup();
      const onSearchChange = vi.fn();
      render(
        <SearchableSelect
          label="Vendor"
          value=""
          options={options}
          onChange={vi.fn()}
          onSearchChange={onSearchChange}
        />,
      );

      await user.click(screen.getByRole("button", { name: /^Vendor/ }));
      await user.type(screen.getByPlaceholderText("Search"), "two");

      expect(onSearchChange).toHaveBeenLastCalledWith("two");
      expect(screen.getByText("Vendor One")).toBeInTheDocument();
      expect(screen.getByText("Vendor Two")).toBeInTheDocument();
    });

    it("resets the search text through onSearchChange after a pick", async () => {
      const user = userEvent.setup();
      const onSearchChange = vi.fn();
      render(
        <SearchableSelect
          label="Vendor"
          value=""
          options={options}
          onChange={vi.fn()}
          onSearchChange={onSearchChange}
        />,
      );

      await user.click(screen.getByRole("button", { name: /^Vendor/ }));
      await user.type(screen.getByPlaceholderText("Search"), "v");
      await user.click(screen.getByText("Vendor One"));

      expect(onSearchChange).toHaveBeenLastCalledWith("");
    });

    it("shows Searching instead of the options while searching, and the hint under the list", async () => {
      const user = userEvent.setup();
      render(
        <SearchableSelect
          label="Vendor"
          value=""
          options={options}
          onChange={vi.fn()}
          onSearchChange={vi.fn()}
          isSearching
          hint="Showing 2 of 9"
        />,
      );

      await user.click(screen.getByRole("button", { name: /^Vendor/ }));

      expect(screen.getByText("Searching…")).toBeInTheDocument();
      expect(screen.queryByText("Vendor One")).not.toBeInTheDocument();
      expect(screen.getByText("Showing 2 of 9")).toBeInTheDocument();
    });
  });

  describe("while loading (isLoading)", () => {
    it("says Loading on the trigger, stays enabled and marks itself busy", () => {
      render(<SearchableSelect label="Vendor" value="" options={[]} onChange={vi.fn()} isLoading />);

      const trigger = screen.getByRole("button", { name: /^Vendor/ });
      expect(trigger).toHaveTextContent("Loading...");
      expect(trigger).toBeEnabled();
      expect(trigger).toHaveAttribute("aria-busy", "true");
    });

    it("opens and shows Loading instead of No options found", async () => {
      const user = userEvent.setup();
      render(<SearchableSelect label="Vendor" value="" options={[]} onChange={vi.fn()} isLoading />);

      await user.click(screen.getByRole("button", { name: /^Vendor/ }));

      // Once on the trigger, once as the list's empty-state line.
      expect(screen.getAllByText("Loading...")).toHaveLength(2);
      expect(screen.getByText("Loading...", { selector: "p" })).toBeInTheDocument();
      expect(screen.queryByText("No options found")).not.toBeInTheDocument();
    });

    it("still lets the user type a server search while the list loads", async () => {
      const user = userEvent.setup();
      const onSearchChange = vi.fn();
      render(
        <SearchableSelect
          label="Vendor"
          value=""
          options={[]}
          onChange={vi.fn()}
          onSearchChange={onSearchChange}
          isLoading
        />,
      );

      await user.click(screen.getByRole("button", { name: /^Vendor/ }));
      await user.type(screen.getByPlaceholderText("Search"), "rsk");

      expect(onSearchChange).toHaveBeenLastCalledWith("rsk");
    });

    it("shows options that are already there, e.g. search results", async () => {
      const user = userEvent.setup();
      render(<SearchableSelect label="Vendor" value="" options={options} onChange={vi.fn()} isLoading />);

      await user.click(screen.getByRole("button", { name: /^Vendor/ }));

      expect(screen.getByText("Vendor One")).toBeInTheDocument();
    });
  });
});
