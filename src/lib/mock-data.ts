import {
  addDaysIso,
  diffDaysIso,
  findScheduleConflict,
  formatArrivalTime,
  getTodayEcuadorIso,
  isValidIsoDate,
} from "./date-schedule";
import {
  normalizeTicketStatus,
  reconcileDataStore,
  type RouteStatus,
  type TicketStatus,
} from "./status-manager";

export const CURRENT_SCHEMA_VERSION = 2;

export type Row = {
  id: string;
  name: string;
  active: boolean;
  [key: string]: string | number | boolean;
};

export type TripRoute = Row & {
  routeCode?: string;
  origin: string;
  destination: string;
  date: string;
  price: number;
  departure: string;
  arrival: string;
  duration: string;
  bus: string;
  driver: string;
  capacity: number;
  available: number;
  status: RouteStatus;
};

export type Ticket = {
  id: string;
  userId: string;
  name: string;
  routeId: string;
  origin: string;
  destination: string;
  date: string;
  time: string;
  seats: number[];
  total: number;
  status: TicketStatus | string;
  bus: string;
  driver: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  identification: string;
  role: "admin" | "user";
};

export const users: User[] = [
  "Carlos Mendoza",
  "María Rodríguez",
  "José Herrera",
  "Ana Torres",
  "Luis Ramírez",
].map((name, i) => ({
  id: `user-${i + 1}`,
  name,
  email: `usuario${i + 1}@gmail.com`,
  identification: ["1712345678", "0923456789", "1109876543", "0801234567", "0608765432"][i] ?? "",
  role: "user",
}));

export function mockLogin(email: string, password: string): User | null {
  if ((email === "admin@gmail.com" || email === "admin") && password === "admin")
    return {
      id: "admin",
      name: "Administrador",
      email: "admin@gmail.com",
      identification: "",
      role: "admin",
    };
  return password === "usuario" ? (users.find((u) => u.email === email) ?? null) : null;
}

export function advanceDiscount(days: number) {
  return days >= 30 ? 20 : days >= 15 ? 15 : days >= 7 ? 10 : days >= 3 ? 5 : 0;
}

export function loyaltyDiscount(category: string) {
  return category === "Platino"
    ? 8
    : category === "Oro"
      ? 5
      : category === "Plata"
        ? 3
        : category === "Bronce"
          ? 2
          : 0;
}

export function daysUntil(date: string) {
  return Math.max(0, diffDaysIso(date, getTodayEcuadorIso()));
}

export function priceTotal(price: number, count: number, discount: number) {
  const subtotal = Math.round(price * count * (1 - discount / 100) * 100) / 100;
  const tax = Math.round(subtotal * 0.15 * 100) / 100;
  return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 };
}

export const cities = [
  "Quito",
  "Guayaquil",
  "Cuenca",
  "Tulcán",
  "Ipiales",
  "Cali",
  "Bogotá",
  "Salinas",
  "Manta",
  "Ambato",
  "Loja",
  "Riobamba",
];

type Corridor = {
  code: string;
  origin: string;
  destination: string;
  price: number;
  duration: string;
};

const corridors: Corridor[] = [
  { code: "RUT-01", origin: "Quito", destination: "Guayaquil", price: 18, duration: "8 h 00 min" },
  { code: "RUT-02", origin: "Guayaquil", destination: "Quito", price: 18, duration: "8 h 00 min" },
  { code: "RUT-03", origin: "Quito", destination: "Cuenca", price: 22, duration: "8 h 00 min" },
  { code: "RUT-04", origin: "Cuenca", destination: "Quito", price: 22, duration: "8 h 00 min" },
  { code: "RUT-05", origin: "Quito", destination: "Tulcán", price: 12, duration: "8 h 00 min" },
  { code: "RUT-06", origin: "Tulcán", destination: "Quito", price: 12, duration: "8 h 00 min" },
  { code: "RUT-07", origin: "Quito", destination: "Ipiales", price: 20, duration: "8 h 00 min" },
  { code: "RUT-08", origin: "Quito", destination: "Cali", price: 65, duration: "18 h 00 min" },
  { code: "RUT-09", origin: "Quito", destination: "Bogotá", price: 95, duration: "28 h 00 min" },
  {
    code: "RUT-10",
    origin: "Guayaquil",
    destination: "Bogotá",
    price: 105,
    duration: "28 h 00 min",
  },
];

const driverNames = [
  "Jorge Valencia",
  "Miguel Andrade",
  "Pedro Sánchez",
  "Luis Castro",
  "Daniel Moreno",
];

export type DataStore = {
  schemaVersion?: number;
  routes: TripRoute[];
  buses: Row[];
  drivers: Row[];
  passengers: Row[];
  offers: Row[];
  tours: Row[];
  incidents: Row[];
  loyalty: Row[];
  tickets: Ticket[];
};

function buildBuses(): Row[] {
  return Array.from({ length: 15 }, (_, i) => {
    const status =
      i === 13
        ? "Mantenimiento"
        : i === 14
          ? "Fuera de servicio"
          : i < 10
            ? "En ruta"
            : "Disponible";
    return {
      id: `bus-${i}`,
      name: `TP-${String(i + 1).padStart(3, "0")}`,
      active: status === "Disponible" || status === "En ruta",
      plate: `PAB-${1230 + i}`,
      capacity: 40,
      type: ["Propio", "Rentado", "Contratado"][i % 3] ?? "Propio",
      year: 2022 + (i % 4),
      owner: "TRANSPENINSULA S.A.",
      status,
    };
  });
}

function buildDrivers(): Row[] {
  return Array.from({ length: 20 }, (_, i) => {
    const status =
      i === 19
        ? "Inactivo"
        : i === 18
          ? "Suspendido"
          : i >= 16
            ? "Descanso"
            : i < 10
              ? "En servicio"
              : "Disponible";
    return {
      id: `driver-${i}`,
      name: `${driverNames[i % 5] ?? "Jorge Valencia"}${i > 4 ? ` ${i + 1}` : ""}`,
      active: status === "Disponible" || status === "En servicio",
      status,
      license: `E-${1710000000 + i}`,
      phone: `09912345${String(i).padStart(2, "0")}`,
      experience: 5 + (i % 15),
      bus: `TP-${String((i % 15) + 1).padStart(3, "0")}`,
    };
  });
}

type ScheduleBlueprint = {
  corridorIndex: number;
  offsetDays: number;
  departure: string;
  status?: RouteStatus;
};

function buildScheduleBlueprints(): ScheduleBlueprint[] {
  const featured: ScheduleBlueprint[] = [
    { corridorIndex: 0, offsetDays: 0, departure: "22:00" }, // route-1: Quito -> Guayaquil today evening
    { corridorIndex: 0, offsetDays: 2, departure: "08:00" }, // route-2: Quito -> Guayaquil +2d
    { corridorIndex: 2, offsetDays: 2, departure: "08:00" }, // route-3: Quito -> Cuenca +2d (incident-1)
    { corridorIndex: 0, offsetDays: 2, departure: "14:30" }, // route-4: Quito -> Guayaquil +2d same day diff time
    { corridorIndex: 1, offsetDays: 2, departure: "08:00" }, // route-5: Guayaquil -> Quito +2d
    { corridorIndex: 3, offsetDays: 3, departure: "14:30" }, // route-6: Cuenca -> Quito +3d
    { corridorIndex: 4, offsetDays: 3, departure: "08:00" }, // route-7: Quito -> Tulcán +3d
    { corridorIndex: 5, offsetDays: 4, departure: "14:30" }, // route-8: Tulcán -> Quito +4d
    { corridorIndex: 6, offsetDays: 5, departure: "08:00" }, // route-9: Quito -> Ipiales +5d
    { corridorIndex: 7, offsetDays: 6, departure: "08:00" }, // route-10: Quito -> Cali +6d
    { corridorIndex: 8, offsetDays: 7, departure: "08:00" }, // route-11: Quito -> Bogotá +7d
    { corridorIndex: 9, offsetDays: 7, departure: "14:30" }, // route-12: Guayaquil -> Bogotá +7d
    { corridorIndex: 0, offsetDays: 7, departure: "08:00" }, // route-13: Quito -> Guayaquil +7d
    { corridorIndex: 0, offsetDays: 7, departure: "22:00" }, // route-14: Quito -> Guayaquil +7d
    { corridorIndex: 1, offsetDays: 10, departure: "14:30" }, // route-15: Guayaquil -> Quito +10d
    { corridorIndex: 2, offsetDays: 12, departure: "08:00" }, // route-16: Quito -> Cuenca +12d
    { corridorIndex: 0, offsetDays: 15, departure: "08:00" }, // route-17: Quito -> Guayaquil +15d
    { corridorIndex: 0, offsetDays: 15, departure: "14:30" }, // route-18: Quito -> Guayaquil +15d
    { corridorIndex: 8, offsetDays: 18, departure: "22:00" }, // route-19: Quito -> Bogotá +18d
    { corridorIndex: 0, offsetDays: 22, departure: "08:00" }, // route-20: Quito -> Guayaquil +22d
    { corridorIndex: 3, offsetDays: 22, departure: "14:30" }, // route-21: Cuenca -> Quito +22d
    { corridorIndex: 7, offsetDays: 25, departure: "08:00" }, // route-22: Quito -> Cali +25d
    { corridorIndex: 0, offsetDays: 30, departure: "08:00" }, // route-23: Quito -> Guayaquil +30d
    { corridorIndex: 2, offsetDays: 14, departure: "14:30", status: "Suspendida" }, // route-24
    { corridorIndex: 5, offsetDays: 16, departure: "22:00", status: "Inactiva" }, // route-25
  ];

  const seenKeys = new Set(
    featured.map((b) => `${b.corridorIndex}::${b.offsetDays}::${b.departure}`),
  );

  const pushUnique = (item: ScheduleBlueprint) => {
    const key = `${item.corridorIndex}::${item.offsetDays}::${item.departure}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      featured.push(item);
    }
  };

  // Ensure departures exist across every day in [0..30], including late-night today (23:30)
  pushUnique({ corridorIndex: 0, offsetDays: 0, departure: "08:00" });
  pushUnique({ corridorIndex: 0, offsetDays: 0, departure: "14:30" });
  pushUnique({ corridorIndex: 0, offsetDays: 0, departure: "23:30" });
  pushUnique({ corridorIndex: 1, offsetDays: 0, departure: "23:15" });
  pushUnique({ corridorIndex: 2, offsetDays: 0, departure: "22:30" });

  for (let day = 1; day <= 30; day++) {
    // Primary Quito -> Guayaquil daily coverage (2 departures on several days)
    pushUnique({ corridorIndex: 0, offsetDays: day, departure: "08:00" });
    if (day % 2 === 1 || day === 30) {
      pushUnique({ corridorIndex: 0, offsetDays: day, departure: "18:30" });
    }
    // Guayaquil -> Quito on alternating days and key days
    if (day % 2 === 1 || day === 30) {
      pushUnique({ corridorIndex: 1, offsetDays: day, departure: "09:30" });
    }
    // Quito -> Cuenca every 2-3 days
    if (day % 3 === 1 || day === 30) {
      pushUnique({ corridorIndex: 2, offsetDays: day, departure: "07:30" });
    }
    // Cuenca -> Quito, Quito -> Tulcán, Tulcán -> Quito rotated across the 30 days
    if (day % 4 === 1) {
      pushUnique({ corridorIndex: 3, offsetDays: day, departure: "15:00" });
    }
    if (day % 4 === 2) {
      pushUnique({ corridorIndex: 4, offsetDays: day, departure: "08:30" });
    }
    if (day % 4 === 3) {
      pushUnique({ corridorIndex: 5, offsetDays: day, departure: "14:00" });
    }
    // International routes every 4-6 days so some dates intentionally have no departure
    if (day % 5 === 1) {
      pushUnique({ corridorIndex: 6, offsetDays: day, departure: "07:00" });
    }
    if (day % 6 === 2) {
      pushUnique({ corridorIndex: 7, offsetDays: day, departure: "09:00" });
    }
    if (day % 5 === 4) {
      pushUnique({ corridorIndex: 8, offsetDays: day, departure: "19:00" });
    }
    if (day % 7 === 3) {
      pushUnique({ corridorIndex: 9, offsetDays: day, departure: "20:00" });
    }
  }

  return featured;
}

export function buildInitialRoutes(baseDate: string = getTodayEcuadorIso()): TripRoute[] {
  const operationalBuses = Array.from(
    { length: 10 },
    (_, i) => `TP-${String(i + 1).padStart(3, "0")}`,
  );
  const operationalDrivers = Array.from({ length: 11 }, (_, i) => {
    const base = driverNames[i % 5] ?? "Jorge Valencia";
    return i > 4 ? `${base} ${i + 1}` : base;
  });

  const blueprints = buildScheduleBlueprints();
  const routes: TripRoute[] = [];

  blueprints.forEach((bp, i) => {
    const corridor = corridors[bp.corridorIndex] ?? corridors[0]!;
    const date = addDaysIso(baseDate, bp.offsetDays);
    const status: RouteStatus = bp.status ?? "Activa";
    const arrival = formatArrivalTime(bp.departure, corridor.duration);

    let chosenBus = operationalBuses[i % operationalBuses.length]!;
    let chosenDriver = operationalDrivers[i % operationalDrivers.length]!;

    if (status !== "Inactiva") {
      // Find first bus & driver without overlapping schedule conflict
      let resolvedBus: string | null = null;
      let resolvedDriver: string | null = null;

      for (let bOff = 0; bOff < operationalBuses.length; bOff++) {
        const candidateBus = operationalBuses[(i + bOff) % operationalBuses.length]!;
        const busHasConflict = routes.some((existing) => {
          if (existing.bus !== candidateBus) return false;
          const check = findScheduleConflict(
            {
              id: `route-${i + 1}`,
              date,
              departure: bp.departure,
              duration: corridor.duration,
              bus: candidateBus,
              driver: "__temp__",
              status,
            },
            [existing],
          );
          return !check.ok;
        });
        if (!busHasConflict) {
          resolvedBus = candidateBus;
          break;
        }
      }

      for (let dOff = 0; dOff < operationalDrivers.length; dOff++) {
        const candidateDriver = operationalDrivers[(i + dOff) % operationalDrivers.length]!;
        const driverHasConflict = routes.some((existing) => {
          if (existing.driver !== candidateDriver) return false;
          const check = findScheduleConflict(
            {
              id: `route-${i + 1}`,
              date,
              departure: bp.departure,
              duration: corridor.duration,
              bus: "__temp__",
              driver: candidateDriver,
              status,
            },
            [existing],
          );
          return !check.ok;
        });
        if (!driverHasConflict) {
          resolvedDriver = candidateDriver;
          break;
        }
      }

      if (resolvedBus) chosenBus = resolvedBus;
      if (resolvedDriver) chosenDriver = resolvedDriver;
    }

    routes.push({
      id: `route-${i + 1}`,
      routeCode: corridor.code,
      name: `${corridor.origin} → ${corridor.destination}`,
      active: status === "Activa",
      status,
      origin: corridor.origin,
      destination: corridor.destination,
      date,
      price: corridor.price,
      departure: bp.departure,
      arrival,
      duration: corridor.duration,
      bus: chosenBus,
      driver: chosenDriver,
      capacity: 40,
      available: 40,
    });
  });

  return routes;
}

const PAST_TRIP_OFFSETS = [-5, -12, -25, -40, -60, -3, -8, -18, -32, -48, -75];

function buildInitialTickets(routes: TripRoute[], baseDate: string): Ticket[] {
  const futureActiveRoutes = routes.filter((r) => r.status === "Activa" && r.date > baseDate);
  const allActiveRoutes = routes.filter((r) => r.status === "Activa");
  const usedSeats = new Set<string>();

  const allocateSeat = (
    routeId: string,
    date: string,
    preferredSeed: number,
    occupy: boolean,
  ): number => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const seat = ((preferredSeed + attempt) % 40) + 1;
      const key = `${routeId}::${date}::${seat}`;
      if (!occupy || !usedSeats.has(key)) {
        if (occupy) usedSeats.add(key);
        return seat;
      }
    }
    return (preferredSeed % 40) + 1;
  };

  // Ensure user-1 has an upcoming ticket on route-3 (Quito -> Cuenca) so incident-1 shows up
  const route3 = routes.find((r) => r.id === "route-3") ?? futureActiveRoutes[0] ?? routes[0]!;

  // Distribute 20 tickets per user (100 total):
  // Per user slot (k = 0..19):
  //   0..4: Confirmado (upcoming within +2..+30 days)
  //   5..6: Pendiente (upcoming within +3..+28 days)
  //   7..17: Utilizado (past across -3..-75 days)
  //   18..19: Cancelado (1 past, 1 upcoming)
  const tickets: Ticket[] = [];

  for (let i = 0; i < 100; i++) {
    const userIdx = i % 5;
    const user = users[userIdx]!;
    const slot = Math.floor(i / 5); // 0..19 for each user
    const id = `TP-${20261000 + i}`;

    if (slot < 5) {
      // Próximos viajes (Confirmado)
      let route: TripRoute;
      if (userIdx === 0 && slot === 0) {
        route = route3;
      } else {
        const targetOffsets = [2, 7, 15, 22, 30];
        const targetDate = addDaysIso(baseDate, targetOffsets[slot]!);
        const exactDateMatches = futureActiveRoutes.filter((r) => r.date === targetDate);
        const pool = exactDateMatches.length > 0 ? exactDateMatches : futureActiveRoutes;
        route = pool[(userIdx * 3 + slot) % pool.length] ?? routes[0]!;
      }
      const seat = allocateSeat(route.id, route.date, i, true);
      tickets.push({
        id,
        userId: user.id,
        name: user.name,
        routeId: route.id,
        origin: route.origin,
        destination: route.destination,
        date: route.date,
        time: route.departure,
        seats: [seat],
        total: route.price,
        status: "Confirmado",
        bus: route.bus,
        driver: route.driver,
      });
    } else if (slot < 7) {
      // Pendiente (upcoming within 30 days)
      const route =
        futureActiveRoutes[(userIdx * 5 + slot * 3 + 2) % Math.max(1, futureActiveRoutes.length)] ??
        routes[0]!;
      const seat = allocateSeat(route.id, route.date, i, true);
      tickets.push({
        id,
        userId: user.id,
        name: user.name,
        routeId: route.id,
        origin: route.origin,
        destination: route.destination,
        date: route.date,
        time: route.departure,
        seats: [seat],
        total: route.price,
        status: "Pendiente",
        bus: route.bus,
        driver: route.driver,
      });
    } else if (slot < 18) {
      // Viajes realizados (Utilizado) across varied past dates
      const pastIdx = slot - 7; // 0..10
      const offset = PAST_TRIP_OFFSETS[(pastIdx + userIdx) % PAST_TRIP_OFFSETS.length]!;
      const date = addDaysIso(baseDate, offset);
      const route =
        allActiveRoutes[(userIdx * 2 + pastIdx) % Math.max(1, allActiveRoutes.length)] ??
        routes[0]!;
      const seat = allocateSeat(route.id, date, i, true);
      tickets.push({
        id,
        userId: user.id,
        name: user.name,
        routeId: route.id,
        origin: route.origin,
        destination: route.destination,
        date,
        time: route.departure,
        seats: [seat],
        total: route.price,
        status: "Utilizado",
        bus: route.bus,
        driver: route.driver,
      });
    } else {
      // Cancelado (slot 18: past, slot 19: upcoming)
      const isPast = slot === 18;
      const route =
        futureActiveRoutes[(userIdx * 4 + slot) % Math.max(1, futureActiveRoutes.length)] ??
        routes[0]!;
      const date = isPast ? addDaysIso(baseDate, -(7 + userIdx * 4)) : route.date;
      const seat = allocateSeat(route.id, date, i, false);
      tickets.push({
        id,
        userId: user.id,
        name: user.name,
        routeId: route.id,
        origin: route.origin,
        destination: route.destination,
        date,
        time: route.departure,
        seats: [seat],
        total: route.price,
        status: "Cancelado",
        bus: route.bus,
        driver: route.driver,
      });
    }
  }

  return tickets;
}

export function buildInitialData(baseDate: string = getTodayEcuadorIso()): DataStore {
  const routes = buildInitialRoutes(baseDate);
  const tickets = buildInitialTickets(routes, baseDate);
  const route3 = routes.find((r) => r.id === "route-3") ?? routes[0]!;

  const raw: DataStore = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    routes,
    buses: buildBuses(),
    drivers: buildDrivers(),
    passengers: Array.from({ length: 50 }, (_, i) => ({
      id: `passenger-${i}`,
      name: users[i % 5]?.name ?? "Carlos Mendoza",
      active: i < 47,
      status: i < 47 ? "Activo" : "Inactivo",
      email: `pasajero${i + 1}@gmail.com`,
      identification: `${1712345678 + i}`,
      trips: 2 + (i % 12),
    })),
    offers: Array.from({ length: 10 }, (_, i) => {
      const startDate =
        i === 7
          ? addDaysIso(baseDate, 45)
          : i === 8
            ? addDaysIso(baseDate, -60)
            : addDaysIso(baseDate, -15);
      const endDate =
        i === 7
          ? addDaysIso(baseDate, 120)
          : i === 8
            ? addDaysIso(baseDate, -10)
            : addDaysIso(baseDate, 180);
      const manualDisabled = i === 9;
      return {
        id: `offer-${i}`,
        name:
          [
            "Tu viaje, con más beneficios",
            "Escápate a la costa",
            "Descubre Colombia",
            "Viaja antes, ahorra más",
          ][i % 4] ?? "Oferta anticipada",
        active: !manualDisabled && i < 7,
        discount: [20, 15, 10, 5][i % 4] ?? 10,
        days: [30, 15, 7, 3][i % 4] ?? 7,
        startDate,
        endDate,
        manualDisabled,
        status: manualDisabled ? "Desactivada" : "Activa",
        description: "Reserva con anticipación y disfruta de una tarifa especial.",
      };
    }),
    tours: Array.from({ length: 5 }, (_, i) => {
      const status = i === 3 ? "Próximamente" : i === 4 ? "Suspendida" : "Disponible";
      const tourDate = addDaysIso(baseDate, [2, 6, 10, 15, 20][i] ?? 2);
      return {
        id: `tour-${i}`,
        name:
          [
            "Guayaquil ⇄ Playas de Salinas",
            "Quito ⇄ Baños",
            "Cuenca ⇄ Parque Cajas",
            "Guayaquil ⇄ Montañita",
            "Quito ⇄ Otavalo",
          ][i] ?? "Tour",
        active: status === "Disponible",
        status,
        date: tourDate,
        price: 35 + i * 5,
        departure: "07:00",
        arrival: "19:00",
        description: "Ida y vuelta, transporte confortable y una experiencia inolvidable.",
      };
    }),
    incidents: [
      {
        id: "incident-1",
        name: "Información de tu viaje",
        active: true,
        status: "Activa",
        type: "Cambio de unidad",
        routeId: route3.id,
        date: route3.date,
        description: `La ruta ${route3.origin} → ${route3.destination} del ${route3.date} operará con la unidad ${route3.bus}. Se mantiene el horario previsto.`,
      },
    ],
    loyalty: users.map((u, i) => ({
      id: u.id,
      name: u.name,
      active: true,
      status: "Activo",
      trips: 11 + i * 2,
      spent: 280 + i * 115,
      category: ["Bronce", "Plata", "Oro", "Platino", "Plata"][i] ?? "Bronce",
    })),
    tickets,
  };

  return reconcileDataStore(raw, baseDate);
}

export const initialRoutes: TripRoute[] = buildInitialRoutes();
export const initialData: DataStore = buildInitialData();

const LEGACY_V1_DATES = new Set(["2026-12-20", "2026-12-23", "2026-11-10"]);
const LEGACY_V1_SEED_TICKET_RE = /^TP-202610(\d{2})$/;

function isUnmodifiedV1Ticket(ticket: Ticket): boolean {
  const match = LEGACY_V1_SEED_TICKET_RE.exec(ticket.id);
  if (!match) return false;
  const idx = Number(match[1]);
  const expectedStatus =
    idx < 15 ? "Confirmado" : idx < 20 ? "Pendiente" : idx < 92 ? "Utilizado" : "Cancelado";
  const expectedDate = idx < 5 ? "2026-12-20" : idx < 20 ? "2026-12-23" : "2026-11-10";
  return (
    ticket.date === expectedDate &&
    normalizeTicketStatus(ticket.status) === expectedStatus &&
    LEGACY_V1_DATES.has(ticket.date)
  );
}

export function migrateStoredData(
  raw: DataStore,
  baseDate: string = getTodayEcuadorIso(),
): DataStore {
  if ((raw.schemaVersion ?? 0) >= CURRENT_SCHEMA_VERSION) {
    return reconcileDataStore(raw, baseDate);
  }

  const freshSeed = buildInitialData(baseDate);
  const seedRouteById = new Map(freshSeed.routes.map((r) => [r.id, r]));

  // Preserve custom/modified routes and merge with multi-date scheduled departures
  const preservedRoutes: TripRoute[] = [];
  const replacedSeedRouteIds = new Set<string>();

  for (const r of raw.routes ?? []) {
    const isSeedId = /^route-([1-9]|1\d|2[0-5])$/.test(r.id);
    const hasValidDate = isValidIsoDate(String(r.date ?? ""));
    if (!isSeedId || hasValidDate) {
      preservedRoutes.push({
        ...r,
        date: hasValidDate ? String(r.date) : addDaysIso(baseDate, 2),
      });
      if (isSeedId) replacedSeedRouteIds.add(r.id);
    } else {
      // Unmodified v1 route lacking date -> check if status/bus/price was edited
      const seedMatch = seedRouteById.get(r.id);
      const expectedDefaultStatus =
        r.id === "route-24" ? "Suspendida" : r.id === "route-25" ? "Inactiva" : "Activa";
      if (r.status !== expectedDefaultStatus) {
        preservedRoutes.push({
          ...r,
          date: seedMatch?.date ?? addDaysIso(baseDate, 2),
        });
        replacedSeedRouteIds.add(r.id);
      }
    }
  }

  const mergedRoutes: TripRoute[] = [
    ...preservedRoutes,
    ...freshSeed.routes.filter((r) => !replacedSeedRouteIds.has(r.id)),
  ];

  // Preserve all user-purchased or modified tickets; upgrade only untouched v1 seed tickets
  const preservedTickets: Ticket[] = [];
  const untouchedSeedTickets: Ticket[] = [];

  for (const t of raw.tickets ?? []) {
    if (isUnmodifiedV1Ticket(t)) {
      untouchedSeedTickets.push(t);
    } else {
      preservedTickets.push(t);
    }
  }

  // Track seats occupied by preserved non-cancelled tickets to avoid duplicates
  const takenSeatKeys = new Set<string>();
  for (const t of preservedTickets) {
    if (normalizeTicketStatus(t.status) === "Cancelado") continue;
    for (const s of t.seats) {
      takenSeatKeys.add(`${t.routeId}::${t.date}::${s}`);
    }
  }

  const seedPoolByStatus: Record<string, Ticket[]> = {
    Confirmado: freshSeed.tickets.filter((t) => t.status === "Confirmado"),
    Pendiente: freshSeed.tickets.filter((t) => t.status === "Pendiente"),
    Utilizado: freshSeed.tickets.filter((t) => t.status === "Utilizado"),
    Cancelado: freshSeed.tickets.filter((t) => t.status === "Cancelado"),
  };
  const statusCursors: Record<string, number> = {
    Confirmado: 0,
    Pendiente: 0,
    Utilizado: 0,
    Cancelado: 0,
  };

  const upgradedSeedTickets: Ticket[] = untouchedSeedTickets.map((legacyTicket) => {
    const legacyStatus = normalizeTicketStatus(legacyTicket.status);
    const pool = seedPoolByStatus[legacyStatus] ?? freshSeed.tickets;
    const cursor = statusCursors[legacyStatus] ?? 0;
    statusCursors[legacyStatus] = cursor + 1;
    const template = pool[cursor % Math.max(1, pool.length)] ?? legacyTicket;

    if (legacyStatus === "Cancelado") {
      return {
        ...template,
        id: legacyTicket.id,
        userId: legacyTicket.userId,
        name: legacyTicket.name,
        status: legacyStatus,
      };
    }

    const freeSeats = template.seats.map((seat) => {
      const key = `${template.routeId}::${template.date}::${seat}`;
      if (!takenSeatKeys.has(key)) {
        takenSeatKeys.add(key);
        return seat;
      }
      for (let candidate = 1; candidate <= 40; candidate++) {
        const altKey = `${template.routeId}::${template.date}::${candidate}`;
        if (!takenSeatKeys.has(altKey)) {
          takenSeatKeys.add(altKey);
          return candidate;
        }
      }
      return seat;
    });

    return {
      ...template,
      id: legacyTicket.id,
      userId: legacyTicket.userId,
      name: legacyTicket.name,
      status: legacyStatus,
      seats: freeSeats,
    };
  });

  const mergedTickets = [...preservedTickets, ...upgradedSeedTickets];

  const mergedTours = (raw.tours ?? freshSeed.tours).map((tour, idx) => ({
    ...tour,
    date: isValidIsoDate(String(tour["date"] ?? ""))
      ? String(tour["date"])
      : (freshSeed.tours[idx]?.["date"] ?? addDaysIso(baseDate, 2 + idx * 4)),
  }));

  const migrated: DataStore = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    routes: mergedRoutes,
    buses: raw.buses ?? freshSeed.buses,
    drivers: raw.drivers ?? freshSeed.drivers,
    passengers: raw.passengers ?? freshSeed.passengers,
    offers: raw.offers ?? freshSeed.offers,
    tours: mergedTours,
    incidents: raw.incidents ?? freshSeed.incidents,
    loyalty: raw.loyalty ?? freshSeed.loyalty,
    tickets: mergedTickets,
  };

  return reconcileDataStore(migrated, baseDate);
}

export const money = (n: number) =>
  new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" }).format(n);

export function occupiedSeats(tickets: Ticket[], routeId: string, date: string) {
  return tickets
    .filter((t) => t.routeId === routeId && t.date === date && t.status !== "Cancelado")
    .flatMap((t) => t.seats);
}
