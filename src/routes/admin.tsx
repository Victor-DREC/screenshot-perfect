import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Award,
  BadgePercent,
  BusFront,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  LayoutDashboard,
  Map,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Ticket,
  Trash2,
  Users,
  UserRound,
  X,
} from "lucide-react";
import { z } from "zod";
import { SiteShell } from "@/components/site-shell";
import { usePrototype } from "@/components/prototype-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { money, type DataStore, type Row, type TripRoute } from "@/lib/mock-data";
import logo from "@/assets/header-logo.asset.json";
export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Panel administrativo | TRANSPENINSULA" },
      {
        name: "description",
        content: "Panel de simulación para administrar rutas, unidades, pasajeros y promociones.",
      },
      { property: "og:title", content: "Administración TRANSPENINSULA" },
      {
        property: "og:description",
        content: "Control operativo de transporte terrestre en modo prototipo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});
type ModuleKey = Exclude<keyof DataStore, "tickets">;
type Field = {
  key: string;
  label: string;
  type?: "number" | "time" | "select";
  options?: string[];
};
const modules: { key: ModuleKey; label: string; icon: typeof Map; fields: Field[] }[] = [
  {
    key: "routes",
    label: "Rutas",
    icon: Map,
    fields: [
      { key: "origin", label: "Origen" },
      { key: "destination", label: "Destino" },
      { key: "price", label: "Precio ($)", type: "number" },
      { key: "departure", label: "Hora de salida", type: "time" },
      { key: "arrival", label: "Hora de llegada", type: "time" },
      { key: "duration", label: "Duración" },
      { key: "bus", label: "Número de bus" },
      { key: "driver", label: "Chofer" },
      { key: "capacity", label: "Capacidad", type: "number" },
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
      {
        key: "status",
        label: "Estado",
        type: "select",
        options: ["Disponible", "En servicio", "Mantenimiento"],
      },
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
    key: "offers",
    label: "Ofertas",
    icon: BadgePercent,
    fields: [
      { key: "name", label: "Nombre de la oferta" },
      { key: "discount", label: "Descuento (%)", type: "number" },
      { key: "days", label: "Días de anticipación", type: "number" },
      { key: "description", label: "Descripción" },
    ],
  },
  {
    key: "tours",
    label: "Turismo",
    icon: Map,
    fields: [
      { key: "name", label: "Nombre de la ruta (Origen ⇄ Destino)" },
      { key: "price", label: "Precio ($)", type: "number" },
      { key: "departure", label: "Hora de salida", type: "time" },
      { key: "arrival", label: "Hora de regreso", type: "time" },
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
      { key: "description", label: "Mensaje para pasajeros" },
    ],
  },
];
function Admin() {
  const { data, user, update } = usePrototype();
  const [active, setActive] = useState<ModuleKey | "dashboard">("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const module = modules.find((m) => m.key === active);
  const rows =
    active === "dashboard"
      ? []
      : data[active].filter((r) =>
          Object.values(r).join(" ").toLowerCase().includes(filter.toLowerCase()),
        );
  const begin = (row?: Row) => {
    setError("");
    const blank: Row = { id: crypto.randomUUID(), name: "", active: true };
    module?.fields.forEach((f) => {
      blank[f.key] =
        f.type === "number" ? 0 : (f.options?.[0] ?? (f.type === "time" ? "08:00" : ""));
    });
    if (active === "incidents") blank["routeId"] = data.routes[0]?.id ?? "";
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
    if (
      active === "routes" &&
      (editing["origin"] === editing["destination"] ||
        Number(editing["capacity"]) < 4 ||
        Number(editing["capacity"]) % 4 !== 0)
    ) {
      setError("Usa ciudades diferentes y una capacidad múltiplo de 4.");
      return;
    }
    const row = { ...editing };
    module.fields.forEach((f) => {
      if (f.type === "number") row[f.key] = Number(row[f.key]);
    });
    if (active === "routes") {
      row.name = `${row["origin"]} → ${row["destination"]}`;
      row["available"] = Number(row["capacity"]);
    }
    const existing = data[active].some((r) => r.id === row.id);
    const collection = existing
      ? data[active].map((r) => (r.id === row.id ? row : r))
      : [row, ...data[active]];
    const next = { ...data, [active]: collection } as DataStore;
    update(
      next,
      active === "incidents"
        ? "Nueva novedad operativa para los pasajeros"
        : `${module.label}: información actualizada`,
    );
    setEditing(null);
  };
  const toggle = (row: Row) => {
    if (active === "dashboard") return;
    update(
      {
        ...data,
        [active]: data[active].map((r) => (r.id === row.id ? { ...r, active: !r.active } : r)),
      } as DataStore,
      `${row.name}: ${row.active ? "desactivado" : "activado"}`,
    );
  };
  const total = data.tickets.reduce((s, t) => s + t.total, 0);
  if (!user || user.role !== "admin")
    return (
      <SiteShell>
        <div className="container-page py-24 text-center">
          <ShieldCheck className="mx-auto mb-5 text-primary" size={45} />
          <h1 className="text-3xl font-bold">Acceso administrativo</h1>
          <p className="mt-3 mb-7 text-muted-foreground">
            Ingresa con la cuenta de administrador de prueba.
          </p>
          <Button asChild>
            <Link to="/login">
              Ingresar <ArrowRight />
            </Link>
          </Button>
          <p className="mt-5 text-xs text-muted-foreground">
            Esta restricción es una simulación, no un sistema de seguridad real.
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
            onClick={() => setActive("dashboard")}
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
              }}
            >
              <m.icon />
              <span>{m.label}</span>
            </Button>
          ))}
          <div className="mt-12 border-t pt-5">
            <img src={logo.url} alt="TRANSPENINSULA" className="w-full object-contain" />
            <span className="mt-3 block text-[10px] text-muted-foreground">
              Entorno de prueba · Datos simulados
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
                  : `${rows.length} registros · Cambios sincronizados entre pestañas`}
              </p>
            </div>
            {module && (
              <Button onClick={() => begin()}>
                <Plus />
                Agregar{" "}
                {active === "routes"
                  ? "ruta"
                  : active === "offers"
                    ? "oferta"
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
                icon: Ticket,
              },
              { label: "Ingresos simulados", value: money(total), icon: CircleDollarSign },
              {
                label: "Rutas activas",
                value: data.routes.filter((r) => r.active).length,
                icon: Map,
              },
              { label: "Pasajeros registrados", value: data.passengers.length, icon: Users },
            ].map((m) => (
              <div className="metric" key={m.label}>
                <div className="metric-top">
                  {m.label}
                  <m.icon size={18} />
                </div>
                <strong>{m.value}</strong>
                <small>Información del prototipo</small>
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
                      const count = data.tickets.filter((t) => t.destination === city).length;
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
                  {["Propio", "Rentado", "Contratado"].map((type) => (
                    <div
                      key={type}
                      className="mb-4 flex items-center justify-between border-b pb-4"
                    >
                      <span className="flex items-center gap-3 text-sm">
                        <BusFront size={19} className="text-primary" />
                        Buses {type.toLowerCase()}s
                      </span>
                      <span className="status">
                        {data.buses.filter((b) => b["type"] === type).length} unidades
                      </span>
                    </div>
                  ))}
                </section>
              </div>
              <section className="mt-7">
                <h2 className="mb-4 text-lg font-semibold">Últimos boletos emitidos</h2>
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
                      {data.tickets.slice(0, 8).map((t) => (
                        <tr key={t.id}>
                          <td>{t.id}</td>
                          <td>{t.name}</td>
                          <td>
                            {t.origin} → {t.destination}
                          </td>
                          <td>{t.date}</td>
                          <td>{t.seats.join(", ")}</td>
                          <td>{money(t.total)}</td>
                          <td>
                            <span className="status">{t.status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : (
            <>
              <div className="relative mb-5 max-w-sm">
                <Search className="absolute left-3 top-3 text-muted-foreground" size={17} />
                <input
                  className="form-input pl-10"
                  aria-label="Filtrar registros"
                  placeholder={`Buscar en ${module?.label.toLowerCase()}…`}
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {active === "routes" ? (
                        <>
                          <th>Ruta</th>
                          <th>Precio</th>
                          <th>Salida / Llegada</th>
                          <th>Duración</th>
                          <th>Unidad / Chofer</th>
                          <th>Capacidad</th>
                          <th>Vendidos</th>
                          <th>Reservados</th>
                          <th>Disponibles</th>
                        </>
                      ) : (
                        module?.fields.map((f) => <th key={f.key}>{f.label}</th>)
                      )}
                      {active === "passengers" && (
                        <>
                          <th>Boletos</th>
                          <th>Ruta / Fecha / Asiento</th>
                        </>
                      )}
                      <th>Activo</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        {active === "routes"
                          ? (() => {
                              const r = row as TripRoute;
                              const sold = data.tickets
                                .filter(
                                  (t) =>
                                    t.routeId === r.id &&
                                    t.date === "2026-12-20" &&
                                    t.status === "Confirmado",
                                )
                                .reduce((s, t) => s + t.seats.length, 0);
                              return (
                                <>
                                  <td className="font-medium">
                                    {r.name}
                                    <small className="block text-[10px] text-muted-foreground">
                                      Ocupación: 20 dic 2026
                                    </small>
                                  </td>
                                  <td className="font-semibold text-primary">{money(r.price)}</td>
                                  <td>
                                    {r.departure} / {r.arrival}
                                  </td>
                                  <td>{r.duration}</td>
                                  <td>
                                    {r.bus}
                                    <small className="block text-muted-foreground">
                                      {r.driver}
                                    </small>
                                  </td>
                                  <td>{r.capacity}</td>
                                  <td>{sold}</td>
                                  <td>0</td>
                                  <td>{Math.max(0, r.capacity - sold)}</td>
                                </>
                              );
                            })()
                          : module?.fields.map((f) => (
                              <td key={f.key}>
                                {f.key === "routeId"
                                  ? (data.routes.find((r) => r.id === row[f.key])?.name ??
                                    row[f.key])
                                  : f.key === "price" || f.key === "spent"
                                    ? money(Number(row[f.key]))
                                    : row[f.key]}
                              </td>
                            ))}
                        {active === "passengers" && (
                          <>
                            <td>{data.tickets.filter((t) => t.name === row.name).length}</td>
                            <td>
                              {data.tickets
                                .filter((t) => t.name === row.name)
                                .slice(0, 1)
                                .map((t) => (
                                  <span key={t.id}>
                                    {t.origin} → {t.destination}
                                    <small className="block text-muted-foreground">
                                      {t.date} · Asiento {t.seats.join(", ")}
                                    </small>
                                  </span>
                                ))}
                            </td>
                          </>
                        )}
                        <td>
                          <Button
                            variant={row.active ? "secondary" : "outline"}
                            size="sm"
                            onClick={() => toggle(row)}
                          >
                            {row.active ? "Activo" : "Inactivo"}
                          </Button>
                        </td>
                        <td>
                          <div className="flex gap-1">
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
                    ))}
                  </tbody>
                </table>
                {rows.length === 0 && (
                  <p className="p-10 text-center text-sm text-muted-foreground">
                    No se encontraron registros.
                  </p>
                )}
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
                {data[module.key].some((r) => r.id === editing.id) ? "Editar" : "Agregar"} ·{" "}
                {module.label}
              </DialogTitle>
              <DialogDescription>
                Los cambios se compartirán con las pestañas conectadas.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <div className="form-grid">
                {module.fields.map((f) => (
                  <div key={f.key}>
                    <label className="form-label" htmlFor={`edit-${f.key}`}>
                      {f.label}
                    </label>
                    {f.type === "select" ? (
                      <select
                        id={`edit-${f.key}`}
                        className="form-input"
                        value={String(editing[f.key] ?? "")}
                        onChange={(e) => setEditing({ ...editing, [f.key]: e.target.value })}
                      >
                        {f.key === "routeId"
                          ? data.routes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} · {r.departure}
                              </option>
                            ))
                          : f.options?.map((o) => <option key={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input
                        id={`edit-${f.key}`}
                        className="form-input"
                        type={f.type ?? "text"}
                        required
                        min={0}
                        maxLength={500}
                        value={String(editing[f.key] ?? "")}
                        onChange={(e) => setEditing({ ...editing, [f.key]: e.target.value })}
                      />
                    )}
                  </div>
                ))}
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
                {deleting.name}. Esta acción lo quitará de la simulación.
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleting(null)}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (active !== "dashboard")
                    update(
                      {
                        ...data,
                        [active]: data[active].filter((r) => r.id !== deleting.id),
                      } as DataStore,
                      "Registro eliminado",
                    );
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
