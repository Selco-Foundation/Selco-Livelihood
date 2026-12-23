import { beforeEach, describe, expect, it, vi } from "vitest";

const mockI18n = vi.hoisted(() => ({
  use: vi.fn(),
  init: vi.fn(),
  addResources: vi.fn(),
  changeLanguage: vi.fn(),
}));
mockI18n.use.mockReturnValue(mockI18n);
mockI18n.init.mockResolvedValue(undefined);
mockI18n.changeLanguage.mockResolvedValue(undefined);

vi.mock("i18next", () => ({ default: mockI18n }));

vi.mock("../api/localization", () => ({
  fetchLocalization: vi.fn(),
}));

vi.mock("../api/mdms", () => ({
  fetchLocalizationRefreshConfig: vi.fn(),
}));

vi.mock("./module-cache", () => ({
  getLoadedModulesForLocale: vi.fn(() => []),
  getAllKnownModules: vi.fn(() => []),
  markModuleLoaded: vi.fn(),
  removeModuleFromLocale: vi.fn(),
  readModulePayload: vi.fn(() => null),
  writeModulePayload: vi.fn(() => true),
  readModuleFetchedAt: vi.fn(() => null),
  writeModuleFetchedAt: vi.fn(),
}));

vi.mock("./locale-persistence", () => ({
  persistActiveLocale: vi.fn(),
  readActiveLocale: vi.fn(() => "en_IN"),
}));

import { fetchLocalization } from "../api/localization";
import { fetchLocalizationRefreshConfig } from "../api/mdms";
import { useAuthStore } from "../stores/auth-store";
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
import { persistActiveLocale } from "./locale-persistence";
import { resetRefreshConfig } from "./refresh-config";
import {
  initI18n,
  loadModules,
  reloadModule,
  BACKGROUND_DOWNLOAD_TIMEOUT_MS,
  setLocale,
  settleBackgroundRefreshes,
} from "./index";

const mockedFetchLocalization = vi.mocked(fetchLocalization);
const mockedGetLoadedModulesForLocale = vi.mocked(getLoadedModulesForLocale);
const mockedGetAllKnownModules = vi.mocked(getAllKnownModules);
const mockedReadModulePayload = vi.mocked(readModulePayload);
const mockedMarkModuleLoaded = vi.mocked(markModuleLoaded);
const mockedWriteModulePayload = vi.mocked(writeModulePayload);
const mockedRemoveModuleFromLocale = vi.mocked(removeModuleFromLocale);
const mockedPersistActiveLocale = vi.mocked(persistActiveLocale);
const mockedReadModuleFetchedAt = vi.mocked(readModuleFetchedAt);
const mockedWriteModuleFetchedAt = vi.mocked(writeModuleFetchedAt);
const mockedFetchRefreshConfig = vi.mocked(fetchLocalizationRefreshConfig);

const MINUTE = 60_000;

describe("shared/i18n/index", () => {
  beforeEach(async () => {
    await settleBackgroundRefreshes();
    vi.clearAllMocks();
    resetRefreshConfig();
    mockedFetchRefreshConfig.mockResolvedValue([]);
    mockedReadModuleFetchedAt.mockReturnValue(null);
    mockedWriteModulePayload.mockReturnValue(true);
    mockI18n.use.mockReturnValue(mockI18n);
    mockI18n.init.mockResolvedValue(undefined);
    mockI18n.changeLanguage.mockResolvedValue(undefined);
    mockedGetLoadedModulesForLocale.mockReturnValue([]);
    mockedGetAllKnownModules.mockReturnValue([]);
    mockedReadModulePayload.mockReturnValue(null);
    mockedFetchLocalization.mockResolvedValue({ ES_HELLO: "Hello" });
    useAuthStore.getState().clearSession();
  });

  describe("loadModules", () => {
    it("fetches, caches, and applies a module that hasn't been loaded yet", async () => {
      await loadModules(["rainmaker-im"], "en_IN", "pb.amritsar");

      expect(mockedFetchLocalization).toHaveBeenCalledWith({
        locale: "en_IN",
        tenantId: "pb.amritsar",
        modules: ["rainmaker-im"],
      });
      expect(mockedWriteModulePayload).toHaveBeenCalledWith("en_IN", "rainmaker-im", {
        ES_HELLO: "Hello",
      });
      expect(mockI18n.addResources).toHaveBeenCalledWith("en_IN", "translations", {
        ES_HELLO: "Hello",
      });
      expect(mockedMarkModuleLoaded).toHaveBeenCalledWith("en_IN", "rainmaker-im");
      expect(mockedWriteModuleFetchedAt).toHaveBeenCalledWith("en_IN", "rainmaker-im");
    });

    it("applies the cached payload without refetching when the module is already loaded and recently downloaded", async () => {
      mockedGetLoadedModulesForLocale.mockReturnValue(["rainmaker-im"]);
      mockedReadModulePayload.mockReturnValue({ ES_HELLO: "Cached hello" });
      mockedReadModuleFetchedAt.mockReturnValue(Date.now() - MINUTE);

      await loadModules(["rainmaker-im"], "en_IN", "pb.amritsar");
      await settleBackgroundRefreshes();

      expect(mockedFetchLocalization).not.toHaveBeenCalled();
      expect(mockI18n.addResources).toHaveBeenCalledWith("en_IN", "translations", {
        ES_HELLO: "Cached hello",
      });
    });

    it("refetches when the module is marked loaded but its cached payload is missing", async () => {
      mockedGetLoadedModulesForLocale.mockReturnValue(["rainmaker-im"]);
      mockedReadModulePayload.mockReturnValue(null);

      await loadModules(["rainmaker-im"], "en_IN", "pb.amritsar");

      expect(mockedFetchLocalization).toHaveBeenCalledWith({
        locale: "en_IN",
        tenantId: "pb.amritsar",
        modules: ["rainmaker-im"],
      });
      expect(mockedMarkModuleLoaded).toHaveBeenCalledWith("en_IN", "rainmaker-im");
    });

    it("also re-applies/reloads every already-known module alongside the requested ones", async () => {
      mockedGetAllKnownModules.mockReturnValue(["rainmaker-common"]);
      mockedGetLoadedModulesForLocale.mockReturnValue([]);

      await loadModules(["rainmaker-im"], "en_IN", "pb.amritsar");

      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ modules: ["rainmaker-im"] }),
      );
      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ modules: ["rainmaker-common"] }),
      );
    });

    it("logs and continues instead of throwing when fetching a module fails", async () => {
      const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockedFetchLocalization.mockRejectedValue(new Error("network down"));

      await expect(loadModules(["rainmaker-im"], "en_IN", "pb.amritsar")).resolves.toBeUndefined();

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining("rainmaker-im"),
        expect.any(Error),
      );
      expect(mockedMarkModuleLoaded).not.toHaveBeenCalled();

      consoleErrorSpy.mockRestore();
    });

    it("falls back to the signed-in user's tenant when no tenantId is given", async () => {
      useAuthStore.getState().setSession({ accessToken: "token", employeeTenantId: "pb.amritsar" });

      await loadModules(["rainmaker-im"], "en_IN");

      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: "pb.amritsar" }),
      );
    });
  });

  describe("initI18n", () => {
    // This must run before any other test in the file calls initI18n: the
    // underlying "only call i18n.init() once" behavior is driven by a
    // module-level flag in ./index that isn't reset between tests, so this
    // is the one place that can reliably observe it starting unset.
    it("initializes the underlying i18next instance only once across repeated calls, but still loads modules and changes language every time", async () => {
      await initI18n({ locale: "en_IN", tenantId: "pb" });
      await initI18n({ locale: "en_IN", tenantId: "pb" });

      expect(mockI18n.init).toHaveBeenCalledTimes(1);
      expect(mockI18n.changeLanguage).toHaveBeenCalledTimes(2);
      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ modules: ["rainmaker-common"] }),
      );
      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ modules: ["rainmaker-pb"] }),
      );
    });

    it("persists the locale and changes the active language", async () => {
      await initI18n({ locale: "en_IN", tenantId: "pb" });

      expect(mockedPersistActiveLocale).toHaveBeenCalledWith("en_IN");
      expect(mockI18n.changeLanguage).toHaveBeenCalledWith("en_IN");
    });

    it("uses explicitly given modules instead of the tenant defaults when provided", async () => {
      await initI18n({ locale: "en_IN", tenantId: "pb", modules: ["rainmaker-im"] });

      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ modules: ["rainmaker-im"] }),
      );
    });
  });

  describe("reloadModule", () => {
    it("removes the cached module then reloads it", async () => {
      await reloadModule("im", "en_IN", "pb.amritsar");

      expect(mockedRemoveModuleFromLocale).toHaveBeenCalledWith("en_IN", "rainmaker-im");
      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ modules: ["rainmaker-im"] }),
      );
    });
  });

  describe("setLocale", () => {
    it("loads the default modules for the new locale, changes language, then persists it", async () => {
      await setLocale("hi_IN", "pb");

      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ locale: "hi_IN", modules: ["rainmaker-common"] }),
      );
      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ locale: "hi_IN", modules: ["rainmaker-pb"] }),
      );
      expect(mockI18n.changeLanguage).toHaveBeenCalledWith("hi_IN");
      expect(mockedPersistActiveLocale).toHaveBeenCalledWith("hi_IN");
    });
  });

  describe("background refresh of saved modules", () => {
    let fetchedAt: Map<string, number>;

    function saveModules(...modules: string[]) {
      mockedGetLoadedModulesForLocale.mockReturnValue(modules);
      mockedReadModulePayload.mockImplementation((_locale, module) => ({ [`SAVED_${module}`]: "saved" }));
    }

    function setRefreshConfig(record: Record<string, unknown>) {
      mockedFetchRefreshConfig.mockResolvedValue([{ code: "DEFAULT", ...record }]);
    }

    function downloadedModules(): string[] {
      return mockedFetchLocalization.mock.calls.map(([params]) => params.modules[0]);
    }

    beforeEach(() => {
      fetchedAt = new Map();
      mockedReadModuleFetchedAt.mockImplementation((locale, module) => fetchedAt.get(`${locale}|${module}`) ?? null);
      mockedWriteModuleFetchedAt.mockImplementation((locale, module) => {
        fetchedAt.set(`${locale}|${module}`, Date.now());
      });
      mockedFetchLocalization.mockResolvedValue({ SAVED_X: "fresh" });
    });

    it("applies the saved copy and returns before the background download finishes", async () => {
      saveModules("rainmaker-livelihood");
      let finishDownload: (value: Record<string, string>) => void = () => {};
      mockedFetchLocalization.mockReturnValue(
        new Promise((resolve) => {
          finishDownload = resolve;
        }),
      );

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");

      expect(mockI18n.addResources).toHaveBeenCalledTimes(1);
      expect(mockI18n.addResources).toHaveBeenCalledWith("en_IN", "translations", {
        "SAVED_rainmaker-livelihood": "saved",
      });
      expect(mockedWriteModulePayload).not.toHaveBeenCalled();

      await vi.waitFor(() => expect(mockedFetchLocalization).toHaveBeenCalled());
      finishDownload({ BOUNDARY_NEW_SITE: "Rina Nayak" });
      await settleBackgroundRefreshes();

      expect(mockedFetchLocalization).toHaveBeenCalledWith({
        locale: "en_IN",
        tenantId: "livelihood",
        modules: ["rainmaker-livelihood"],
      });
      expect(mockI18n.addResources).toHaveBeenLastCalledWith("en_IN", "translations", {
        BOUNDARY_NEW_SITE: "Rina Nayak",
      });
      expect(mockedWriteModulePayload).toHaveBeenCalledWith("en_IN", "rainmaker-livelihood", {
        BOUNDARY_NEW_SITE: "Rina Nayak",
      });
      expect(mockedWriteModuleFetchedAt).toHaveBeenCalledWith("en_IN", "rainmaker-livelihood");
    });

    it("refreshes every saved module, not only the one the section asked for", async () => {
      saveModules("rainmaker-im", "rainmaker-livelihood");
      mockedGetAllKnownModules.mockReturnValue(["rainmaker-im", "rainmaker-livelihood"]);

      await loadModules(["rainmaker-im"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();

      expect(downloadedModules().sort()).toEqual(["rainmaker-im", "rainmaker-livelihood"]);
    });

    it("keeps the saved copy and its time when the download fails, so the next trigger tries again", async () => {
      const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      saveModules("rainmaker-livelihood");
      mockedFetchLocalization.mockRejectedValueOnce(new Error("network down"));

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();

      expect(mockedWriteModulePayload).not.toHaveBeenCalled();
      expect(mockedWriteModuleFetchedAt).not.toHaveBeenCalled();
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining("rainmaker-livelihood"),
        expect.any(Error),
      );

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();

      expect(mockedFetchLocalization).toHaveBeenCalledTimes(2);
      expect(mockedWriteModuleFetchedAt).toHaveBeenCalledTimes(1);
    });

    it("skips the download within the interval and downloads once it has passed", async () => {
      saveModules("rainmaker-livelihood");
      fetchedAt.set("en_IN|rainmaker-livelihood", Date.now() - 9 * MINUTE);

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();
      expect(mockedFetchLocalization).not.toHaveBeenCalled();

      fetchedAt.set("en_IN|rainmaker-livelihood", Date.now() - 11 * MINUTE);
      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();
      expect(mockedFetchLocalization).toHaveBeenCalledTimes(1);
    });

    it("uses the interval from MDMS", async () => {
      setRefreshConfig({ refreshOnAppStart: true, refreshOnSectionChange: true, intervalMinutes: 30 });
      saveModules("rainmaker-livelihood");
      fetchedAt.set("en_IN|rainmaker-livelihood", Date.now() - 20 * MINUTE);

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();

      expect(mockedFetchLocalization).not.toHaveBeenCalled();
    });

    it("treats a saved copy with a time in the future as out of date", async () => {
      saveModules("rainmaker-livelihood");
      fetchedAt.set("en_IN|rainmaker-livelihood", Date.now() + 60 * MINUTE);

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();

      expect(mockedFetchLocalization).toHaveBeenCalledTimes(1);
    });

    it("shares one download per module between calls that fire together", async () => {
      saveModules("rainmaker-im", "rainmaker-livelihood");
      mockedGetAllKnownModules.mockReturnValue(["rainmaker-im", "rainmaker-livelihood"]);

      await Promise.all([
        loadModules(["rainmaker-im"], "en_IN", "livelihood"),
        loadModules(["rainmaker-eu"], "en_IN", "livelihood"),
        initI18n({ locale: "en_IN", tenantId: "livelihood", modules: ["rainmaker-livelihood"] }),
      ]);
      await settleBackgroundRefreshes();

      // rainmaker-eu isn't saved, so it is a normal first download, not a background one.
      expect(downloadedModules().sort()).toEqual(["rainmaker-eu", "rainmaker-im", "rainmaker-livelihood"]);
    });

    it("shares the interval between app start and section changes", async () => {
      saveModules("rainmaker-livelihood");

      await initI18n({ locale: "en_IN", tenantId: "livelihood", modules: ["rainmaker-livelihood"] });
      await settleBackgroundRefreshes();
      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();

      expect(mockedFetchLocalization).toHaveBeenCalledTimes(1);
    });

    it("does not refresh on app start or language switch when refreshOnAppStart is off, but still on a section change", async () => {
      setRefreshConfig({ refreshOnAppStart: false, refreshOnSectionChange: true, intervalMinutes: 10 });
      saveModules("rainmaker-common", "rainmaker-livelihood");

      await initI18n({ locale: "en_IN", tenantId: "livelihood", modules: ["rainmaker-livelihood"] });
      await setLocale("en_IN", "livelihood");
      await settleBackgroundRefreshes();
      expect(mockedFetchLocalization).not.toHaveBeenCalled();

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();
      expect(mockedFetchLocalization).toHaveBeenCalledTimes(1);
    });

    it("does not refresh on a section change when refreshOnSectionChange is off, but still on app start", async () => {
      setRefreshConfig({ refreshOnAppStart: true, refreshOnSectionChange: false, intervalMinutes: 10 });
      saveModules("rainmaker-common", "rainmaker-livelihood");
      fetchedAt.set("en_IN|rainmaker-livelihood", Date.now());
      await initI18n({ locale: "en_IN", tenantId: "livelihood", modules: ["rainmaker-livelihood"] });
      await settleBackgroundRefreshes();
      fetchedAt.clear();

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();
      expect(mockedFetchLocalization).not.toHaveBeenCalled();

      await setLocale("en_IN", "livelihood");
      await settleBackgroundRefreshes();
      expect(downloadedModules().sort()).toEqual(["rainmaker-common", "rainmaker-livelihood"]);
    });

    it("never downloads a saved module in the background when both switches are off", async () => {
      setRefreshConfig({ refreshOnAppStart: false, refreshOnSectionChange: false, intervalMinutes: 10 });
      saveModules("rainmaker-common", "rainmaker-livelihood");

      await initI18n({ locale: "en_IN", tenantId: "livelihood", modules: ["rainmaker-livelihood"] });
      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await setLocale("en_IN", "livelihood");
      await settleBackgroundRefreshes();

      expect(mockedFetchLocalization).not.toHaveBeenCalled();
    });

    it("lets a section change download when an app start that fired with it is switched off", async () => {
      setRefreshConfig({ refreshOnAppStart: false, refreshOnSectionChange: true, intervalMinutes: 10 });
      saveModules("rainmaker-livelihood");

      await Promise.all([
        initI18n({ locale: "en_IN", tenantId: "livelihood", modules: ["rainmaker-livelihood"] }),
        loadModules(["rainmaker-livelihood"], "en_IN", "livelihood"),
      ]);
      await settleBackgroundRefreshes();

      expect(mockedFetchLocalization).toHaveBeenCalledTimes(1);
    });

    it("re-reads the MDMS settings on every app start but not on a section change", async () => {
      saveModules("rainmaker-livelihood");
      fetchedAt.set("en_IN|rainmaker-livelihood", Date.now());

      await initI18n({ locale: "en_IN", tenantId: "livelihood", modules: ["rainmaker-livelihood"] });
      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await initI18n({ locale: "en_IN", tenantId: "livelihood", modules: ["rainmaker-livelihood"] });
      await settleBackgroundRefreshes();

      expect(mockedFetchRefreshConfig).toHaveBeenCalledTimes(2);
    });

    it("still downloads at once on reloadModule when both switches are off", async () => {
      setRefreshConfig({ refreshOnAppStart: false, refreshOnSectionChange: false, intervalMinutes: 10 });

      await reloadModule("livelihood", "en_IN", "livelihood");

      expect(mockedFetchLocalization).toHaveBeenCalledWith(
        expect.objectContaining({ modules: ["rainmaker-livelihood"] }),
      );
      expect(mockedWriteModuleFetchedAt).toHaveBeenCalledWith("en_IN", "rainmaker-livelihood");
    });

    it("drops a background download that a reloadModule overtook, keeping the reloaded copy", async () => {
      saveModules("rainmaker-livelihood");
      let finishBackground: (value: Record<string, string>) => void = () => {};
      mockedFetchLocalization.mockReturnValueOnce(
        new Promise((resolve) => {
          finishBackground = resolve;
        }),
      );

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await vi.waitFor(() => expect(mockedFetchLocalization).toHaveBeenCalledTimes(1));

      mockedGetLoadedModulesForLocale.mockReturnValue([]);
      mockedFetchLocalization.mockResolvedValueOnce({ BOUNDARY_NEW_SITE: "Rina Nayak" });
      await reloadModule("livelihood", "en_IN", "livelihood");

      finishBackground({ BOUNDARY_OLD: "old" });
      await settleBackgroundRefreshes();

      expect(mockedWriteModulePayload).toHaveBeenCalledTimes(1);
      expect(mockedWriteModulePayload).toHaveBeenCalledWith("en_IN", "rainmaker-livelihood", {
        BOUNDARY_NEW_SITE: "Rina Nayak",
      });
      expect(mockI18n.addResources).not.toHaveBeenCalledWith("en_IN", "translations", { BOUNDARY_OLD: "old" });
    });

    it("doesn't mark a module fresh when saving its payload fails, so the next trigger retries", async () => {
      saveModules("rainmaker-livelihood");
      mockedWriteModulePayload.mockReturnValue(false);

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();

      expect(mockI18n.addResources).toHaveBeenLastCalledWith("en_IN", "translations", { SAVED_X: "fresh" });
      expect(mockedWriteModuleFetchedAt).not.toHaveBeenCalled();

      await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
      await settleBackgroundRefreshes();
      expect(mockedFetchLocalization).toHaveBeenCalledTimes(2);
    });

    it("doesn't mark a first download fresh when saving it fails", async () => {
      mockedWriteModulePayload.mockReturnValue(false);

      await loadModules(["rainmaker-im"], "en_IN", "livelihood");

      expect(mockedWriteModuleFetchedAt).not.toHaveBeenCalled();
    });

    it("gives up on a stalled background download so a later trigger can download again", async () => {
      vi.useFakeTimers();
      vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        saveModules("rainmaker-livelihood");
        mockedFetchLocalization.mockReturnValueOnce(new Promise(() => {}));

        await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
        await vi.advanceTimersByTimeAsync(BACKGROUND_DOWNLOAD_TIMEOUT_MS);
        await settleBackgroundRefreshes();
        expect(mockedWriteModuleFetchedAt).not.toHaveBeenCalled();

        await loadModules(["rainmaker-livelihood"], "en_IN", "livelihood");
        await vi.advanceTimersByTimeAsync(0);
        await settleBackgroundRefreshes();
        expect(mockedFetchLocalization).toHaveBeenCalledTimes(2);
        expect(mockedWriteModuleFetchedAt).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
