import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  Award,
  BusFront,
  CalendarDays,
  Download,
  Eye,
  MapPin,
  Search,
  Ticket as TicketIcon,
} from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { usePrototype } from "@/components/prototype-provider";
import { downloadInvoice, TicketDetails } from "@/components/booking-dialog";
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
  formatShortDateEs,
  isDateFilterActive,
  matchesDateFilter,
  type DateFilterValue,
} from "@/lib/date-schedule";
import { money, type Ticket } from "@/lib/mock-data";
import { getStatusTone } from "@/lib/status-manager";

export const Route = createFileRoute("/viajes")({
  head: () => ({
    meta: [
      { title: "Mis viajes y boletos | TRANSPENINSULA" },
      {
        name: "description",
        content: "Consulta tus próximos viajes, tus boletos QR y tu historial de viajes.",
      },
      { property: "og:title", content: "Mis viajes TRANSPENINSULA" },
      { property: "og:description", content: "Tus próximos destinos, siempre contigo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Trips,
});

const USER_TABS = [
  "Próximos viajes",
  "Historial",
  "Boletos comprados",
  "Facturas",
  "Mi perfil",
] as const;

function compareTicketsAsc(a: Ticket, b: Ticket): number {
  return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
}

function compareTicketsDesc(a: Ticket, b: Ticket): number {
  return `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
}

function Trips() {
  const { data, user } = usePrototype();
  const [tab, setTab] = useState<(typeof USER_TABS)[number]>("Próximos viajes");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilterValue>(DEFAULT_DATE_FILTER);
  const [selected, setSelected] = useState<Ticket | null>(null);

  const tickets = data.tickets.filter((t) => t.userId === user?.id);
  const loyalty = data.loyalty.find((l) => l.id === user?.id);

  const normalizedFilter = filter.trim().toLowerCase();
  const matchesFilter = (t: Ticket) => {
    const matchesText =
      !normalizedFilter ||
      `${t.id} ${t.origin} ${t.destination} ${t.date} ${t.bus} ${t.status}`
        .toLowerCase()
        .includes(normalizedFilter);
    return matchesText && matchesDateFilter(t.date, dateFilter);
  };

  const upcomingTickets = tickets
    .filter((t) => (t.status === "Confirmado" || t.status === "Pendiente") && matchesFilter(t))
    .sort(compareTicketsAsc);

  const historyTickets = tickets
    .filter((t) => (t.status === "Utilizado" || t.status === "Cancelado") && matchesFilter(t))
    .sort(compareTicketsDesc);

  const allFilteredTickets = tickets.filter(matchesFilter).sort(compareTicketsDesc);

  const activeList =
    tab === "Próximos viajes"
      ? upcomingTickets
      : tab === "Historial"
        ? historyTickets
        : allFilteredTickets;

  const { pageItems, safePage } = paginateItems(activeList, page, 10);
  const hasFilters = Boolean(normalizedFilter) || isDateFilterActive(dateFilter);

  return (
    <SiteShell>
      <div className="container-page pb-12">
        {!user ? (
          <div className="py-24 text-center">
            <TicketIcon className="mx-auto mb-5 text-primary" size={42} />
            <h1 className="text-3xl font-bold">Tus viajes, en un solo lugar</h1>
            <p className="mt-3 mb-6 text-muted-foreground">
              Ingresa a tu cuenta para ver tus boletos e historial.
            </p>
            <Button asChild>
              <Link to="/login">
                Ingresar <ArrowRight />
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="page-heading">
              <span className="status">Bienvenido a bordo</span>
              <h1 className="mt-3">Hola, {user.name.split(" ")[0]}. ¿Listo para viajar?</h1>
              <p>Tu próximo destino está más cerca de lo que piensas.</p>
            </div>
            <div className="metric-grid">
              {[
                {
                  label: "Próximos viajes",
                  value: tickets.filter(
                    (t) => t.status === "Confirmado" || t.status === "Pendiente",
                  ).length,
                  icon: CalendarDays,
                },
                {
                  label: "Viajes realizados",
                  value:
                    loyalty?.["trips"] ?? tickets.filter((t) => t.status === "Utilizado").length,
                  icon: BusFront,
                },
                { label: "Categoría", value: loyalty?.["category"] ?? "Bronce", icon: Award },
                {
                  label: "Gasto acumulado",
                  value: money(Number(loyalty?.["spent"] ?? 0)),
                  icon: TicketIcon,
                },
              ].map((m) => (
                <div className="metric" key={m.label}>
                  <div className="metric-top">
                    {m.label}
                    <m.icon size={18} />
                  </div>
                  <strong>{m.value}</strong>
                  <small>Tu experiencia TRANSPENINSULA</small>
                </div>
              ))}
            </div>
            <div className="mb-6 flex flex-wrap gap-3">
              {USER_TABS.map((t) => (
                <Button
                  key={t}
                  variant={tab === t ? "default" : "outline"}
                  onClick={() => {
                    setTab(t);
                    setPage(1);
                    setFilter("");
                    setDateFilter(DEFAULT_DATE_FILTER);
                  }}
                >
                  {t}
                </Button>
              ))}
            </div>

            {tab !== "Mi perfil" && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-72 max-w-full">
                    <Search className="absolute left-3 top-3 text-muted-foreground" size={17} />
                    <input
                      className="form-input pl-10"
                      aria-label="Filtrar boletos o facturas"
                      placeholder="Buscar por ruta, código, fecha o estado…"
                      value={filter}
                      onChange={(e) => {
                        setFilter(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                  <DateFilterBar
                    mode="user"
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
                </div>
                <span className="text-xs text-muted-foreground">
                  {activeList.length} {activeList.length === 1 ? "resultado" : "resultados"}
                </span>
              </div>
            )}

            {tab === "Mi perfil" ? (
              <div className="rounded-md border bg-card p-6">
                <h2 className="text-xl font-bold">{user.name}</h2>
                <p className="mt-3 text-sm">Correo: {user.email}</p>
                <p className="mt-3 text-sm">Cédula: {user.identification}</p>
                <p className="mt-3 text-sm">Categoría: {loyalty?.["category"] ?? "Bronce"}</p>
                <p className="mt-4 text-xs text-muted-foreground">
                  Portal de Pasajeros · Todos los datos mostrados son simulados.
                </p>
              </div>
            ) : tab === "Boletos comprados" ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Boleto</th>
                      <th>Ruta</th>
                      <th>Fecha / Hora</th>
                      <th>Unidad</th>
                      <th>Asientos</th>
                      <th>Total</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((t) => (
                      <tr key={t.id}>
                        <td className="font-medium">{t.id}</td>
                        <td>
                          {t.origin} → {t.destination}
                        </td>
                        <td>
                          {formatShortDateEs(t.date)} · {t.time}
                        </td>
                        <td>{t.bus}</td>
                        <td>{t.seats.join(", ")}</td>
                        <td>{money(t.total)}</td>
                        <td>
                          <span className="status" data-tone={getStatusTone(t.status)}>
                            {t.status}
                          </span>
                        </td>
                        <td>
                          <Button variant="outline" size="sm" onClick={() => setSelected(t)}>
                            <Eye />
                            Ver boleto
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {activeList.length === 0 && (
                  <p className="p-10 text-center text-sm text-muted-foreground">
                    No se encontraron boletos comprados con los filtros seleccionados.
                  </p>
                )}
                <Pagination
                  currentPage={safePage}
                  totalItems={activeList.length}
                  pageSize={10}
                  onPageChange={setPage}
                />
              </div>
            ) : tab === "Facturas" ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Factura</th>
                      <th>Ruta</th>
                      <th>Fecha</th>
                      <th>Subtotal</th>
                      <th>IVA (15%)</th>
                      <th>Total</th>
                      <th>Estado</th>
                      <th>Comprobante</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((t) => {
                      const base = Math.round((t.total / 1.15) * 100) / 100;
                      const tax = Math.round((t.total - base) * 100) / 100;
                      return (
                        <tr key={t.id}>
                          <td className="font-medium">FAC-{t.id}</td>
                          <td>
                            {t.origin} → {t.destination}
                          </td>
                          <td>{formatShortDateEs(t.date)}</td>
                          <td>{money(base)}</td>
                          <td>{money(tax)}</td>
                          <td className="font-semibold text-primary">{money(t.total)}</td>
                          <td>
                            <span className="status" data-tone={getStatusTone(t.status)}>
                              {t.status}
                            </span>
                          </td>
                          <td>
                            <Button variant="outline" size="sm" onClick={() => downloadInvoice(t)}>
                              <Download />
                              Descargar PDF
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {activeList.length === 0 && (
                  <p className="p-10 text-center text-sm text-muted-foreground">
                    No se encontraron facturas emitidas con los filtros seleccionados.
                  </p>
                )}
                <Pagination
                  currentPage={safePage}
                  totalItems={activeList.length}
                  pageSize={10}
                  onPageChange={setPage}
                />
              </div>
            ) : activeList.length === 0 ? (
              <div className="border-y py-14 text-center">
                <BusFront className="mx-auto mb-4 text-primary" size={35} />
                <h2 className="text-xl font-semibold">
                  {hasFilters
                    ? "No encontramos viajes para las fechas seleccionadas"
                    : "Tu próxima aventura te espera"}
                </h2>
                {hasFilters ? (
                  <Button
                    variant="link"
                    onClick={() => {
                      setFilter("");
                      setDateFilter(DEFAULT_DATE_FILTER);
                      setPage(1);
                    }}
                  >
                    Limpiar filtros
                  </Button>
                ) : (
                  <Button asChild variant="link">
                    <Link to="/destinos">
                      Encuentra un viaje <ArrowRight />
                    </Link>
                  </Button>
                )}
              </div>
            ) : (
              <>
                {pageItems.map((t) => (
                  <div className="ticket-row" key={t.id}>
                    <div>
                      <span className="status" data-tone={getStatusTone(t.status)}>
                        {t.status}
                      </span>
                      <h3 className="mt-3 text-xl font-bold">
                        {t.origin} → {t.destination}
                      </h3>
                      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                        <MapPin size={13} />
                        {t.bus} · Asiento {t.seats.join(", ")}
                      </p>
                    </div>
                    <div className="text-sm">
                      <p>
                        {formatShortDateEs(t.date)} · {t.time}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">{t.id}</p>
                    </div>
                    <Button variant="outline" onClick={() => setSelected(t)}>
                      <Eye />
                      Ver boleto
                    </Button>
                  </div>
                ))}
                <div className="table-wrap mt-4">
                  <Pagination
                    currentPage={safePage}
                    totalItems={activeList.length}
                    pageSize={10}
                    onPageChange={setPage}
                  />
                </div>
              </>
            )}

            <section className="mt-8 border-t pt-6">
              <h2 className="mb-4 text-xl font-bold">Novedades de tus viajes</h2>
              {data.incidents
                .filter(
                  (i) =>
                    i.active &&
                    tickets.some(
                      (t) =>
                        t.routeId === i["routeId"] &&
                        (t.status === "Confirmado" || t.status === "Pendiente"),
                    ),
                )
                .map((i) => (
                  <div className="mb-3 rounded-md border bg-secondary p-4" key={i.id}>
                    <h3 className="text-sm font-semibold">{i.name}</h3>
                    <p className="mt-2 text-xs">{i["description"]}</p>
                  </div>
                ))}
              <p className="text-xs text-muted-foreground">
                Te avisaremos aquí sobre cualquier cambio en tus próximos viajes.
              </p>
            </section>
            <section className="promo-band mt-7">
              <div>
                <h2 className="text-xl font-bold">Tus beneficios viajan contigo</h2>
                <p className="mt-2 text-xs text-muted-foreground">
                  Descubre promociones para tu próxima reserva.
                </p>
              </div>
              <Button asChild>
                <Link to="/ofertas">
                  Ver promociones <ArrowRight />
                </Link>
              </Button>
            </section>
          </>
        )}
      </div>
      {selected && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
        >
          <DialogContent className="booking-dialog dialog-content">
            <DialogHeader>
              <DialogTitle>Tu boleto de viaje</DialogTitle>
              <DialogDescription>Presenta el código QR al abordar.</DialogDescription>
            </DialogHeader>
            <TicketDetails ticket={selected} />
          </DialogContent>
        </Dialog>
      )}
    </SiteShell>
  );
}
