import { useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  BusFront,
  CalendarDays,
  Clock3,
  MapPin,
  Search,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/date-filter-bar";
import { Pagination, paginateItems } from "@/components/pagination";
import { usePrototype } from "./prototype-provider";
import { BookingDialog } from "./booking-dialog";
import {
  addDaysIso,
  formatShortDateEs,
  formatTimezoneInfo,
  getBookingWindow,
  hasDeparturePassedToday,
  isWithinBookingWindow,
} from "@/lib/date-schedule";
import { cities, money, occupiedSeats, type TripRoute } from "@/lib/mock-data";
import { getStatusTone, isBusAssignable, isDriverAssignable } from "@/lib/status-manager";

export function TravelSearch({
  initialDestination = "Guayaquil",
}: {
  initialDestination?: string;
}) {
  const { data } = usePrototype();
  const { minDate, maxDate } = getBookingWindow();

  const [origin, setOrigin] = useState("Quito");
  const [destination, setDestination] = useState(initialDestination);
  const [date, setDate] = useState(() => addDaysIso(minDate, 2));
  const [count, setCount] = useState(1);
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<TripRoute | null>(null);
  const [round, setRound] = useState(false);
  const [returnDate, setReturnDate] = useState(() => addDaysIso(minDate, 7));
  const [leg, setLeg] = useState(false);
  const [page, setPage] = useState(1);

  const activeOrigin = leg ? destination : origin;
  const activeDestination = leg ? origin : destination;
  const activeDate = leg ? returnDate : date;

  const matches = data.routes
    .filter(
      (r) =>
        r.status !== "Inactiva" &&
        r.origin === activeOrigin &&
        r.destination === activeDestination &&
        r.date === activeDate &&
        !hasDeparturePassedToday(r.date, r.departure, r.origin),
    )
    .sort((a, b) => a.departure.localeCompare(b.departure));

  const alternativeDates = Array.from(
    new Set(
      data.routes
        .filter(
          (r) =>
            r.status === "Activa" &&
            r.origin === activeOrigin &&
            r.destination === activeDestination &&
            isWithinBookingWindow(r.date) &&
            !hasDeparturePassedToday(r.date, r.departure, r.origin),
        )
        .map((r) => r.date),
    ),
  )
    .sort()
    .slice(0, 4);

  const { pageItems, safePage } = paginateItems(matches, page, 10);

  const submit = () => {
    if (origin === destination) {
      toast.error("Elige un origen y destino diferentes.");
      return;
    }
    if (date < minDate) {
      toast.error("No puedes comprar boletos para fechas pasadas.");
      return;
    }
    if (date > maxDate) {
      toast.error("Solo puedes reservar con hasta 30 días de anticipación.");
      return;
    }
    if (round) {
      if (returnDate < date) {
        toast.error("El regreso debe ser posterior a la ida.");
        return;
      }
      if (returnDate > maxDate) {
        toast.error("La fecha de regreso no puede superar los 30 días de anticipación.");
        return;
      }
    }
    setLeg(false);
    setPage(1);
    setSearched(true);
  };

  return (
    <>
      <div className="search-tool">
        <div className="search-tabs">
          <Button
            variant="ghost"
            className="search-tab"
            data-active={!round}
            onClick={() => setRound(false)}
          >
            <ArrowRight size={14} />
            Solo ida
          </Button>
          <Button
            variant="ghost"
            className="search-tab"
            data-active={round}
            onClick={() => setRound(true)}
          >
            <ArrowLeftRight size={14} />
            Ida y vuelta
          </Button>
          <span className="ml-auto hidden text-xs text-muted-foreground sm:block">
            Reservas disponibles hasta {formatShortDateEs(maxDate)} (30 días)
          </span>
        </div>
        <div className="search-fields">
          <div className="field">
            <label className="field-title" htmlFor="origin">
              <MapPin size={12} />
              ORIGEN
            </label>
            <select id="origin" value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <Button
            className="swap-button"
            variant="ghost"
            size="icon"
            title="Intercambiar origen y destino"
            onClick={() => {
              setOrigin(destination);
              setDestination(origin);
            }}
          >
            <ArrowLeftRight />
          </Button>
          <div className="field">
            <label className="field-title" htmlFor="destination">
              <MapPin size={12} />
              DESTINO
            </label>
            <select
              id="destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            >
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-title" htmlFor="date">
              <CalendarDays size={12} />
              FECHA DE SALIDA
            </label>
            <DatePickerField
              id="date"
              variant="field"
              ariaLabel="Fecha de salida"
              value={date}
              minDate={minDate}
              maxDate={maxDate}
              onChange={(next) => {
                setDate(next);
                if (returnDate < next) setReturnDate(next);
                setPage(1);
              }}
            />
          </div>
          <div className="field">
            <label className="field-title" htmlFor="passengers">
              <UserRound size={12} />
              PASAJEROS
            </label>
            <select
              id="passengers"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "pasajero" : "pasajeros"}
                </option>
              ))}
            </select>
          </div>
          <Button className="search-submit" onClick={submit}>
            <Search size={17} />
            Buscar viajes
          </Button>
        </div>
        {round && (
          <div className="field mt-3 max-w-60">
            <label htmlFor="return-date">FECHA DE REGRESO</label>
            <DatePickerField
              id="return-date"
              variant="field"
              ariaLabel="Fecha de regreso"
              value={returnDate}
              minDate={date}
              maxDate={maxDate}
              onChange={(next) => {
                setReturnDate(next);
                setPage(1);
              }}
            />
          </div>
        )}
      </div>
      {searched && (
        <section className="my-8">
          <div className="section-heading">
            <div>
              <h2>{leg ? "Viaje de regreso" : "Viajes disponibles"}</h2>
              <p>
                {activeOrigin} → {activeDestination} · {formatShortDateEs(activeDate)} ·{" "}
                {formatTimezoneInfo(activeOrigin, activeDestination)}
              </p>
            </div>
            {round && (
              <Button
                variant="outline"
                onClick={() => {
                  setLeg(!leg);
                  setPage(1);
                }}
              >
                <ArrowLeftRight />
                {leg ? "Ver ida" : "Ver regreso"}
              </Button>
            )}
          </div>
          {matches.length === 0 ? (
            <div className="rounded-md border bg-card p-8 text-center">
              <BusFront className="mx-auto mb-3 text-primary" />
              <h3 className="font-semibold">
                No hay salidas programadas para {formatShortDateEs(activeDate)}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {alternativeDates.length > 0
                  ? "Puedes elegir una de las próximas fechas con salidas disponibles para esta ruta:"
                  : "Intenta con otra fecha dentro de los próximos 30 días o prueba rutas como Quito, Guayaquil, Cuenca o Bogotá."}
              </p>
              {alternativeDates.length > 0 && (
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {alternativeDates.map((altDate) => (
                    <Button
                      key={altDate}
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (leg) setReturnDate(altDate);
                        else setDate(altDate);
                        setPage(1);
                      }}
                    >
                      <CalendarDays size={13} />
                      {formatShortDateEs(altDate)}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {pageItems.map((r) => {
                const available = r.capacity - occupiedSeats(data.tickets, r.id, r.date).length;
                const busRecord = data.buses.find((b) => b.name === r.bus);
                const driverRecord = data.drivers.find((d) => d.name === r.driver);
                const busOperational = busRecord ? isBusAssignable(busRecord) : true;
                const driverOperational = driverRecord ? isDriverAssignable(driverRecord) : true;
                const routeSuspended = r.status === "Suspendida";
                const canBook =
                  !routeSuspended && busOperational && driverOperational && available >= count;
                const badgeText = routeSuspended
                  ? "Suspendida"
                  : !busOperational
                    ? String(busRecord?.["status"] ?? "No disponible")
                    : !driverOperational
                      ? `Chofer ${String(driverRecord?.["status"] ?? "No disponible")}`
                      : "Confort ejecutivo";
                const badgeTone = routeSuspended
                  ? getStatusTone("Suspendida")
                  : !busOperational
                    ? getStatusTone(String(busRecord?.["status"] ?? "Fuera de servicio"))
                    : !driverOperational
                      ? getStatusTone(String(driverRecord?.["status"] ?? "Inactivo"))
                      : undefined;

                return (
                  <div className="ticket-row" key={r.id}>
                    <div>
                      <span className="status" {...(badgeTone ? { "data-tone": badgeTone } : {})}>
                        {badgeText}
                      </span>
                      <h3 className="mt-3 flex items-center gap-5 text-xl font-bold">
                        {r.departure}
                        <span className="text-muted-foreground">→</span>
                        {r.arrival}
                      </h3>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {r.origin} → {r.destination} · {formatShortDateEs(r.date)}
                      </p>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      <p className="flex items-center gap-2">
                        <Clock3 size={14} />
                        {r.duration}
                      </p>
                      <p className="mt-2">
                        {r.bus} · {r.driver}
                      </p>
                      <p className="mt-2 text-primary">
                        {routeSuspended
                          ? "Ruta suspendida temporalmente"
                          : !busOperational
                            ? "Unidad no disponible temporalmente"
                            : !driverOperational
                              ? "Chofer no disponible temporalmente"
                              : `${available} asientos disponibles`}
                      </p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-primary">{money(r.price)}</p>
                      <p className="text-[10px] text-muted-foreground">
                        por pasajero, antes de impuestos
                      </p>
                    </div>
                    <Button disabled={!canBook} onClick={() => setSelected(r)}>
                      {routeSuspended
                        ? "Suspendida"
                        : !busOperational || !driverOperational
                          ? "No disponible"
                          : "Elegir asientos"}{" "}
                      <ArrowRight />
                    </Button>
                  </div>
                );
              })}
              {matches.length > 10 && (
                <div className="table-wrap mt-4">
                  <Pagination
                    currentPage={safePage}
                    totalItems={matches.length}
                    pageSize={10}
                    onPageChange={setPage}
                  />
                </div>
              )}
            </>
          )}
        </section>
      )}
      {selected && (
        <BookingDialog
          route={selected}
          date={activeDate}
          count={count}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
