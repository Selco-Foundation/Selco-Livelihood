import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/components/ui/select";
import { ArrowLeft, ArrowRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

type PageNumber = number | "start-ellipsis" | "end-ellipsis";

function buildPageNumbers(currentPage: number, totalPages: number): PageNumber[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index);
  }
  if (currentPage < 4) {
    return [0, 1, 2, 3, 4, "end-ellipsis", totalPages - 1];
  }
  if (currentPage >= totalPages - 4) {
    return [0, "start-ellipsis", ...Array.from({ length: 5 }, (_, index) => totalPages - 5 + index)];
  }
  return [0, "start-ellipsis", currentPage - 1, currentPage, currentPage + 1, "end-ellipsis", totalPages - 1];
}

export interface PaginationProps {
  readonly currentPage: number;
  readonly totalRecords: number;
  readonly pageSizeLimit: number;
  readonly onNextPage: () => void;
  readonly onPrevPage: () => void;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (size: number) => void;
}

export function Pagination({
  currentPage,
  totalRecords,
  pageSizeLimit,
  onNextPage,
  onPrevPage,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const { t } = useTranslate();
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSizeLimit));

  // Only the page-number navigation is meaningless for a single page — the page-size selector is
  // not, and hiding it with the rest was a trap: raising the size to 20 on 15 records collapses
  // the list to one page and takes away the only control that could put it back to 10.
  const showPageNavigation = totalPages > 1;

  if (totalRecords === 0) {
    return null;
  }

  const canGoPrev = currentPage > 0;
  const canGoNext = (currentPage + 1) * pageSizeLimit < totalRecords;
  const pageNumbers = buildPageNumbers(currentPage, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-1">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {/* Figma All Tickets: "Items per Page" is Body Regular 16/24 in primary-950. */}
        <label htmlFor="pagination-page-size" className="text-base text-primary-950">
          {translateOr(t, "ES_COMMON_ITEMS_PER_PAGE", "Items per Page")}
        </label>
        <Select value={String(pageSizeLimit)} onValueChange={(value) => onPageSizeChange(Number(value))}>
          <SelectTrigger id="pagination-page-size" size="sm" className="min-w-16 cursor-pointer">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            {PAGE_SIZE_OPTIONS.map((size) => (
              <SelectItem key={size} value={String(size)} className="cursor-pointer">
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {showPageNavigation ? (
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={onPrevPage}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-1 text-base font-medium text-ink-950 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-brand-primary/20 disabled:pointer-events-none disabled:text-neutral-500"
          >
            <ArrowLeft className="size-6" strokeWidth={1.5} />
            {translateOr(t, "CS_COMMON_PREVIOUS", "Previous")}
          </button>

          <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
            {pageNumbers.map((page) => typeof page === "string" ? (
              <span key={page} className="flex h-8 w-7 shrink-0 items-center justify-center text-sm text-muted-foreground">
                …
              </span>
            ) : (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                aria-current={page === currentPage ? "page" : undefined}
                className={cn(
                  "flex h-8 w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-base font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-brand-primary/20",
                  page === currentPage
                    ? "bg-primary-700 text-neutral-25"
                    : "border border-neutral-300 bg-neutral-100 text-neutral-700 hover:border-primary-200 hover:bg-primary-100 active:border-primary-200 active:bg-primary-100",
                )}
              >
                {page + 1}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={onNextPage}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-1 text-base font-medium text-ink-950 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-brand-primary/20 disabled:pointer-events-none disabled:text-neutral-500"
          >
            {translateOr(t, "CS_COMMON_NEXT", "Next")}
            <ArrowRight className="size-6" strokeWidth={1.5} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
