import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SiteShell } from "@/components/site-shell";
import { TravelSearch } from "@/components/travel-search";
export const Route = createFileRoute("/destinos")({
  validateSearch: z.object({ destination: z.string().max(60).optional() }),
  head: () => ({
    meta: [
      { title: "Destinos y rutas | TRANSPENINSULA" },
      {
        name: "description",
        content: "Consulta rutas nacionales e internacionales y reserva tu viaje.",
      },
      { property: "og:title", content: "Destinos TRANSPENINSULA" },
      { property: "og:description", content: "Busca tu próxima ruta por Ecuador y Colombia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Destinations,
});
function Destinations() {
  const { destination } = Route.useSearch();
  return (
    <SiteShell>
      <div className="container-page pb-12">
        <div className="page-heading">
          <h1>Encuentra tu próximo destino</h1>
          <p>Ecuador y Colombia, conectados con la comodidad que mereces.</p>
        </div>
        <TravelSearch
          key={destination}
          {...(destination ? { initialDestination: destination } : {})}
        />
      </div>
    </SiteShell>
  );
}
