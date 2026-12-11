import { describe, it, expect } from "vitest";
import {
  advanceDiscount,
  initialData,
  loyaltyDiscount,
  mockLogin,
  occupiedSeats,
  priceTotal,
} from "./mock-data";
import {
  canTransitionBusStatus,
  canTransitionTicketStatus,
  computeOfferStatus,
  isBusAssignable,
  isDriverAssignable,
  reconcileDataStore,
} from "./status-manager";
import { paginateItems } from "@/components/pagination";

describe("Reglas del Sistema de Gestión de Transporte", () => {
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

  it("sincroniza buses en mantenimiento o fuera de servicio como inactivos y no asignables", () => {
    const next = reconcileDataStore({
      ...initialData,
      buses: initialData.buses.map((b, i) => (i === 0 ? { ...b, status: "Mantenimiento" } : b)),
    });
    const firstBus = next.buses[0]!;
    expect(firstBus["status"]).toBe("Mantenimiento");
    expect(firstBus.active).toBe(false);
    expect(isBusAssignable(firstBus)).toBe(false);
    expect(canTransitionBusStatus("Mantenimiento", "En ruta").ok).toBe(false);
    expect(canTransitionBusStatus("Mantenimiento", "Disponible").ok).toBe(true);
  });

  it("bloquea choferes suspendidos, en descanso o inactivos para nuevas asignaciones", () => {
    const suspended = initialData.drivers.find((d) => d["status"] === "Suspendido")!;
    const rest = initialData.drivers.find((d) => d["status"] === "Descanso")!;
    const available = initialData.drivers.find((d) => d["status"] === "Disponible")!;
    expect(isDriverAssignable(suspended)).toBe(false);
    expect(isDriverAssignable(rest)).toBe(false);
    expect(isDriverAssignable(available)).toBe(true);
  });

  it("calcula automáticamente estados de promociones según fechas y desactivación", () => {
    expect(
      computeOfferStatus(
        { id: "1", name: "Futura", active: true, startDate: "2027-01-10", endDate: "2027-02-01" },
        "2026-12-11",
      ),
    ).toBe("Programada");
    expect(
      computeOfferStatus(
        { id: "2", name: "Vencida", active: true, startDate: "2026-10-01", endDate: "2026-11-30" },
        "2026-12-11",
      ),
    ).toBe("Vencida");
    expect(
      computeOfferStatus(
        {
          id: "3",
          name: "Manual",
          active: false,
          manualDisabled: true,
          startDate: "2026-12-01",
          endDate: "2027-01-01",
        },
        "2026-12-11",
      ),
    ).toBe("Desactivada");
  });

  it("no permite reactivar ni validar boletos cancelados o utilizados", () => {
    expect(canTransitionTicketStatus("Cancelado", "Confirmado").ok).toBe(false);
    expect(canTransitionTicketStatus("Cancelado", "Utilizado").ok).toBe(false);
    expect(canTransitionTicketStatus("Utilizado", "Confirmado").ok).toBe(false);
    expect(canTransitionTicketStatus("Confirmado", "Utilizado").ok).toBe(true);
  });

  it("pagina correctamente a 10 registros y ajusta página fuera de rango", () => {
    const items = Array.from({ length: 50 }, (_, i) => i + 1);
    const page1 = paginateItems(items, 1, 10);
    expect(page1.pageItems).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(page1.totalPages).toBe(5);
    const clamped = paginateItems(items.slice(0, 5), 4, 10);
    expect(clamped.safePage).toBe(1);
    expect(clamped.pageItems).toHaveLength(5);
  });
});
