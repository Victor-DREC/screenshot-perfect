import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Check, CreditCard, Download, CircleGauge, UserRound } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { usePrototype } from "./prototype-provider";
import {
  formatShortDateEs,
  formatTimezoneInfo,
  hasDeparturePassedToday,
  isWithinBookingWindow,
} from "@/lib/date-schedule";
import {
  advanceDiscount,
  daysUntil,
  loyaltyDiscount,
  money,
  occupiedSeats,
  priceTotal,
  type Ticket,
  type TripRoute,
} from "@/lib/mock-data";
import { getStatusTone } from "@/lib/status-manager";
import logo from "@/assets/header-logo.asset.json";
export async function downloadInvoice(ticket: Ticket) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = logo.url;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = reject;
    });
    doc.addImage(image, "PNG", 18, 15, 95, 25);
  } catch {
    /* The invoice remains downloadable when the logo image cannot be loaded. */
  }
  doc.setFontSize(18);
  doc.text("FACTURA · TRANSPENINSULA S.A.", 18, 55);
  doc.setFontSize(11);
  const base = Math.round((ticket.total / 1.15) * 100) / 100;
  const lines = [
    `Factura: ${ticket.id}`,
    `Cliente: ${ticket.name}`,
    `Ruta: ${ticket.origin} - ${ticket.destination}`,
    `Fecha: ${ticket.date}    Hora: ${ticket.time}`,
    `Unidad: ${ticket.bus}    Asientos: ${ticket.seats.join(", ")}`,
    `Subtotal: USD ${base.toFixed(2)}`,
    `IVA (15%): USD ${(ticket.total - base).toFixed(2)}`,
    `Total: USD ${ticket.total.toFixed(2)}`,
    "Documento simulado. Sin validez tributaria.",
  ];
  lines.forEach((line, i) => doc.text(line, 18, 75 + i * 12));
  doc.save(`Factura-${ticket.id}.pdf`);
}
export function TicketDetails({ ticket }: { ticket: Ticket }) {
  return (
    <div>
      <img src={logo.url} alt="TRANSPENINSULA" className="mb-5 h-14 w-60 object-contain" />
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <span className="status" data-tone={getStatusTone(ticket.status)}>
            {ticket.status}
          </span>
          <h3 className="my-3 text-2xl font-bold">
            {ticket.origin} → {ticket.destination}
          </h3>
          <p className="text-sm">{ticket.name}</p>
          <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-4 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Fecha y hora</dt>
              <dd>
                {ticket.date} · {ticket.time}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Asiento</dt>
              <dd>{ticket.seats.join(", ")}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Unidad</dt>
              <dd>{ticket.bus}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Chofer</dt>
              <dd>{ticket.driver}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Parada intermedia</dt>
              <dd>
                {ticket.destination === "Bogotá"
                  ? "Tulcán · Ipiales"
                  : ticket.destination === "Guayaquil"
                    ? "Santo Domingo"
                    : "Terminal terrestre"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Total</dt>
              <dd>{money(ticket.total)}</dd>
            </div>
          </dl>
        </div>
        <div className="rounded-md border bg-card p-3">
          <QRCodeSVG
            size={128}
            value={JSON.stringify({
              id: ticket.id,
              passenger: ticket.name,
              route: `${ticket.origin} → ${ticket.destination}`,
              date: ticket.date,
              seats: ticket.seats,
            })}
          />
          <p className="mt-2 text-center text-[10px] text-muted-foreground">{ticket.id}</p>
        </div>
      </div>
      <Button className="mt-6" variant="outline" onClick={() => downloadInvoice(ticket)}>
        <Download />
        Descargar factura PDF
      </Button>
    </div>
  );
}
const paymentSchema = z.object({
  holder: z.string().trim().min(3, "Ingresa el nombre del titular").max(100),
  card: z.string().regex(/^\d{16}$/, "Ingresa los 16 dígitos de la tarjeta simulada"),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Usa el formato MM/AA"),
  cvv: z.string().regex(/^\d{3,4}$/, "Ingresa un código de 3 o 4 dígitos"),
});
export function BookingDialog({
  route,
  date,
  count,
  onClose,
}: {
  route: TripRoute;
  date: string;
  count: number;
  onClose: () => void;
}) {
  const { data, user, login, update } = usePrototype();
  const [step, setStep] = useState(1);
  const [seats, setSeats] = useState<number[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [method, setMethod] = useState("Visa");
  const [holder, setHolder] = useState("");
  const [card, setCard] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const occupied = occupiedSeats(data.tickets, route.id, date);
  const promo = data.offers
    .filter((o) => String(o["status"] ?? "") === "Activa" && Number(o["days"]) <= daysUntil(date))
    .reduce((best, o) => Math.max(best, Number(o["discount"])), 0);
  const category = String(
    data.loyalty.find((customer) => customer.id === user?.id)?.["category"] ?? "",
  );
  const discount = Math.max(
    Math.min(advanceDiscount(daysUntil(date)), promo),
    loyaltyDiscount(category),
  );
  const totals = priceTotal(route.price, count, discount);
  const pay = () => {
    const result = paymentSchema.safeParse({ holder, card: card.replace(/\s/g, ""), expiry, cvv });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Revisa los datos");
      return;
    }
    if (!user) {
      setError("Inicia sesión para continuar.");
      return;
    }
    if (
      !isWithinBookingWindow(date) ||
      hasDeparturePassedToday(date, route.departure, route.origin)
    ) {
      setError("Esta salida ya expiró o está fuera del período de reserva de 30 días.");
      return;
    }
    if (seats.length !== count || seats.some((s) => occupied.includes(s))) {
      setError("Un asiento ya no está disponible. Selecciona nuevamente.");
      setStep(1);
      return;
    }
    setError("");
    setProcessing(true);
    window.setTimeout(() => {
      const latestOccupied = occupiedSeats(data.tickets, route.id, date);
      if (seats.some((s) => latestOccupied.includes(s))) {
        setError("Uno de los asientos seleccionados acaba de reservarse. Elige otro asiento.");
        setStep(1);
        setProcessing(false);
        return;
      }
      const t: Ticket = {
        id: `TP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        userId: user.id,
        name: user.name,
        routeId: route.id,
        origin: route.origin,
        destination: route.destination,
        date,
        time: route.departure,
        seats,
        total: totals.total,
        status: "Confirmado",
        bus: route.bus,
        driver: route.driver,
      };
      update(
        {
          ...data,
          tickets: [t, ...data.tickets],
          loyalty: data.loyalty.map((customer) =>
            customer.id === user.id
              ? {
                  ...customer,
                  trips: Number(customer["trips"]) + 1,
                  spent: Math.round((Number(customer["spent"]) + t.total) * 100) / 100,
                }
              : customer,
          ),
        },
        "Pago simulado confirmado. Tu boleto está listo.",
      );
      setTicket(t);
      setStep(3);
      setProcessing(false);
      toast.success("Factura enviada correctamente al correo registrado.", {
        description: "Envío simulado: no se ha enviado ningún correo real.",
      });
    }, 900);
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !processing) onClose();
      }}
    >
      <DialogContent className="booking-dialog dialog-content">
        <DialogHeader>
          <DialogTitle>
            {step === 3 ? "¡Tu viaje está confirmado!" : "Reserva tu viaje"}
          </DialogTitle>
          <DialogDescription>
            {step === 3
              ? "Pago y envío de correo simulados."
              : `${route.origin} → ${route.destination} · ${formatShortDateEs(date)} · ${route.departure}`}
          </DialogDescription>
        </DialogHeader>
        {ticket ? (
          <TicketDetails ticket={ticket} />
        ) : (
          <>
            <div className="mb-4 flex gap-6 border-b pb-4 text-xs">
              <span className={step === 1 ? "text-primary font-semibold" : "text-muted-foreground"}>
                1. Asientos
              </span>
              <span className={step === 2 ? "text-primary font-semibold" : "text-muted-foreground"}>
                2. Pago
              </span>
              <span className="text-muted-foreground">3. Confirmación</span>
            </div>
            <div className="booking-grid">
              <div>
                {step === 1 ? (
                  <>
                    <h3 className="font-semibold">
                      Elige {count === 1 ? "tu asiento" : `tus ${count} asientos`}
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-4 text-[11px]">
                      <span className="text-success">● Disponible</span>
                      <span className="text-occupied">● Ocupado</span>
                      <span className="text-foreground">● Seleccionado</span>
                    </div>
                    <div className="bus-plan">
                      <div className="mb-5 flex justify-between border-b pb-4 text-muted-foreground">
                        <span className="text-xs">Frente del bus</span>
                        <CircleGauge size={22} />
                      </div>
                      <div className="bus-seats">
                        {Array.from({ length: route.capacity / 4 }, (_, row) => (
                          <div className="contents" key={row}>
                            {Array.from({ length: 5 }, (_, column) => {
                              if (column === 2) return <span key={column} />;
                              const seat = row * 4 + column - (column > 2 ? 1 : 0) + 1;
                              return (
                                <Button
                                  key={column}
                                  className="seat"
                                  data-occupied={occupied.includes(seat)}
                                  data-selected={seats.includes(seat)}
                                  disabled={occupied.includes(seat)}
                                  aria-label={`Asiento ${seat}`}
                                  onClick={() => {
                                    if (seats.includes(seat))
                                      setSeats(seats.filter((s) => s !== seat));
                                    else if (seats.length < count) setSeats([...seats, seat]);
                                    else toast.info(`Selecciona un máximo de ${count} asientos`);
                                  }}
                                >
                                  {seat}
                                </Button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                    <Button
                      className="w-full"
                      disabled={seats.length !== count}
                      onClick={() => setStep(2)}
                    >
                      Continuar al pago <ArrowRight />
                    </Button>
                  </>
                ) : (
                  <>
                    {!user ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (login(email, password)) {
                            setError("");
                          } else setError("Correo o contraseña incorrectos.");
                        }}
                      >
                        <h3 className="mb-3 font-semibold">Ingresa para completar tu compra</h3>
                        <label className="form-label">Correo electrónico</label>
                        <input
                          className="form-input mb-3"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          maxLength={255}
                        />
                        <label className="form-label">Contraseña</label>
                        <input
                          className="form-input mb-3"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          maxLength={100}
                        />
                        <p className="mb-4 text-xs text-muted-foreground">
                          Acceso usuario: usuario1@gmail.com · contraseña: usuario
                        </p>
                        <Button type="submit">
                          <UserRound />
                          Ingresar
                        </Button>
                      </form>
                    ) : (
                      <>
                        <h3 className="mb-3 font-semibold">Pago simulado</h3>
                        <p className="mb-4 text-xs text-muted-foreground">
                          No ingreses datos bancarios reales. Usa una tarjeta simulada de 16
                          dígitos.
                        </p>
                        <div className="mb-5 flex gap-2">
                          {["Visa", "Mastercard", "Débito"].map((m) => (
                            <Button
                              key={m}
                              variant={m === method ? "default" : "outline"}
                              onClick={() => setMethod(m)}
                            >
                              <CreditCard />
                              {m}
                            </Button>
                          ))}
                        </div>
                        <label className="form-label">Nombre del titular</label>
                        <input
                          className="form-input mb-4"
                          value={holder}
                          maxLength={100}
                          placeholder="Carlos Mendoza"
                          onChange={(e) => setHolder(e.target.value)}
                        />
                        <label className="form-label">Número de tarjeta simulada</label>
                        <input
                          className="form-input mb-4"
                          inputMode="numeric"
                          value={card}
                          maxLength={19}
                          placeholder="4111 1111 1111 1111"
                          onChange={(e) => setCard(e.target.value)}
                        />
                        <div className="form-grid">
                          <div>
                            <label className="form-label">Vencimiento</label>
                            <input
                              className="form-input"
                              maxLength={5}
                              placeholder="12/29"
                              value={expiry}
                              onChange={(e) => setExpiry(e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="form-label">Código de seguridad</label>
                            <input
                              className="form-input"
                              type="password"
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="123"
                              value={cvv}
                              onChange={(e) => setCvv(e.target.value)}
                            />
                          </div>
                        </div>
                        <Button className="mt-6 w-full" disabled={processing} onClick={pay}>
                          {processing
                            ? "Procesando pago simulado…"
                            : `Confirmar y pagar ${money(totals.total)}`}
                          <Check />
                        </Button>
                      </>
                    )}
                  </>
                )}
                {error && (
                  <p role="alert" className="mt-3 text-sm text-destructive">
                    {error}
                  </p>
                )}
              </div>
              <aside className="summary">
                <h3 className="mb-4 font-semibold">Resumen de tu viaje</h3>
                <p className="text-sm font-medium">
                  {route.origin} → {route.destination}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {formatShortDateEs(date)} · {route.departure}
                  <br />
                  {route.bus} · {route.duration}
                  <br />
                  {formatTimezoneInfo(route.origin, route.destination)}
                </p>
                <div className="summary-line">
                  <span>Pasajeros</span>
                  <span>{count}</span>
                </div>
                <div className="summary-line">
                  <span>Asientos</span>
                  <span>{seats.join(", ") || "Por seleccionar"}</span>
                </div>
                <div className="my-4 border-t" />
                <div className="summary-line">
                  <span>Tarifa base</span>
                  <span>{money(route.price * count)}</span>
                </div>
                {discount > 0 && (
                  <div className="summary-line text-primary">
                    <span>Descuento anticipado</span>
                    <span>−{discount}%</span>
                  </div>
                )}
                <div className="summary-line">
                  <span>Subtotal</span>
                  <span>{money(totals.subtotal)}</span>
                </div>
                <div className="summary-line">
                  <span>IVA 15%</span>
                  <span>{money(totals.tax)}</span>
                </div>
                <div className="summary-line border-t pt-4 font-bold">
                  <span>Total</span>
                  <span>{money(totals.total)}</span>
                </div>
              </aside>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
