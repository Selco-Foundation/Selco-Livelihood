import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../api/mdms", () => ({
  fetchLocalizationRefreshConfig: vi.fn(),
}));

import { fetchLocalizationRefreshConfig } from "../api/mdms";
import { useAuthStore } from "../stores/auth-store";
import {
  DEFAULT_REFRESH_CONFIG,
  REFRESH_CONFIG_TIMEOUT_MS,
  isRefreshEnabled,
  loadRefreshConfig,
  parseRefreshConfig,
  resetRefreshConfig,
} from "./refresh-config";

const mockedFetchRefreshConfig = vi.mocked(fetchLocalizationRefreshConfig);
const initialAuthState = useAuthStore.getState();

describe("refresh-config", () => {
  describe("parseRefreshConfig", () => {
    it("reads a complete record as is", () => {
      expect(
        parseRefreshConfig({
          code: "DEFAULT",
          refreshOnAppStart: false,
          refreshOnSectionChange: true,
          intervalMinutes: 30,
        }),
      ).toEqual({ refreshOnAppStart: false, refreshOnSectionChange: true, intervalMinutes: 30 });
    });

    it.each([undefined, null, "DEFAULT", 10])("uses the defaults for a missing or non-object record (%s)", (record) => {
      expect(parseRefreshConfig(record)).toEqual(DEFAULT_REFRESH_CONFIG);
    });

    it("turns a missing or non-boolean switch on", () => {
      expect(parseRefreshConfig({ refreshOnAppStart: "false", intervalMinutes: 5 })).toEqual({
        refreshOnAppStart: true,
        refreshOnSectionChange: true,
        intervalMinutes: 5,
      });
    });

    it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY, "15", null, undefined])(
      "uses the default interval for %s",
      (intervalMinutes) => {
        expect(parseRefreshConfig({ intervalMinutes }).intervalMinutes).toBe(10);
      },
    );

    it("raises an interval below one minute to one minute", () => {
      expect(parseRefreshConfig({ intervalMinutes: 0.2 }).intervalMinutes).toBe(1);
    });
  });

  describe("isRefreshEnabled", () => {
    it("checks the switch of the trigger's group", () => {
      const config = { refreshOnAppStart: true, refreshOnSectionChange: false, intervalMinutes: 10 };

      expect(isRefreshEnabled(config, "appStart")).toBe(true);
      expect(isRefreshEnabled(config, "sectionChange")).toBe(false);
    });
  });

  describe("loadRefreshConfig", () => {
    beforeEach(() => {
      resetRefreshConfig();
      mockedFetchRefreshConfig.mockReset();
    });

    afterEach(() => {
      vi.useRealTimers();
      useAuthStore.setState(initialAuthState, true);
    });

    it("reads MDMS once and reuses the value until reset", async () => {
      mockedFetchRefreshConfig.mockResolvedValue([
        { code: "DEFAULT", refreshOnAppStart: true, refreshOnSectionChange: false, intervalMinutes: 20 },
      ]);

      const first = await loadRefreshConfig();
      const second = await loadRefreshConfig();

      expect(first).toEqual({ refreshOnAppStart: true, refreshOnSectionChange: false, intervalMinutes: 20 });
      expect(second).toBe(first);
      expect(mockedFetchRefreshConfig).toHaveBeenCalledTimes(1);

      resetRefreshConfig();
      await loadRefreshConfig();
      expect(mockedFetchRefreshConfig).toHaveBeenCalledTimes(2);
    });

    it("sends the signed-in user's token when there is one", async () => {
      mockedFetchRefreshConfig.mockResolvedValue([]);
      useAuthStore.getState().setSession({ accessToken: "token", employeeTenantId: "livelihood" });

      await loadRefreshConfig();

      expect(mockedFetchRefreshConfig).toHaveBeenCalledWith("token", null);
    });

    it("prefers the DEFAULT record over others", async () => {
      mockedFetchRefreshConfig.mockResolvedValue([
        { code: "OTHER", intervalMinutes: 99 },
        { code: "DEFAULT", intervalMinutes: 15 },
      ]);

      expect((await loadRefreshConfig()).intervalMinutes).toBe(15);
    });

    it("uses the first record when none is DEFAULT", async () => {
      mockedFetchRefreshConfig.mockResolvedValue([{ code: "OTHER", intervalMinutes: 25 }]);

      expect((await loadRefreshConfig()).intervalMinutes).toBe(25);
    });

    it("uses the defaults when the master has no records", async () => {
      mockedFetchRefreshConfig.mockResolvedValue([]);

      expect(await loadRefreshConfig()).toEqual(DEFAULT_REFRESH_CONFIG);
    });

    it("uses the defaults and warns when MDMS fails", async () => {
      const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      mockedFetchRefreshConfig.mockRejectedValue(new Error("mdms down"));

      expect(await loadRefreshConfig()).toEqual(DEFAULT_REFRESH_CONFIG);
      expect(consoleWarnSpy).toHaveBeenCalled();
    });

    it("uses the defaults when MDMS doesn't answer in time", async () => {
      vi.useFakeTimers();
      vi.spyOn(console, "warn").mockImplementation(() => {});
      mockedFetchRefreshConfig.mockReturnValue(new Promise(() => {}));

      const result = loadRefreshConfig();
      await vi.advanceTimersByTimeAsync(REFRESH_CONFIG_TIMEOUT_MS);

      await expect(result).resolves.toEqual(DEFAULT_REFRESH_CONFIG);
    });
  });
});
