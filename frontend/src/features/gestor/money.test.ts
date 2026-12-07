import { describe, it, expect } from "vitest";
import { lineTotal, totalCart } from "./money";
describe("Cálculos de importes en la vista previa", () => {
  it("calcula subtotal como precio por cantidad", () =>
    expect(lineTotal("12.50", "3").subtotal).toBe("37.50"));
  it("calcula impuesto como subtotal por tasa dividido entre cien", () =>
    expect(lineTotal("12.50", "3", "16").impuesto).toBe("6.00"));
  it("calcula total como subtotal más impuesto", () =>
    expect(lineTotal("12.50", "3", "16").total).toBe("43.50"));
  it("suma dinero decimal sin error flotante", () =>
    expect(
      totalCart([
        { price: "0.10", quantity: 1 },
        { price: "0.20", quantity: 1 },
      ]),
    ).toBe("0.30"));
});
