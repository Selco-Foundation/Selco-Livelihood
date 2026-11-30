import { translateOr, useTranslate } from "@/shared";
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui";
import { Search } from "lucide-react";
import type { UnregisteredRequestFilters, UnregisteredRequestStatus } from "../../types/unregistered-request";

const ALL_STATUSES = "ALL";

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
    <div className="livelihood-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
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
      <Select
        value={filters.status || ALL_STATUSES}
        onValueChange={(value) =>
          update({ status: value === ALL_STATUSES ? "" : (value as UnregisteredRequestStatus) })
        }
      >
        <SelectTrigger className="w-full" aria-label={translateOr(t, "EU_IVR_STATUS", "Status")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_STATUSES}>{translateOr(t, "EU_IVR_ALL_STATUSES", "All statuses")}</SelectItem>
          <SelectItem value="COMPLETED">{translateOr(t, "EU_IVR_STATUS_COMPLETED", "Completed")}</SelectItem>
          <SelectItem value="PROCESSING">{translateOr(t, "EU_IVR_STATUS_PROCESSING", "Processing")}</SelectItem>
          <SelectItem value="FAILED">{translateOr(t, "EU_IVR_STATUS_FAILED", "Failed")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
