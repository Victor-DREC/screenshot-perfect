import { reconcileDataStore, type RouteStatus, type TicketStatus } from "./status-manager";

export type Row = {
  id: string;
  name: string;
  active: boolean;
  [key: string]: string | number | boolean;
};

export type TripRoute = Row & {
  origin: string;
  destination: string;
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
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.max(
    0,
    Math.round((new Date(`${date}T00:00:00`).getTime() - now.getTime()) / 86400000),
  );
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

const pairs = [
  ["Quito", "Guayaquil"],
  ["Guayaquil", "Quito"],
  ["Quito", "Cuenca"],
  ["Cuenca", "Quito"],
  ["Quito", "Tulcán"],
  ["Tulcán", "Quito"],
  ["Quito", "Ipiales"],
  ["Quito", "Cali"],
  ["Quito", "Bogotá"],
  ["Guayaquil", "Bogotá"],
];

const driverNames = [
  "Jorge Valencia",
  "Miguel Andrade",
  "Pedro Sánchez",
  "Luis Castro",
  "Daniel Moreno",
];

export const initialRoutes: TripRoute[] = Array.from({ length: 25 }, (_, i) => {
  const pair = pairs[i % 10];
  const origin = pair?.[0] ?? "Quito";
  const destination = pair?.[1] ?? "Guayaquil";
  const status: RouteStatus = i === 23 ? "Suspendida" : i === 24 ? "Inactiva" : "Activa";
  const driverIndex = i % 10;
  const driverBase = driverNames[driverIndex % 5] ?? "Jorge Valencia";
  const driverName = driverIndex > 4 ? `${driverBase} ${driverIndex + 1}` : driverBase;

  return {
    id: `route-${i + 1}`,
    name: `${origin} → ${destination}`,
    active: status === "Activa",
    status,
    origin,
    destination,
    price: [18, 18, 22, 22, 12, 12, 20, 65, 95, 105][i % 10] ?? 18,
    departure: i < 10 ? "08:00" : i < 20 ? "14:30" : "22:00",
    arrival: "16:00",
    duration:
      destination === "Bogotá"
        ? "28 h 00 min"
        : destination === "Cali"
          ? "18 h 00 min"
          : "8 h 00 min",
    bus: `TP-${String((i % 10) + 1).padStart(3, "0")}`,
    driver: driverName,
    capacity: 40,
    available: 32 - (i % 12),
  };
});

export type DataStore = {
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

const rawInitialData: DataStore = {
  routes: initialRoutes,
  buses: Array.from({ length: 15 }, (_, i) => {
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
  }),
  drivers: Array.from({ length: 20 }, (_, i) => {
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
  }),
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
    const startDate = i === 7 ? "2027-02-01" : i === 8 ? "2026-10-01" : "2026-12-01";
    const endDate = i === 7 ? "2027-04-30" : i === 8 ? "2026-11-30" : "2027-06-30";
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
      routeId: "route-3",
      description:
        "La ruta Quito → Cuenca operará con la unidad TP-008. Se mantiene el horario previsto.",
    },
  ],
  loyalty: users.map((u, i) => ({
    id: u.id,
    name: u.name,
    active: true,
    status: "Activo",
    trips: 6 + i * 5,
    spent: 120 + i * 145,
    category: ["Bronce", "Plata", "Oro", "Platino", "Plata"][i] ?? "Bronce",
  })),
  tickets: Array.from({ length: 100 }, (_, i) => {
    const r = initialRoutes[i % 25] ?? initialRoutes[0];
    const status: TicketStatus =
      i < 15 ? "Confirmado" : i < 20 ? "Pendiente" : i < 92 ? "Utilizado" : "Cancelado";
    const date = i < 5 ? "2026-12-20" : i < 20 ? "2026-12-23" : "2026-11-10";
    return {
      id: `TP-${20261000 + i}`,
      userId: users[i % 5]?.id ?? "user-1",
      name: users[i % 5]?.name ?? "Carlos Mendoza",
      routeId: r?.id ?? "",
      origin: r?.origin ?? "Quito",
      destination: r?.destination ?? "Guayaquil",
      date,
      time: r?.departure ?? "08:00",
      seats: [(i % 20) + 1],
      total: r?.price ?? 18,
      status,
      bus: r?.bus ?? "TP-001",
      driver: r?.driver ?? "Jorge Valencia",
    };
  }),
};

export const initialData: DataStore = reconcileDataStore(rawInitialData);

export const money = (n: number) =>
  new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" }).format(n);

export function occupiedSeats(tickets: Ticket[], routeId: string, date: string) {
  return tickets
    .filter((t) => t.routeId === routeId && t.date === date && t.status !== "Cancelado")
    .flatMap((t) => t.seats);
}
