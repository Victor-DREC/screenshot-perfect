import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Award,
  BadgePercent,
  BusFront,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  LayoutDashboard,
  Map,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Ticket as TicketIcon,
  Trash2,
  Users,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { SiteShell } from "@/components/site-shell";
import { usePrototype } from "@/components/prototype-provider";
import { DateFilterBar } from "@/components/date-filter-bar";
import { Pagination, paginateItems } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DEFAULT_DATE_FILTER,
  addDaysIso,
  formatArrivalTime,
  formatShortDateEs,
  getBookingWindow,
  isDateFilterActive,
  matchesDateFilter,
  type DateFilterValue,
} from "@/lib/date-schedule";
import { money, type DataStore, type Row, type Ticket, type TripRoute } from "@/lib/mock-data";
import {
  BUS_STATUSES,
  DRIVER_STATUSES,
  ROUTE_STATUSES,
  TICKET_STATUSES,
  TOUR_STATUSES,
  canTransitionBusStatus,
  canTransitionDriverStatus,
  canTransitionTicketStatus,
  canTransitionTourStatus,
  computeOfferStatus,
  getStatusTone,
  isBusAssignable,
  isDriverAssignable,
  normalizeBusStatus,
  normalizeDriverStatus,
  normalizeRouteStatus,
  normalizeTicketStatus,
  normalizeTourStatus,
  validateRouteAssignment,
} from "@/lib/status-manager";
import logo from "@/assets/header-logo.asset.json";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Panel administrativo | TRANSPENINSULA" },
      {
        name: "description",
        content:
          "Control operativo y administrativo de transporte terrestre de TRANSPENINSULA S.A.",
      },
      { property: "og:title", content: "Administración TRANSPENINSULA" },
      {
        property: "og:description",
        content: "Control operativo de transporte terrestre en Sistema Administrativo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

type ModuleKey = Exclude<keyof DataStore, "tickets" | "schemaVersion"> | "tickets";
type Field = {
  key: string;
  label: string;
  type?: "number" | "time" | "date" | "select";
  options?: readonly string[];
};

const DATE_FILTERED_MODULES = new Set<ModuleKey>([
  "routes",
  "tickets",
  "passengers",
  "incidents",
  "tours",
]);

const modules: { key: ModuleKey; label: string; icon: typeof Map; fields: Field[] }[] = [
  {
    key: "routes",
    label: "Rutas",
    icon: Map,
    fields: [
      { key: "origin", label: "Origen" },
      { key: "destination", label: "Destino" },
      { key: "date", label: "Fecha de salida", type: "date" },
      { key: "price", label: "Precio ($)", type: "number" },
      { key: "departure", label: "Hora de salida", type: "time" },
      { key: "arrival", label: "Hora de llegada", type: "time" },
      { key: "duration", label: "Duración" },
      { key: "bus", label: "Número de bus", type: "select" },
      { key: "driver", label: "Chofer", type: "select" },
      { key: "capacity", label: "Capacidad", type: "number" },
      { key: "status", label: "Estado de ruta", type: "select", options: ROUTE_STATUSES },
    ],
  },
  {
    key: "buses",
    label: "Buses",
    icon: BusFront,
    fields: [
      { key: "name", label: "Número de unidad" },
      { key: "plate", label: "Placa" },
      { key: "capacity", label: "Capacidad", type: "number" },
      { key: "type", label: "Tipo", type: "select", options: ["Propio", "Rentado", "Contratado"] },
      { key: "status", label: "Estado", type: "select", options: BUS_STATUSES },
      { key: "year", label: "Año", type: "number" },
      { key: "owner", label: "Empresa propietaria" },
    ],
  },
  {
    key: "drivers",
    label: "Choferes",
    icon: UserRound,
    fields: [
      { key: "name", label: "Nombre completo" },
      { key: "license", label: "Licencia" },
      { key: "phone", label: "Teléfono" },
      { key: "experience", label: "Años de experiencia", type: "number" },
      { key: "bus", label: "Bus asignado" },
      { key: "status", label: "Estado", type: "select", options: DRIVER_STATUSES },
    ],
  },
  {
    key: "passengers",
    label: "Pasajeros",
    icon: Users,
    fields: [
      { key: "name", label: "Nombre completo" },
      { key: "email", label: "Correo electrónico" },
      { key: "identification", label: "Cédula" },
      { key: "trips", label: "Viajes", type: "number" },
    ],
  },
  {
    key: "tickets",
    label: "Boletos",
    icon: TicketIcon,
    fields: [
      { key: "id", label: "Código de boleto" },
      { key: "name", label: "Pasajero" },
      { key: "origin", label: "Origen" },
      { key: "destination", label: "Destino" },
      { key: "date", label: "Fecha", type: "date" },
      { key: "time", label: "Hora", type: "time" },
      { key: "bus", label: "Unidad" },
      { key: "total", label: "Total ($)", type: "number" },
      { key: "status", label: "Estado", type: "select", options: TICKET_STATUSES },
    ],
  },
  {
    key: "offers",
    label: "Promociones",
    icon: BadgePercent,
    fields: [
      { key: "name", label: "Nombre de la promoción" },
      { key: "discount", label: "Descuento (%)", type: "number" },
      { key: "days", label: "Días de anticipación", type: "number" },
      { key: "startDate", label: "Fecha de inicio", type: "date" },
      { key: "endDate", label: "Fecha de fin", type: "date" },
      { key: "description", label: "Descripción" },
    ],
  },
  {
    key: "tours",
    label: "Turismo",
    icon: Map,
    fields: [
      { key: "name", label: "Nombre de la ruta (Origen ⇄ Destino)" },
      { key: "date", label: "Fecha", type: "date" },
      { key: "price", label: "Precio ($)", type: "number" },
      { key: "departure", label: "Hora de salida", type: "time" },
      { key: "arrival", label: "Hora de regreso", type: "time" },
      { key: "status", label: "Estado", type: "select", options: TOUR_STATUSES },
      { key: "description", label: "Descripción turística" },
    ],
  },
  {
    key: "loyalty",
    label: "Clientes frecuentes",
    icon: Award,
    fields: [
      { key: "name", label: "Cliente" },
      { key: "trips", label: "Total de viajes", type: "number" },
      { key: "spent", label: "Gasto acumulado ($)", type: "number" },
      {
        key: "category",
        label: "Categoría",
        type: "select",
        options: ["Bronce", "Plata", "Oro", "Platino"],
      },
    ],
  },
  {
    key: "incidents",
    label: "Novedades operativas",
    icon: Activity,
    fields: [
      { key: "name", label: "Título" },
      {
        key: "type",
        label: "Tipo",
        type: "select",
        options: [
          "Retraso",
          "Suspensión de viaje",
          "Cambio de unidad",
          "Cambio de chofer",
          "Cambio de horario",
        ],
      },
      { key: "routeId", label: "Ruta afectada", type: "select" },
      { key: "date", label: "Fecha", type: "date" },
      { key: "description", label: "Mensaje para pasajeros" },
    ],
  },
];

function ticketToRow(t: Ticket): Row {
  return {
    id: t.id,
    name: t.name,
    active: t.status !== "Cancelado",
    userId: t.userId,
    routeId: t.routeId,
    origin: t.origin,
    destination: t.destination,
    date: t.date,
    time: t.time,
    seatsText: t.seats.join(", "),
    total: t.total,
    status: t.status,
    bus: t.bus,
    driver: t.driver,
  };
}

function Admin() {
  const { data, user, update } = usePrototype();
  const { minDate, maxDate } = getBookingWindow();
  const [active, setActive] = useState<ModuleKey | "dashboard">("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilterValue>(DEFAULT_DATE_FILTER);
  const [dashboardFilter, setDashboardFilter] = useState("");
  const [dashboardDateFilter, setDashboardDateFilter] =
    useState<DateFilterValue>(DEFAULT_DATE_FILTER);
  const [page, setPage] = useState(1);
  const [dashboardPage, setDashboardPage] = useState(1);
  const [editing, setEditing] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [error, setError] = useState("");

  const module = modules.find((m) => m.key === active);
  const routeDateById = new globalThis.Map(data.routes.map((r) => [r.id, r.date]));

  const normalizedDashboardFilter = dashboardFilter.trim().toLowerCase();
  const filteredDashboardTickets = data.tickets
    .filter((t) => {
      const matchesText =
        !normalizedDashboardFilter ||
        `${t.id} ${t.name} ${t.origin} ${t.destination} ${t.date} ${t.status}`
          .toLowerCase()
          .includes(normalizedDashboardFilter);
      return matchesText && matchesDateFilter(t.date, dashboardDateFilter);
    })
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  const normalizedFilter = filter.trim().toLowerCase();
  const tableRows: Row[] = (() => {
    if (active === "dashboard") return [];
    if (active === "tickets") {
      return data.tickets
        .map(ticketToRow)
        .filter(
          (r) =>
            Object.values(r).join(" ").toLowerCase().includes(normalizedFilter) &&
            matchesDateFilter(String(r["date"] ?? ""), dateFilter),
        )
        .sort((a, b) =>
          `${String(b["date"] ?? "")} ${String(b["time"] ?? "")}`.localeCompare(
            `${String(a["date"] ?? "")} ${String(a["time"] ?? "")}`,
          ),
        );
    }

    const baseRows = (data[active] as Row[]).filter((r) => {
      const matchesText = Object.values(r).join(" ").toLowerCase().includes(normalizedFilter);
      if (!matchesText) return false;

      if (!isDateFilterActive(dateFilter)) return true;

      if (active === "routes") {
        return matchesDateFilter(String(r["date"] ?? ""), dateFilter);
      }
      if (active === "tours") {
        return matchesDateFilter(String(r["date"] ?? ""), dateFilter);
      }
      if (active === "incidents") {
        const incidentDate =
          String(r["date"] ?? "") || routeDateById.get(String(r["routeId"] ?? ""));
        return matchesDateFilter(incidentDate, dateFilter);
      }
      if (active === "passengers") {
        return data.tickets.some((t) => t.name === r.name && matchesDateFilter(t.date, dateFilter));
      }
      return true;
    });

    if (active === "routes") {
      return [...baseRows].sort((a, b) =>
        `${String(a["date"] ?? "")} ${String(a["departure"] ?? "")}`.localeCompare(
          `${String(b["date"] ?? "")} ${String(b["departure"] ?? "")}`,
        ),
      );
    }
    return baseRows;
  })();

  const { pageItems: pagedRows, safePage } = paginateItems(tableRows, page, 10);
  const { pageItems: pagedDashboardTickets, safePage: safeDashboardPage } = paginateItems(
    filteredDashboardTickets,
    dashboardPage,
    10,
  );

  const assignableBuses = data.buses.filter(isBusAssignable);
  const assignableDrivers = data.drivers.filter(isDriverAssignable);

  const begin = (row?: Row) => {
    setError("");
    if (active === "tickets" && !row) return;
    const defaultTripDate = addDaysIso(minDate, 2);
    const blank: Row = { id: crypto.randomUUID(), name: "", active: true };
    module?.fields.forEach((f) => {
      if (f.key === "bus" && active === "routes") {
        blank[f.key] = assignableBuses[0]?.name ?? "";
      } else if (f.key === "driver" && active === "routes") {
        blank[f.key] = assignableDrivers[0]?.name ?? "";
      } else {
        blank[f.key] =
          f.type === "number"
            ? f.key === "capacity"
              ? 40
              : 0
            : f.type === "date"
              ? defaultTripDate
              : (f.options?.[0] ?? (f.type === "time" ? "08:00" : ""));
      }
    });
    if (active === "routes") {
      blank["duration"] = "8 h 00 min";
      blank["arrival"] = formatArrivalTime("08:00", "8 h 00 min");
    }
    if (active === "incidents") {
      const firstRoute = data.routes[0];
      blank["routeId"] = firstRoute?.id ?? "";
      blank["date"] = firstRoute?.date ?? defaultTripDate;
    }
    if (active === "offers") {
      blank["startDate"] = minDate;
      blank["endDate"] = addDaysIso(minDate, 90);
    }
    setEditing(row ? { ...row } : blank);
  };

  const save = () => {
    if (!editing || !module || active === "dashboard") return;

    for (const f of module.fields) {
      const v = editing[f.key];
      if (f.type === "number") {
        if (
          !z.coerce
            .number()
            .min(0)
            .max(f.key === "discount" ? 100 : f.key === "capacity" ? 80 : 100000)
            .safeParse(v).success
        ) {
          setError(`Revisa ${f.label.toLowerCase()}.`);
          return;
        }
      } else if (!z.string().trim().min(1).max(500).safeParse(v).success) {
        setError(`Completa ${f.label.toLowerCase()} (máximo 500 caracteres).`);
        return;
      }
    }

    if (active === "passengers" && !z.email().safeParse(editing["email"]).success) {
      setError("Ingresa un correo válido.");
      return;
    }

    if (active === "offers") {
      if (String(editing["endDate"]) < String(editing["startDate"])) {
        setError("La fecha de fin debe ser igual o posterior a la fecha de inicio.");
        return;
      }
    }

    if (active === "buses") {
      const existingBus = data.buses.find((b) => b.id === editing.id);
      if (existingBus) {
        const prevStatus = normalizeBusStatus(existingBus["status"], existingBus.active);
        const nextStatus = normalizeBusStatus(editing["status"], editing.active);
        const check = canTransitionBusStatus(prevStatus, nextStatus);
        if (!check.ok) {
          setError(check.error ?? "Transición de estado no permitida.");
          return;
        }
      }
    }

    if (active === "drivers") {
      const existingDriver = data.drivers.find((d) => d.id === editing.id);
      if (existingDriver) {
        const prevStatus = normalizeDriverStatus(existingDriver["status"], existingDriver.active);
        const nextStatus = normalizeDriverStatus(editing["status"], editing.active);
        const check = canTransitionDriverStatus(prevStatus, nextStatus);
        if (!check.ok) {
          setError(check.error ?? "Transición de estado no permitida.");
          return;
        }
      }
    }

    if (active === "tours") {
      const existingTour = data.tours.find((t) => t.id === editing.id);
      if (existingTour) {
        const prevStatus = normalizeTourStatus(existingTour["status"], existingTour.active);
        const nextStatus = normalizeTourStatus(editing["status"], editing.active);
        const check = canTransitionTourStatus(prevStatus, nextStatus);
        if (!check.ok) {
          setError(check.error ?? "Transición de estado no permitida.");
          return;
        }
      }
    }

    if (active === "tickets") {
      const existingTicket = data.tickets.find((t) => t.id === editing.id);
      if (!existingTicket) return;
      const prevStatus = normalizeTicketStatus(existingTicket.status);
      const nextStatus = normalizeTicketStatus(editing["status"]);
      const check = canTransitionTicketStatus(prevStatus, nextStatus);
      if (!check.ok) {
        setError(check.error ?? "Transición de estado no permitida.");
        return;
      }
      const nextTickets = data.tickets.map((t) =>
        t.id === existingTicket.id
          ? {
              ...t,
              name: String(editing["name"]),
              origin: String(editing["origin"]),
              destination: String(editing["destination"]),
              date: String(editing["date"]),
              time: String(editing["time"]),
              bus: String(editing["bus"]),
              total: Number(editing["total"]),
              status: nextStatus,
            }
          : t,
      );
      update(
        { ...data, tickets: nextTickets },
        `Boleto ${existingTicket.id}: estado ${nextStatus}`,
      );
      setEditing(null);
      return;
    }

    if (active === "routes") {
      if (
        editing["origin"] === editing["destination"] ||
        Number(editing["capacity"]) < 4 ||
        Number(editing["capacity"]) % 4 !== 0
      ) {
        setError("Usa ciudades diferentes y una capacidad múltiplo de 4.");
        return;
      }
      const assignmentCheck = validateRouteAssignment(
        {
          id: editing.id,
          name: `${editing["origin"]} → ${editing["destination"]}`,
          origin: String(editing["origin"]),
          date: String(editing["date"]),
          departure: String(editing["departure"]),
          duration: String(editing["duration"]),
          bus: String(editing["bus"]),
          driver: String(editing["driver"]),
          status: String(editing["status"]),
          active: editing.active,
        },
        data.buses,
        data.drivers,
        data.routes,
        { checkBookingWindow: true },
      );
      if (!assignmentCheck.ok) {
        setError(assignmentCheck.error ?? "Asignación o programación inválida.");
        return;
      }
    }

    const row: Row = { ...editing };
    module.fields.forEach((f) => {
      if (f.type === "number") row[f.key] = Number(row[f.key]);
    });

    if (active === "routes") {
      const routeStatus = normalizeRouteStatus(row["status"], row.active);
      row.name = `${row["origin"]} → ${row["destination"]}`;
      row["available"] = Number(row["capacity"]);
      row["status"] = routeStatus;
      row.active = routeStatus === "Activa";

      const existingRoute = data.routes.find((r) => r.id === row.id);
      const nextRoutes = existingRoute
        ? data.routes.map((r) => (r.id === row.id ? (row as TripRoute) : r))
        : [row as TripRoute, ...data.routes];

      if (existingRoute) {
        const affectedTickets = data.tickets.filter(
          (t) =>
            t.routeId === existingRoute.id &&
            t.date === existingRoute.date &&
            t.status !== "Cancelado",
        );
        const scheduleChanged =
          existingRoute.date !== row["date"] ||
          existingRoute.departure !== row["departure"] ||
          existingRoute.bus !== row["bus"] ||
          existingRoute.driver !== row["driver"] ||
          existingRoute.status !== routeStatus ||
          existingRoute.origin !== row["origin"] ||
          existingRoute.destination !== row["destination"];

        if (affectedTickets.length > 0 && scheduleChanged) {
          const nextTickets = data.tickets.map((t) =>
            t.routeId === existingRoute.id &&
            t.date === existingRoute.date &&
            t.status !== "Cancelado"
              ? {
                  ...t,
                  origin: String(row["origin"]),
                  destination: String(row["destination"]),
                  date: String(row["date"]),
                  time: String(row["departure"]),
                  bus: String(row["bus"]),
                  driver: String(row["driver"]),
                }
              : t,
          );
          const changeType =
            routeStatus === "Suspendida"
              ? "Suspensión de viaje"
              : existingRoute.bus !== row["bus"]
                ? "Cambio de unidad"
                : existingRoute.driver !== row["driver"]
                  ? "Cambio de chofer"
                  : "Cambio de horario";
          const autoIncident: Row = {
            id: `incident-${crypto.randomUUID().slice(0, 8)}`,
            name: `Actualización en ${row.name}`,
            active: true,
            status: "Activa",
            type: changeType,
            routeId: row.id,
            date: String(row["date"]),
            description:
              routeStatus === "Suspendida"
                ? `La salida ${row.name} del ${formatShortDateEs(String(row["date"]))} (${String(row["departure"])}) fue suspendida temporalmente. Tus boletos se conservan registrados.`
                : `Salida actualizada a ${formatShortDateEs(String(row["date"]))} · ${String(row["departure"])} · Unidad ${String(row["bus"])} · Chofer ${String(row["driver"])}.`,
          };
          update(
            {
              ...data,
              routes: nextRoutes,
              tickets: nextTickets,
              incidents: [autoIncident, ...data.incidents],
            },
            `${row.name}: salida actualizada (${affectedTickets.length} boletos conservados y notificados)`,
          );
          setEditing(null);
          return;
        }
      }

      update(
        { ...data, routes: nextRoutes },
        existingRoute
          ? `Salida ${row.name} (${formatShortDateEs(String(row["date"]))}) actualizada`
          : `Nueva salida programada: ${row.name} · ${formatShortDateEs(String(row["date"]))}`,
      );
      setEditing(null);
      return;
    }

    if (active === "buses") {
      const busStatus = normalizeBusStatus(row["status"], row.active);
      row["status"] = busStatus;
      row.active = busStatus === "Disponible" || busStatus === "En ruta";
    }

    if (active === "drivers") {
      const driverStatus = normalizeDriverStatus(row["status"], row.active);
      row["status"] = driverStatus;
      row.active = driverStatus === "Disponible" || driverStatus === "En servicio";
    }

    if (active === "offers") {
      const computed = computeOfferStatus(row);
      row["status"] = computed;
      row.active = computed === "Activa";
    }

    if (active === "tours") {
      const tourStatus = normalizeTourStatus(row["status"], row.active);
      row["status"] = tourStatus;
      row.active = tourStatus === "Disponible";
    }

    const existing = (data[active] as Row[]).some((r) => r.id === row.id);
    const collection = existing
      ? (data[active] as Row[]).map((r) => (r.id === row.id ? row : r))
      : [row, ...(data[active] as Row[])];
    const next = { ...data, [active]: collection } as DataStore;
    update(
      next,
      active === "incidents"
        ? "Nueva novedad operativa para los pasajeros"
        : `${module.label}: información actualizada`,
    );
    setEditing(null);
  };

  const quickBusToggle = (row: Row) => {
    const current = normalizeBusStatus(row["status"], row.active);
    const nextStatus =
      current === "Mantenimiento" || current === "Fuera de servicio"
        ? "Disponible"
        : "Fuera de servicio";
    const nextBuses = data.buses.map((b) =>
      b.id === row.id ? { ...b, status: nextStatus, active: nextStatus === "Disponible" } : b,
    );
    update({ ...data, buses: nextBuses }, `${row.name}: estado actualizado a ${nextStatus}`);
  };

  const quickDriverToggle = (row: Row) => {
    const current = normalizeDriverStatus(row["status"], row.active);
    const nextStatus =
      current === "Descanso" || current === "Suspendido" || current === "Inactivo"
        ? "Disponible"
        : "Inactivo";
    const nextDrivers = data.drivers.map((d) =>
      d.id === row.id ? { ...d, status: nextStatus, active: nextStatus === "Disponible" } : d,
    );
    update({ ...data, drivers: nextDrivers }, `${row.name}: estado actualizado a ${nextStatus}`);
  };

  const quickRouteToggle = (row: Row) => {
    const r = row as TripRoute;
    const current = normalizeRouteStatus(r.status, r.active);
    const nextStatus: "Activa" | "Suspendida" = current === "Activa" ? "Suspendida" : "Activa";
    if (nextStatus === "Activa") {
      const check = validateRouteAssignment(
        {
          id: r.id,
          name: r.name,
          origin: r.origin,
          date: r.date,
          departure: r.departure,
          duration: r.duration,
          bus: r.bus,
          driver: r.driver,
          status: "Activa",
          active: true,
        },
        data.buses,
        data.drivers,
        data.routes,
      );
      if (!check.ok) {
        toast.error(check.error ?? "No se puede activar la ruta.");
        return;
      }
    }
    const nextRoutes = data.routes.map((item) =>
      item.id === r.id ? { ...item, status: nextStatus, active: nextStatus === "Activa" } : item,
    );
    const hasAffectedTickets = data.tickets.some(
      (t) => t.routeId === r.id && t.date === r.date && t.status !== "Cancelado",
    );
    const nextIncidents =
      nextStatus === "Suspendida" && hasAffectedTickets
        ? [
            {
              id: `incident-${crypto.randomUUID().slice(0, 8)}`,
              name: `Suspensión temporal · ${r.name}`,
              active: true,
              status: "Activa",
              type: "Suspensión de viaje",
              routeId: r.id,
              date: r.date,
              description: `La salida ${r.name} del ${formatShortDateEs(r.date)} (${r.departure}) ha sido suspendida temporalmente. Tus reservas permanecen vigentes.`,
            },
            ...data.incidents,
          ]
        : data.incidents;
    update(
      { ...data, routes: nextRoutes, incidents: nextIncidents },
      `${r.name} (${formatShortDateEs(r.date)}): ${nextStatus}`,
    );
  };

  const quickOfferToggle = (row: Row) => {
    const manualDisabled = !row["manualDisabled"];
    const updatedRow: Row = {
      ...row,
      manualDisabled,
      status: manualDisabled ? "Desactivada" : "Activa",
    };
    const nextStatus = computeOfferStatus(updatedRow);
    const nextOffers = data.offers.map((o) =>
      o.id === row.id ? { ...updatedRow, status: nextStatus, active: nextStatus === "Activa" } : o,
    );
    update({ ...data, offers: nextOffers }, `${row.name}: ${nextStatus}`);
  };

  const quickTourToggle = (row: Row) => {
    const current = normalizeTourStatus(row["status"], row.active);
    const nextStatus = current === "Disponible" ? "Suspendida" : "Disponible";
    const nextTours = data.tours.map((t) =>
      t.id === row.id ? { ...t, status: nextStatus, active: nextStatus === "Disponible" } : t,
    );
    update({ ...data, tours: nextTours }, `${row.name}: ${nextStatus}`);
  };

  const validateBoarding = (row: Row) => {
    const ticket = data.tickets.find((t) => t.id === row.id);
    if (!ticket) return;
    const current = normalizeTicketStatus(ticket.status);
    const check = canTransitionTicketStatus(current, "Utilizado");
    if (!check.ok) {
      toast.error(check.error ?? "No se puede validar este boleto.");
      return;
    }
    const nextTickets = data.tickets.map((t) =>
      t.id === ticket.id ? { ...t, status: "Utilizado" } : t,
    );
    update(
      { ...data, tickets: nextTickets },
      `Embarque validado: boleto ${ticket.id} marcado como Utilizado`,
    );
  };

  const toggleGeneric = (row: Row) => {
    if (active === "dashboard" || active === "tickets") return;
    if (active === "buses") return quickBusToggle(row);
    if (active === "drivers") return quickDriverToggle(row);
    if (active === "routes") return quickRouteToggle(row);
    if (active === "offers") return quickOfferToggle(row);
    if (active === "tours") return quickTourToggle(row);

    update(
      {
        ...data,
        [active]: (data[active] as Row[]).map((r) =>
          r.id === row.id ? { ...r, active: !r.active } : r,
        ),
      } as DataStore,
      `${row.name}: ${row.active ? "desactivado" : "activado"}`,
    );
  };

  const total = data.tickets.reduce((s, t) => s + (t.status !== "Cancelado" ? t.total : 0), 0);
  const filteredSalesTotal = filteredDashboardTickets.reduce(
    (s, t) => s + (t.status !== "Cancelado" ? t.total : 0),
    0,
  );
  const showDateFilter = active !== "dashboard" && DATE_FILTERED_MODULES.has(active);

  if (!user || user.role !== "admin")
    return (
      <SiteShell>
        <div className="container-page py-24 text-center">
          <ShieldCheck className="mx-auto mb-5 text-primary" size={45} />
          <h1 className="text-3xl font-bold">Acceso administrativo</h1>
          <p className="mt-3 mb-7 text-muted-foreground">
            Ingresa con una cuenta de administrador autorizada.
          </p>
          <Button asChild>
            <Link to="/login">
              Ingresar <ArrowRight />
            </Link>
          </Button>
          <p className="mt-5 text-xs text-muted-foreground">
            Control de acceso simulado del Sistema Administrativo.
          </p>
        </div>
      </SiteShell>
    );

  return (
    <SiteShell admin>
      <div className="admin-layout">
        <aside className={`admin-sidebar ${collapsed ? "collapsed" : ""}`}>
          <div className="mb-5 flex items-center justify-between">
            <span className="text-[10px] font-semibold text-muted-foreground">ADMINISTRACIÓN</span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={collapsed ? "Expandir panel" : "Contraer panel"}
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? <ChevronRight /> : <ChevronLeft />}
            </Button>
          </div>
          <Button
            variant="ghost"
            className="admin-nav-button"
            data-active={active === "dashboard"}
            onClick={() => {
              setActive("dashboard");
              setFilter("");
              setDateFilter(DEFAULT_DATE_FILTER);
              setPage(1);
            }}
            title="Resumen"
          >
            <LayoutDashboard />
            <span>Resumen</span>
          </Button>
          {modules.map((m) => (
            <Button
              key={m.key}
              variant="ghost"
              className="admin-nav-button"
              data-active={active === m.key}
              title={m.label}
              onClick={() => {
                setActive(m.key);
                setFilter("");
                setDateFilter(DEFAULT_DATE_FILTER);
                setPage(1);
              }}
            >
              <m.icon />
              <span>{m.label}</span>
            </Button>
          ))}
          <div className="mt-12 border-t pt-5">
            <img src={logo.url} alt="TRANSPENINSULA" className="w-full object-contain" />
            <span className="mt-3 block text-[10px] text-muted-foreground">
              Sistema Administrativo · Datos simulados
            </span>
          </div>
        </aside>
        <div className="admin-main">
          <div className="section-heading">
            <div>
              <span className="text-xs text-muted-foreground">TRANSPENINSULA / Administración</span>
              <h1 className="mt-2 text-2xl font-bold">
                {active === "dashboard" ? "Resumen de operaciones" : module?.label}
              </h1>
              <p>
                {active === "dashboard"
                  ? "Un vistazo a tu operación, en tiempo real."
                  : `${tableRows.length} registros · Cambios sincronizados entre pestañas`}
              </p>
            </div>
            {module && active !== "tickets" && (
              <Button onClick={() => begin()}>
                <Plus />
                Agregar{" "}
                {active === "routes"
                  ? "salida"
                  : active === "offers"
                    ? "promoción"
                    : active === "tours"
                      ? "paquete"
                      : "registro"}
              </Button>
            )}
          </div>
          <div className="metric-grid">
            {[
              {
                label: "Boletos vendidos",
                value: data.tickets.filter((t) => t.status !== "Cancelado").length,
                icon: TicketIcon,
              },
              { label: "Ingresos simulados", value: money(total), icon: CircleDollarSign },
              {
                label: "Salidas activas",
                value: data.routes.filter((r) => r.status === "Activa").length,
                icon: Map,
              },
              {
                label: "Unidades operativas",
                value: data.buses.filter(isBusAssignable).length,
                icon: BusFront,
              },
            ].map((m) => (
              <div className="metric" key={m.label}>
                <div className="metric-top">
                  {m.label}
                  <m.icon size={18} />
                </div>
                <strong>{m.value}</strong>
                <small>Sistema de Gestión de Transporte</small>
              </div>
            ))}
          </div>
          {active === "dashboard" ? (
            <>
              <div className="grid gap-8 lg:grid-cols-2">
                <section className="chart-panel">
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <ChartNoAxesCombined size={19} />
                    Ventas por destino
                  </h2>
                  <div className="chart-bars">
                    {["Guayaquil", "Cuenca", "Tulcán", "Cali", "Bogotá"].map((city) => {
                      const count = data.tickets.filter(
                        (t) => t.destination === city && t.status !== "Cancelado",
                      ).length;
                      return (
                        <div className="chart-column" key={city}>
                          <span>{count}</span>
                          <i style={{ height: `${Math.min(130, count * 5)}px` }} />
                          <span>{city}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
                <section className="chart-panel">
                  <h2 className="mb-5 text-lg font-semibold">Estado de la flota</h2>
                  {BUS_STATUSES.map((status) => (
                    <div
                      key={status}
                      className="mb-4 flex items-center justify-between border-b pb-4"
                    >
                      <span className="flex items-center gap-3 text-sm">
                        <BusFront size={19} className="text-primary" />
                        Unidades: {status}
                      </span>
                      <span className="status" data-tone={getStatusTone(status)}>
                        {data.buses.filter((b) => b["status"] === status).length} unidades
                      </span>
                    </div>
                  ))}
                </section>
              </div>
              <section className="mt-7">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">Historial de ventas y últimos boletos</h2>
                    <p className="text-xs text-muted-foreground">
                      {filteredDashboardTickets.length} registros · Subtotal período:{" "}
                      {money(filteredSalesTotal)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-60 max-w-full">
                      <Search className="absolute left-3 top-3 text-muted-foreground" size={16} />
                      <input
                        className="form-input pl-9"
                        aria-label="Filtrar historial de ventas"
                        placeholder="Buscar boleto o ruta…"
                        value={dashboardFilter}
                        onChange={(e) => {
                          setDashboardFilter(e.target.value);
                          setDashboardPage(1);
                        }}
                      />
                    </div>
                    <DateFilterBar
                      mode="admin"
                      value={dashboardDateFilter}
                      onChange={(next) => {
                        setDashboardDateFilter(next);
                        setDashboardPage(1);
                      }}
                      hasTextFilter={Boolean(normalizedDashboardFilter)}
                      onResetAll={() => {
                        setDashboardFilter("");
                        setDashboardPage(1);
                      }}
                    />
                  </div>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Boleto</th>
                        <th>Pasajero</th>
                        <th>Ruta</th>
                        <th>Fecha</th>
                        <th>Asientos</th>
                        <th>Total</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedDashboardTickets.map((t) => (
                        <tr key={t.id}>
                          <td>{t.id}</td>
                          <td>{t.name}</td>
                          <td>
                            {t.origin} → {t.destination}
                          </td>
                          <td>{formatShortDateEs(t.date)}</td>
                          <td>{t.seats.join(", ")}</td>
                          <td>{money(t.total)}</td>
                          <td>
                            <span className="status" data-tone={getStatusTone(t.status)}>
                              {t.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredDashboardTickets.length === 0 && (
                    <p className="p-10 text-center text-sm text-muted-foreground">
                      No se encontraron boletos en las fechas seleccionadas.
                    </p>
                  )}
                  <Pagination
                    currentPage={safeDashboardPage}
                    totalItems={filteredDashboardTickets.length}
                    pageSize={10}
                    onPageChange={setDashboardPage}
                  />
                </div>
              </section>
            </>
          ) : (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-72 max-w-full">
                    <Search className="absolute left-3 top-3 text-muted-foreground" size={17} />
                    <input
                      className="form-input pl-10"
                      aria-label="Filtrar registros"
                      placeholder={`Buscar en ${module?.label.toLowerCase()}…`}
                      value={filter}
                      onChange={(e) => {
                        setFilter(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                  {showDateFilter && (
                    <DateFilterBar
                      mode="admin"
                      value={dateFilter}
                      onChange={(next) => {
                        setDateFilter(next);
                        setPage(1);
                      }}
                      hasTextFilter={Boolean(normalizedFilter)}
                      onResetAll={() => {
                        setFilter("");
                        setPage(1);
                      }}
                    />
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {tableRows.length} {tableRows.length === 1 ? "registro" : "registros"}
                </span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {active === "routes" ? (
                        <>
                          <th>Ruta</th>
                          <th>Fecha</th>
                          <th>Precio</th>
                          <th>Salida / Llegada</th>
                          <th>Duración</th>
                          <th>Unidad / Chofer</th>
                          <th>Capacidad</th>
                          <th>Vendidos</th>
                          <th>Reservados</th>
                          <th>Disponibles</th>
                        </>
                      ) : active === "tickets" ? (
                        <>
                          <th>Boleto</th>
                          <th>Pasajero</th>
                          <th>Ruta</th>
                          <th>Fecha / Hora</th>
                          <th>Unidad</th>
                          <th>Asientos</th>
                          <th>Total</th>
                        </>
                      ) : (
                        module?.fields
                          .filter((f) => f.key !== "status")
                          .map((f) => <th key={f.key}>{f.label}</th>)
                      )}
                      {active === "passengers" && (
                        <>
                          <th>Boletos</th>
                          <th>Ruta / Fecha / Asiento</th>
                        </>
                      )}
                      <th>Estado</th>
                      {active === "buses" && <th>Disponibilidad</th>}
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRows.map((row) => {
                      const rowStatus =
                        active === "routes"
                          ? normalizeRouteStatus(row["status"], row.active)
                          : active === "buses"
                            ? normalizeBusStatus(row["status"], row.active)
                            : active === "drivers"
                              ? normalizeDriverStatus(row["status"], row.active)
                              : active === "offers"
                                ? String(row["status"] ?? computeOfferStatus(row))
                                : active === "tours"
                                  ? normalizeTourStatus(row["status"], row.active)
                                  : active === "tickets"
                                    ? normalizeTicketStatus(row["status"])
                                    : active === "incidents"
                                      ? row.active
                                        ? "Activa"
                                        : "Inactiva"
                                      : row.active
                                        ? "Activo"
                                        : "Inactivo";

                      const passengerTickets =
                        active === "passengers"
                          ? data.tickets.filter(
                              (t) =>
                                t.name === row.name &&
                                (!isDateFilterActive(dateFilter) ||
                                  matchesDateFilter(t.date, dateFilter)),
                            )
                          : [];

                      return (
                        <tr key={row.id}>
                          {active === "routes" ? (
                            (() => {
                              const r = row as TripRoute;
                              const sold = data.tickets
                                .filter(
                                  (t) =>
                                    t.routeId === r.id &&
                                    t.date === r.date &&
                                    (t.status === "Confirmado" || t.status === "Utilizado"),
                                )
                                .reduce((s, t) => s + t.seats.length, 0);
                              const reserved = data.tickets
                                .filter(
                                  (t) =>
                                    t.routeId === r.id &&
                                    t.date === r.date &&
                                    t.status === "Pendiente",
                                )
                                .reduce((s, t) => s + t.seats.length, 0);
                              const busObj = data.buses.find((b) => b.name === r.bus);
                              const busOk = busObj ? isBusAssignable(busObj) : true;
                              return (
                                <>
                                  <td className="font-medium">
                                    {r.name}
                                    <small className="block text-[10px] text-muted-foreground">
                                      {r.routeCode ?? r.id}
                                    </small>
                                  </td>
                                  <td>{formatShortDateEs(r.date)}</td>
                                  <td className="font-semibold text-primary">{money(r.price)}</td>
                                  <td>
                                    {r.departure} / {r.arrival}
                                  </td>
                                  <td>{r.duration}</td>
                                  <td>
                                    {r.bus}{" "}
                                    {!busOk && (
                                      <span className="status ml-1" data-tone="red">
                                        {String(busObj?.["status"])}
                                      </span>
                                    )}
                                    <small className="block text-muted-foreground">
                                      {r.driver}
                                    </small>
                                  </td>
                                  <td>{r.capacity}</td>
                                  <td>{sold}</td>
                                  <td>{reserved}</td>
                                  <td>{Math.max(0, r.capacity - sold - reserved)}</td>
                                </>
                              );
                            })()
                          ) : active === "tickets" ? (
                            <>
                              <td className="font-medium">{row.id}</td>
                              <td>{row.name}</td>
                              <td>
                                {String(row["origin"])} → {String(row["destination"])}
                              </td>
                              <td>
                                {formatShortDateEs(String(row["date"]))} · {String(row["time"])}
                              </td>
                              <td>{String(row["bus"])}</td>
                              <td>{String(row["seatsText"])}</td>
                              <td className="font-semibold text-primary">
                                {money(Number(row["total"]))}
                              </td>
                            </>
                          ) : (
                            module?.fields
                              .filter((f) => f.key !== "status")
                              .map((f) => (
                                <td key={f.key}>
                                  {f.key === "routeId"
                                    ? (() => {
                                        const linked = data.routes.find((r) => r.id === row[f.key]);
                                        return linked
                                          ? `${linked.name} · ${formatShortDateEs(linked.date)}`
                                          : row[f.key];
                                      })()
                                    : f.type === "date"
                                      ? formatShortDateEs(String(row[f.key] ?? ""))
                                      : f.key === "price" || f.key === "spent"
                                        ? money(Number(row[f.key]))
                                        : row[f.key]}
                                </td>
                              ))
                          )}
                          {active === "passengers" && (
                            <>
                              <td>{passengerTickets.length}</td>
                              <td>
                                {passengerTickets.slice(0, 1).map((t) => (
                                  <span key={t.id}>
                                    {t.origin} → {t.destination}
                                    <small className="block text-muted-foreground">
                                      {formatShortDateEs(t.date)} · Asiento {t.seats.join(", ")}
                                    </small>
                                  </span>
                                ))}
                              </td>
                            </>
                          )}
                          <td>
                            {active === "tickets" ? (
                              <span className="status" data-tone={getStatusTone(rowStatus)}>
                                {rowStatus}
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="status cursor-pointer transition-opacity hover:opacity-80"
                                data-tone={getStatusTone(rowStatus)}
                                title="Cambiar estado"
                                onClick={() => toggleGeneric(row)}
                              >
                                {rowStatus}
                              </button>
                            )}
                          </td>
                          {active === "buses" && (
                            <td>
                              <span className="status" data-tone={row.active ? "green" : "gray"}>
                                {row.active ? "Activo" : "Inactivo"}
                              </span>
                            </td>
                          )}
                          <td>
                            <div className="flex gap-1">
                              {active === "tickets" && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Validar embarque"
                                  aria-label={`Validar embarque ${row.id}`}
                                  disabled={rowStatus !== "Confirmado"}
                                  onClick={() => validateBoarding(row)}
                                >
                                  <Check />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Editar"
                                aria-label={`Editar ${row.name}`}
                                onClick={() => begin(row)}
                              >
                                <Pencil />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Eliminar"
                                aria-label={`Eliminar ${row.name}`}
                                onClick={() => setDeleting(row)}
                              >
                                <Trash2 />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {tableRows.length === 0 && (
                  <p className="p-10 text-center text-sm text-muted-foreground">
                    No se encontraron registros para los filtros seleccionados.
                  </p>
                )}
                <Pagination
                  currentPage={safePage}
                  totalItems={tableRows.length}
                  pageSize={10}
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </div>
      </div>
      {editing && module && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        >
          <DialogContent className="dialog-content">
            <DialogHeader>
              <DialogTitle>
                {active === "tickets"
                  ? `Editar · Boleto ${editing.id}`
                  : active !== "dashboard" &&
                      (data[active] as Row[]).some((r) => r.id === editing.id)
                    ? `Editar · ${module.label}`
                    : `Agregar · ${module.label}`}
              </DialogTitle>
              <DialogDescription>
                Los cambios se sincronizarán inmediatamente en todo el sistema.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <div className="form-grid">
                {module.fields.map((f) => {
                  const isTicketId = active === "tickets" && f.key === "id";
                  const isRouteDate = active === "routes" && f.key === "date";
                  return (
                    <div key={f.key}>
                      <label className="form-label" htmlFor={`edit-${f.key}`}>
                        {f.label}
                      </label>
                      {f.type === "select" ? (
                        <select
                          id={`edit-${f.key}`}
                          className="form-input"
                          value={String(editing[f.key] ?? "")}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            if (active === "incidents" && f.key === "routeId") {
                              const linked = data.routes.find((r) => r.id === nextVal);
                              setEditing({
                                ...editing,
                                routeId: nextVal,
                                ...(linked ? { date: linked.date } : {}),
                              });
                            } else {
                              setEditing({ ...editing, [f.key]: nextVal });
                            }
                          }}
                        >
                          {f.key === "routeId"
                            ? data.routes.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name} · {formatShortDateEs(r.date)} · {r.departure}
                                </option>
                              ))
                            : f.key === "bus" && active === "routes"
                              ? data.buses.map((b) => {
                                  const ok = isBusAssignable(b);
                                  return (
                                    <option key={b.id} value={b.name} disabled={!ok}>
                                      {b.name} ({String(b["status"])}
                                      {!ok ? " · No disponible" : ""})
                                    </option>
                                  );
                                })
                              : f.key === "driver" && active === "routes"
                                ? data.drivers.map((d) => {
                                    const ok = isDriverAssignable(d);
                                    return (
                                      <option key={d.id} value={d.name} disabled={!ok}>
                                        {d.name} ({String(d["status"])}
                                        {!ok ? " · No disponible" : ""})
                                      </option>
                                    );
                                  })
                                : f.options?.map((o) => <option key={o}>{o}</option>)}
                        </select>
                      ) : (
                        <input
                          id={`edit-${f.key}`}
                          className="form-input"
                          type={f.type ?? "text"}
                          required
                          disabled={isTicketId}
                          min={isRouteDate ? minDate : f.type === "number" ? 0 : undefined}
                          max={isRouteDate ? maxDate : undefined}
                          maxLength={500}
                          value={String(editing[f.key] ?? "")}
                          onChange={(e) => setEditing({ ...editing, [f.key]: e.target.value })}
                        />
                      )}
                    </div>
                  );
                })}
                {active === "offers" && (
                  <div className="flex items-center gap-2 pt-4">
                    <input
                      id="edit-manual-disabled"
                      type="checkbox"
                      checked={Boolean(editing["manualDisabled"])}
                      onChange={(e) => setEditing({ ...editing, manualDisabled: e.target.checked })}
                    />
                    <label htmlFor="edit-manual-disabled" className="text-xs font-medium">
                      Desactivar promoción manualmente
                    </label>
                  </div>
                )}
              </div>
              {error && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {error}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancelar
                </Button>
                <Button type="submit">Guardar cambios</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {deleting && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>¿Eliminar este registro?</DialogTitle>
              <DialogDescription>
                {deleting.name}. Esta acción eliminará el registro del Sistema Administrativo.
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleting(null)}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (active === "tickets") {
                    update(
                      {
                        ...data,
                        tickets: data.tickets.filter((t) => t.id !== deleting.id),
                      },
                      "Boleto eliminado",
                    );
                  } else if (active !== "dashboard") {
                    update(
                      {
                        ...data,
                        [active]: (data[active] as Row[]).filter((r) => r.id !== deleting.id),
                      } as DataStore,
                      "Registro eliminado",
                    );
                  }
                  setDeleting(null);
                }}
              >
                <Trash2 />
                Eliminar
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </SiteShell>
  );
}
