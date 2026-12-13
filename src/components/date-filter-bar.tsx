import { useState } from "react";
import { es } from "date-fns/locale";
import { CalendarDays, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ADMIN_DATE_PRESETS,
  DEFAULT_DATE_FILTER,
  USER_DATE_PRESETS,
  formatDateToIso,
  formatShortDateEs,
  isDateFilterActive,
  parseIsoToLocalDate,
  type DateFilterPreset,
  type DateFilterValue,
} from "@/lib/date-schedule";
import { cn } from "@/lib/utils";

type DatePickerFieldProps = {
  id?: string;
  value: string;
  onChange: (nextIso: string) => void;
  minDate?: string;
  maxDate?: string;
  placeholder?: string;
  variant?: "input" | "field";
  ariaLabel?: string;
  className?: string;
};

export function DatePickerField({
  id,
  value,
  onChange,
  minDate,
  maxDate,
  placeholder = "Seleccionar fecha",
  variant = "input",
  ariaLabel,
  className,
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const selectedDate = parseIsoToLocalDate(value);
  const minObj = minDate ? parseIsoToLocalDate(minDate) : undefined;
  const maxObj = maxDate ? parseIsoToLocalDate(maxDate) : undefined;

  const isDisabled = (day: Date) => {
    const iso = formatDateToIso(day);
    if (minDate && iso < minDate) return true;
    if (maxDate && iso > maxDate) return true;
    return false;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={ariaLabel ?? placeholder}
          className={cn(
            variant === "field"
              ? "flex h-[23px] w-full items-center justify-between gap-2 bg-transparent text-left text-[13px] text-foreground outline-none"
              : "form-input flex items-center justify-between gap-2 text-left",
            !value && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{value ? formatShortDateEs(value) : placeholder}</span>
          <CalendarDays size={14} className="shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={es}
          selected={selectedDate}
          defaultMonth={selectedDate ?? minObj ?? new Date()}
          {...(minObj ? { startMonth: minObj } : {})}
          {...(maxObj ? { endMonth: maxObj } : {})}
          disabled={isDisabled}
          onSelect={(day) => {
            if (!day) return;
            onChange(formatDateToIso(day));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

type DateFilterBarProps = {
  mode: "admin" | "user";
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  hasTextFilter?: boolean;
  onResetAll?: () => void;
};

export function DateFilterBar({
  mode,
  value,
  onChange,
  hasTextFilter = false,
  onResetAll,
}: DateFilterBarProps) {
  const presets = mode === "admin" ? ADMIN_DATE_PRESETS : USER_DATE_PRESETS;
  const showClear = isDateFilterActive(value) || hasTextFilter;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-44">
        <select
          aria-label="Filtrar por fecha"
          className="form-input"
          value={value.preset}
          onChange={(e) => {
            const preset = e.target.value as DateFilterPreset;
            onChange({
              preset,
              date: preset === "specific" ? value.date : "",
              from: preset === "range" ? value.from : "",
              to: preset === "range" ? value.to : "",
            });
          }}
        >
          {presets.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {value.preset === "specific" && (
        <div className="w-44">
          <DatePickerField
            ariaLabel="Fecha específica"
            placeholder="Elegir fecha"
            value={value.date}
            onChange={(date) => onChange({ ...value, date })}
          />
        </div>
      )}

      {value.preset === "range" && (
        <>
          <div className="w-40">
            <DatePickerField
              ariaLabel="Fecha desde"
              placeholder="Desde"
              value={value.from}
              {...(value.to ? { maxDate: value.to } : {})}
              onChange={(from) => onChange({ ...value, from })}
            />
          </div>
          <div className="w-40">
            <DatePickerField
              ariaLabel="Fecha hasta"
              placeholder="Hasta"
              value={value.to}
              {...(value.from ? { minDate: value.from } : {})}
              onChange={(to) => onChange({ ...value, to })}
            />
          </div>
        </>
      )}

      {showClear && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-[42px]"
          onClick={() => {
            onChange(DEFAULT_DATE_FILTER);
            onResetAll?.();
          }}
        >
          <X size={14} />
          Limpiar filtros
        </Button>
      )}
    </div>
  );
}
