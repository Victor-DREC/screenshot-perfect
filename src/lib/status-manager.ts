import {
  addDaysIso,
  findScheduleConflict,
  getBookingWindow,
  getTodayEcuadorIso,
  hasDeparturePassedToday,
  isValidIsoDate,
  isWithinBookingWindow,
} from "./date-schedule";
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
  return getTodayEcuadorIso();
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
  const startDate = String(offer["startDate"] ?? addDaysIso(referenceDate, -30));
  const endDate = String(offer["endDate"] ?? addDaysIso(referenceDate, 180));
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
  route: Pick<TripRoute, "bus" | "driver"> & {
    id?: string;
    name?: string;
    origin?: string;
    date?: string;
    departure?: string;
    duration?: string;
    status?: string;
    active?: boolean;
  },
  buses: Row[],
  drivers: Row[],
  existingRoutes: TripRoute[] = [],
  options: { checkBookingWindow?: boolean } = {},
): ValidationResult {
  const routeStatus = normalizeRouteStatus(route.status, route.active ?? true);

  if (route.date !== undefined) {
    if (!isValidIsoDate(route.date)) {
      return { ok: false, error: "Selecciona una fecha válida para la salida." };
    }
    if (options.checkBookingWindow) {
      const { minDate, maxDate } = getBookingWindow();
      if (!isWithinBookingWindow(route.date)) {
        return {
          ok: false,
          error: `La fecha de salida debe estar entre ${minDate} y ${maxDate} (hasta 30 días de anticipación).`,
        };
      }
      if (
        route.departure &&
        hasDeparturePassedToday(route.date, route.departure, route.origin ?? "Quito")
      ) {
        return {
          ok: false,
          error: "No puedes programar una salida para hoy en una hora que ya pasó.",
        };
      }
    }
  }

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

  if (route.date && route.departure && route.duration && existingRoutes.length > 0) {
    const conflict = findScheduleConflict(
      {
        ...(route.id ? { id: route.id } : {}),
        ...(route.name ? { name: route.name } : {}),
        date: route.date,
        departure: route.departure,
        duration: route.duration,
        bus: route.bus,
        driver: route.driver,
        status: routeStatus,
      },
      existingRoutes,
    );
    if (!conflict.ok) {
      return conflict;
    }
  }

  return { ok: true };
}

export function reconcileDataStore(store: DataStore, referenceDate = todayIsoDate()): DataStore {
  const tickets: Ticket[] = store.tickets.map((ticket) => ({
    ...ticket,
    status: normalizeTicketStatus(ticket.status),
  }));

  const occupiedByDeparture = new Map<string, number>();
  for (const ticket of tickets) {
    if (ticket.status === "Cancelado") continue;
    const key = `${ticket.routeId}::${ticket.date}`;
    occupiedByDeparture.set(key, (occupiedByDeparture.get(key) ?? 0) + ticket.seats.length);
  }

  const routes: TripRoute[] = store.routes.map((route, idx) => {
    const status = normalizeRouteStatus(route.status, route.active);
    const date = isValidIsoDate(String(route.date ?? ""))
      ? String(route.date)
      : addDaysIso(referenceDate, idx % 31);
    const occupied = occupiedByDeparture.get(`${route.id}::${date}`) ?? 0;
    const capacity = Number(route.capacity) || 40;
    return {
      ...route,
      date,
      routeCode:
        route.routeCode ??
        `RUT-${route.origin.slice(0, 3).toUpperCase()}-${route.destination.slice(0, 3).toUpperCase()}`,
      status,
      active: status === "Activa",
      capacity,
      available: Math.max(0, capacity - occupied),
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
      startDate: String(offer["startDate"] ?? addDaysIso(referenceDate, -15)),
      endDate: String(offer["endDate"] ?? addDaysIso(referenceDate, 180)),
      manualDisabled,
    };
    const status = computeOfferStatus(normalizedOffer, referenceDate);
    return {
      ...normalizedOffer,
      status,
      active: status === "Activa",
    };
  });

  const tours: Row[] = store.tours.map((tour, idx) => {
    const status = normalizeTourStatus(tour["status"], tour.active);
    const tourDate = isValidIsoDate(String(tour["date"] ?? ""))
      ? String(tour["date"])
      : addDaysIso(referenceDate, (idx * 4 + 2) % 30);
    return {
      ...tour,
      date: tourDate,
      status,
      active: status === "Disponible",
    };
  });

  const passengers: Row[] = store.passengers.map((passenger) => ({
    ...passenger,
    status: passenger.active ? "Activo" : "Inactivo",
  }));

  const loyalty: Row[] = store.loyalty.map((customer) => ({
    ...customer,
    status: customer.active ? "Activo" : "Inactivo",
  }));

  const routeMap = new Map(routes.map((r) => [r.id, r]));
  const incidents: Row[] = store.incidents.map((incident) => {
    const linkedRoute = routeMap.get(String(incident["routeId"] ?? ""));
    const incidentDate = isValidIsoDate(String(incident["date"] ?? ""))
      ? String(incident["date"])
      : (linkedRoute?.date ?? referenceDate);
    return {
      ...incident,
      date: incidentDate,
      status: incident.active ? "Activa" : "Inactiva",
    };
  });

  return {
    ...(store.schemaVersion !== undefined ? { schemaVersion: store.schemaVersion } : {}),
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
