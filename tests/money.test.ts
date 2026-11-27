import { describe, expect, it } from "vitest";
import { centsToDecimalString, splitEvenly, toCents, toPEN } from "@/lib/finance/money";

describe("money", () => {
  it("toCents desde string (numeric de Postgres) y número", () => {
    expect(toCents("1234.56")).toBe(123456);
    expect(toCents("379.38")).toBe(37938);
    expect(toCents("1,000")).toBe(100000);
    expect(toCents("-21.85")).toBe(-2185);
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents(1.005)).toBe(101);
    expect(toCents("2.345")).toBe(235);
    expect(() => toCents("abc")).toThrow();
  });

  it("centsToDecimalString", () => {
    expect(centsToDecimalString(123456)).toBe("1234.56");
    expect(centsToDecimalString(5)).toBe("0.05");
    expect(centsToDecimalString(-2185)).toBe("-21.85");
  });

  it("convierte USD a PEN redondeando a céntimos", () => {
    expect(toPEN(2185, "USD", { usdToPen: 3.75 })).toBe(8194); // 81.9375
    expect(toPEN(2185, "USD", { usdToPen: 3.38 })).toBe(7385); // 73.853
    expect(toPEN(100000, "PEN", { usdToPen: 3.75 })).toBe(100000);
  });

  it("splitEvenly suma exacto", () => {
    expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
    expect(splitEvenly(10, 4).reduce((a, b) => a + b)).toBe(10);
    expect(splitEvenly(5, 0)).toEqual([]);
  });
});
