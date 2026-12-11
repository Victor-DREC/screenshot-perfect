import { describe, it, expect } from "vitest";
import {
  advanceDiscount,
  initialData,
  loyaltyDiscount,
  mockLogin,
  occupiedSeats,
  priceTotal,
} from "./mock-data";
describe("Reglas del prototipo", () => {
  it("distingue los beneficios simulados de fidelización", () => {
    expect(loyaltyDiscount("Bronce")).toBe(2);
    expect(loyaltyDiscount("Plata")).toBe(3);
    expect(loyaltyDiscount("Oro")).toBe(5);
    expect(loyaltyDiscount("Platino")).toBe(8);
    expect(loyaltyDiscount("Desconocida")).toBe(0);
  });
  it("aplica 20% desde 30 días", () => {
    expect(advanceDiscount(30)).toBe(20);
    expect(advanceDiscount(29)).toBe(15);
  });
  it("aplica 15% desde 15 días", () => {
    expect(advanceDiscount(15)).toBe(15);
    expect(advanceDiscount(14)).toBe(10);
  });
  it("aplica 10% desde 7 días", () => {
    expect(advanceDiscount(7)).toBe(10);
    expect(advanceDiscount(6)).toBe(5);
  });
  it("aplica 5% desde 3 días", () => {
    expect(advanceDiscount(3)).toBe(5);
    expect(advanceDiscount(2)).toBe(0);
  });
  it("crea 50 pasajeros", () => expect(initialData.passengers).toHaveLength(50));
  it("crea 15 buses", () => expect(initialData.buses).toHaveLength(15));
  it("crea 20 choferes", () => expect(initialData.drivers).toHaveLength(20));
  it("crea 25 rutas", () => expect(initialData.routes).toHaveLength(25));
  it("crea 10 promociones", () => expect(initialData.offers).toHaveLength(10));
  it("crea 5 paquetes turísticos", () => expect(initialData.tours).toHaveLength(5));
  it("crea 100 tickets", () => expect(initialData.tickets).toHaveLength(100));
  it("admite solo los dos roles simulados", () => {
    expect(mockLogin("admin@gmail.com", "admin")?.role).toBe("admin");
    expect(mockLogin("usuario1@gmail.com", "usuario")?.role).toBe("user");
    expect(mockLogin("admin@gmail.com", "incorrecta")).toBeNull();
  });
  it("reserva asientos por ruta y fecha, no por bus global", () => {
    expect(occupiedSeats(initialData.tickets, "route-1", "2026-12-20")).toEqual([1]);
    expect(occupiedSeats(initialData.tickets, "route-1", "2026-12-21")).toEqual([]);
  });
  it("calcula descuentos e impuestos sin errores de redondeo", () =>
    expect(priceTotal(18, 2, 10)).toEqual({ subtotal: 32.4, tax: 4.86, total: 37.26 }));
});
