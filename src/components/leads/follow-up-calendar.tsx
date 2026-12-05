"use client";

import * as React from "react";
import dayjs from "dayjs";
import {
  AlertCircle,
  CalendarCheck,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Phone,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Lead } from "@/types/domain";

interface FollowUpCalendarProps {
  leads: Lead[];
  onSelectLead: (lead: Lead) => void;
}

export function FollowUpCalendar({
  leads,
  onSelectLead,
}: FollowUpCalendarProps) {
  const followUpLeads = React.useMemo(
    () =>
      leads.filter(
        (l) => l.status === "requirement_gathering" && Boolean(l.followUpDate)
      ),
    [leads]
  );

  const [currentMonth, setCurrentMonth] = React.useState(() =>
    dayjs().startOf("month")
  );
  const [selectedDay, setSelectedDay] = React.useState(() =>
    dayjs().format("YYYY-MM-DD")
  );

  const startOfGrid = currentMonth.startOf("week");
  const days = Array.from({ length: 42 }, (_, idx) =>
    startOfGrid.add(idx, "day")
  );

  const leadsByDate = React.useMemo(() => {
    const map = new Map<string, Lead[]>();
    for (const l of followUpLeads) {
      if (!l.followUpDate) continue;
      const key = dayjs(l.followUpDate).format("YYYY-MM-DD");
      const list = map.get(key) ?? [];
      list.push(l);
      map.set(key, list);
    }
    return map;
  }, [followUpLeads]);

  const todayKey = dayjs().format("YYYY-MM-DD");
  const next7EndKey = dayjs().add(7, "day").format("YYYY-MM-DD");

  const todayCount = (leadsByDate.get(todayKey) ?? []).length;
  const overdueCount = followUpLeads.filter(
    (l) => l.followUpDate && dayjs(l.followUpDate).format("YYYY-MM-DD") < todayKey
  ).length;
  const next7DaysCount = followUpLeads.filter((l) => {
    if (!l.followUpDate) return false;
    const key = dayjs(l.followUpDate).format("YYYY-MM-DD");
    return key >= todayKey && key <= next7EndKey;
  }).length;

  const selectedLeads = (leadsByDate.get(selectedDay) ?? []).sort((a, b) =>
    (a.followUpDate ?? "").localeCompare(b.followUpDate ?? "")
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Today&apos;s Follow-Ups
              </p>
              <p className="text-2xl font-bold">{todayCount}</p>
            </div>
            <CalendarCheck className="size-5 text-blue-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Overdue Follow-Ups
              </p>
              <p className="text-2xl font-bold text-destructive">
                {overdueCount}
              </p>
            </div>
            <AlertCircle className="size-5 text-destructive" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Next 7 Days
              </p>
              <p className="text-2xl font-bold">{next7DaysCount}</p>
            </div>
            <CalendarRange className="size-5 text-emerald-500" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
            <h3 className="text-sm font-bold">
              {currentMonth.format("MMMM YYYY")}
            </h3>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Previous month"
                onClick={() =>
                  setCurrentMonth((m) => m.subtract(1, "month"))
                }
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => {
                  setCurrentMonth(dayjs().startOf("month"));
                  setSelectedDay(todayKey);
                }}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Next month"
                onClick={() => setCurrentMonth((m) => m.add(1, "month"))}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>

          <CardContent className="p-0">
            <div className="grid grid-cols-7 border-b border-border bg-muted/30 text-center text-xs font-semibold">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y">
              {days.map((day) => {
                const key = day.format("YYYY-MM-DD");
                const dayLeads = leadsByDate.get(key) ?? [];
                const inMonth = day.month() === currentMonth.month();
                const isSelected = key === selectedDay;
                const isToday = key === todayKey;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDay(key)}
                    className={`min-h-[82px] cursor-pointer p-1.5 text-left transition-colors hover:bg-accent/40 ${
                      !inMonth ? "bg-muted/25 text-muted-foreground" : "bg-card"
                    } ${isSelected ? "ring-2 ring-inset ring-primary" : ""}`}
                  >
                    <div className="flex justify-end">
                      <span
                        className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                          isToday ? "bg-primary text-primary-foreground" : ""
                        }`}
                      >
                        {day.date()}
                      </span>
                    </div>
                    {dayLeads.length > 0 && (
                      <div className="mt-1 space-y-1">
                        {dayLeads.slice(0, 2).map((l) => (
                          <div
                            key={l.id}
                            className="truncate rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-400"
                          >
                            {l.clientName}
                          </div>
                        ))}
                        {dayLeads.length > 2 && (
                          <p className="text-[10px] text-muted-foreground">
                            +{dayLeads.length - 2} more
                          </p>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <div className="border-b border-border bg-muted/40 px-4 py-3">
            <h3 className="text-sm font-bold">
              {dayjs(selectedDay).format("DD MMM YYYY")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {selectedLeads.length} scheduled follow-up
              {selectedLeads.length === 1 ? "" : "s"}
            </p>
          </div>
          <CardContent className="divide-y p-0">
            {selectedLeads.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">
                No follow-ups scheduled for this date.
              </p>
            ) : (
              selectedLeads.map((lead) => (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => onSelectLead(lead)}
                  className="flex w-full cursor-pointer flex-col gap-1.5 p-4 text-left transition-colors hover:bg-accent/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold">
                      {lead.name}
                    </span>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      <Clock className="mr-1 size-2.5" />
                      {lead.followUpDate
                        ? dayjs(lead.followUpDate).format("h:mm A")
                        : "—"}
                    </Badge>
                  </div>
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Phone className="size-3" />
                    {lead.phone}
                    {lead.latestFollowUpStatus
                      ? ` • ${lead.latestFollowUpStatus}`
                      : ""}
                  </p>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
