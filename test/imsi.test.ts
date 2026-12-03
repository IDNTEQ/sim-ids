/**
 * IMSI: ITU-T E.212 and 3GPP TS 23.003 §2.2 (MCC 3 digits, MNC 2 or 3, at most
 * 15 digits). EF_IMSI: 3GPP TS 31.102 §4.2.2 (length byte, then the IMSI coded
 * per TS 24.008 §10.5.1.4: first nibble = parity bit b4 + type of identity
 * 001, digits in swapped-nibble BCD, F filler).
 *
 * EF_IMSI vectors are hand-encoded from those rules, not produced by the code.
 */
import { describe, expect, it } from "vitest";
import {
  EF_IMSI_BYTES,
  decodeEfImsi,
  encodeEfImsi,
  hasMixedMncLength,
  isValidImsi,
  looksLikeRawEfImsi,
  lookupOperator,
  parseImsi,
  parseImsiInput,
  usesThreeDigitMnc,
} from "../src/index.js";
import { data } from "./fixtures.js";

const preferred = (imsi: string) => parseImsi(imsi, { data }).interpretations.find((x) => x.preferred);

describe("IMSI with numbering data", () => {
  it("parses a US IMSI (3-digit MNC) and names the operator", () => {
    const r = parseImsi("310150123456789", { data });
    expect(r.mcc).toBe("310");
    expect(r.country).toBe("United States");
    expect(r.iso).toBe("US");
    const pref = r.interpretations.find((x) => x.preferred)!;
    expect(pref.mncLength).toBe(3);
    expect(pref.mnc).toBe("150");
    expect(pref.msin).toBe("123456789");
    expect(pref.operator).toContain("AT&T");
  });

  it("parses a Brazil IMSI (2-digit MNC)", () => {
    const r = parseImsi("724050123456789", { data });
    expect(r.mcc).toBe("724");
    expect(r.country).toBe("Brazil");
    const pref = r.interpretations.find((x) => x.preferred)!;
    expect(pref.mnc).toBe("05");
    expect(pref.msin).toBe("0123456789");
    expect(pref.operator).toMatch(/claro/i);
  });

  it("always offers both splits", () => {
    const r = parseImsi("262011234567890", { data });
    expect(r.interpretations.map((i) => [i.mncLength, i.mnc, i.msin])).toEqual([
      [2, "01", "1234567890"],
      [3, "011", "234567890"],
    ]);
  });

  it("does not claim a split for a mixed-length MCC when neither MNC is assigned", () => {
    // 405 has 2-digit (405-84) and 3-digit (405-011) assignments; neither 405-99
    // nor 405-990 is assigned, so no split may be marked likely.
    const r = parseImsi("405990123456789", { data });
    expect(r.interpretations.some((i) => i.preferred)).toBe(false);
    expect(r.notes.some((n) => /both 2-digit and 3-digit/.test(n))).toBe(true);
  });

  it("uses the assignments to pick a split on a mixed-length MCC", () => {
    expect(preferred("405011234567890")).toMatchObject({ mncLength: 3, mnc: "011" });
    // 405-84 (2-digit) still decodes where the 3-digit 841 is not assigned.
    expect(preferred("405841234567890")).toMatchObject({ mncLength: 2, mnc: "84", operator: "Aircell, Gujarat" });
  });

  it("prefers the more specific 3-digit MNC when both are assigned (405-84 and 405-840)", () => {
    const r = parseImsi("405840123456789", { data });
    const pref = r.interpretations.find((x) => x.preferred)!;
    expect(pref).toMatchObject({ mncLength: 3, mnc: "840", msin: "123456789" });
    expect(pref.operator).toMatch(/Reliance Jio/);
    expect(r.interpretations[0]).toBe(pref);
    expect(r.notes.some((n) => /405-840 is not in the ITU E\.212 list/.test(n))).toBe(true);
  });

  it("names the newer allocation that replaced a row of the ITU list", () => {
    const r = parseImsi("404651234567890", { data });
    const pref = r.interpretations.find((x) => x.preferred)!;
    expect(pref).toMatchObject({ mnc: "65", msin: "1234567890" });
    expect(pref.operator).toMatch(/BSNL.*Mumbai/);
    const note = r.notes.find((n) => /404-65/.test(n));
    expect(note).toMatch(/ITU E\.212 list still has 404-65 as Dishnet Wireless/);
    expect(note).toMatch(/Example regulator/);
  });

  it("derives the MNC length from the assignments", () => {
    expect(usesThreeDigitMnc("310", data)).toBe(true);
    expect(usesThreeDigitMnc("302", data)).toBe(true);
    expect(usesThreeDigitMnc("234", data)).toBe(false);
    expect(hasMixedMncLength("405", data)).toBe(true);
    expect(hasMixedMncLength("404", data)).toBe(false);
    expect(lookupOperator("405", "011", data)).toMatch(/Reliance.*Kerala/);
    expect(preferred("234150999999999")).toMatchObject({ mnc: "15", operator: "Vodafone" });
    expect(preferred("404101234567890")?.operator).toMatch(/Airtel.*Delhi/);
  });

  it("MCC 001 is a test network without a 'not assigned' warning", () => {
    const r = parseImsi("001010123456789", { data });
    expect(r.country).toMatch(/Test/i);
    expect(r.warnings).toEqual([]);
  });

  it("warns on an unassigned MCC, quoting the data's date", () => {
    expect(parseImsi("100011234567890", { data }).warnings.join(" ")).toMatch(
      /MCC "100" is not assigned in the E\.212 data \(as of 2026-12-01\)/
    );
  });
});

describe("IMSI without numbering data", () => {
  it("splits both ways and marks neither, since the MNC length depends on the MCC (TS 23.003 §2.2)", () => {
    const r = parseImsi("310150123456789");
    expect(r.country).toBeUndefined();
    expect(r.interpretations.map((i) => [i.mnc, i.msin, i.preferred])).toEqual([
      ["15", "0123456789", false],
      ["150", "123456789", false],
    ]);
    expect(r.warnings).toEqual([]);
  });

  it("uses an MNC length given from EF_AD (TS 31.102 §4.2.18)", () => {
    const r = parseImsi("310150123456789", { mncLength: 3 });
    expect(r.interpretations[0]).toMatchObject({ mncLength: 3, mnc: "150", preferred: true });
    expect(parseImsi("310150123456789", { mncLength: 2 }).interpretations[0]).toMatchObject({ mnc: "15", preferred: true });
    // A given length overrides what the data would infer.
    expect(parseImsi("310150123456789", { data, mncLength: 2 }).interpretations[0]).toMatchObject({ mnc: "15", preferred: true });
  });

  it("accepts spaces and rejects other characters", () => {
    expect(parseImsi("310 150 123456789").imsi).toBe("310150123456789");
    expect(() => parseImsi("310z150123456789")).toThrow(/digits only/);
  });

  it("warns on lengths outside 6–15 digits", () => {
    expect(parseImsi("3101501234567890").warnings.join(" ")).toMatch(/maximum is 15/);
    expect(parseImsi("31015").warnings.join(" ")).toMatch(/too short/);
  });

  it("validates with isValidImsi", () => {
    expect(isValidImsi("310150123456789")).toBe(true);
    expect(isValidImsi("310 150 123456789")).toBe(true);
    expect(isValidImsi("3101501234567890")).toBe(false);
    expect(isValidImsi("31015")).toBe(false);
    expect(isValidImsi("31015x123456789")).toBe(false);
  });
});

describe("EF_IMSI (3GPP TS 31.102 §4.2.2)", () => {
  it("decodes raw EF_IMSI with an odd digit count", () => {
    // First nibble 9 = parity 1 (odd) + identity type 001.
    const r = decodeEfImsi("08 39 01 51 10 32 54 76 98");
    expect(r.lengthByte).toBe(8);
    expect(r.parityNibble).toBe("9");
    expect(r.parity).toBe("odd");
    expect(r.imsi).toBe("310150123456789");
    expect(r.warnings).toEqual([]);
    expect(r.bitBreakdown).toHaveLength(8);
  });

  it("reports even parity for a 14-digit IMSI", () => {
    // First nibble 1 = parity bit (b4) 0 + identity type 001; F filler at the end.
    const r = decodeEfImsi("08 31 01 51 10 32 54 76 F8");
    expect(r.parity).toBe("even");
    expect(r.imsi).toBe("31015012345678");
    expect(r.warnings).toEqual([]);
  });

  it("decodes a short IMSI inside the 9-byte file", () => {
    const r = decodeEfImsi("06292610214365FFFF");
    expect(r.imsi).toBe("26201123456");
    expect(r.parity).toBe("odd");
  });

  it("rejects truncated or non-IMSI EF_IMSI content", () => {
    expect(() => decodeEfImsi("08 39")).toThrow(/truncated/);
    expect(() => decodeEfImsi("00 39")).toThrow(/length byte/);
    expect(() => decodeEfImsi("09 39 01 51 10 32 54 76 98 FF")).toThrow(/length byte/);
    expect(() => decodeEfImsi("08 3A 01 51 10 32 54 76 98")).toThrow(/type of identity/);
    expect(() => decodeEfImsi("08 39 A1 51 10 32 54 76 98")).toThrow(/decimal/);
  });

  it("warns when the parity bit disagrees with the digit count", () => {
    const r = decodeEfImsi("08 31 01 51 10 32 54 76 98");
    expect(r.warnings.some((w) => /Parity bit says even/.test(w))).toBe(true);
  });

  it("encodes an IMSI to the 9-byte file (the same vectors, the other way)", () => {
    expect(EF_IMSI_BYTES).toBe(9);
    expect(encodeEfImsi("310150123456789")).toBe("083901511032547698");
    expect(encodeEfImsi("31015012345678")).toBe("0831015110325476F8");
    expect(encodeEfImsi("26201123456")).toBe("06292610214365FFFF");
    expect(encodeEfImsi("262 01 123456")).toBe("06292610214365FFFF");
    expect(() => encodeEfImsi("3101501234567890")).toThrow(/1 to 15/);
    expect(() => encodeEfImsi("31015x")).toThrow(/1 to 15/);
  });

  it("round-trips encode → decode", () => {
    for (const imsi of ["001010000000001", "23415999999999", "724051234", "4058401"]) {
      expect(decodeEfImsi(encodeEfImsi(imsi)).imsi).toBe(imsi);
    }
  });

  it("routes tool input by structure, not by spacing", () => {
    expect(looksLikeRawEfImsi("310 150 123456789")).toBe(false);
    expect(looksLikeRawEfImsi("310150123456789")).toBe(false);
    expect(looksLikeRawEfImsi("083901511032547698")).toBe(true);
    expect(looksLikeRawEfImsi("08 39 01 51 10 32 54 76 98")).toBe(true);
    expect(looksLikeRawEfImsi("0x08 0x39 0x01 0x51 0x10 0x32 0x54 0x76 0x98")).toBe(true);
    expect(looksLikeRawEfImsi("0831015110325476F8")).toBe(true);
    expect(looksLikeRawEfImsi("001010123456789")).toBe(false);

    const spaced = parseImsiInput("310 150 123456789");
    expect(spaced.kind).toBe("plain");
    expect(spaced.imsi.imsi).toBe("310150123456789");

    for (const raw of ["083901511032547698", "08 39 01 51 10 32 54 76 98", "0x08 0x39 0x01 0x51 0x10 0x32 0x54 0x76 0x98"]) {
      const r = parseImsiInput(raw, { data });
      expect(r.kind).toBe("raw");
      expect(r.imsi.imsi).toBe("310150123456789");
      expect(r.imsi.country).toBe("United States");
    }
  });
});
