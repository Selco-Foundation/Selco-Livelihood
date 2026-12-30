import { translateOr } from "@/shared";

/** One row of the inbox's Asset filter: a name and every asset with tickets that carries it. */
export interface AssetNameGroup {
  /** The name without differences in capitals and spacing; what the inbox URL keeps. */
  code: string;
  name: string;
  assetCodes: string[];
}

function toNameKey(name: string): string {
  return name.trim().replaceAll(/\s+/g, " ").toLowerCase();
}

/**
 * Groups asset codes by the name the inbox table shows for them, sorted by name. Hundreds of assets are
 * called "Solar", so the filter offers each name once.
 */
export function groupAssetCodesByName(
  assetCodes: string[],
  t: (key: string) => string,
): AssetNameGroup[] {
  const groups = new Map<string, AssetNameGroup>();
  for (const assetCode of assetCodes) {
    const name = translateOr(t, `BOUNDARY_${assetCode}`, assetCode).trim();
    const code = toNameKey(name);
    const group = groups.get(code);
    if (group) {
      group.assetCodes.push(assetCode);
    } else {
      groups.set(code, { code, name, assetCodes: [assetCode] });
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The assets behind the ticked names. Empty when no asset with tickets carries any of them. */
export function assetCodesForNames(groups: AssetNameGroup[], names: Array<{ code: string }>): string[] {
  const ticked = new Set(names.map((name) => name.code));
  return groups.filter((group) => ticked.has(group.code)).flatMap((group) => group.assetCodes);
}
