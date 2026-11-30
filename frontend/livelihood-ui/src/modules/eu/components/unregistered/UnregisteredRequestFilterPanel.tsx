import { translateOr, useTranslate } from "@/shared";
import { Input } from "@/ui";
import { Search } from "lucide-react";
import type { UnregisteredRequestFilters } from "../../types/unregistered-request";

interface UnregisteredRequestFilterPanelProps {
  readonly filters: UnregisteredRequestFilters;
  readonly onFilterChange: (filters: UnregisteredRequestFilters) => void;
}

export function UnregisteredRequestFilterPanel({ filters, onFilterChange }: UnregisteredRequestFilterPanelProps) {
  const { t } = useTranslate();

  function update(patch: Partial<UnregisteredRequestFilters>) {
    onFilterChange({ ...filters, ...patch });
  }

  return (
    <div className="livelihood-card grid gap-3 p-4 sm:grid-cols-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          inputMode="tel"
          className="pl-9"
          aria-label={translateOr(t, "EU_IVR_SEARCH_PHONE", "Search by phone number")}
          placeholder={translateOr(t, "EU_IVR_SEARCH_PHONE", "Search by phone number")}
          value={filters.phoneNumber}
          onChange={(event) => update({ phoneNumber: event.target.value })}
        />
      </div>
      <Input
        aria-label={translateOr(t, "CS_STATE", "State")}
        placeholder={translateOr(t, "CS_STATE", "State")}
        value={filters.state}
        onChange={(event) => update({ state: event.target.value })}
      />
      <Input
        aria-label={translateOr(t, "CS_DISTRICT", "District")}
        placeholder={translateOr(t, "CS_DISTRICT", "District")}
        value={filters.district}
        onChange={(event) => update({ district: event.target.value })}
      />
    </div>
  );
}
