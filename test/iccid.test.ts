/**
 * ICCID: ITU-T E.118 (structure, Luhn check digit) and ETSI TS 102 221 §13.2
 * (EF_ICCID: 10 bytes, swapped-nibble BCD, F padding).
 *
 * Expected values are independent of the code under test: sample ICCIDs with
 * check digits and BCD forms worked out by hand or with a separate Luhn.
 */
import { describe, expect, it } from "vitest";
import {
  EF_ICCID_BYTES,
  efBcdToIccid,
  generateIccid,
  iccidToEfBcd,
  isValidIccid,
  luhnValidate,
  normalizeIccidInput,
  parseIccid,
} from "../src/index.js";
import { data } from "./fixtures.js";

describe("ICCID", () => {
  it("parses a Luhn-valid 19-digit ICCID (Brazil example)", () => {
    const r = parseIccid("8955010012832773428", { data });
    expect(r.luhnValid).toBe(true);
    expect(r.length).toBe(19);
    expect(r.fromBcd).toBe(false);
    expect(r.segments.mii).toBe("89");
    expect(r.segments.countryCode).toBe("55");
    expect(r.segments.countryName).toBe("Brazil");
    expect(r.segments.issuerAccount).toBe("01001283277342");
    expect(r.segments.checkDigit).toBe("8");
    expect(r.onCardBcd).toBe("985510002138723724F8");
    expect(r.warnings).toEqual([]);
  });

  it("flags a bad check digit and gives the correct one", () => {
    const r = parseIccid("8955010012832773420");
    expect(r.luhnValid).toBe(false);
    expect(r.computedCheckDigit).toBe("8");
    expect(r.warnings.some((w) => /expected "8"/.test(w))).toBe(true);
  });

  it("accepts grouped digits", () => {
    expect(parseIccid("8955 0100 1283 2773 428").iccid).toBe("8955010012832773428");
  });

  it("reads raw EF_ICCID that contains an F nibble", () => {
    const r = parseIccid("98 55 10 00 21 38 72 37 24 F8");
    expect(r.fromBcd).toBe(true);
    expect(r.iccid).toBe("8955010012832773428");
    expect(r.luhnValid).toBe(true);
  });

  it("reads raw EF_ICCID with no A–F nibble as raw, not printed", () => {
    // A 20-digit ICCID has no F padding at all in the 10-byte file.
    const r = parseIccid("98 10 14 30 12 11 81 15 70 02");
    expect(r.fromBcd).toBe(true);
    expect(r.iccid).toBe("89014103211118510720");
    expect(r.luhnValid).toBe(true);
    expect(r.onCardBcd).toBe("98101430121181157002");
    expect(normalizeIccidInput("98 10 14 30 12 11 81 15 70 02").reading).toBe("raw-89-heuristic");
  });

  it("keeps a printed 20-digit ICCID printed", () => {
    const r = parseIccid("89014103211118510720");
    expect(r.fromBcd).toBe(false);
    expect(r.iccid).toBe("89014103211118510720");
  });

  it("force-raw decodes card bytes regardless of how they look", () => {
    const r = parseIccid("98101430121181157002", { forceRaw: true });
    expect(r.iccid).toBe("89014103211118510720");
    // 18-digit ICCID stored in the 10-byte file: two F nibbles of padding.
    expect(parseIccid("985510002138723764FF", { forceRaw: true }).iccid).toBe("895501001283277346");
    // Printed digits forced through the raw path come out swapped, by design.
    expect(parseIccid("89014103211118510720", { forceRaw: true }).iccid).toBe("98101430121181157002");
    expect(() => parseIccid("8955010012832773428", { forceRaw: true })).toThrow(/odd number of nibbles/);
  });

  it("pads the on-card form of an 18-digit ICCID to 10 bytes (TS 102 221 §13.2)", () => {
    expect(EF_ICCID_BYTES).toBe(10);
    expect(iccidToEfBcd("895501001283277346")).toBe("985510002138723764FF");
    expect(parseIccid("895501001283277346").onCardBcd).toBe("985510002138723764FF");
    expect(parseIccid("895501001283277346").onCardBcd.length).toBe(20);
  });

  it("converts EF_ICCID content back to the printed ICCID", () => {
    expect(efBcdToIccid("98 10 14 30 12 11 81 15 70 02")).toBe("89014103211118510720");
    expect(efBcdToIccid("985510002138723764FF")).toBe("895501001283277346");
    expect(() => efBcdToIccid("98A5")).toThrow(/not a decimal digit/);
  });

  it("rejects stray characters instead of dropping them", () => {
    expect(() => parseIccid("8955010012832773428zz")).toThrow(/not digits or hex/);
    expect(() => parseIccid("89550100/12832773428")).toThrow();
    expect(() => parseIccid("   ")).toThrow(/No digits/);
  });

  it("warns on a non-89 MII and on an out-of-range length", () => {
    const r = parseIccid("1234567890123456785");
    expect(r.warnings.some((w) => /not "89"/.test(w))).toBe(true);
    expect(parseIccid("89550100128").warnings.some((w) => /length is 11/.test(w))).toBe(true);
  });

  it("validates with isValidIccid", () => {
    expect(isValidIccid("8955010012832773428")).toBe(true);
    expect(isValidIccid("8955 0100 1283 2773 428")).toBe(true);
    expect(isValidIccid("89014103211118510720")).toBe(true);
    expect(isValidIccid("8955010012832773420")).toBe(false); // bad check digit
    expect(isValidIccid("1234567890123456785")).toBe(false); // not 89
    expect(isValidIccid("89550100128")).toBe(false); // too short
  });

  it("generates an ICCID with the right check digit and 10-byte BCD", () => {
    // Fully determined by prefix + fill; expected value from an independent Luhn.
    const g = generateIccid({ prefix: "8955", length: 18, fill: "010012832773420" });
    expect(g.iccid).toBe("895501001283277346");
    expect(g.checkDigit).toBe("6");
    expect(g.onCardBcd).toBe("985510002138723764FF");
    const g19 = generateIccid({ prefix: "8955", length: 19, fill: "01001283277342" });
    expect(g19.iccid).toBe("8955010012832773428");
  });

  it("generates random Luhn-valid ICCIDs of the requested length", () => {
    for (let i = 0; i < 50; i++) {
      const g = generateIccid({ prefix: "894400", length: 20 });
      expect(g.iccid).toMatch(/^894400\d{14}$/);
      expect(luhnValidate(g.iccid)).toBe(true);
    }
  });

  it("generator rejects a prefix that is not a telecom ICCID prefix", () => {
    expect(() => generateIccid({ prefix: "123456789012345678", length: 19 })).toThrow(/start with 89/);
    expect(() => generateIccid({ prefix: "89x5", length: 19 })).toThrow(/digits only/);
    expect(() => generateIccid({ prefix: "8955", length: 21 })).toThrow(/18, 19 or 20/);
    expect(() => generateIccid({ prefix: "8955", length: 19, fill: "12ab" })).toThrow(/digits only/);
  });
});

describe("ICCID country readings (ITU-T E.118 / E.164 and North American layouts)", () => {
  const readings = (iccid: string) =>
    parseIccid(iccid, { data }).segments.countryReadings.map((r) => [r.scheme, r.code, r.country]);

  it("89302… reads as Greece (E.164 30) and as Canada (MCC 302), both shown", () => {
    const r = parseIccid("8930272000000000001", { data });
    expect(readings("8930272000000000001")).toEqual([
      ["e164", "30", "Greece"],
      ["mcc", "302", "Canada"],
    ]);
    expect(r.notes.join(" ")).toMatch(/Two country readings: 30 = Greece, or 302 = Canada/);
    expect(r.segments.countryReadings[1].mccMnc).toBe("302-720");
    expect(r.segments.countryReadings[1].operator).toMatch(/Rogers/i);
  });

  it("8901… reads as North America, country code 1 zero-padded", () => {
    const r = parseIccid("8901260123456789012", { data });
    expect(readings("8901260123456789012")).toEqual([["nanp-padded", "01", "North America (country code 1)"]]);
    expect(r.segments.countryCode).toBe("01");
    expect(r.segments.countryReadings[0].mccMnc).toBe("310-260");
  });

  it("89148… reads as E.164 country code 1", () => {
    expect(readings("8914800000000000008")[0]).toEqual(["e164", "1", expect.stringMatching(/United States|NANP/)]);
  });

  it("8931 0410… reads as Netherlands (31) and as US MCC 310", () => {
    expect(readings("89310410106543789305").map((x) => x[0] + ":" + x[1])).toEqual(["e164:31", "mcc:310"]);
  });

  it.each([
    ["8944", "44", /United Kingdom/],
    ["89966", "966", /Saudi Arabia/],
    ["89385", "385", /Croatia/],
    ["89381", "381", /Serbia/],
    ["89359", "359", /Bulgaria/],
    ["89880", "880", /Bangladesh/],
    ["8994", "94", /Sri Lanka/],
    ["89233", "233", /Ghana/],
    ["89256", "256", /Uganda/],
    ["89852", "852", /Hong Kong/],
    ["89882", "882", /International/i],
    ["8955", "55", /Brazil/],
    ["897", "7", /Russia|Kazakhstan/],
  ])("%s… → E.164 %s (longest-prefix match of 1–3 digit codes)", (prefix, code, country) => {
    const r = parseIccid(prefix + "0".repeat(18 - prefix.length) + "0", { data });
    const e = r.segments.countryReadings.find((x) => x.scheme === "e164");
    expect(e?.code).toBe(code);
    expect(e?.country).toMatch(country);
  });
});

describe("ICCID without numbering data", () => {
  it("does not split off a country code it cannot know the length of", () => {
    const r = parseIccid("8955010012832773428");
    expect(r.luhnValid).toBe(true);
    expect(r.segments.countryCode).toBe("");
    expect(r.segments.countryName).toBeUndefined();
    expect(r.segments.issuerAccount).toBe("5501001283277342");
    expect(r.notes.some((n) => /No numbering data/.test(n))).toBe(true);
  });

  it("still reads the zero-padded 01 layout, which needs no table", () => {
    const r = parseIccid("8901260123456789012");
    expect(r.segments.countryCode).toBe("01");
    expect(r.segments.countryReadings).toEqual([
      { scheme: "nanp-padded", code: "01", country: "North America (country code 1)" },
    ]);
  });

  it("mentions a North American MCC reading without using it for the split", () => {
    const r = parseIccid("8930272000000000001");
    expect(r.segments.countryCode).toBe("");
    expect(r.segments.countryReadings.map((x) => x.code)).toEqual(["302"]);
    expect(r.notes.some((n) => /302 after 89 may also be the MCC of Canada/.test(n))).toBe(true);
  });
});
