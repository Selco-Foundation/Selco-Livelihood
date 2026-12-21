import { useId, useMemo, useState } from "react";
import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui/lib/utils";
import { Input } from "@/ui/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/ui/tooltip";
import { ChevronDown, Info, Search } from "lucide-react";
import { RequiredMark } from "./required-mark";

export interface SearchableSelectOption {
  code: string;
  name: string;
}

interface SearchableSelectBaseProps<TOption extends SearchableSelectOption> {
  required?: boolean;
  value: string;
  options: TOption[];
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  /** Shows the error as a red border plus an info icon beside the field (message on hover), not as text below it. */
  errorAsTooltip?: boolean;
  /** Keeps the given order (e.g. 1 month, 6 months, 1 year) instead of sorting by name. */
  keepOrder?: boolean;
  onChange: (option: TOption | null) => void;
  /**
   * Server-side search: when set, the typed text is passed here (and "" when the list closes) and the
   * options are shown as given, without filtering them in the browser. Use it when `options` is only
   * a page of a larger list, so the caller can fetch matches from the backend.
   */
  onSearchChange?: (query: string) => void;
  /** Shows a "Searching…" line in place of the options while the caller fetches matches. */
  isSearching?: boolean;
  /**
   * The options are still being fetched. Unlike `disabled`, the list can still be opened (and searched,
   * in server-search mode); the trigger and the empty list say "Loading…" until options arrive.
   */
  isLoading?: boolean;
  /** Muted note under the options, e.g. that only part of the list is loaded. */
  hint?: string;
}

/**
 * A visible label, or an invisible one — but never neither.
 *
 * Dropping the label is legitimate: inside a table the column header is the field name, and
 * repeating it on every row would be noise. What is not legitimate is the result, a trigger whose
 * only accessible name is its own current value, so a keyboard user tabbing through the technician
 * grid hears "Select, Select, Select" with no idea which column or which row they are in. Making
 * this a union means omitting both is a compile error rather than something to notice in an audit.
 */
export type SearchableSelectProps<TOption extends SearchableSelectOption> =
  SearchableSelectBaseProps<TOption> &
    (
      | { label: string; ariaLabel?: string }
      | { label?: undefined; ariaLabel: string }
    );

/**
 * Single-select dropdown with a search box for filtering the option list — the `MultiSelect`
 * sibling's single-select counterpart, and the same Popover+Input pattern, so it needs no
 * dependency beyond what the kit already has. Originated as the Incident Management module's
 * `FormSelectField` and was promoted here once the PM module needed the identical behavior.
 */
export function SearchableSelect<TOption extends SearchableSelectOption>({
  label,
  ariaLabel,
  required = false,
  value,
  options,
  placeholder,
  disabled = false,
  error,
  errorAsTooltip = false,
  keepOrder = false,
  onChange,
  onSearchChange,
  isSearching = false,
  isLoading = false,
  hint,
}: Readonly<SearchableSelectProps<TOption>>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { t } = useTranslate();
  // Same reasoning as MultiSelect: without these the trigger announces only its current value,
  // and `required` is visual-only.
  const triggerId = useId();
  const labelId = `${triggerId}-label`;
  const errorId = `${triggerId}-error`;
  const resolvedPlaceholder = triggerPlaceholder(t, isLoading, placeholder);

  const sortedOptions = useMemo(
    () => (keepOrder ? options : [...options].sort((a, b) => a.name.localeCompare(b.name))),
    [options, keepOrder],
  );

  const selectedOption = useMemo(
    () => sortedOptions.find((option) => option.code === value) ?? null,
    [sortedOptions, value],
  );

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery || onSearchChange) return sortedOptions;
    return sortedOptions.filter((option) => option.name.toLowerCase().includes(normalizedQuery));
  }, [sortedOptions, query, onSearchChange]);

  const updateQuery = (nextQuery: string) => {
    setQuery(nextQuery);
    onSearchChange?.(nextQuery);
  };

  return (
    <div className={cn("min-w-0 space-y-1.5", errorAsTooltip && "relative")}>
      {label ? (
        <label id={labelId} className="text-sm font-medium text-foreground">
          {label}
          {/* Decorative; the word beside it is what assistive technology reads. */}
          {required ? (
            <>
              <RequiredMark aria-hidden="true" />
              <span className="sr-only"> (required)</span>
            </>
          ) : null}
        </label>
      ) : null}
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) updateQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            id={triggerId}
            disabled={disabled}
            // Neither aria-required nor aria-invalid is supported on role="button", so the
            // required state travels in the label text and the error stays linked by description.
            // With a visible label the trigger's own id is listed second, so the value is
            // announced after the field name; without one, ariaLabel carries the whole name.
            aria-labelledby={label ? `${labelId} ${triggerId}` : undefined}
            aria-label={label ? undefined : ariaLabel}
            aria-describedby={error ? errorId : undefined}
            aria-busy={isLoading || undefined}
            className={cn(
              "livelihood-filter-select flex items-center justify-between gap-2 pr-3 text-left disabled:cursor-not-allowed disabled:opacity-50",
              !selectedOption && "text-muted-foreground",
              error && "border-destructive focus-visible:ring-destructive",
            )}
          >
            <span className="truncate">{selectedOption ? selectedOption.name : resolvedPlaceholder}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-(--radix-popover-trigger-width) p-2"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              placeholder={translateOr(t, "ES_COMMON_SEARCH", "Search")}
              className="h-8 pl-8 text-sm"
            />
          </div>
          <div className="flex max-h-56 flex-col gap-0.5 overflow-y-auto pr-2">
            <OptionList
              options={filteredOptions}
              value={value}
              isSearching={isSearching}
              isLoading={isLoading}
              onPick={(option) => {
                onChange(option);
                setOpen(false);
                updateQuery("");
              }}
            />
          </div>
          {hint ? <p className="mt-2 border-t px-2 pt-2 text-xs text-muted-foreground">{hint}</p> : null}
        </PopoverContent>
      </Popover>
      {error && errorAsTooltip ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" id={errorId} aria-label={error} className="absolute top-1/2 left-full ml-1.5 -translate-y-1/2 text-destructive">
              <Info className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{error}</TooltipContent>
        </Tooltip>
      ) : null}
      {error && !errorAsTooltip ? (
        <p id={errorId} className="flex items-center gap-1 text-xs text-destructive">
          <Info className="size-3.5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">{error}</span>
        </p>
      ) : null}
    </div>
  );
}

interface OptionListProps<TOption extends SearchableSelectOption> {
  options: TOption[];
  value: string;
  isSearching: boolean;
  isLoading: boolean;
  onPick: (option: TOption) => void;
}

function OptionList<TOption extends SearchableSelectOption>({
  options,
  value,
  isSearching,
  isLoading,
  onPick,
}: Readonly<OptionListProps<TOption>>) {
  const { t } = useTranslate();

  if (isSearching || options.length === 0) {
    return (
      // <output> has the implicit "status" role, so screen readers hear "Loading..." turn into
      // "No options found" without focus leaving the search box.
      <output className="block px-2 py-1.5 text-sm text-muted-foreground">
        {emptyListText(t, isSearching, isLoading)}
      </output>
    );
  }

  return options.map((option) => (
    <button
      key={option.code}
      type="button"
      onClick={() => onPick(option)}
      className={cn(
        "w-full cursor-pointer rounded-sm px-2 py-1.5 text-left text-sm hover:underline",
        option.code === value && "bg-accent text-accent-foreground",
      )}
    >
      {option.name}
    </button>
  ));
}

type Translate = ReturnType<typeof useTranslate>["t"];

function triggerPlaceholder(t: Translate, isLoading: boolean, placeholder: string | undefined) {
  if (isLoading) return translateOr(t, "CORE_COMMON_LOADING", "Loading...");
  return placeholder ?? translateOr(t, "ES_COMMON_SELECT_PLACEHOLDER", "Select");
}

function emptyListText(t: Translate, isSearching: boolean, isLoading: boolean) {
  if (isSearching) return translateOr(t, "ES_COMMON_SEARCHING", "Searching…");
  if (isLoading) return translateOr(t, "CORE_COMMON_LOADING", "Loading...");
  return translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found");
}
