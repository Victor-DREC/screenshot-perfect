import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgePercent,
  BusFront,
  Check,
  Globe2,
  Headphones,
  MapPin,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { TravelSearch } from "@/components/travel-search";
import { Button } from "@/components/ui/button";
import quito from "@/assets/cuenca.asset.json";
import hero from "@/assets/cotopaxi.asset.json";
import coast from "@/assets/guayaquil.asset.json";
import colombia from "@/assets/bogota.asset.json";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TRANSPENINSULA | Reserva tu próximo viaje" },
      {
        name: "description",
        content:
          "Encuentra boletos de bus por Ecuador y Colombia. Reserva tu asiento y descubre nuevos destinos con TRANSPENINSULA.",
      },
      { property: "og:title", content: "TRANSPENINSULA | Tu próximo viaje" },
      {
        property: "og:description",
        content: "Conectamos Ecuador y Colombia con viajes cómodos y seguros.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});
function Home() {
  return (
    <SiteShell>
      <section className="travel-hero">
        <img className="hero-photo" src={hero.url} alt="Volcán Cotopaxi, Ecuador" />
        <div className="hero-overlay" />
        <div className="container-page hero-copy">
          <div className="hero-eyebrow">
            <span className="flex size-5 items-center justify-center rounded-full border border-on-dark/50">
              <Check size={12} />
            </span>{" "}
            ECUADOR Y COLOMBIA, MÁS CERCA DE TI
          </div>
          <h1>
            Viaja con TRANSPENINSULA.
            <br />
            <span>El destino lo eliges tú.</span>
          </h1>
          <p>Nuevas historias, nuevos lugares. La misma confianza de siempre.</p>
          <div className="hero-benefits mt-6 flex items-center gap-6 text-xs text-on-dark-muted">
            <span className="flex items-center gap-2">
              <BusFront size={15} />
              Confort en cada kilómetro
            </span>
            <span className="flex items-center gap-2">
              <Globe2 size={15} />
              Rutas nacionales e internacionales
            </span>
          </div>
        </div>
      </section>
      <div className="container-page search-wrap">
        <TravelSearch />
      </div>
      <div className="container-page">
        <div className="trust-strip">
          <span>
            <ShieldCheck />
            Viaja seguro y tranquilo
          </span>
          <span>
            <Ticket />
            Tu boleto, siempre contigo
          </span>
          <span>
            <BadgePercent />
            Mejores precios con anticipación
          </span>
          <span>
            <Headphones />
            Te acompañamos en el camino
          </span>
        </div>
        <section className="section">
          <div className="section-heading">
            <div>
              <h2>¿A dónde te llevamos?</h2>
              <p>Descubre nuestros destinos más elegidos y empieza tu próxima aventura.</p>
            </div>
            <Button variant="link" asChild>
              <Link to="/destinos">
                Ver todos los destinos <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="destinations">
            {[
              {
                city: "Guayaquil",
                tag: "LA PERLA DEL PACÍFICO",
                sub: "Desde Quito · Ecuador",
                price: "18",
                image: coast.url,
              },
              {
                city: "Cuenca",
                tag: "CULTURA Y TRADICIÓN",
                sub: "Desde Quito · Ecuador",
                price: "22",
                image: quito.url,
              },
              {
                city: "Bogotá",
                tag: "TU PRÓXIMA AVENTURA",
                sub: "Desde Quito · Colombia",
                price: "95",
                image: colombia.url,
              },
            ].map((d) => (
              <article className="destination" key={d.city}>
                <div className="destination-photo">
                  <img src={d.image} alt={`Vista de ${d.city}`} />
                  <span className="destination-tag">
                    <MapPin className="mr-1 inline size-3 text-primary" />
                    {d.tag}
                  </span>
                </div>
                <div className="destination-body">
                  <h3>{d.city}</h3>
                  <p>{d.sub}</p>
                  <div className="destination-bottom">
                    <div>
                      <p>Desde</p>
                      <span className="destination-price">
                        ${d.price}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          / persona
                        </span>
                      </span>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/destinos" search={{ destination: d.city }}>
                        Explorar ruta <ArrowRight />
                      </Link>
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="promo-band">
          <div className="flex items-center gap-5">
            <div className="promo-icon">
              <BadgePercent size={27} />
            </div>
            <div>
              <span className="text-[10px] font-semibold text-primary">
                PLANEA HOY, DISFRUTA MÁS
              </span>
              <h2 className="mt-1 text-xl font-bold">Tu próxima escapada, hasta un 20% menos.</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Reserva con anticipación y aprovecha nuestras tarifas especiales.
              </p>
            </div>
          </div>
          <Button asChild>
            <Link to="/ofertas">
              Descubrir ofertas <ArrowRight />
            </Link>
          </Button>
        </section>
      </div>
    </SiteShell>
  );
}
