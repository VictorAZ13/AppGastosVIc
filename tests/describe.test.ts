import { describe, expect, it } from "vitest";
import { describeEnd, describeRule } from "@/lib/dates/describe";

describe("describeRule", () => {
  it("textos en español", () => {
    expect(describeRule({ type: "fixed_day", day: 5 })).toBe("Día 5 de cada mes");
    expect(describeRule({ type: "fixed_day", day: 1, adjust: "previous" })).toBe("Día 1 de cada mes (o día hábil anterior)");
    expect(describeRule({ type: "penultimate_business_day" })).toBe("Penúltimo día hábil del mes");
    expect(describeRule({ type: "last_business_day" })).toBe("Último día hábil del mes");
    expect(describeRule({ type: "weekly", weekday: 1 })).toBe("Cada lunes");
    expect(describeRule({ type: "yearly", month: 7, day: 15, adjust: "previous" })).toBe(
      "Cada 15 de julio (o día hábil anterior)",
    );
  });
  it("fin", () => {
    expect(describeEnd({ installments: 12 })).toBe("12 cuotas");
    expect(describeEnd({ installments: 1 })).toBe("1 cuota");
    expect(describeEnd({ endDate: "2027-05-20" })).toBe("hasta 20/05/2027");
    expect(describeEnd({})).toBe("sin fecha de fin");
  });
});
