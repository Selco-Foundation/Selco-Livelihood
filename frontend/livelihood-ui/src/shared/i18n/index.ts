import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { fetchLocalization } from "../api/localization";
import { tenantId as resolveTenantId } from "../config/global-config";
import { getViteEnv } from "../env";
import { useAuthStore } from "../stores/auth-store";
import { persistActiveLocale, readActiveLocale } from "./locale-persistence";
import {
  getAllKnownModules,
  getLoadedModulesForLocale,
  markModuleLoaded,
  readModuleFetchedAt,
  readModulePayload,
  removeModuleFromLocale,
  writeModuleFetchedAt,
  writeModulePayload,
} from "./module-cache";
import {
  isRefreshEnabled,
  loadRefreshConfig,
  resetRefreshConfig,
  type RefreshTrigger,
} from "./refresh-config";
import { withTimeout } from "./with-timeout";
import { getDefaultLocalizationModules, normalizeLocale } from "./locale-utils";

const TRANSLATIONS_NS = "translations";

function getActiveTenantId(explicitTenantId?: string): string {
  if (explicitTenantId) {
    return explicitTenantId;
  }

  const employeeTenant = useAuthStore.getState().employeeTenantId;
  return employeeTenant ?? resolveTenantId(getViteEnv("VITE_STATE_LEVEL_TENANT_ID"));
}

/** Past this a background download counts as failed, so a stalled request can't block later refreshes. */
export const BACKGROUND_DOWNLOAD_TIMEOUT_MS = 60_000;

/** Downloads in progress, keyed by locale + module, so calls that fire together share one. */
const backgroundDownloads = new Map<string, Promise<void>>();
/**
 * Bumped by `reloadModule` per locale + module, so a background download started before an
 * explicit reload can't overwrite the newer copy that reload saved.
 */
const moduleGenerations = new Map<string, number>();
/** Every background refresh not yet finished, including ones still waiting for the MDMS settings. */
const pendingRefreshes = new Set<Promise<void>>();

/**
 * Downloads a fresh copy of a module that is already applied from localStorage, without
 * the caller waiting for it. Runs only when MDMS `commonUiConfig.LocalizationRefresh` allows
 * this trigger and the saved copy is older than the interval (or has no time). On success the
 * new labels replace the old ones in i18next (re-rendering via `bindI18nStore: "added"`) and in
 * localStorage; on failure the saved copy stays as it is and the next trigger tries again.
 */
function refreshInBackground(
  module: string,
  locale: string,
  tenant: string,
  trigger: RefreshTrigger,
): void {
  const key = `${locale}|${module}`;

  const task = (async () => {
    const config = await loadRefreshConfig();
    // Everything from here to backgroundDownloads.set runs without yielding, so of several
    // calls that pass these checks together, only the first starts a download.
    if (!isRefreshEnabled(config, trigger) || backgroundDownloads.has(key)) {
      return;
    }

    const fetchedAt = readModuleFetchedAt(locale, module);
    const age = fetchedAt === null ? null : Date.now() - fetchedAt;
    // A negative age (clock moved back) counts as out of date rather than blocking refreshes.
    if (age !== null && age >= 0 && age < config.intervalMinutes * 60_000) {
      return;
    }

    const generation = moduleGenerations.get(key) ?? 0;
    const download = (async () => {
      const resources = await withTimeout(
        fetchLocalization({ locale, tenantId: tenant, modules: [module] }),
        BACKGROUND_DOWNLOAD_TIMEOUT_MS,
      );
      if ((moduleGenerations.get(key) ?? 0) !== generation) {
        return;
      }
      i18n.addResources(locale, TRANSLATIONS_NS, resources);
      // Only a saved payload counts as fresh; if the save failed, the next trigger retries.
      if (writeModulePayload(locale, module, resources)) {
        writeModuleFetchedAt(locale, module);
      }
    })().finally(() => {
      backgroundDownloads.delete(key);
    });
    backgroundDownloads.set(key, download);
    await download;
  })()
    .catch((error: unknown) => {
      console.warn(`[i18n] background refresh of "${module}" for locale "${locale}" failed`, error);
    })
    .finally(() => {
      pendingRefreshes.delete(task);
    });

  pendingRefreshes.add(task);
}

/** Resolves once every background refresh started so far has finished. For tests. */
export async function settleBackgroundRefreshes(): Promise<void> {
  await Promise.all(pendingRefreshes);
}

async function fetchAndApplyModules(
  modules: string[],
  locale: string,
  tenant: string,
  trigger: RefreshTrigger,
): Promise<void> {
  const normalizedLocale = normalizeLocale(locale);
  const loadedForLocale = new Set(getLoadedModulesForLocale(normalizedLocale));
  const modulesToEnsure = [...new Set([...modules, ...getAllKnownModules()])];

  for (const module of modulesToEnsure) {
    try {
      if (loadedForLocale.has(module)) {
        const cached = readModulePayload(normalizedLocale, module);
        if (cached) {
          i18n.addResources(normalizedLocale, TRANSLATIONS_NS, cached);
          refreshInBackground(module, normalizedLocale, tenant, trigger);
          continue;
        }
        // Marked loaded but the payload is missing (e.g. a prior write failed) —
        // fall through and refetch instead of leaving the module untranslated.
      }

      const resources = await fetchLocalization({
        locale: normalizedLocale,
        tenantId: tenant,
        modules: [module],
      });

      if (writeModulePayload(normalizedLocale, module, resources)) {
        writeModuleFetchedAt(normalizedLocale, module);
      }
      i18n.addResources(normalizedLocale, TRANSLATIONS_NS, resources);
      markModuleLoaded(normalizedLocale, module);
    } catch (error) {
      console.error(
        `[i18n] failed to load module "${module}" for locale "${normalizedLocale}"`,
        error,
      );
    }
  }
}

let instanceReady = false;

export interface InitI18nOptions {
  locale?: string;
  tenantId?: string;
  modules?: string[];
}

async function ensureI18nInstance(locale: string): Promise<void> {
  if (instanceReady) {
    return;
  }

  await i18n.use(initReactI18next).init({
    lng: locale,
    fallbackLng: "en_IN",
    debug: false,
    ns: [TRANSLATIONS_NS],
    defaultNS: TRANSLATIONS_NS,
    keySeparator: false,
    interpolation: {
      escapeValue: false,
      formatSeparator: ",",
    },
    react: {
      useSuspense: false,
      bindI18n: "languageChanged loaded",
      bindI18nStore: "added",
    },
    resources: {
      [locale]: {
        [TRANSLATIONS_NS]: {},
      },
    },
  });

  instanceReady = true;
}

export async function initI18n(options: InitI18nOptions = {}): Promise<typeof i18n> {
  const locale = normalizeLocale(options.locale ?? readActiveLocale());
  const tenant = getActiveTenantId(options.tenantId);
  const modules = options.modules ?? getDefaultLocalizationModules(tenant);

  persistActiveLocale(locale);
  // Every app start (page open, refresh, sign-in/out) re-reads the refresh settings from
  // MDMS; the read runs alongside the module load, which doesn't wait for it.
  resetRefreshConfig();
  void loadRefreshConfig();
  await ensureI18nInstance(locale);
  await loadModules(modules, locale, tenant, "appStart");
  await i18n.changeLanguage(locale);
  return i18n;
}

/**
 * Applies the given modules (and every other module already saved) for a locale: saved ones
 * from localStorage at once, with a fresh copy downloaded in the background (see
 * `refreshInBackground`); new ones downloaded before returning. `trigger` defaults to
 * `"sectionChange"` — the callers that pass nothing are the section wrappers and Overview.
 */
export async function loadModules(
  modules: string[],
  locale?: string,
  tenantId?: string,
  trigger: RefreshTrigger = "sectionChange",
): Promise<void> {
  const activeLocale = normalizeLocale(locale ?? readActiveLocale());
  const tenant = getActiveTenantId(tenantId);
  await fetchAndApplyModules(modules, activeLocale, tenant, trigger);
}

/**
 * Forces a fresh re-fetch of a module's translations from the API for one locale.
 *
 * Use this when you need to invalidate and refresh a module's translations at runtime,
 * e.g. after an admin updates localization keys.
 *
 * @param moduleCode  Short module name, e.g. "im" → resolves to "rainmaker-im"
 */
export async function reloadModule(
  moduleCode: string,
  locale?: string,
  tenantId?: string,
): Promise<void> {
  const fullModuleName = `rainmaker-${moduleCode.toLowerCase()}`;
  const activeLocale = normalizeLocale(locale ?? readActiveLocale());

  const key = `${activeLocale}|${fullModuleName}`;
  moduleGenerations.set(key, (moduleGenerations.get(key) ?? 0) + 1);
  removeModuleFromLocale(activeLocale, fullModuleName);
  await loadModules([fullModuleName], activeLocale, tenantId);
}

export async function setLocale(
  locale: string,
  tenantId?: string,
): Promise<void> {
  const normalizedLocale = normalizeLocale(locale);
  const tenant = getActiveTenantId(tenantId);
  const modules = getDefaultLocalizationModules(tenant);

  await loadModules(modules, normalizedLocale, tenant, "appStart");
  await i18n.changeLanguage(normalizedLocale);
  persistActiveLocale(normalizedLocale);
}

export { i18n };
export { useModuleI18n } from "./useModuleI18n";
export { translateOr } from "./translate-or";
