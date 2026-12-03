/**
 * IMEI / IMEISV: 3GPP TS 23.003 §6.2 (TAC 8 + SNR 6 + CD 1; TAC 8 + SNR 6 +
 * SVN 2) and Annex B (Luhn check digit over the 14 digits TAC + SNR).
 */
import { describe, expect, it } from "vitest";
import { buildImei, imeiCheckDigit, imeisvToImei, imeiToImeisv, isValidImei, parseImei } from "../src/index.js";

// TS 23.003 V17.9.0 Annex B.3 "Example of computation": TAC 26053179, SNR 311383,
// Step 2 sum 53, "CD = 60 - 53 = 7".
const ANNEX_B_TAC = "26053179";
const ANNEX_B_SNR = "311383";
const ANNEX_B_IMEI = "260531793113837";

describe("IMEI check digit (TS 23.003 Annex B)", () => {
  it("reproduces the Annex B.3 worked example", () => {
    expect(imeiCheckDigit(ANNEX_B_TAC + ANNEX_B_SNR)).toBe("7");
    expect(buildImei(ANNEX_B_TAC, ANNEX_B_SNR)).toBe(ANNEX_B_IMEI);
    expect(isValidImei(ANNEX_B_IMEI)).toBe(true);
    expect(isValidImei("26-053179-311383-7")).toBe(true);
    expect(isValidImei("260531793113830")).toBe(false);
    expect(isValidImei("26053179311383")).toBe(false);
  });

  it("rejects malformed TAC, SNR and payload", () => {
    expect(() => imeiCheckDigit("2605317931138")).toThrow(/14 digits/);
    expect(() => buildImei("2605317", ANNEX_B_SNR)).toThrow(/TAC/);
    expect(() => buildImei(ANNEX_B_TAC, "31138x")).toThrow(/SNR/);
  });
});

describe("parseImei (TS 23.003 §6.2)", () => {
  it("splits a 15-digit IMEI into TAC, SNR and CD", () => {
    const r = parseImei("26 053179 311383 7");
    expect(r).toMatchObject({
      kind: "imei",
      digits: ANNEX_B_IMEI,
      tac: ANNEX_B_TAC,
      snr: ANNEX_B_SNR,
      checkDigit: "7",
      checkValid: true,
      computedCheckDigit: "7",
      imei: ANNEX_B_IMEI,
      warnings: [],
    });
  });

  it("reports a wrong check digit", () => {
    const r = parseImei("260531793113835");
    expect(r.checkValid).toBe(false);
    expect(r.warnings).toEqual([expect.stringMatching(/expected "7"/)]);
  });

  it("treats a trailing 0 as the spare digit sent over the air (§6.2.1), not an error", () => {
    const r = parseImei("260531793113830");
    expect(r.checkValid).toBe(false);
    expect(r.warnings).toEqual([]);
    expect(r.notes.join(" ")).toMatch(/spare digit/);
    expect(r.imei).toBe(ANNEX_B_IMEI);
  });

  it("completes a 14-digit IMEI with its check digit", () => {
    const r = parseImei("26053179311383");
    expect(r.checkDigit).toBe("");
    expect(r.imei).toBe(ANNEX_B_IMEI);
  });

  it("splits a 16-digit IMEISV into TAC, SNR and SVN (§6.2.2)", () => {
    const r = parseImei("2605317931138301");
    expect(r).toMatchObject({ kind: "imeisv", tac: ANNEX_B_TAC, snr: ANNEX_B_SNR, svn: "01", imei: ANNEX_B_IMEI });
    expect(parseImei("2605317931138399").warnings.join(" ")).toMatch(/SVN 99 is reserved/);
  });

  it("converts between IMEI and IMEISV", () => {
    expect(imeiToImeisv(ANNEX_B_IMEI, "05")).toBe("2605317931138305");
    expect(imeisvToImei("2605317931138305")).toBe(ANNEX_B_IMEI);
    expect(() => imeiToImeisv(ANNEX_B_IMEI, "5")).toThrow(/SVN/);
    expect(() => imeisvToImei(ANNEX_B_IMEI)).toThrow(/16 digits/);
  });

  it("rejects other lengths and characters", () => {
    expect(() => parseImei("2605317931")).toThrow(/10 digits/);
    expect(() => parseImei("26053179311383A")).toThrow(/digits only/);
    expect(() => parseImei("")).toThrow(/No digits/);
  });
});
