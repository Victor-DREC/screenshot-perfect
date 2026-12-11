import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  BusFront,
  CalendarDays,
  Eye,
  MapPin,
  Ticket as TicketIcon,
  Award,
} from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { usePrototype } from "@/components/prototype-provider";
import { TicketDetails } from "@/components/booking-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { money, type Ticket } from "@/lib/mock-data";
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
function Trips() {
  const { data, user } = usePrototype();
  const [tab, setTab] = useState("Próximos viajes");
  const [selected, setSelected] = useState<Ticket | null>(null);
  const tickets = data.tickets.filter((t) => t.userId === user?.id);
  const loyalty = data.loyalty.find((l) => l.id === user?.id);
  const shown = tickets.filter((t) =>
    tab === "Historial" ? t.status === "Completado" : t.status === "Confirmado",
  );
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
                  value: tickets.filter((t) => t.status === "Confirmado").length,
                  icon: CalendarDays,
                },
                {
                  label: "Viajes realizados",
                  value:
                    loyalty?.["trips"] ?? tickets.filter((t) => t.status === "Completado").length,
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
            <div className="mb-6 flex gap-3">
              {["Próximos viajes", "Historial", "Mi perfil"].map((t) => (
                <Button
                  key={t}
                  variant={tab === t ? "default" : "outline"}
                  onClick={() => setTab(t)}
                >
                  {t}
                </Button>
              ))}
            </div>
            {tab === "Mi perfil" ? (
              <div className="rounded-md border bg-card p-6">
                <h2 className="text-xl font-bold">{user.name}</h2>
                <p className="mt-3 text-sm">Correo: {user.email}</p>
                <p className="mt-3 text-sm">Cédula: {user.identification}</p>
                <p className="mt-3 text-sm">Categoría: {loyalty?.["category"] ?? "Bronce"}</p>
                <p className="mt-4 text-xs text-muted-foreground">
                  Perfil de prueba. Todos los datos son simulados.
                </p>
              </div>
            ) : shown.length === 0 ? (
              <div className="border-y py-14 text-center">
                <BusFront className="mx-auto mb-4 text-primary" size={35} />
                <h2 className="text-xl font-semibold">Tu próxima aventura te espera</h2>
                <Button asChild variant="link">
                  <Link to="/destinos">
                    Encuentra un viaje <ArrowRight />
                  </Link>
                </Button>
              </div>
            ) : (
              shown.map((t) => (
                <div className="ticket-row" key={t.id}>
                  <div>
                    <span className="status">{t.status}</span>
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
                      {t.date} · {t.time}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">{t.id}</p>
                  </div>
                  <Button variant="outline" onClick={() => setSelected(t)}>
                    <Eye />
                    Ver boleto
                  </Button>
                </div>
              ))
            )}
            <section className="mt-8 border-t pt-6">
              <h2 className="mb-4 text-xl font-bold">Novedades de tus viajes</h2>
              {data.incidents
                .filter(
                  (i) =>
                    i.active &&
                    tickets.some((t) => t.routeId === i["routeId"] && t.status === "Confirmado"),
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
