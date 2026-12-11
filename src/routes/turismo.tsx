import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeftRight, ArrowRight, CalendarDays, Sun } from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { usePrototype } from "@/components/prototype-provider";
import { BookingDialog } from "@/components/booking-dialog";
import { Pagination, paginateItems } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { money, type TripRoute } from "@/lib/mock-data";
import { getStatusTone, isBusAssignable, isDriverAssignable } from "@/lib/status-manager";
import coast from "@/assets/guayaquil.asset.json";

export const Route = createFileRoute("/turismo")({
  head: () => ({
    meta: [
      { title: "Turismo y escapadas | TRANSPENINSULA" },
      {
        name: "description",
        content:
          "Descubre Salinas, Baños y otros destinos con paquetes turísticos de ida y vuelta.",
      },
      { property: "og:title", content: "Escapadas TRANSPENINSULA" },
      { property: "og:description", content: "Un día diferente, un destino inolvidable." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Tourism,
});

function Tourism() {
  const { data } = usePrototype();
  const [selected, setSelected] = useState<TripRoute | null>(null);
  const [date, setDate] = useState("2026-12-20");
  const [page, setPage] = useState(1);

  const tours = data.tours;
  const { pageItems, safePage } = paginateItems(tours, page, 10);

  const availableBus = data.buses.find((b) => isBusAssignable(b));
  const availableDriver = data.drivers.find((d) => isDriverAssignable(d));

  return (
    <SiteShell>
      <section className="travel-hero">
        <img className="hero-photo" src={coast.url} alt="Paisaje costero" />
        <div className="hero-overlay" />
        <div className="container-page hero-copy">
          <span className="hero-eyebrow">
            <Sun size={16} />
            ESCAPADAS QUE SE QUEDAN CONTIGO
          </span>
          <h1>
            Turismo TRANSPENINSULA.
            <br />
            <span>Sal de la rutina.</span>
          </h1>
          <p>Un día diferente. Un destino inolvidable. Nos encargamos del camino.</p>
        </div>
      </section>
      <div className="container-page pb-12">
        <div className="section-heading mt-8">
          <div>
            <h2>Elige tu próxima escapada</h2>
            <p>Transporte de ida y vuelta incluido.</p>
          </div>
          <div>
            <label className="form-label" htmlFor="tour-date">
              Fecha del tour
            </label>
            <input
              id="tour-date"
              className="form-input"
              type="date"
              min="2026-12-11"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
        <div className="destinations">
          {pageItems.map((t) => {
            const tourStatus = String(t["status"] ?? (t.active ? "Disponible" : "Suspendida"));
            const bookable = tourStatus === "Disponible" && Boolean(availableBus);
            return (
              <article className="destination" key={t.id}>
                <div className="destination-photo">
                  <img src={coast.url} alt="Escapada a la naturaleza" />
                  <span className="destination-tag">
                    <ArrowLeftRight className="mr-1 inline size-3" />
                    IDA Y VUELTA
                  </span>
                </div>
                <div className="destination-body">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="status" data-tone={getStatusTone(tourStatus)}>
                      {tourStatus}
                    </span>
                  </div>
                  <h3>{t.name}</h3>
                  <p>{t["description"]}</p>
                  <p className="mt-3 flex items-center gap-2">
                    <CalendarDays size={13} />
                    {t["departure"]} – {t["arrival"]}
                  </p>
                  <div className="destination-bottom">
                    <span className="destination-price">{money(Number(t["price"]))}</span>
                    <Button
                      disabled={!bookable}
                      onClick={() => {
                        const [origin, destination] = t.name.split(" ⇄ ");
                        setSelected({
                          id: t.id,
                          name: t.name,
                          active: true,
                          status: "Activa",
                          origin: origin ?? "Guayaquil",
                          destination: destination ?? "Salinas",
                          price: Number(t["price"]),
                          departure: String(t["departure"]),
                          arrival: String(t["arrival"]),
                          duration: "Ida y vuelta · Tour de un día",
                          bus: availableBus?.name ?? "TP-011",
                          driver: availableDriver?.name ?? "Jorge Valencia",
                          capacity: Number(availableBus?.["capacity"] ?? 40),
                          available: Number(availableBus?.["capacity"] ?? 40),
                        });
                      }}
                    >
                      {tourStatus === "Disponible" ? "Reservar" : tourStatus} <ArrowRight />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {tours.length > 10 && (
          <div className="table-wrap mt-6">
            <Pagination
              currentPage={safePage}
              totalItems={tours.length}
              pageSize={10}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
      {selected && (
        <BookingDialog route={selected} date={date} count={1} onClose={() => setSelected(null)} />
      )}
    </SiteShell>
  );
}
