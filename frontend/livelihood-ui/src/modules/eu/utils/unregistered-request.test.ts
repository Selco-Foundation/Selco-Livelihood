import { describe, expect, it } from "vitest";
import { EMPTY_UNREGISTERED_REQUEST_FILTERS } from "../types/unregistered-request";
import {
  formatReceivedAt,
  languageName,
  toUnregisteredCaller,
  toUnregisteredRequestCriteria,
} from "./unregistered-request";

describe("toUnregisteredCaller", () => {
  it("maps a backend row and uses the English transcript as the query", () => {
    const caller = toUnregisteredCaller({
      id: "r1",
      callId: "c1",
      phoneNumber: "7338689003",
      enteredPhoneNumber: null,
      knowsSelco: false,
      language: "kn",
      pincode: "686602",
      state: "Kerala",
      district: "Kottayam",
      recordingFileStoreId: "fs-1",
      transcriptOriginal: "ಇನ್ವರ್ಟರ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ",
      transcriptEnglish: "Inverter is not working",
      status: "COMPLETED",
      auditDetails: { createdTime: 1795770000000 },
    });

    expect(caller).toMatchObject({
      id: "r1",
      phoneNumber: "7338689003",
      enteredPhoneNumber: undefined,
      knowsSelco: false,
      state: "Kerala",
      recordingFileStoreId: "fs-1",
      query: "Inverter is not working",
      status: "COMPLETED",
      receivedAt: 1795770000000,
    });
  });

  it("falls back to the original transcript and treats blanks as missing", () => {
    const caller = toUnregisteredCaller({
      callId: "c1",
      transcriptOriginal: "Pump not working",
      transcriptEnglish: "  ",
      knowsSelco: null,
      failureReason: "",
    });

    expect(caller.id).toBe("c1");
    expect(caller.query).toBe("Pump not working");
    expect(caller.transcriptEnglish).toBeUndefined();
    expect(caller.knowsSelco).toBeUndefined();
    expect(caller.failureReason).toBeUndefined();
  });
});

describe("toUnregisteredRequestCriteria", () => {
  it("sends only the tenant when no filter is set", () => {
    expect(toUnregisteredRequestCriteria("livelihood", EMPTY_UNREGISTERED_REQUEST_FILTERS)).toEqual({
      tenantId: "livelihood",
    });
  });

  it("sends the trimmed filters that are filled in", () => {
    expect(
      toUnregisteredRequestCriteria("livelihood", {
        phoneNumber: " 7338689003 ",
        state: "Kerala",
        district: " ",
        status: "FAILED",
      }),
    ).toEqual({ tenantId: "livelihood", phoneNumber: "7338689003", state: "Kerala", status: "FAILED" });
  });
});

describe("formatReceivedAt", () => {
  it("formats a timestamp and shows a dash when missing", () => {
    expect(formatReceivedAt(new Date(2026, 10, 27, 12, 16).getTime())).toBe("27 Nov 2026, 12:16");
    expect(formatReceivedAt(undefined)).toBe("-");
  });
});

describe("languageName", () => {
  it("names known language codes and keeps unknown ones", () => {
    expect(languageName("en")).toBe("English");
    expect(languageName("kn-IN")).toBe("Kannada");
    expect(languageName("xx")).toBe("xx");
    expect(languageName(undefined)).toBe("-");
  });
});
