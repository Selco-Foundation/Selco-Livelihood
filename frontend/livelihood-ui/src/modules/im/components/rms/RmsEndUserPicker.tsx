import { translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import { SearchableSelect } from "@/ui";
import { childCodes } from "../../utils/rms-pause";

export interface EndUserSelection {
  state: string;
  district: string;
  block: string;
  facilityId: string;
}

interface EndUserOption {
  code: string;
  name: string;
}

interface RmsEndUserPickerProps {
  value: EndUserSelection;
  onChange: (next: EndUserSelection) => void;
  pocStates: string[];
  hierarchy: BoundaryHierarchy | undefined;
  endUsers: EndUserOption[];
  isEndUsersLoading: boolean;
  facilityError?: string;
}

/** State → District → Block → End user; changing a level clears the levels below it. */
export function RmsEndUserPicker({
  value,
  onChange,
  pocStates,
  hierarchy,
  endUsers,
  isEndUsersLoading,
  facilityError,
}: Readonly<RmsEndUserPickerProps>) {
  const { t } = useTranslate();
  const toOptions = (codes: string[]) =>
    codes.map((code) => ({ code, name: translateOr(t, `BOUNDARY_${code}`, code) }));
  const { state, district, block, facilityId } = value;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <SearchableSelect
        label={translateOr(t, "CS_STATE", "State")}
        required
        value={state}
        options={toOptions(pocStates)}
        disabled={pocStates.length <= 1}
        onChange={(option) => onChange({ state: option?.code ?? "", district: "", block: "", facilityId: "" })}
      />
      <SearchableSelect
        label={translateOr(t, "CS_DISTRICT", "District")}
        required
        value={district}
        options={toOptions(childCodes(hierarchy?.districts, state ? [state] : []))}
        disabled={!state}
        onChange={(option) => onChange({ state, district: option?.code ?? "", block: "", facilityId: "" })}
      />
      <SearchableSelect
        label={translateOr(t, "CS_BLOCK", "Block")}
        required
        value={block}
        options={toOptions(childCodes(hierarchy?.blocks, district ? [district] : []))}
        disabled={!district}
        onChange={(option) => onChange({ state, district, block: option?.code ?? "", facilityId: "" })}
      />
      <SearchableSelect
        label={translateOr(t, "RMS_END_USER", "End user")}
        required
        value={facilityId}
        options={endUsers}
        disabled={!block}
        isSearching={isEndUsersLoading && Boolean(block)}
        error={facilityError}
        onChange={(option) => onChange({ ...value, facilityId: option?.code ?? "" })}
      />
    </div>
  );
}
