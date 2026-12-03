import { describe, expect, it } from "vitest";
import { compareSeverity, detectPersonalData, getCheck, loadCatalogue, rateSeverity } from "../src/index.ts";

describe("rateSeverity", () => {
  it.each([
    ["C09", true, "confirmed", "critical"],
    ["C09", false, "confirmed", "high"],
    ["C10", true, "likely", "high"],
    ["C10", false, "likely", "medium"],
    ["C14", true, "confirmed", "critical"],
    ["C01", false, "confirmed", "critical"],
    ["C06", true, "confirmed", "low"],
    ["C03", false, "likely", "info"]
  ] as const)("%s with personalData=%s and %s gives %s", (id, personalData, confidence, expected) => {
    expect(rateSeverity(getCheck(id), { personalData, confidence })).toBe(expected);
  });

  it("gives the same answer every time for the same input", () => {
    for (const check of loadCatalogue().checks) {
      const input = { personalData: true, confidence: "confirmed" as const };
      expect(rateSeverity(check, input)).toBe(rateSeverity(check, input));
    }
  });

  it("sorts more severe findings first", () => {
    const sorted = (["low", "critical", "medium"] as const).slice().sort(compareSeverity);
    expect(sorted).toEqual(["critical", "medium", "low"]);
  });
});

describe("detectPersonalData", () => {
  const terms = loadCatalogue().personalDataTerms;

  it("finds personal fields in common naming styles", () => {
    const fields = ["id", "email", "phoneNumber", "first_name", "delivery_address", "customer-name", "NIN", "created_at"];
    expect(detectPersonalData(fields, terms)).toEqual([
      "email",
      "phoneNumber",
      "first_name",
      "delivery_address",
      "customer-name",
      "NIN"
    ]);
  });

  it("does not flag ordinary fields", () => {
    const fields = ["id", "product_name", "price", "status", "created_at", "nineteen", "binary_data", "pinned"];
    expect(detectPersonalData(fields, terms)).toEqual([]);
  });
});
