import { Link } from "@tanstack/react-router";
import { Bell, ChevronDown, Menu, UserRound, LogOut } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { usePrototype } from "./prototype-provider";
import logo from "@/assets/header-logo.asset.json";
const links = [
  { to: "/" as const, label: "Inicio" },
  { to: "/viajes" as const, label: "Mis viajes" },
  { to: "/ofertas" as const, label: "Ofertas" },
  { to: "/turismo" as const, label: "Turismo" },
];
export function SiteShell({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, logout, data } = usePrototype();
  const [menu, setMenu] = useState(false);
  const [alerts, setAlerts] = useState(false);
  return (
    <>
      <header className="site-header">
        <div className="container-page header-inner">
          <Link to="/" aria-label="TRANSPENINSULA inicio">
            <img className="logo-image" src={logo.url} alt="TRANSPENINSULA S.A." />
          </Link>
          <nav className="site-nav">
            {links.map((l) => (
              <Link key={l.to} to={l.to} activeOptions={{ exact: true }} className="nav-link">
                {l.label}
                {l.to === "/ofertas" && <span className="prototype-label">NUEVO</span>}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <span className="prototype-label">PLATAFORMA</span>
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Notificaciones"
                onClick={() => setAlerts(!alerts)}
              >
                <Bell size={19} />
              </Button>
              {alerts && (
                <div className="absolute right-0 top-12 z-20 w-72 rounded-md border bg-card p-4 shadow-lg">
                  <h3 className="mb-3 font-semibold">Novedades operativas</h3>
                  {data.incidents
                    .filter((i) => i.active)
                    .map((i) => (
                      <p key={i.id} className="mb-3 text-xs text-muted-foreground">
                        <strong className="block text-foreground">{i.name}</strong>
                        {i["description"]}
                      </p>
                    ))}
                </div>
              )}
            </div>
            {user ? (
              <>
                <Link
                  to={user.role === "admin" ? "/admin" : "/viajes"}
                  className="flex items-center gap-2 text-sm"
                >
                  <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-primary">
                    <UserRound size={16} />
                  </span>
                  <span className="account-name">{user.name.split(" ")[0]}</span>
                  <ChevronDown size={13} />
                </Link>
                <Button variant="ghost" size="icon" title="Cerrar sesión" onClick={logout}>
                  <LogOut />
                </Button>
              </>
            ) : (
              <Button variant="outline" asChild>
                <Link to="/login">
                  <UserRound />
                  Ingresar
                </Link>
              </Button>
            )}
            <Button
              className="mobile-menu"
              variant="ghost"
              size="icon"
              aria-label="Abrir menú"
              onClick={() => setMenu(!menu)}
            >
              <Menu />
            </Button>
          </div>
        </div>
      </header>
      {menu && (
        <nav className="mobile-nav">
          {links.map((l) => (
            <Link key={l.to} to={l.to} onClick={() => setMenu(false)}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}
      <main>{children}</main>
      {!admin && (
        <footer className="footer">
          <div className="container-page footer-inner">
            <img src={logo.url} className="logo-image" alt="TRANSPENINSULA S.A." />
            <span>Conectamos destinos. Acercamos personas.</span>
            <span>© 2026 TRANSPENINSULA S.A. · Todos los derechos reservados.</span>
            <span>Ecuador · Colombia</span>
          </div>
        </footer>
      )}
    </>
  );
}
