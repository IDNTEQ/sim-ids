import { describe, expect, it } from "vitest";
import { detectIdentifier } from "../src/index.js";
import { data } from "./fixtures.js";

const kind = (s: string) => detectIdentifier(s)?.kind;

describe("detectIdentifier", () => {
  it("returns null for empty input", () => {
    expect(detectIdentifier("   ")).toBeNull();
  });

  it("recognises activation codes", () => {
    expect(kind("LPA:1$smdp.example.com$04386-AGYFT-A74Y8-3F815")).toBe("activation-code");
    expect(kind("1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$$1")).toBe("activation-code");
  });

  it("recognises EIDs", () => {
    const r = detectIdentifier("8904 9032 1234 5123 4512 3456 7890 1235");
    expect(r?.kind).toBe("eid");
    if (r?.kind === "eid") expect(r.result.checkValid).toBe(true);
  });

  it("recognises printed ICCIDs, with or without F padding", () => {
    const r = detectIdentifier("8955 0100 1283 2773 428");
    expect(r?.kind).toBe("iccid");
    if (r?.kind === "iccid") {
      expect(r.result.fromBcd).toBe(false);
      expect(r.result.luhnValid).toBe(true);
    }
    expect(kind("8955010012832773428F")).toBe("iccid");
  });

  it("recognises raw EF_ICCID bytes", () => {
    const r = detectIdentifier("98 10 14 30 12 11 81 15 70 02");
    expect(r?.kind).toBe("iccid");
    if (r?.kind === "iccid") {
      expect(r.result.fromBcd).toBe(true);
      expect(r.result.iccid).toBe("89014103211118510720");
    }
    expect(kind("98550100218223374782F")).toBe("unknown"); // 21 nibbles: not whole bytes
  });

  it("recognises printed IMSIs and raw EF_IMSI", () => {
    const r = detectIdentifier("724050123456789");
    expect(r?.kind).toBe("imsi");
    if (r?.kind === "imsi") expect(r.result.kind).toBe("plain");
    const raw = detectIdentifier("08 39 01 51 10 32 54 76 98");
    expect(raw?.kind).toBe("imsi");
    if (raw?.kind === "imsi") expect(raw.result.kind).toBe("raw");
  });

  it("explains what it cannot recognise", () => {
    const r = detectIdentifier("12345678901234567890123");
    expect(r?.kind).toBe("unknown");
    if (r?.kind === "unknown") expect(r.reason).toMatch(/23 digits/);
    expect(kind("hello")).toBe("unknown");
    expect(kind("00 A4 00 04 02 3F 00")).toBe("unknown");
  });
});

describe("detectIdentifier with numbering data", () => {
  it("passes the data through to the parsers", () => {
    const r = detectIdentifier("724050123456789", { data });
    expect(r?.kind).toBe("imsi");
    if (r?.kind === "imsi") expect(r.result.imsi.country).toBe("Brazil");
    const c = detectIdentifier("8955 0100 1283 2773 428", { data });
    if (c?.kind === "iccid") expect(c.result.segments.countryName).toBe("Brazil");
    else expect.fail("not read as an ICCID");
  });
});
