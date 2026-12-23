import { fetchLocalizationRefreshConfig } from "../api/mdms";
import { useAuthStore } from "../stores/auth-store";

/**
 * What asked for the labels: the app starting (page open, refresh, sign-in/out, language
 * switch) or a section of the app mounting (End User Sites, Incidents, Overview, ...).
 */
export type RefreshTrigger = "appStart" | "sectionChange";

/** Settings from MDMS `commonUiConfig.LocalizationRefresh`. */
export interface LocalizationRefreshConfig {
  refreshOnAppStart: boolean;
  refreshOnSectionChange: boolean;
  intervalMinutes: number;
}

/** Used when the MDMS record is missing or can't be read, and for missing or invalid fields. */
export const DEFAULT_REFRESH_CONFIG: Readonly<LocalizationRefreshConfig> = {
  refreshOnAppStart: true,
  refreshOnSectionChange: true,
  intervalMinutes: 10,
};

export const MIN_REFRESH_INTERVAL_MINUTES = 1;

/** Past this, the read counts as failed and the defaults apply. */
export const REFRESH_CONFIG_TIMEOUT_MS = 10_000;

export function parseRefreshConfig(record: unknown): LocalizationRefreshConfig {
  if (!record || typeof record !== "object") {
    return { ...DEFAULT_REFRESH_CONFIG };
  }

  const value = record as Record<string, unknown>;
  const interval = value.intervalMinutes;
  const intervalMinutes =
    typeof interval === "number" && Number.isFinite(interval) && interval > 0
      ? Math.max(MIN_REFRESH_INTERVAL_MINUTES, interval)
      : DEFAULT_REFRESH_CONFIG.intervalMinutes;

  return {
    refreshOnAppStart:
      typeof value.refreshOnAppStart === "boolean"
        ? value.refreshOnAppStart
        : DEFAULT_REFRESH_CONFIG.refreshOnAppStart,
    refreshOnSectionChange:
      typeof value.refreshOnSectionChange === "boolean"
        ? value.refreshOnSectionChange
        : DEFAULT_REFRESH_CONFIG.refreshOnSectionChange,
    intervalMinutes,
  };
}

export function isRefreshEnabled(config: LocalizationRefreshConfig, trigger: RefreshTrigger): boolean {
  return trigger === "appStart" ? config.refreshOnAppStart : config.refreshOnSectionChange;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function fetchRefreshConfig(): Promise<LocalizationRefreshConfig> {
  try {
    const { accessToken, user } = useAuthStore.getState();
    const records = await withTimeout(
      fetchLocalizationRefreshConfig(accessToken ?? undefined, user),
      REFRESH_CONFIG_TIMEOUT_MS,
    );
    const record =
      records.find((item) => (item as { code?: unknown } | null)?.code === "DEFAULT") ?? records[0];
    return parseRefreshConfig(record);
  } catch (error) {
    console.warn("[i18n] could not read LocalizationRefresh from MDMS, using defaults", error);
    return { ...DEFAULT_REFRESH_CONFIG };
  }
}

let configPromise: Promise<LocalizationRefreshConfig> | null = null;

/** The settings, read from MDMS once and kept until `resetRefreshConfig` (called on every app start). */
export function loadRefreshConfig(): Promise<LocalizationRefreshConfig> {
  configPromise ??= fetchRefreshConfig();
  return configPromise;
}

export function resetRefreshConfig(): void {
  configPromise = null;
}
