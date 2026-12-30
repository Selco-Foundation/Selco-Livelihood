import { afterEach, describe, expect, it, vi } from "vitest";
import { withTimeout } from "./with-timeout";

describe("withTimeout", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves with the promise's value when it settles in time", async () => {
    await expect(withTimeout(Promise.resolve("ok"), 1_000)).resolves.toBe("ok");
  });

  it("passes on the promise's rejection", async () => {
    await expect(withTimeout(Promise.reject(new Error("boom")), 1_000)).rejects.toThrow("boom");
  });

  it("rejects once the time is up", async () => {
    vi.useFakeTimers();
    const result = withTimeout(new Promise(() => {}), 1_000);
    const assertion = expect(result).rejects.toThrow("timed out after 1000 ms");

    await vi.advanceTimersByTimeAsync(1_000);

    await assertion;
  });
});
