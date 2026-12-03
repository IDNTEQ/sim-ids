/**
 * EID: GSMA SGP.29 §10 (also SGP.02 / SGP.22): 32 digits, the last two are
 * ISO/IEC 7064 MOD 97-10 check digits, so that the EID as a decimal number
 * leaves remainder 1 when divided by 97. Not Luhn.
 *
 * Sample EIDs are the published GSMA samples; the check digits were also
 * computed with a separate implementation (Osmocom pySim).
 */
import { describe, expect, it } from "vitest";
import { buildEid, eidCheckDigits, eidCheckValid, isValidEid, parseEid } from "../src/index.js";

describe("EID (GSMA SGP.29 §10: two MOD 97-10 check digits)", () => {
  it("accepts published sample EIDs", () => {
    for (const eid of [
      "89001012012341234012345678901224", // GSMA SGP.02 / SGP.22 sample
      "89049032123451234512345678901235",
      "89034011560010000000000000000121",
    ]) {
      const r = parseEid(eid);
      expect(r.length).toBe(32);
      expect(r.checkValid).toBe(true);
      expect(r.warnings).toEqual([]);
    }
  });

  it("computes the two check digits (98 − (first 30 digits + '00') mod 97)", () => {
    expect(eidCheckDigits("890010120123412340123456789012")).toBe("24");
    expect(eidCheckDigits("890490321234512345123456789012")).toBe("35");
    expect(eidCheckDigits("890340115600100000000000000001")).toBe("21");
    expect(eidCheckValid("89001012012341234012345678901224")).toBe(true);
    expect(eidCheckValid("89001012012341234012345678901225")).toBe(false);
    expect(() => eidCheckDigits("8900")).toThrow(/exactly 30 digits/);
  });

  it("builds and validates", () => {
    expect(buildEid("890010120123412340123456789012")).toBe("89001012012341234012345678901224");
    expect(isValidEid("8900 1012 0123 4123 4012 3456 7890 1224")).toBe(true);
    expect(isValidEid("89001012012341234012345678901225")).toBe(false);
    expect(isValidEid("8900101201234123401234567890122")).toBe(false);
  });

  it("rejects EIDs that only pass Luhn and reports the right digits", () => {
    // Luhn-valid, but 72 mod 97.
    const r = parseEid("89044045678901234567890123456788");
    expect(r.checkValid).toBe(false);
    expect(r.computedCheckDigits).toBe("17");
    expect(r.warnings.some((w) => /expected "17"/.test(w))).toBe(true);
    const corrupted = parseEid("89001012012341234012345678901234");
    expect(corrupted.checkValid).toBe(false);
    expect(corrupted.computedCheckDigits).toBe("24");
  });

  it("segments with a 2-digit check field and no invented sub-fields", () => {
    const s = parseEid("8900 1012 0123 4123 4012 3456 7890 1224").segments;
    expect(s).toEqual({
      mii: "89",
      countryCode: "001",
      eumId: "012",
      eumSpecific: "0123412340123456789012",
      checkDigits: "24",
    });
    expect(Object.values(s).join("")).toBe("89001012012341234012345678901224");
  });

  it("allows for an EID that does not start with 89", () => {
    const r = parseEid("10000000000000000000000000000024");
    expect(r.checkValid).toBe(true);
    expect(r.warnings).toEqual([]);
    expect(r.segments.mii).toBe("");
    expect(r.segments.countryCode).toBe("");
    expect(r.segments.eumSpecific).toBe("100000000000000000000000000000");
    expect(r.segments.checkDigits).toBe("24");
    expect(r.notes.some((n) => /not "89"/.test(n))).toBe(true);
  });

  it("flags a wrong length and rejects stray characters", () => {
    const r = parseEid("8904400001111");
    expect(r.warnings.some((w) => /32 digits/.test(w))).toBe(true);
    expect(r.checkValid).toBe(false);
    expect(r.computedCheckDigits).toBe("??");
    expect(() => parseEid("10000000000000000000000000000024z")).toThrow(/digits only/);
  });
});
