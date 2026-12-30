import { translateOr } from "@/shared";

/**
 * Note under the end-user options: a failed search, a search capped at its limit, or a base list
 * that holds only part of the user's end users. Undefined when the list is complete.
 */
export function buildEndUserListHint(
  t: (key: string) => string,
  list: { isSearch: boolean; isError: boolean; shown: number; total: number },
): string | undefined {
  if (list.isSearch && list.isError) {
    return translateOr(t, "INCIDENT_END_USER_SEARCH_FAILED", "Could not search end users. Please try again.");
  }
  if (list.total <= list.shown) {
    return undefined;
  }
  const template = list.isSearch
    ? translateOr(
        t,
        "INCIDENT_END_USER_SEARCH_MORE",
        "Showing {SHOWN} of {TOTAL} matches. Type more of the name to narrow it down.",
      )
    : translateOr(
        t,
        "INCIDENT_END_USER_SEARCH_HINT",
        "Showing {SHOWN} of {TOTAL} end users. Type a name to search all.",
      );
  return template.replace("{SHOWN}", String(list.shown)).replace("{TOTAL}", String(list.total));
}

/** The same note for the inbox's Asset filter; undefined when every name is shown. */
export function buildAssetListHint(
  t: (key: string) => string,
  list: { shown: number; total: number },
): string | undefined {
  if (list.total <= list.shown) {
    return undefined;
  }
  return translateOr(
    t,
    "INCIDENT_ASSET_SEARCH_HINT",
    "Showing {SHOWN} of {TOTAL} assets. Type a name to search all.",
  )
    .replace("{SHOWN}", String(list.shown))
    .replace("{TOTAL}", String(list.total));
}
