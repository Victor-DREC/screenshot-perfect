import type { DataStore, Row, Ticket, TripRoute } from "./mock-data";

export const BUS_STATUSES = [
  "Disponible",
  "En ruta",
  "Mantenimiento",
  "Fuera de servicio",
] as const;
export type BusStatus = (typeof BUS_STATUSES)[number];

export const DRIVER_STATUSES = [
  "Disponible",
  "En servicio",
  "Descanso",
  "Suspendido",
  "Inactivo",
] as const;
export type DriverStatus = (typeof DRIVER_STATUSES)[number];

export const ROUTE_STATUSES = ["Activa", "Suspendida", "Inactiva"] as const;
export type RouteStatus = (typeof ROUTE_STATUSES)[number];

export const OFFER_STATUSES = ["Programada", "Activa", "Vencida", "Desactivada"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const TOUR_STATUSES = ["Disponible", "Próximamente", "Suspendida", "Finalizada"] as const;
export type TourStatus = (typeof TOUR_STATUSES)[number];

export const TICKET_STATUSES = ["Confirmado", "Pendiente", "Utilizado", "Cancelado"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export type StatusTone = "green" | "yellow" | "red" | "gray" | "blue";

export type ValidationResult = {
  ok: boolean;
  error?: string;
};

export function todayIsoDate(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function getStatusTone(status: string): StatusTone {
  switch (status) {
    case "Disponible":
    case "Activo":
    case "Activa":
    case "Confirmado":
      return "green";
    case "Pendiente":
    case "Programada":
    case "Próximamente":
    case "Descanso":
    case "Mantenimiento":
      return "yellow";
    case "Suspendido":
    case "Suspendida":
    case "Cancelado":
    case "Fuera de servicio":
    case "Vencida":
      return "red";
    case "En servicio":
    case "En ruta":
      return "blue";
    case "Inactivo":
    case "Inactiva":
    case "Desactivada":
    case "Finalizada":
    case "Utilizado":
    case "Completado":
    default:
      return "gray";
  }
}

export function normalizeBusStatus(raw: unknown, active: boolean): BusStatus {
  const value = String(raw ?? "");
  if (BUS_STATUSES.includes(value as BusStatus)) {
    return value as BusStatus;
  }
  return active ? "Disponible" : "Fuera de servicio";
}

export function normalizeDriverStatus(raw: unknown, active: boolean): DriverStatus {
  const value = String(raw ?? "");
  if (DRIVER_STATUSES.includes(value as DriverStatus)) {
    return value as DriverStatus;
  }
  return active ? "Disponible" : "Inactivo";
}

export function normalizeRouteStatus(raw: unknown, active: boolean): RouteStatus {
  const value = String(raw ?? "");
  if (ROUTE_STATUSES.includes(value as RouteStatus)) {
    return value as RouteStatus;
  }
  return active ? "Activa" : "Inactiva";
}

export function normalizeTourStatus(raw: unknown, active: boolean): TourStatus {
  const value = String(raw ?? "");
  if (TOUR_STATUSES.includes(value as TourStatus)) {
    return value as TourStatus;
  }
  return active ? "Disponible" : "Suspendida";
}

export function normalizeTicketStatus(raw: unknown): TicketStatus {
  const value = String(raw ?? "");
  if (value === "Completado") return "Utilizado";
  if (TICKET_STATUSES.includes(value as TicketStatus)) {
    return value as TicketStatus;
  }
  return "Confirmado";
}

export function computeOfferStatus(offer: Row, referenceDate = todayIsoDate()): OfferStatus {
  if (Boolean(offer["manualDisabled"]) || String(offer["status"] ?? "") === "Desactivada") {
    return "Desactivada";
  }
  const startDate = String(offer["startDate"] ?? "2026-01-01");
  const endDate = String(offer["endDate"] ?? "2027-12-31");
  if (endDate < referenceDate) {
    return "Vencida";
  }
  if (startDate > referenceDate) {
    return "Programada";
  }
  return "Activa";
}

export function isBusAssignable(bus: Row): boolean {
  const status = normalizeBusStatus(bus["status"], bus.active);
  return status === "Disponible" || status === "En ruta";
}

export function isDriverAssignable(driver: Row): boolean {
  const status = normalizeDriverStatus(driver["status"], driver.active);
  return status === "Disponible" || status === "En servicio";
}

export function canTransitionBusStatus(from: BusStatus, to: BusStatus): ValidationResult {
  if (from === to) return { ok: true };
  if ((from === "Mantenimiento" || from === "Fuera de servicio") && to === "En ruta") {
    return {
      ok: false,
      error: `Un bus en ${from.toLowerCase()} debe pasar primero a Disponible antes de asignarse a ruta.`,
    };
  }
  return { ok: true };
}

export function canTransitionDriverStatus(from: DriverStatus, to: DriverStatus): ValidationResult {
  if (from === to) return { ok: true };
  if (
    (from === "Descanso" || from === "Suspendido" || from === "Inactivo") &&
    to === "En servicio"
  ) {
    return {
      ok: false,
      error: `Un chofer en estado ${from} debe pasar primero a Disponible para recibir servicio.`,
    };
  }
  return { ok: true };
}

export function canTransitionTourStatus(from: TourStatus, to: TourStatus): ValidationResult {
  if (from === to) return { ok: true };
  if (from === "Finalizada" && to === "Suspendida") {
    return {
      ok: false,
      error: "Una ruta turística finalizada no puede pasar a suspendida.",
    };
  }
  return { ok: true };
}

export function canTransitionTicketStatus(from: TicketStatus, to: TicketStatus): ValidationResult {
  if (from === to) return { ok: true };
  if (from === "Cancelado") {
    return {
      ok: false,
      error: "Un boleto cancelado no puede reactivarse ni validarse para embarque.",
    };
  }
  if (from === "Utilizado") {
    return {
      ok: false,
      error: "Un boleto utilizado no puede volver a habilitarse ni modificarse.",
    };
  }
  if (from === "Pendiente" && to === "Utilizado") {
    return {
      ok: false,
      error: "Un boleto pendiente debe confirmarse antes de validarse como utilizado.",
    };
  }
  return { ok: true };
}

export function validateRouteAssignment(
  route: Pick<TripRoute, "bus" | "driver"> & { status?: string; active?: boolean },
  buses: Row[],
  drivers: Row[],
): ValidationResult {
  const routeStatus = normalizeRouteStatus(route.status, route.active ?? true);
  if (routeStatus !== "Activa") {
    return { ok: true };
  }
  const assignedBus = buses.find((b) => b.name === route.bus);
  if (assignedBus && !isBusAssignable(assignedBus)) {
    return {
      ok: false,
      error: `La unidad ${assignedBus.name} está en estado ${String(assignedBus["status"])} y no puede asignarse a viajes activos.`,
    };
  }
  const assignedDriver = drivers.find((d) => d.name === route.driver);
  if (assignedDriver && !isDriverAssignable(assignedDriver)) {
    return {
      ok: false,
      error: `El chofer ${assignedDriver.name} está en estado ${String(assignedDriver["status"])} y no puede recibir asignaciones.`,
    };
  }
  return { ok: true };
}

export function reconcileDataStore(store: DataStore, referenceDate = todayIsoDate()): DataStore {
  const routes: TripRoute[] = store.routes.map((route) => {
    const status = normalizeRouteStatus(route.status, route.active);
    return {
      ...route,
      status,
      active: status === "Activa",
    };
  });

  const activeRouteBuses = new Set(routes.filter((r) => r.status === "Activa").map((r) => r.bus));
  const activeRouteDrivers = new Set(
    routes.filter((r) => r.status === "Activa").map((r) => r.driver),
  );

  const buses: Row[] = store.buses.map((bus) => {
    const rawStatus = normalizeBusStatus(bus["status"], bus.active);
    if (rawStatus === "Mantenimiento" || rawStatus === "Fuera de servicio") {
      return {
        ...bus,
        status: rawStatus,
        active: false,
      };
    }
    const inRoute = activeRouteBuses.has(bus.name);
    return {
      ...bus,
      status: inRoute ? "En ruta" : "Disponible",
      active: true,
    };
  });

  const drivers: Row[] = store.drivers.map((driver) => {
    const rawStatus = normalizeDriverStatus(driver["status"], driver.active);
    if (rawStatus === "Descanso" || rawStatus === "Suspendido" || rawStatus === "Inactivo") {
      return {
        ...driver,
        status: rawStatus,
        active: false,
      };
    }
    const inService = activeRouteDrivers.has(driver.name);
    return {
      ...driver,
      status: inService ? "En servicio" : "Disponible",
      active: true,
    };
  });

  const offers: Row[] = store.offers.map((offer) => {
    const manualDisabled =
      Boolean(offer["manualDisabled"]) ||
      (offer["status"] === "Desactivada" && offer.active === false);
    const normalizedOffer: Row = {
      ...offer,
      startDate: String(offer["startDate"] ?? "2026-12-01"),
      endDate: String(offer["endDate"] ?? "2027-06-30"),
      manualDisabled,
    };
    const status = computeOfferStatus(normalizedOffer, referenceDate);
    return {
      ...normalizedOffer,
      status,
      active: status === "Activa",
    };
  });

  const tours: Row[] = store.tours.map((tour) => {
    const status = normalizeTourStatus(tour["status"], tour.active);
    return {
      ...tour,
      status,
      active: status === "Disponible",
    };
  });

  const tickets: Ticket[] = store.tickets.map((ticket) => ({
    ...ticket,
    status: normalizeTicketStatus(ticket.status),
  }));

  const passengers: Row[] = store.passengers.map((passenger) => ({
    ...passenger,
    status: passenger.active ? "Activo" : "Inactivo",
  }));

  const loyalty: Row[] = store.loyalty.map((customer) => ({
    ...customer,
    status: customer.active ? "Activo" : "Inactivo",
  }));

  const incidents: Row[] = store.incidents.map((incident) => ({
    ...incident,
    status: incident.active ? "Activa" : "Inactiva",
  }));

  return {
    routes,
    buses,
    drivers,
    passengers,
    offers,
    tours,
    incidents,
    loyalty,
    tickets,
  };
}
