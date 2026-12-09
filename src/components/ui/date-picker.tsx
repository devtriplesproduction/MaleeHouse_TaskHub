"use client";

import * as React from "react";
import { Popover as BasePopover } from "@base-ui/react/popover";
import dayjs from "dayjs";
import { CalendarIcon, X } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils";

export interface DatePickerProps {
  id?: string;
  value?: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
  "aria-label"?: string;
}

const DAY_PICKER_CLASSES = {
  root: "p-1 text-sm select-none",
  months: "relative flex flex-col",
  month: "space-y-3",
  month_caption: "flex h-8 items-center justify-center font-semibold text-sm",
  caption_label: "text-sm font-semibold",
  nav: "absolute inset-x-0 top-0 flex h-8 items-center justify-between px-0.5 pointer-events-none",
  button_previous:
    "pointer-events-auto inline-flex size-7 items-center justify-center rounded-md border border-input bg-background hover:bg-accent cursor-pointer",
  button_next:
    "pointer-events-auto inline-flex size-7 items-center justify-center rounded-md border border-input bg-background hover:bg-accent cursor-pointer",
  month_grid: "w-full border-collapse",
  weekdays: "grid grid-cols-7 text-center text-xs text-muted-foreground mb-1",
  weekday: "py-1 font-medium w-8",
  weeks: "space-y-1",
  week: "grid grid-cols-7",
  day: "flex size-8 items-center justify-center rounded-md text-sm",
  day_button:
    "flex size-8 items-center justify-center rounded-md hover:bg-accent cursor-pointer transition-colors",
  selected:
    "!bg-primary !text-primary-foreground rounded-md font-semibold",
  today: "font-bold ring-1 ring-primary/50 rounded-md",
  outside: "text-muted-foreground opacity-40",
};

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = "Select date",
  disabled = false,
  clearable = true,
  className,
  "aria-label": ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);

  const selectedDate = React.useMemo(() => {
    if (!value) return undefined;
    const d = new Date(`${value.slice(0, 10)}T00:00:00`);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }, [value]);

  return (
    <BasePopover.Root open={open} onOpenChange={setOpen}>
      <div className={cn("relative flex w-full items-center rounded-lg", className)}>
        <BasePopover.Trigger
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(
            "flex h-9 w-full items-center gap-2 rounded-lg border border-input bg-card px-3 py-1.5 text-left text-sm shadow-xs transition-colors outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
            clearable && selectedDate && "pr-8"
          )}
        >
          <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
          <span
            className={cn(
              "truncate",
              !selectedDate && "text-muted-foreground"
            )}
          >
            {selectedDate ? dayjs(selectedDate).format("DD/MM/YYYY") : placeholder}
          </span>
        </BasePopover.Trigger>

        {clearable && selectedDate && !disabled && (
          <button
            type="button"
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="absolute right-2 rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <BasePopover.Portal>
        <BasePopover.Positioner sideOffset={6} align="start" className="z-[90]">
          <BasePopover.Popup className="glass-popover rounded-xl p-3 text-popover-foreground outline-none">
            <DayPicker
              mode="single"
              selected={selectedDate}
              defaultMonth={selectedDate}
              onSelect={(d) => {
                onChange(d ? dayjs(d).format("YYYY-MM-DD") : "");
                setOpen(false);
              }}
              classNames={DAY_PICKER_CLASSES}
            />
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
