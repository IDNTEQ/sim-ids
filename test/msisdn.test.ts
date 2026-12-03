/**
 * MSISDN: 3GPP TS 23.003 §3.3 (CC + NDC + SN from the E.164 plan) and ITU-T
 * E.164 (at most 15 digits; country codes are 1–3 digits and none starts with 0).
 */
import { describe, expect, it } from "vitest";
import { E164_MAX_DIGITS, isValidMsisdn, matchDialingCode, parseMsisdn } from "../src/index.js";
import { data } from "./fixtures.js";

describe("MSISDN (TS 23.003 §3.3, E.164)", () => {
  it("splits the country code with numbering data", () => {
    const r = parseMsisdn("+44 7700 900123", { data });
    expect(r).toMatchObject({
      digits: "447700900123",
      e164: "+447700900123",
      length: 12,
      countryCode: "44",
      country: "United Kingdom",
      nationalNumber: "7700900123",
      warnings: [],
    });
  });

  it("matches the longest country code (1, 2 or 3 digits)", () => {
    expect(parseMsisdn("12025550123", { data }).countryCode).toBe("1");
    expect(parseMsisdn("+880 1712 345678", { data }).countryCode).toBe("880");
    expect(matchDialingCode("3851234", data)).toEqual({ code: "385", country: "Croatia" });
    expect(matchDialingCode("3851234")).toBeUndefined();
  });

  it("does not split without data, and says why", () => {
    const r = parseMsisdn("+44 (7700) 900-1.23");
    expect(r.countryCode).toBe("");
    expect(r.nationalNumber).toBe("");
    expect(r.e164).toBe("+447700900123");
    expect(r.notes.join(" ")).toMatch(/No numbering data/);
  });

  it("warns on a leading 0, more than 15 digits, and an unassigned code", () => {
    expect(parseMsisdn("07700900123").warnings.join(" ")).toMatch(/Starts with 0/);
    expect(E164_MAX_DIGITS).toBe(15);
    expect(parseMsisdn("1234567890123456").warnings.join(" ")).toMatch(/at most 15/);
    expect(parseMsisdn("+999 123456", { data }).warnings.join(" ")).toMatch(/no assigned E\.164 country code/);
  });

  it("recognises the 15-zero dummy MSISDN (§3.3)", () => {
    const r = parseMsisdn("000000000000000");
    expect(r.warnings).toEqual([]);
    expect(r.notes.join(" ")).toMatch(/dummy MSISDN/);
  });

  it("rejects characters other than digits, a leading + and separators", () => {
    expect(() => parseMsisdn("+44 7700 9001x3")).toThrow(/digits only/);
    expect(() => parseMsisdn("+")).toThrow(/No digits/);
  });

  it("validates E.164 form with isValidMsisdn", () => {
    expect(isValidMsisdn("+447700900123")).toBe(true);
    expect(isValidMsisdn("+1 (202) 555-0123")).toBe(true);
    expect(isValidMsisdn("447700900123")).toBe(true);
    expect(isValidMsisdn("07700900123")).toBe(false);
    expect(isValidMsisdn("+1234567890123456")).toBe(false);
    expect(isValidMsisdn("+44 7700 9001x3")).toBe(false);
  });
});
