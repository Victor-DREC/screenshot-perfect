export const ECUADOR_TIMEZONE = "America/Guayaquil";
export const COLOMBIA_TIMEZONE = "America/Bogota";
export const BOOKING_ADVANCE_DAYS = 30;

const COLOMBIA_CITIES = new Set(["Ipiales", "Cali", "Bogotá"]);

export function getTimeZoneForCity(city: string): string {
  return COLOMBIA_CITIES.has(city) ? COLOMBIA_TIMEZONE : ECUADOR_TIMEZONE;
}

export function isInternationalRoute(origin: string, destination: string): boolean {
  return COLOMBIA_CITIES.has(origin) !== COLOMBIA_CITIES.has(destination);
}

export function formatTimezoneInfo(origin: string, destination: string): string {
  if (isInternationalRoute(origin, destination)) {
    const originZone = COLOMBIA_CITIES.has(origin)
      ? "Colombia (America/Bogota)"
      : "Ecuador (America/Guayaquil)";
    const destZone = COLOMBIA_CITIES.has(destination)
      ? "Colombia (America/Bogota)"
      : "Ecuador (America/Guayaquil)";
    return `Zona horaria: ${originZone} → ${destZone}`;
  }
  return COLOMBIA_CITIES.has(origin)
    ? "Horario Colombia (America/Bogota)"
    : "Horario Ecuador (America/Guayaquil)";
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

export function getZonedNowParts(
  timeZone: string = ECUADOR_TIMEZONE,
  now: Date = new Date(),
): { date: string; time: string; minutesOfDay: number } {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    const year = get("year");
    const month = get("month");
    const day = get("day");
    const hourRaw = get("hour");
    const hour = hourRaw === "24" ? "00" : hourRaw;
    const minute = get("minute");
    if (year && month && day && hour && minute) {
      return {
        date: `${year}-${month}-${day}`,
        time: `${hour}:${minute}`,
        minutesOfDay: Number(hour) * 60 + Number(minute),
      };
    }
  } catch {
    /* Fallback to UTC-5 below if ICU timezone data is unavailable. */
  }
  const utc5 = new Date(now.getTime() - 5 * 3600000);
  const date = utc5.toISOString().slice(0, 10);
  const hour = String(utc5.getUTCHours()).padStart(2, "0");
  const minute = String(utc5.getUTCMinutes()).padStart(2, "0");
  return {
    date,
    time: `${hour}:${minute}`,
    minutesOfDay: Number(hour) * 60 + Number(minute),
  };
}

export function getTodayEcuadorIso(now: Date = new Date()): string {
  return getZonedNowParts(ECUADOR_TIMEZONE, now).date;
}

export function addDaysIso(baseIso: string, deltaDays: number): string {
  const safeBase = isValidIsoDate(baseIso) ? baseIso : getTodayEcuadorIso();
  const [y, m, d] = safeBase.split("-").map(Number);
  const next = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  const year = next.getUTCFullYear();
  const month = String(next.getUTCMonth() + 1).padStart(2, "0");
  const day = String(next.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function diffDaysIso(targetIso: string, baseIso: string = getTodayEcuadorIso()): number {
  if (!isValidIsoDate(targetIso) || !isValidIsoDate(baseIso)) return 0;
  const [ty, tm, td] = targetIso.split("-").map(Number);
  const [by, bm, bd] = baseIso.split("-").map(Number);
  const tUtc = Date.UTC(ty!, tm! - 1, td!);
  const bUtc = Date.UTC(by!, bm! - 1, bd!);
  return Math.round((tUtc - bUtc) / 86400000);
}

export function parseIsoToLocalDate(iso: string): Date | undefined {
  if (!isValidIsoDate(iso)) return undefined;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

export function formatDateToIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const SHORT_MONTHS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

export function formatShortDateEs(iso: string): string {
  if (!isValidIsoDate(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${SHORT_MONTHS_ES[(m ?? 1) - 1] ?? ""} ${y}`;
}

export function getBookingWindow(now: Date = new Date()): { minDate: string; maxDate: string } {
  const minDate = getTodayEcuadorIso(now);
  const maxDate = addDaysIso(minDate, BOOKING_ADVANCE_DAYS);
  return { minDate, maxDate };
}

export function isWithinBookingWindow(dateIso: string, now: Date = new Date()): boolean {
  if (!isValidIsoDate(dateIso)) return false;
  const { minDate, maxDate } = getBookingWindow(now);
  return dateIso >= minDate && dateIso <= maxDate;
}

export function parseTimeMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return 0;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return h * 60 + m;
}

export function parseDurationMinutes(duration: string): number {
  const hMatch = /(\d+)\s*h/i.exec(duration);
  const mMatch = /(\d+)\s*min/i.exec(duration);
  const hours = hMatch ? Number(hMatch[1]) : 0;
  const mins = mMatch ? Number(mMatch[1]) : 0;
  const total = hours * 60 + mins;
  return total > 0 ? total : 480;
}

export function formatArrivalTime(departure: string, duration: string): string {
  const start = parseTimeMinutes(departure);
  const dur = parseDurationMinutes(duration);
  const end = (start + dur) % 1440;
  const h = String(Math.floor(end / 60)).padStart(2, "0");
  const m = String(end % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export function hasDeparturePassedToday(
  dateIso: string,
  departureTime: string,
  origin: string = "Quito",
  now: Date = new Date(),
): boolean {
  if (!isValidIsoDate(dateIso)) return true;
  const { date: todayInOrigin, minutesOfDay } = getZonedNowParts(getTimeZoneForCity(origin), now);
  if (dateIso < todayInOrigin) return true;
  if (dateIso > todayInOrigin) return false;
  return parseTimeMinutes(departureTime) <= minutesOfDay;
}

export function getTripIntervalMs(
  dateIso: string,
  departure: string,
  duration: string,
): [number, number] {
  const [y, m, d] = dateIso.split("-").map(Number);
  const startMinutes = parseTimeMinutes(departure);
  const startMs = Date.UTC(y!, m! - 1, d!, 0, startMinutes, 0);
  const endMs = startMs + parseDurationMinutes(duration) * 60000;
  return [startMs, endMs];
}

export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export type ScheduledTripLike = {
  id?: string;
  name?: string;
  date: string;
  departure: string;
  duration: string;
  bus: string;
  driver: string;
  status?: string;
  active?: boolean;
};

export function findScheduleConflict(
  candidate: ScheduledTripLike,
  existingRoutes: ScheduledTripLike[],
): { ok: boolean; error?: string } {
  if (candidate.status === "Inactiva") return { ok: true };
  if (!isValidIsoDate(candidate.date)) {
    return { ok: false, error: "Selecciona una fecha válida para la salida." };
  }
  const [candStart, candEnd] = getTripIntervalMs(
    candidate.date,
    candidate.departure,
    candidate.duration,
  );

  for (const other of existingRoutes) {
    if (other.id && candidate.id && other.id === candidate.id) continue;
    if (other.status === "Inactiva" || !isValidIsoDate(other.date)) continue;
    const [otherStart, otherEnd] = getTripIntervalMs(other.date, other.departure, other.duration);
    if (!intervalsOverlap(candStart, candEnd, otherStart, otherEnd)) continue;

    if (other.bus === candidate.bus) {
      return {
        ok: false,
        error: `La unidad ${candidate.bus} ya tiene una salida programada (${other.name ?? "otra ruta"} · ${other.date} ${other.departure}) en un horario incompatible.`,
      };
    }
    if (other.driver === candidate.driver) {
      return {
        ok: false,
        error: `El chofer ${candidate.driver} ya está asignado a otra salida (${other.name ?? "otra ruta"} · ${other.date} ${other.departure}) en un horario incompatible.`,
      };
    }
  }
  return { ok: true };
}

export const ADMIN_DATE_PRESETS = [
  { value: "all", label: "Todas las fechas" },
  { value: "today", label: "Hoy" },
  { value: "tomorrow", label: "Mañana" },
  { value: "next7", label: "Próximos 7 días" },
  { value: "next15", label: "Próximos 15 días" },
  { value: "next30", label: "Próximos 30 días" },
  { value: "specific", label: "Fecha específica" },
  { value: "range", label: "Rango personalizado" },
] as const;

export const USER_DATE_PRESETS = [
  { value: "all", label: "Todos" },
  { value: "today", label: "Hoy" },
  { value: "next7", label: "Próximos 7 días" },
  { value: "next15", label: "Próximos 15 días" },
  { value: "next30", label: "Próximos 30 días" },
  { value: "specific", label: "Fecha específica" },
  { value: "range", label: "Rango de fechas" },
] as const;

export type DateFilterPreset = (typeof ADMIN_DATE_PRESETS)[number]["value"];

export type DateFilterValue = {
  preset: DateFilterPreset;
  date: string;
  from: string;
  to: string;
};

export const DEFAULT_DATE_FILTER: DateFilterValue = {
  preset: "all",
  date: "",
  from: "",
  to: "",
};

export function isDateFilterActive(filter: DateFilterValue): boolean {
  if (filter.preset === "all") return false;
  if (filter.preset === "specific") return Boolean(filter.date);
  if (filter.preset === "range") return Boolean(filter.from || filter.to);
  return true;
}

export function matchesDateFilter(
  recordDate: string | undefined,
  filter: DateFilterValue,
  referenceDate: string = getTodayEcuadorIso(),
): boolean {
  if (filter.preset === "all") return true;
  if (!recordDate || !isValidIsoDate(recordDate)) return false;

  switch (filter.preset) {
    case "today":
      return recordDate === referenceDate;
    case "tomorrow":
      return recordDate === addDaysIso(referenceDate, 1);
    case "next7":
      return recordDate >= referenceDate && recordDate <= addDaysIso(referenceDate, 7);
    case "next15":
      return recordDate >= referenceDate && recordDate <= addDaysIso(referenceDate, 15);
    case "next30":
      return recordDate >= referenceDate && recordDate <= addDaysIso(referenceDate, 30);
    case "specific":
      return !filter.date || recordDate === filter.date;
    case "range": {
      const afterFrom = !filter.from || recordDate >= filter.from;
      const beforeTo = !filter.to || recordDate <= filter.to;
      return afterFrom && beforeTo;
    }
    default:
      return true;
  }
}
