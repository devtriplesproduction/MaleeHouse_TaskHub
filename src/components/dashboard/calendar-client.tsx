"use client";

import * as React from "react";
import Link from "next/link";
import dayjs from "dayjs";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppSelect } from "@/components/ui/select";
import type {
  Category,
  Department,
  Meeting,
  SafeUser,
  Subtask,
  TaskHistory,
  TaskNote,
  TaskWithComputed,
} from "@/types/domain";

interface CalendarEvent {
  id: string;
  taskId?: string;
  date: string;
  title: string;
  kind: "due" | "follow_up" | "meeting";
  departmentName: string;
  departmentSlug: string;
  accentColor: string;
  isOverdue?: boolean;
}

interface CalendarClientProps {
  visibleDepartments: Department[];
  events: CalendarEvent[];
  tasks: TaskWithComputed[];
  categories: Category[];
  subtasks: Subtask[];
  notes: TaskNote[];
  history: TaskHistory[];
  meetings: Meeting[];
  users: SafeUser[];
}

const MONTH_OPTIONS = [
  { value: "0", label: "January" },
  { value: "1", label: "February" },
  { value: "2", label: "March" },
  { value: "3", label: "April" },
  { value: "4", label: "May" },
  { value: "5", label: "June" },
  { value: "6", label: "July" },
  { value: "7", label: "August" },
  { value: "8", label: "September" },
  { value: "9", label: "October" },
  { value: "10", label: "November" },
  { value: "11", label: "December" },
];

export function CalendarClient({
  visibleDepartments,
  events,
  tasks,
  categories,
  subtasks,
  notes,
  history,
  meetings,
  users,
}: CalendarClientProps) {
  const [currentMonth, setCurrentMonth] = React.useState(() =>
    dayjs().startOf("month")
  );
  const [deptFilter, setDeptFilter] = React.useState("all");
  const [detailTaskId, setDetailTaskId] = React.useState<string | null>(null);

  const detailTask = React.useMemo(
    () => tasks.find((t) => t.id === detailTaskId) ?? null,
    [tasks, detailTaskId]
  );

  const detailDeptSlug = React.useMemo(() => {
    if (!detailTask) return visibleDepartments[0]?.slug ?? "account";
    return (
      visibleDepartments.find((d) => d.id === detailTask.departmentId)?.slug ??
      visibleDepartments[0]?.slug ??
      "account"
    );
  }, [detailTask, visibleDepartments]);

  const detailCategoryName = React.useMemo(() => {
    if (!detailTask) return "General";
    return (
      categories.find((c) => c.id === detailTask.categoryId)?.name ?? "General"
    );
  }, [detailTask, categories]);

  const yearOptions = React.useMemo(() => {
    const baseYear = dayjs().year();
    const minYear = Math.min(baseYear - 5, currentMonth.year());
    const maxYear = Math.max(baseYear + 5, currentMonth.year());
    const list: Array<{ value: string; label: string }> = [];
    for (let y = minYear; y <= maxYear; y += 1) {
      list.push({ value: String(y), label: String(y) });
    }
    return list;
  }, [currentMonth]);

  const filteredEvents = React.useMemo(() => {
    if (deptFilter === "all") return events;
    const dept = visibleDepartments.find((d) => d.id === deptFilter);
    if (!dept) return events;
    return events.filter((e) => e.departmentSlug === dept.slug);
  }, [events, deptFilter, visibleDepartments]);

  const startOfGrid = currentMonth.startOf("week");
  const days = Array.from({ length: 42 }, (_, idx) =>
    startOfGrid.add(idx, "day")
  );

  const eventsByDate = React.useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [filteredEvents]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="glass-card flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground">
            <CalendarDays className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Calendar
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Due dates, follow-ups &amp; meetings
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AppSelect
            aria-label="Filter calendar by department"
            value={deptFilter}
            onValueChange={setDeptFilter}
            className="w-48 bg-card text-xs font-medium"
            options={[
              { value: "all", label: "All Departments" },
              ...visibleDepartments.map((d) => ({
                value: d.id,
                label: d.name,
              })),
            ]}
          />

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous month"
              onClick={() => setCurrentMonth((m) => m.subtract(1, "month"))}
            >
              <ChevronLeft className="size-4" />
            </Button>

            <AppSelect
              aria-label="Select month"
              value={String(currentMonth.month())}
              onValueChange={(val) =>
                setCurrentMonth((m) => m.month(Number(val)).startOf("month"))
              }
              className="w-32 bg-card text-xs font-semibold"
              options={MONTH_OPTIONS}
            />

            <AppSelect
              aria-label="Select year"
              value={String(currentMonth.year())}
              onValueChange={(val) =>
                setCurrentMonth((m) => m.year(Number(val)).startOf("month"))
              }
              className="w-24 bg-card text-xs font-semibold"
              options={yearOptions}
            />

            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next month"
              onClick={() => setCurrentMonth((m) => m.add(1, "month"))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <Badge variant="outline" className="border-blue-300 bg-blue-50 text-blue-800">
          Due Date
        </Badge>
        <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
          Follow-up
        </Badge>
        <Badge variant="outline" className="border-purple-300 bg-purple-50 text-purple-800">
          Meeting
        </Badge>
        <Badge variant="outline" className="border-rose-300 bg-rose-50 text-rose-800">
          Overdue
        </Badge>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="grid grid-cols-7 border-b border-border bg-muted/60 text-center text-xs font-semibold text-foreground">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y">
            {days.map((day) => {
              const key = day.format("YYYY-MM-DD");
              const dayEvents = eventsByDate.get(key) ?? [];
              const inMonth = day.month() === currentMonth.month();
              const isToday = day.isSame(dayjs(), "day");

              return (
                <div
                  key={key}
                  className={`min-h-[110px] p-1.5 sm:p-2 ${
                    inMonth ? "bg-card" : "bg-muted/30 text-muted-foreground"
                  }`}
                >
                  <div className="mb-1 flex justify-end">
                    <span
                      className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday ? "bg-primary text-primary-foreground" : ""
                      }`}
                    >
                      {day.date()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => {
                      const badgeClass = `block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium ${
                        ev.isOverdue
                          ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                          : ev.kind === "meeting"
                            ? "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300"
                            : ev.kind === "follow_up"
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                              : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                      }`;

                      if (ev.kind !== "meeting" && ev.taskId) {
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setDetailTaskId(ev.taskId!)}
                            className={`${badgeClass} cursor-pointer hover:opacity-85`}
                            title={`${ev.departmentName}: ${ev.title}`}
                          >
                            {ev.title}
                          </button>
                        );
                      }

                      return (
                        <Link
                          key={ev.id}
                          href={`/${ev.departmentSlug}/meetings`}
                          className={badgeClass}
                          title={`${ev.departmentName}: ${ev.title}`}
                        >
                          {ev.title}
                        </Link>
                      );
                    })}
                    {dayEvents.length > 3 && (
                      <p className="px-1 text-[10px] text-muted-foreground">
                        +{dayEvents.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <TaskDetailDialog
        task={detailTask}
        open={Boolean(detailTask)}
        onOpenChange={(next) => {
          if (!next) setDetailTaskId(null);
        }}
        departmentSlug={detailDeptSlug}
        categoryName={detailCategoryName}
        subtasks={subtasks}
        notes={notes}
        history={history}
        meetings={meetings}
        users={users}
      />
    </div>
  );
}
