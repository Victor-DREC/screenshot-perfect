import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { usePrototype } from "@/components/prototype-provider";
import { Button } from "@/components/ui/button";
import logo from "@/assets/header-logo.asset.json";
import photo from "@/assets/cotopaxi.asset.json";
export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Ingresa a tu cuenta | TRANSPENINSULA" },
      {
        name: "description",
        content: "Accede a la Plataforma de Reservas y Portal de Pasajeros de TRANSPENINSULA S.A.",
      },
      { property: "og:title", content: "Tu cuenta TRANSPENINSULA" },
      { property: "og:description", content: "Gestiona tus viajes y disfruta de beneficios." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});
function Login() {
  const { login, user } = usePrototype();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  return (
    <SiteShell>
      <div className="login-layout">
        <div className="login-photo">
          <img src={photo.url} alt="Naturaleza y montañas" />
          <div className="hero-overlay" />
          <div className="login-copy">
            El próximo capítulo
            <br />
            empieza con un viaje.
          </div>
        </div>
        <div className="login-form">
          <img src={logo.url} className="mb-8 h-16 w-72 object-contain" alt="TRANSPENINSULA S.A." />
          {user ? (
            <>
              <h1 className="text-3xl font-bold">Bienvenido, {user.name.split(" ")[0]}</h1>
              <Button className="mt-6" asChild>
                <Link to={user.role === "admin" ? "/admin" : "/viajes"}>
                  Ir a mi panel <ArrowRight />
                </Link>
              </Button>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-bold">Qué bueno verte de nuevo</h1>
              <p className="mt-3 mb-7 text-sm text-muted-foreground">
                Ingresa y lleva tus próximos viajes contigo.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (login(email, password)) {
                    navigate({
                      to: email === "admin" || email === "admin@gmail.com" ? "/admin" : "/viajes",
                    });
                  } else
                    setError(
                      "Correo o contraseña incorrectos. Verifica tus credenciales de acceso.",
                    );
                }}
              >
                <label className="form-label" htmlFor="email">
                  Correo electrónico
                </label>
                <input
                  id="email"
                  className="form-input mb-5"
                  placeholder="tu@correo.com"
                  required
                  maxLength={255}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <label className="form-label" htmlFor="password">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    id="password"
                    className="form-input pr-12"
                    type={visible ? "text" : "password"}
                    required
                    maxLength={100}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1"
                    aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
                {error && (
                  <p className="mt-3 text-sm text-destructive" role="alert">
                    {error}
                  </p>
                )}
                <Button type="submit" className="mt-6 h-11 w-full">
                  Ingresar <ArrowRight />
                </Button>
              </form>
              <div className="mt-7 rounded-md border bg-muted p-4 text-xs">
                <p className="mb-2 flex items-center gap-2 font-semibold">
                  <ShieldCheck size={14} />
                  Credenciales de acceso · Entorno simulado
                </p>
                <p>Usuario: usuario1@gmail.com · contraseña: usuario</p>
                <p className="mt-2">Administrador: admin@gmail.com · contraseña: admin</p>
              </div>
            </>
          )}
        </div>
      </div>
    </SiteShell>
  );
}
