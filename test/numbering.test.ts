/**
 * `sim-ids/numbering`: createNumberingData builds the lookups the parsers use
 * from plain tables. The MNC length logic follows 3GPP TS 23.003 §2.2: the MNC
 * is 2 or 3 digits depending on the MCC.
 */
import { describe, expect, it } from "vitest";
import { createNumberingData } from "../src/tables.js";
import { hasMixedMncLength, lookupOperator, matchDialingCode, usesThreeDigitMnc } from "../src/index.js";
import { data } from "./fixtures.js";

describe("createNumberingData", () => {
  it("looks up MCCs, MNCs, sources and E.164 codes", () => {
    expect(data.asOf).toBe("2026-12-01");
    expect(data.lookupMcc("724")).toEqual({ country: "Brazil", iso: "BR" });
    expect(data.lookupMcc("999")).toBeUndefined();
    expect(data.lookupMnc("724", "05")?.network).toBe("Claro");
    expect(data.lookupMncSource?.("405", "840")?.url).toBe("https://regulator.example/allocations");
    expect(data.lookupMncSource?.("724", "05")).toBeUndefined();
    expect(data.lookupDialingCode("55")).toBe("Brazil");
  });

  it("collects the MNC lengths per MCC", () => {
    expect(data.mncLengths("310")).toEqual([3]);
    expect([...data.mncLengths("405")].sort()).toEqual([2, 3]);
    expect(data.mncLengths("999")).toEqual([]);
    expect(usesThreeDigitMnc("310", data)).toBe(true);
    expect(hasMixedMncLength("405", data)).toBe(true);
  });

  it("works with empty tables and without data", () => {
    const empty = createNumberingData({});
    expect(empty.lookupMcc("310")).toBeUndefined();
    expect(empty.mncLengths("310")).toEqual([]);
    expect(matchDialingCode("4477", empty)).toBeUndefined();
    expect(lookupOperator("310", "150")).toBeUndefined();
    expect(usesThreeDigitMnc("310")).toBe(false);
    expect(hasMixedMncLength("405")).toBe(false);
  });
});
