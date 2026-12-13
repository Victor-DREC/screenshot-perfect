import { describe, it, expect } from "vitest";
import {
  addDaysIso,
  findScheduleConflict,
  getBookingWindow,
  getTodayEcuadorIso,
  hasDeparturePassedToday,
  isWithinBookingWindow,
  matchesDateFilter,
} from "./date-schedule";
import {
  advanceDiscount,
  buildInitialData,
  initialData,
  loyaltyDiscount,
  migrateStoredData,
  mockLogin,
  occupiedSeats,
  priceTotal,
  type DataStore,
  type Ticket,
} from "./mock-data";
import {
  canTransitionBusStatus,
  canTransitionTicketStatus,
  computeOfferStatus,
  isBusAssignable,
  isDriverAssignable,
  reconcileDataStore,
  validateRouteAssignment,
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

  it("aplica descuentos por compra anticipada", () => {
    expect(advanceDiscount(30)).toBe(20);
    expect(advanceDiscount(29)).toBe(15);
    expect(advanceDiscount(15)).toBe(15);
    expect(advanceDiscount(14)).toBe(10);
    expect(advanceDiscount(7)).toBe(10);
    expect(advanceDiscount(6)).toBe(5);
    expect(advanceDiscount(3)).toBe(5);
    expect(advanceDiscount(2)).toBe(0);
  });

  it("mantiene los volúmenes base de entidades simuladas", () => {
    expect(initialData.passengers).toHaveLength(50);
    expect(initialData.buses).toHaveLength(15);
    expect(initialData.drivers).toHaveLength(20);
    expect(initialData.routes.length).toBeGreaterThanOrEqual(25);
    expect(initialData.offers).toHaveLength(10);
    expect(initialData.tours).toHaveLength(5);
    expect(initialData.tickets).toHaveLength(100);
  });

  it("admite solo los dos roles simulados", () => {
    expect(mockLogin("admin@gmail.com", "admin")?.role).toBe("admin");
    expect(mockLogin("usuario1@gmail.com", "usuario")?.role).toBe("user");
    expect(mockLogin("admin@gmail.com", "incorrecta")).toBeNull();
  });

  it("distribuye salidas en distintas fechas dentro de los próximos 30 días sin conflictos", () => {
    const today = getTodayEcuadorIso();
    const { minDate, maxDate } = getBookingWindow();
    const uniqueDates = new Set(initialData.routes.map((r) => r.date));

    expect(uniqueDates.size).toBeGreaterThanOrEqual(25);
    expect(initialData.routes.some((r) => r.date === today)).toBe(true);
    expect(initialData.routes.some((r) => r.date === maxDate)).toBe(true);
    expect(initialData.routes.every((r) => r.date >= minDate && r.date <= maxDate)).toBe(true);

    // Misma ruta con múltiples horarios en el mismo día
    const routeDay2 = addDaysIso(today, 2);
    const sameDayQuitoGye = initialData.routes.filter(
      (r) => r.origin === "Quito" && r.destination === "Guayaquil" && r.date === routeDay2,
    );
    expect(sameDayQuitoGye.length).toBeGreaterThanOrEqual(2);
    expect(new Set(sameDayQuitoGye.map((r) => r.departure)).size).toBe(sameDayQuitoGye.length);

    // Cero conflictos de bus o chofer en salidas activas iniciales
    for (const route of initialData.routes) {
      if (route.status === "Inactiva") continue;
      const conflict = findScheduleConflict(route, initialData.routes);
      expect(conflict.ok).toBe(true);
    }
  });

  it("valida la ventana de reserva de 30 días y horarios transcurridos hoy en Ecuador", () => {
    const refNow = new Date("2026-12-12T17:00:00Z"); // 12:00 en Ecuador (UTC-5)
    const window = getBookingWindow(refNow);
    expect(window.minDate).toBe("2026-12-12");
    expect(window.maxDate).toBe("2027-01-11");

    expect(isWithinBookingWindow("2026-12-11", refNow)).toBe(false);
    expect(isWithinBookingWindow("2026-12-12", refNow)).toBe(true);
    expect(isWithinBookingWindow("2027-01-11", refNow)).toBe(true);
    expect(isWithinBookingWindow("2027-01-12", refNow)).toBe(false);

    expect(hasDeparturePassedToday("2026-12-12", "08:00", "Quito", refNow)).toBe(true);
    expect(hasDeparturePassedToday("2026-12-12", "14:30", "Quito", refNow)).toBe(false);
    expect(hasDeparturePassedToday("2026-12-13", "08:00", "Quito", refNow)).toBe(false);
  });

  it("distribuye boletos por usuario en fechas pasadas y futuras sin duplicar asientos por salida", () => {
    const today = getTodayEcuadorIso();
    const user1Tickets = initialData.tickets.filter((t) => t.userId === "user-1");
    const pastUsed = user1Tickets.filter((t) => t.status === "Utilizado");
    const upcoming = user1Tickets.filter((t) => t.status === "Confirmado");

    expect(pastUsed.length).toBeGreaterThanOrEqual(5);
    expect(pastUsed.every((t) => t.date < today)).toBe(true);
    expect(new Set(pastUsed.map((t) => t.date)).size).toBeGreaterThanOrEqual(5);

    expect(upcoming.length).toBeGreaterThanOrEqual(3);
    expect(upcoming.every((t) => t.date > today)).toBe(true);
    expect(new Set(upcoming.map((t) => t.date)).size).toBeGreaterThanOrEqual(3);

    // Verificar cero asientos duplicados en una misma salida (routeId + date)
    const seenSeats = new Set<string>();
    for (const t of initialData.tickets) {
      if (t.status === "Cancelado") continue;
      for (const s of t.seats) {
        const key = `${t.routeId}::${t.date}::${s}`;
        expect(seenSeats.has(key)).toBe(false);
        seenSeats.add(key);
      }
    }
  });

  it("mantiene disponibilidad independiente de asientos por fecha de salida", () => {
    const today = getTodayEcuadorIso();
    const sampleDateA = addDaysIso(today, 9);
    const sampleDateB = addDaysIso(today, 10);
    const customTickets: Ticket[] = [
      {
        id: "TP-TEST-1",
        userId: "user-1",
        name: "Carlos Mendoza",
        routeId: "route-2",
        origin: "Quito",
        destination: "Guayaquil",
        date: sampleDateA,
        time: "08:00",
        seats: [12],
        total: 18,
        status: "Confirmado",
        bus: "TP-002",
        driver: "Miguel Andrade",
      },
    ];
    expect(occupiedSeats(customTickets, "route-2", sampleDateA)).toEqual([12]);
    expect(occupiedSeats(customTickets, "route-2", sampleDateB)).toEqual([]);
  });

  it("impide asignar un mismo bus o chofer en horarios superpuestos", () => {
    const today = getTodayEcuadorIso();
    const day2 = addDaysIso(today, 2);
    const baseRoute = initialData.routes.find((r) => r.date === day2 && r.status === "Activa")!;

    const overlapBus = validateRouteAssignment(
      {
        id: "route-new-1",
        name: "Quito → Cuenca",
        origin: "Quito",
        date: baseRoute.date,
        departure: baseRoute.departure,
        duration: "8 h 00 min",
        bus: baseRoute.bus,
        driver: "Chofer Libre",
        status: "Activa",
      },
      initialData.buses,
      initialData.drivers,
      initialData.routes,
    );
    expect(overlapBus.ok).toBe(false);

    const nonOverlapNextDay = validateRouteAssignment(
      {
        id: "route-new-2",
        name: "Quito → Cuenca",
        origin: "Quito",
        date: addDaysIso(baseRoute.date, 2),
        departure: baseRoute.departure,
        duration: "8 h 00 min",
        bus: baseRoute.bus,
        driver: "Chofer Libre",
        status: "Activa",
      },
      initialData.buses,
      initialData.drivers,
      [],
    );
    expect(nonOverlapNextDay.ok).toBe(true);
  });

  it("filtra correctamente por fechas en todas las opciones administrativas y de usuario", () => {
    const ref = "2026-12-12";
    expect(
      matchesDateFilter("2026-12-12", { preset: "today", date: "", from: "", to: "" }, ref),
    ).toBe(true);
    expect(
      matchesDateFilter("2026-12-13", { preset: "tomorrow", date: "", from: "", to: "" }, ref),
    ).toBe(true);
    expect(
      matchesDateFilter("2026-12-19", { preset: "next7", date: "", from: "", to: "" }, ref),
    ).toBe(true);
    expect(
      matchesDateFilter("2026-12-20", { preset: "next7", date: "", from: "", to: "" }, ref),
    ).toBe(false);
    expect(
      matchesDateFilter("2026-12-27", { preset: "next15", date: "", from: "", to: "" }, ref),
    ).toBe(true);
    expect(
      matchesDateFilter("2027-01-11", { preset: "next30", date: "", from: "", to: "" }, ref),
    ).toBe(true);
    // Historial pasado (>30 días) permitido en filtro específico y rango
    expect(
      matchesDateFilter(
        "2026-10-01",
        { preset: "specific", date: "2026-10-01", from: "", to: "" },
        ref,
      ),
    ).toBe(true);
    expect(
      matchesDateFilter(
        "2026-10-15",
        { preset: "range", date: "", from: "2026-10-01", to: "2026-11-01" },
        ref,
      ),
    ).toBe(true);
  });

  it("migra datos heredados sin sobrescribir compras o reservas de usuarios", () => {
    const today = getTodayEcuadorIso();
    const userPurchasedTicket: Ticket = {
      id: "TP-CUSTOM99",
      userId: "user-1",
      name: "Carlos Mendoza",
      routeId: "route-2",
      origin: "Quito",
      destination: "Guayaquil",
      date: addDaysIso(today, 2),
      time: "08:00",
      seats: [7, 8],
      total: 41.4,
      status: "Confirmado",
      bus: "TP-002",
      driver: "Miguel Andrade",
    };

    const legacyV1Store: DataStore = {
      routes: initialData.routes.slice(0, 25).map((r) => ({ ...r, date: "" })),
      buses: initialData.buses,
      drivers: initialData.drivers,
      passengers: initialData.passengers,
      offers: initialData.offers,
      tours: initialData.tours,
      incidents: initialData.incidents,
      loyalty: initialData.loyalty,
      tickets: [
        userPurchasedTicket,
        {
          ...initialData.tickets[0]!,
          id: "TP-20261000",
          date: "2026-12-20",
          status: "Confirmado",
        },
        {
          ...initialData.tickets[25]!,
          id: "TP-20261025",
          date: "2026-11-10",
          status: "Utilizado",
        },
      ],
    };

    const migrated = migrateStoredData(legacyV1Store, today);
    expect(migrated.schemaVersion).toBe(2);
    expect(
      migrated.tickets.some((t) => t.id === "TP-CUSTOM99" && t.seats.join(",") === "7,8"),
    ).toBe(true);
    const upgradedPast = migrated.tickets.find((t) => t.id === "TP-20261025")!;
    expect(upgradedPast.date).not.toBe("2026-11-10");
    expect(upgradedPast.date < today).toBe(true);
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

  it("permite construir datos dinámicos desde cualquier fecha base sin fechas fijas", () => {
    const customBase = "2027-03-15";
    const dynamicStore = buildInitialData(customBase);
    expect(dynamicStore.routes.some((r) => r.date === customBase)).toBe(true);
    expect(dynamicStore.routes.some((r) => r.date === "2027-04-14")).toBe(true);
  });
});
