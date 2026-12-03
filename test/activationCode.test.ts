import { describe, it, expect } from "vitest";
import { buildActivationCode, parseActivationCode } from "../src/index.js";

// GSMA SGP.22 v2.6 §4.1, Table 8 and the five published examples (pp. 122–123); v2.7 (2026) is unchanged.
// v3 fields: SGP.22 v3.1 §4.1–4.1.3, https://www.gsma.com/esim/wp-content/uploads/2023/12/SGP.22-v3.1.pdf
// https://www.gsma.com/solutions-and-impact/technologies/esim/wp-content/uploads/2024/09/SGP.22-v2.6.pdf
const examples = [
  ["1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815", undefined, false],
  ["1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$$1", undefined, true],
  ["1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$1.3.6.1.4.1.31746$1", "1.3.6.1.4.1.31746", true],
  ["1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$1.3.6.1.4.1.31746", "1.3.6.1.4.1.31746", false],
  ["1$SMDP.GSMA.COM$$1.3.6.1.4.1.31746", "1.3.6.1.4.1.31746", false],
] as const;

describe("SGP.22 activation-code conformance", () => {
  it.each(examples)("decodes the published QR payload LPA:%s", (code, oid, required) => {
    // §4.1 adds LPA: to the manual-entry examples when carried in a QR code.
    const result = parseActivationCode(`LPA:${code}`);
    expect(result).toMatchObject({
      hadLpaPrefix: true,
      formatVersion: "1",
      smdpAddress: "SMDP.GSMA.COM",
      matchingId: code === examples[4][0] ? "" : "04386-AGYFT-A74Y8-3F815",
      smdpOid: oid,
      confirmationCodeRequired: required,
      warnings: [],
    });
  });

  // Constructed mutations of the first published example, not published vectors.
  // §4.1.1 permits only A–Z, 0–9 and hyphen in a nonempty MatchingID.
  it.each(["04386-agyft", "04386_AGYFT", "04386 AGYFT", "04386/AGYFT", "04386-É"])(
    "warns on invalid MatchingID %s without changing it",
    (matchingId) => {
      const result = parseActivationCode(`1$SMDP.GSMA.COM$${matchingId}`);
      expect(result.matchingId).toBe(matchingId);
      expect(result.warnings).toEqual([expect.stringMatching(/matching ID.*A-Z.*0-9/i)]);
    }
  );

  // §4.1 requires ignoring delimiters and parameters beyond Table 8 (v3.1: seven fields).
  it.each(["$$$FUTURE", "$$$FUTURE$PARAMETER"])(
    "ignores constructed extension %s after the seventh field",
    (extension) => {
      const original = parseActivationCode(examples[2][0]);
      const extended = parseActivationCode(examples[2][0] + extension);
      expect(extended.fields).toEqual(original.fields);
      expect(extended.warnings).toEqual([]);
      expect(extended.notes.some((note) => /extension.*ignored/i.test(note))).toBe(true);
    }
  );

  // SGP.22 v3.1 §4.1 example with an OID and a CI public key indicator.
  it("reads the v3 CI public key indicator (SGP.22 v3.1 §4.1.2 example)", () => {
    const r = parseActivationCode("1$SMDP.EXAMPLE.NET$KL14XA-8C7RLY$1.3.6.1.4.1.31746$$A14D8-971");
    expect(r.warnings).toEqual([]);
    expect(r.smdpOid).toBe("1.3.6.1.4.1.31746");
    expect(r.confirmationCodeRequired).toBe(false);
    expect(r.ciPublicKeyIndicator).toBe("A14D8-971");
    expect(r.notes.some((n) => /v3\.0/.test(n))).toBe(true);
  });

  it("warns on a CI public key indicator that is not even-length upper-case hex", () => {
    expect(parseActivationCode("1$SMDP.EXAMPLE.NET$AB$$$a14d").warnings.join(" ")).toMatch(/CI public key indicator/);
    expect(parseActivationCode("1$SMDP.EXAMPLE.NET$AB$$$A14").warnings.join(" ")).toMatch(/even number/);
  });

  it("allows more than 255 characters only with a Delete Notification for Device Change", () => {
    const long = "1$SMDP.EXAMPLE.NET$AB$$$$" + "X".repeat(300);
    expect(parseActivationCode(long).warnings).toEqual([]);
    expect(parseActivationCode("1$SMDP.EXAMPLE.NET$" + "A".repeat(300)).warnings.join(" ")).toMatch(/255/);
  });

  it("allows an empty confirmation-flag placeholder before a v3 field", () => {
    const result = parseActivationCode(examples[3][0] + "$$A14D8-971");
    expect(result.confirmationCodeRequired).toBe(false);
    expect(result.smdpOid).toBe("1.3.6.1.4.1.31746");
    expect(result.warnings).toEqual([]);
  });

  it("still warns on an invalid confirmation flag before a v3 field", () => {
    const result = parseActivationCode(examples[3][0] + "$2$A14D8-971");
    expect(result.warnings).toEqual([expect.stringMatching(/Confirmation Code Required Flag is "2"/)]);
  });
});

// GSMA SGP.22 v2.2.2 §4.1 examples (same five as above, without the LPA: prefix) and field checks.
describe("SGP.22 activation code (v2.2.2 §4.1 examples)", () => {
  it("parses the spec examples without warnings", () => {
    const a = parseActivationCode("1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815");
    expect(a.warnings).toEqual([]);
    expect(a.smdpAddress).toBe("SMDP.GSMA.COM");
    expect(a.matchingId).toBe("04386-AGYFT-A74Y8-3F815");
    expect(a.smdpOid).toBeUndefined();
    expect(a.confirmationCodeRequired).toBe(false);

    const b = parseActivationCode("1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$$1");
    expect(b.warnings).toEqual([]);
    expect(b.smdpOid).toBeUndefined();
    expect(b.confirmationCodeRequired).toBe(true);

    const c = parseActivationCode("1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$1.3.6.1.4.1.31746$1");
    expect(c.warnings).toEqual([]);
    expect(c.smdpOid).toBe("1.3.6.1.4.1.31746");
    expect(c.confirmationCodeRequired).toBe(true);

    const d = parseActivationCode("1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$1.3.6.1.4.1.31746");
    expect(d.warnings).toEqual([]);
    expect(d.confirmationCodeRequired).toBe(false);
  });

  it("accepts the spec example with an empty matching ID — note, not warning", () => {
    const r = parseActivationCode("1$SMDP.GSMA.COM$$1.3.6.1.4.1.31746");
    expect(r.warnings).toEqual([]);
    expect(r.matchingId).toBe("");
    expect(r.smdpOid).toBe("1.3.6.1.4.1.31746");
    expect(r.notes.some((n) => /matching ID is empty/.test(n))).toBe(true);
  });

  it("strips the LPA: prefix", () => {
    const r = parseActivationCode("LPA:1$smdp.example.com$04386-AGYFT-A74Y8-3F815");
    expect(r.hadLpaPrefix).toBe(true);
    expect(r.formatVersion).toBe("1");
    expect(r.smdpAddress).toBe("smdp.example.com");
    expect(r.warnings).toEqual([]);
  });

  it("warns on a bad FQDN, format version and missing matching-ID field", () => {
    expect(parseActivationCode("1$not_a_host$MATCH").warnings.some((w) => /FQDN/.test(w))).toBe(true);
    expect(parseActivationCode("2$smdp.gsma.com$MATCH").warnings.some((w) => /format version/.test(w))).toBe(true);
    expect(parseActivationCode("1$smdp.gsma.com").warnings.some((w) => /matching ID field is missing/.test(w))).toBe(true);
  });

  it("warns on an invalid flag, a non-OID and an over-long code", () => {
    const flag = parseActivationCode("1$smdp.gsma.com$MATCH$$2");
    expect(flag.confirmationCodeRequired).toBe(false);
    expect(flag.warnings.some((w) => /Confirmation Code Required Flag is "2"/.test(w))).toBe(true);

    expect(
      parseActivationCode("1$smdp.gsma.com$MATCH$garbage").warnings.some((w) => /not a dotted-decimal/.test(w))
    ).toBe(true);

    const long = parseActivationCode("1$smdp.gsma.com$" + "A".repeat(256));
    expect(long.warnings.some((w) => /maximum of 255/.test(w))).toBe(true);
    const maxOk = parseActivationCode("1$smdp.gsma.com$" + "A".repeat(255 - "1$smdp.gsma.com$".length));
    expect(maxOk.warnings).toEqual([]);
  });

  it("describes the OID as the SM-DP+ certificate OID, not address resolution", () => {
    const note = parseActivationCode("1$smdp.gsma.com$MATCH$1.3.6.1.4.1.31746").fields.find((f) => f.label === "SM-DP+ OID")!.note;
    expect(note).toMatch(/CERT\.DPauth\.ECDSA/);
    expect(note).not.toMatch(/resolv/i);
  });
});

describe("buildActivationCode (SGP.22 §4.1)", () => {
  it("rebuilds the published examples", () => {
    expect(buildActivationCode({ smdpAddress: "SMDP.GSMA.COM", matchingId: "04386-AGYFT-A74Y8-3F815" }, { lpaPrefix: false })).toBe(
      "1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815"
    );
    expect(
      buildActivationCode({ smdpAddress: "SMDP.GSMA.COM", matchingId: "04386-AGYFT-A74Y8-3F815", confirmationCodeRequired: true }, { lpaPrefix: false })
    ).toBe("1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$$1");
    expect(
      buildActivationCode(
        { smdpAddress: "SMDP.GSMA.COM", matchingId: "04386-AGYFT-A74Y8-3F815", smdpOid: "1.3.6.1.4.1.31746", confirmationCodeRequired: true },
        { lpaPrefix: false }
      )
    ).toBe("1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$1.3.6.1.4.1.31746$1");
    expect(buildActivationCode({ smdpAddress: "SMDP.GSMA.COM", smdpOid: "1.3.6.1.4.1.31746" }, { lpaPrefix: false })).toBe(
      "1$SMDP.GSMA.COM$$1.3.6.1.4.1.31746"
    );
    // SGP.22 v3.1 §4.1 example with a CI public key indicator.
    expect(
      buildActivationCode(
        { smdpAddress: "SMDP.EXAMPLE.NET", matchingId: "KL14XA-8C7RLY", smdpOid: "1.3.6.1.4.1.31746", ciPublicKeyIndicator: "A14D8-971" },
        { lpaPrefix: false }
      )
    ).toBe("1$SMDP.EXAMPLE.NET$KL14XA-8C7RLY$1.3.6.1.4.1.31746$$A14D8-971");
  });

  it("adds the LPA: prefix a QR code carries by default and round-trips through the parser", () => {
    const code = buildActivationCode({ smdpAddress: "smdp.example.com", matchingId: "04386-AGYFT-A74Y8-3F815" });
    expect(code).toBe("LPA:1$smdp.example.com$04386-AGYFT-A74Y8-3F815");
    expect(parseActivationCode(code)).toMatchObject({ hadLpaPrefix: true, smdpAddress: "smdp.example.com", warnings: [] });
    expect(buildActivationCode({ smdpAddress: "smdp.example.com" })).toBe("LPA:1$smdp.example.com$");
  });

  it("rejects a missing address and a $ inside a field", () => {
    expect(() => buildActivationCode({ smdpAddress: "" })).toThrow(/SM-DP\+ address/);
    expect(() => buildActivationCode({ smdpAddress: "a.example", matchingId: "A$B" })).toThrow(/\$ delimiter/);
  });
});
