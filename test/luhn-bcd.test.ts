/**
 * Luhn (ISO/IEC 7812-1 Annex B) and swapped-nibble BCD (ETSI TS 102 221 §13.2,
 * 3GPP TS 31.102 §4.2.2).
 *
 * Test vectors are independent of the code under test: published sample values,
 * worked examples from the specifications, or values computed by hand. No
 * expected value comes from calling the library itself.
 */
import { describe, expect, it } from "vitest";
import {
  bcdSwapToDigits,
  bytesToHex,
  digitsToBcdSwap,
  hexToBytes,
  isHex,
  luhnAppend,
  luhnCheckDigit,
  luhnValidate,
  nibbleSwap,
  normalizeHex,
} from "../src/index.js";

describe("luhn (ISO/IEC 7812-1 Annex B)", () => {
  it("validates the classic Luhn test number", () => {
    expect(luhnValidate("79927398713")).toBe(true);
    expect(luhnValidate("79927398710")).toBe(false);
  });
  it("computes the check digit", () => {
    expect(luhnCheckDigit("7992739871")).toBe(3);
    expect(luhnAppend("7992739871")).toBe("79927398713");
  });
  it("rejects non-digit input", () => {
    expect(luhnValidate("7992739871X")).toBe(false);
    expect(() => luhnCheckDigit("79927z")).toThrow();
  });
});

describe("hex helpers", () => {
  it("normalizes pasted hex", () => {
    expect(normalizeHex("0x98 0x10:14-30_12,11")).toBe("981014301211");
    expect(isHex("98 10")).toBe(true);
    expect(isHex("981")).toBe(false);
    expect(hexToBytes("0A ff")).toEqual([10, 255]);
    expect(bytesToHex([10, 255])).toBe("0A FF");
    expect(() => hexToBytes("ABC")).toThrow(/odd number/);
  });
});

describe("bcd nibble-swap (ETSI TS 102 221 §13.2: BCD, left justified, padded with 'F')", () => {
  it("swaps nibbles", () => {
    expect(nibbleSwap("1234")).toBe("2143");
  });
  it("decodes swapped BCD with F padding (19-digit ICCID)", () => {
    expect(bcdSwapToDigits("98 55 10 00 21 38 72 37 24 F8")).toBe("8955010012832773428");
  });
  it("encodes an odd digit count with a trailing F", () => {
    expect(digitsToBcdSwap("8955010012832773428")).toBe("985510002138723724F8");
  });
  it("pads to a fixed file size when asked", () => {
    expect(digitsToBcdSwap("1234", 4)).toBe("2143FFFF");
    expect(() => digitsToBcdSwap("123456789", 4)).toThrow(/do not fit/);
  });
  it("rejects malformed BCD instead of altering it", () => {
    expect(() => bcdSwapToDigits("123")).toThrow(/odd number of nibbles/);
    expect(() => bcdSwapToDigits("1G")).toThrow(/non-hex/);
    expect(() => bcdSwapToDigits("FA")).toThrow(/not a decimal digit/);
    expect(() => digitsToBcdSwap("12A4")).toThrow(/digits only/);
  });
});
