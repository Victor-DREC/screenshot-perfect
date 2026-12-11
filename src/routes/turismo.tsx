import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeftRight, ArrowRight, CalendarDays, Sun } from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { usePrototype } from "@/components/prototype-provider";
import { BookingDialog } from "@/components/booking-dialog";
import { Button } from "@/components/ui/button";
import { money, type TripRoute } from "@/lib/mock-data";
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
          {data.tours
            .filter((t) => t.active)
            .map((t) => (
              <article className="destination" key={t.id}>
                <div className="destination-photo">
                  <img src={coast.url} alt="Escapada a la naturaleza" />
                  <span className="destination-tag">
                    <ArrowLeftRight className="mr-1 inline size-3" />
                    IDA Y VUELTA
                  </span>
                </div>
                <div className="destination-body">
                  <h3>{t.name}</h3>
                  <p>{t["description"]}</p>
                  <p className="mt-3 flex items-center gap-2">
                    <CalendarDays size={13} />
                    {t["departure"]} – {t["arrival"]}
                  </p>
                  <div className="destination-bottom">
                    <span className="destination-price">{money(Number(t["price"]))}</span>
                    <Button
                      onClick={() => {
                        const [origin, destination] = t.name.split(" ⇄ ");
                        setSelected({
                          id: t.id,
                          name: t.name,
                          active: true,
                          origin: origin ?? "Guayaquil",
                          destination: destination ?? "Salinas",
                          price: Number(t["price"]),
                          departure: String(t["departure"]),
                          arrival: String(t["arrival"]),
                          duration: "Ida y vuelta · Tour de un día",
                          bus: "TP-015",
                          driver: "Jorge Valencia",
                          capacity: 40,
                          available: 40,
                        });
                      }}
                    >
                      Reservar <ArrowRight />
                    </Button>
                  </div>
                </div>
              </article>
            ))}
        </div>
      </div>
      {selected && (
        <BookingDialog route={selected} date={date} count={1} onClose={() => setSelected(null)} />
      )}
    </SiteShell>
  );
}
