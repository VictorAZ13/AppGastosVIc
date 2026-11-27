import { describe, expect, it } from "vitest";
import { formatDate, formatMoney } from "@/lib/format";

describe("formatMoney", () => {
  it("formatea soles con separador de miles", () => {
    expect(formatMoney(1234.56)).toBe("S/ 1,234.56");
    expect(formatMoney(1000)).toBe("S/ 1,000.00");
    expect(formatMoney(-300)).toBe("-S/ 300.00");
  });
  it("formatea dólares", () => {
    expect(formatMoney(21.85, "USD")).toBe("US$ 21.85");
  });
});

describe("formatDate", () => {
  it("formatea fechas ISO como dd/MM/yyyy", () => {
    expect(formatDate("2026-11-27")).toBe("27/11/2026");
  });
  it("usa la zona America/Lima para instantes", () => {
    // 2026-12-01T03:00Z es todavía 30/11 en Lima (UTC-5)
    expect(formatDate(new Date("2026-12-01T03:00:00Z"))).toBe("30/11/2026");
  });
});
