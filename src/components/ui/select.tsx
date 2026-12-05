"use client";

import * as React from "react";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface AppSelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

export function AppSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Select an option",
  disabled = false,
  className,
  "aria-label": ariaLabel,
}: AppSelectProps) {
  const selectedLabel =
    options.find((opt) => opt.value === value)?.label ?? placeholder;

  return (
    <div className={cn("w-full rounded-lg", className)}>
      <BaseSelect.Root
        value={value}
        onValueChange={(next) => {
          if (next !== null) onValueChange(String(next));
        }}
        disabled={disabled}
      >
        <BaseSelect.Trigger
          id={id}
          aria-label={ariaLabel}
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-1.5 text-sm shadow-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
            !options.some((o) => o.value === value) && "text-muted-foreground",
            className,
            "w-full"
          )}
        >
          <span className="truncate text-left">{selectedLabel}</span>
          <BaseSelect.Icon className="shrink-0 text-muted-foreground">
            <ChevronDown className="size-4" />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>

        <BaseSelect.Portal>
          <BaseSelect.Positioner sideOffset={6} className="z-[80]">
            <BaseSelect.Popup className="glass-popover max-h-64 min-w-[var(--anchor-width)] overflow-y-auto rounded-lg p-1 text-popover-foreground outline-none">
              <BaseSelect.List>
                {options.map((opt) => (
                  <BaseSelect.Item
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-sm outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[selected]:bg-accent/50 data-[selected]:font-medium data-[disabled]:pointer-events-none data-[disabled]:opacity-40"
                  >
                    <BaseSelect.ItemText className="truncate">
                      {opt.label}
                    </BaseSelect.ItemText>
                    <BaseSelect.ItemIndicator>
                      <Check className="size-3.5 shrink-0" />
                    </BaseSelect.ItemIndicator>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </div>
  );
}
