function modulesListKey(locale: string): string {
  return `livelihood-i18n.${locale}.__modules`;
}

function allModulesKey(): string {
  return "livelihood-i18n.__all-modules";
}

function modulePayloadKey(locale: string, module: string): string {
  return `livelihood-i18n.${locale}.${module}`;
}

/** When a module's payload was last downloaded from the server (ms since epoch). */
function moduleFetchedAtKey(locale: string, module: string): string {
  return `livelihood-i18n.${locale}.${module}.__fetchedAt`;
}

function readStringArray(key: string): string[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function writeStringArray(key: string, values: string[]): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // localStorage write failures (e.g. private mode quota) are non-fatal
  }
}

export function getLoadedModulesForLocale(locale: string): string[] {
  return readStringArray(modulesListKey(locale));
}

export function getAllKnownModules(): string[] {
  return readStringArray(allModulesKey());
}

export function markModuleLoaded(locale: string, module: string): void {
  const perLocale = new Set(getLoadedModulesForLocale(locale));
  perLocale.add(module);
  writeStringArray(modulesListKey(locale), [...perLocale]);

  const allModules = new Set(getAllKnownModules());
  allModules.add(module);
  writeStringArray(allModulesKey(), [...allModules]);
}

export function removeModuleFromLocale(locale: string, module: string): void {
  const perLocale = getLoadedModulesForLocale(locale).filter((m) => m !== module);
  writeStringArray(modulesListKey(locale), perLocale);

  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(modulePayloadKey(locale, module));
    window.localStorage.removeItem(moduleFetchedAtKey(locale, module));
  } catch {
    // localStorage removal failures are non-fatal
  }
}

export function readModulePayload(locale: string, module: string): Record<string, string> | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(modulePayloadKey(locale, module));
    if (!raw) return null;
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return null;
  }
}

/** Saves a module's payload; returns false when localStorage refused it (e.g. quota full). */
export function writeModulePayload(
  locale: string,
  module: string,
  resources: Record<string, string>,
): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    window.localStorage.setItem(modulePayloadKey(locale, module), JSON.stringify(resources));
    return true;
  } catch {
    // localStorage write failures (e.g. private mode quota) are non-fatal
    return false;
  }
}

/**
 * When the saved payload was last downloaded, or null if unknown — payloads saved before
 * this was recorded have no time, so callers treat them as out of date.
 */
export function readModuleFetchedAt(locale: string, module: string): number | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(moduleFetchedAtKey(locale, module));
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeModuleFetchedAt(locale: string, module: string, time: number = Date.now()): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(moduleFetchedAtKey(locale, module), String(time));
  } catch {
    // localStorage write failures (e.g. private mode quota) are non-fatal
  }
}
