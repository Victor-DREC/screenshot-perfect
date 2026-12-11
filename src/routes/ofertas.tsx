import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Award, BadgePercent, CalendarDays } from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { usePrototype } from "@/components/prototype-provider";
import { Pagination, paginateItems } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { loyaltyDiscount } from "@/lib/mock-data";
import { getStatusTone } from "@/lib/status-manager";

export const Route = createFileRoute("/ofertas")({
  head: () => ({
    meta: [
      { title: "Ofertas y beneficios | TRANSPENINSULA" },
      {
        name: "description",
        content: "Reserva con anticipación y aprovecha hasta un 20% de descuento en tu viaje.",
      },
      { property: "og:title", content: "Ofertas TRANSPENINSULA" },
      {
        property: "og:description",
        content: "Planea hoy y disfruta de más beneficios en tu viaje.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Offers,
});

function Offers() {
  const { data, user } = usePrototype();
  const [page, setPage] = useState(1);
  const category = String(
    data.loyalty.find((customer) => customer.id === user?.id)?.["category"] ?? "",
  );
  const activeOffers = data.offers.filter((o) => String(o["status"] ?? "") === "Activa");
  const { pageItems, safePage } = paginateItems(activeOffers, page, 10);

  return (
    <SiteShell>
      <div className="container-page pb-12">
        <div className="page-heading">
          <span className="status">Más anticipación, más ahorro</span>
          <h1 className="mt-3">Tu próximo viaje, a un mejor precio</h1>
          <p>Las mejores experiencias empiezan con un buen plan.</p>
        </div>
        <div className="metric-grid">
          {[
            { days: 30, discount: 20 },
            { days: 15, discount: 15 },
            { days: 7, discount: 10 },
            { days: 3, discount: 5 },
          ].map((o) => (
            <div className="metric" key={o.days}>
              <div className="metric-top">
                <span>{o.days} días de anticipación</span>
                <CalendarDays size={17} />
              </div>
              <strong className="text-primary">{o.discount}%</strong>
              <small>de descuento en tu tarifa base</small>
            </div>
          ))}
        </div>
        {category && (
          <section className="promo-band">
            <div className="flex items-center gap-4">
              <div className="promo-icon">
                <Award />
              </div>
              <div>
                <span className="status">Cliente {category}</span>
                <h2 className="mt-2 text-xl font-bold">
                  Un beneficio especial para ti: {loyaltyDiscount(category)}% de descuento
                </h2>
                <p className="mt-2 text-xs text-muted-foreground">
                  Se aplica automáticamente la mejor tarifa disponible. No acumulable con otras
                  promociones.
                </p>
              </div>
            </div>
            <Button asChild>
              <Link to="/destinos">
                Reservar con mi beneficio <ArrowRight />
              </Link>
            </Button>
          </section>
        )}
        <div className="destinations">
          {pageItems.map((o) => {
            const status = String(o["status"] ?? "Activa");
            return (
              <article className="destination p-6" key={o.id}>
                <BadgePercent className="mb-4 text-primary" size={32} />
                <div className="flex items-center gap-2">
                  <span className="status">Hasta {o["discount"]}% menos</span>
                  <span className="status" data-tone={getStatusTone(status)}>
                    {status}
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-bold">{o.name}</h2>
                <p className="my-3 text-sm text-muted-foreground">{o["description"]}</p>
                <p className="mb-5 text-xs text-muted-foreground">
                  Compra desde {o["days"]} días antes. Vigencia: {String(o["startDate"])} al{" "}
                  {String(o["endDate"])}.
                </p>
                <Button asChild variant="outline">
                  <Link to="/destinos">
                    Buscar mi viaje <ArrowRight />
                  </Link>
                </Button>
              </article>
            );
          })}
        </div>
        {activeOffers.length > 10 && (
          <div className="table-wrap mt-6">
            <Pagination
              currentPage={safePage}
              totalItems={activeOffers.length}
              pageSize={10}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </SiteShell>
  );
}
