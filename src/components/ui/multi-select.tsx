"use client";

import * as React from "react";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { Check, ChevronDown, Search, X } from "lucide-react";
import type { SelectOption } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface AppMultiSelectProps {
  id?: string;
  values: string[];
  onValuesChange: (values: string[]) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  side?: "top" | "bottom";
  className?: string;
  "aria-label"?: string;
}

export function AppMultiSelect({
  id,
  values,
  onValuesChange,
  options,
  placeholder = "Select options...",
  searchPlaceholder = "Search...",
  emptyText = "No matching options",
  disabled = false,
  side = "bottom",
  className,
  "aria-label": ariaLabel,
}: AppMultiSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const selectedSet = React.useMemo(
    () => new Set(values.map((v) => v.toLowerCase())),
    [values]
  );

  const labelByValue = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of options) {
      map.set(opt.value.toLowerCase(), opt.label);
    }
    return map;
  }, [options]);

  const filteredOptions = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q)
    );
  }, [options, query]);

  const toggleValue = (val: string) => {
    const key = val.toLowerCase();
    if (selectedSet.has(key)) {
      onValuesChange(values.filter((v) => v.toLowerCase() !== key));
    } else {
      onValuesChange([...values, val]);
    }
  };

  const removeValue = (val: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = val.toLowerCase();
    onValuesChange(values.filter((v) => v.toLowerCase() !== key));
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery("");
    }
  };

  return (
    <BasePopover.Root open={open} onOpenChange={handleOpenChange}>
      <div className={cn("w-full rounded-lg", className)}>
        <BasePopover.Trigger
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(
            "flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-2.5 py-1.5 text-sm shadow-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
            values.length === 0 && "text-muted-foreground"
          )}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            {values.length === 0 ? (
              <span className="truncate px-0.5 text-left">{placeholder}</span>
            ) : (
              values.map((val) => {
                const display = labelByValue.get(val.toLowerCase()) ?? val;
                return (
                  <span
                    key={val}
                    className="inline-flex max-w-full items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                  >
                    <span className="truncate">{display}</span>
                    {!disabled && (
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={`Remove ${display}`}
                        onClick={(e) => removeValue(val, e)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            e.stopPropagation();
                            const key = val.toLowerCase();
                            onValuesChange(
                              values.filter((v) => v.toLowerCase() !== key)
                            );
                          }
                        }}
                        className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-sm hover:bg-primary/20 cursor-pointer"
                      >
                        <X className="size-2.5" />
                      </span>
                    )}
                  </span>
                );
              })
            )}
          </div>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </BasePopover.Trigger>

        <BasePopover.Portal>
          <BasePopover.Positioner side={side} sideOffset={6} className="z-[80]">
            <BasePopover.Popup className="glass-popover w-[var(--anchor-width)] min-w-[220px] rounded-lg p-1.5 text-popover-foreground outline-none">
              {options.length > 5 && (
                <div className="relative mb-1.5">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="h-8 w-full rounded-md border border-input bg-background/70 pr-2.5 pl-8 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              )}

              <div className="max-h-56 overflow-y-auto space-y-0.5">
                {filteredOptions.length === 0 ? (
                  <p className="px-2.5 py-2 text-center text-xs text-muted-foreground">
                    {emptyText}
                  </p>
                ) : (
                  filteredOptions.map((opt) => {
                    const isSelected = selectedSet.has(opt.value.toLowerCase());
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => toggleValue(opt.value)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm outline-none transition-colors select-none hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40",
                          isSelected && "bg-accent/50 font-medium"
                        )}
                      >
                        <span className="truncate">{opt.label}</span>
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-background"
                          )}
                        >
                          {isSelected && <Check className="size-3" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {values.length > 0 && (
                <div className="mt-1.5 flex items-center justify-between border-t border-border/60 pt-1.5 px-1">
                  <span className="text-[11px] text-muted-foreground">
                    {values.length} selected
                  </span>
                  <button
                    type="button"
                    onClick={() => onValuesChange([])}
                    className="text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Clear all
                  </button>
                </div>
              )}
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </div>
    </BasePopover.Root>
  );
}
