# TRANSPENINSULA S.A. — Prototipo funcional

Plataforma de reservas de transporte terrestre por Ecuador y Colombia. Todos los datos, accesos, cobros y correos son simulados. No requiere claves, bases de datos ni servicios externos.

## Ejecutar localmente

```sh
npm install
npm run dev
```

## Accesos de prueba

- Administrador: `admin@gmail.com` / `admin` (también acepta `admin` como usuario).
- Usuarios: `usuario1@gmail.com` a `usuario5@gmail.com` / `usuario`.

## Arquitectura

React 19, TypeScript, Tailwind CSS 4 y TanStack Start. Se conserva TanStack Router, el enrutador integrado de la plataforma, en lugar de añadir React Router. Context API administra el estado compartido; no existe autenticación real ni autorización de producción.

```text
src/
  assets/                     Referencias de fotografías y logotipo
  components/
    ui/                       Controles reutilizables
    prototype-provider.tsx    Estado, sesión mock y BroadcastChannel
    site-shell.tsx            Navegación y pie de página
    travel-search.tsx         Búsqueda y resultados de horarios
    booking-dialog.tsx        Asientos, pago, QR y PDF
  lib/
    mock-data.ts              Datos iniciales y reglas de reserva
    mock-data.test.ts          Pruebas de cantidades, descuentos y acceso
  routes/
    index.tsx                 Portal y búsqueda
    destinos.tsx              Rutas y destinos
    ofertas.tsx               Descuentos anticipados
    turismo.tsx               Paquetes de ida y vuelta
    login.tsx                 Acceso de prueba
    viajes.tsx                Perfil, historial, novedades y boletos
    admin.tsx                 Gestión administrativa
    __root.tsx                Estado compartido y notificaciones
  styles.css                  Identidad visual y adaptación de pantallas
```

## Datos y comunicación

Incluye 50 pasajeros, 15 buses, 20 choferes, 25 rutas, 10 promociones, 5 tours y 100 boletos iniciales. Los cambios se conservan en `localStorage` bajo `tp-prototype-data`; cada pestaña conserva su sesión en `sessionStorage`. El canal `transpeninsula-prototype` transmite cambios de datos y novedades entre pestañas del mismo origen. Borrar esos valores restaura el estado inicial. No se sincronizan dispositivos diferentes.

La compra asigna asientos por ruta y fecha, aplica descuentos anticipados, simula el pago y emite QR con identificador, pasajero, ruta, fecha y asientos. `qrcode.react` genera el QR y `jspdf` descarga la factura local con logotipo e impuestos. El IVA del 15% es una suposición del prototipo, no asesoría tributaria. Los viajes de ida y regreso se reservan como boletos independientes. Los beneficios de fidelización usan valores de ejemplo: Bronce 2%, Plata 3%, Oro 5% y Platino 8%; se aplica el mejor descuento no acumulable. El gasto y el contador de viajes del cliente se actualizan al confirmar la reserva.

La administración permite crear, editar, eliminar y activar registros; los pasajeros y clientes frecuentes usan información simulada. La tabla de rutas muestra ocupación para el 20 de diciembre de 2026. No hay reservas temporales: los asientos se asignan cuando se confirma el pago simulado.

## Pruebas

```sh
npm test
```

Se verificaron en navegador el acceso, selección de asiento, pago simulado, descarga de PDF, consulta del boleto emitido y actualización de ofertas entre pestañas. El prototipo no debe utilizarse para operaciones reales.

## Fotografías

Fotografías de destinos obtenidas de Pexels: Cotopaxi (18450772), Guayaquil (18276589), Cuenca (31469228), Bogotá (19676239). El logotipo fue proporcionado por el usuario.
