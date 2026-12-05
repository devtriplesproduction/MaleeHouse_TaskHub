"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Edit2,
  Pause,
  PauseCircle,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  softDeleteRecurringTaskAction,
  toggleRecurringTaskPauseAction,
  updateRecurringTaskStatusAction,
} from "@/actions/recurring-actions";
import { RecurringTaskFormDialog } from "@/components/recurring/recurring-task-form-dialog";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/tasks/task-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AppSelect } from "@/components/ui/select";
import { RECURRENCE_FREQUENCY_LABELS } from "@/lib/utils/recurring-helpers";
import { cn } from "@/lib/utils";
import type {
  Department,
  Employee,
  RecurrenceFrequency,
  RecurringTaskWithComputed,
  SafeUser,
  TaskStatus,
} from "@/types/domain";

interface RecurringTasksClientProps {
  departments: Department[];
  recurringTasks: RecurringTaskWithComputed[];
  users: SafeUser[];
  employees: Employee[];
  canAssign: boolean;
}

const FREQUENCY_BADGE_CLASS: Record<RecurrenceFrequency, string> = {
  daily:
    "border-border bg-secondary text-secondary-foreground",
  weekly:
    "border-violet-200/80 bg-violet-500/10 text-violet-700 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300",
  monthly:
    "border-amber-200/80 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  yearly:
    "border-emerald-200/80 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
};

const FREQUENCY_ACCENT_BORDER: Record<RecurrenceFrequency, string> = {
  daily: "border-l-primary",
  weekly: "border-l-violet-500",
  monthly: "border-l-amber-500",
  yearly: "border-l-emerald-500",
};

export function RecurringTasksClient({
  departments,
  recurringTasks,
  users,
  employees,
  canAssign,
}: RecurringTasksClientProps) {
  const router = useRouter();
  const [freqTab, setFreqTab] = React.useState<"all" | RecurrenceFrequency>(
    "all"
  );
  const [search, setSearch] = React.useState("");
  const [departmentFilter, setDepartmentFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | TaskStatus>(
    "all"
  );
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingTask, setEditingTask] =
    React.useState<RecurringTaskWithComputed | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const deptMap = React.useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments]
  );

  const countsByFrequency = React.useMemo(() => {
    const counts = {
      all: recurringTasks.length,
      daily: 0,
      weekly: 0,
      monthly: 0,
      yearly: 0,
      completed: 0,
    };
    for (const t of recurringTasks) {
      counts[t.frequency] += 1;
      if (t.effectiveStatus === "completed") counts.completed += 1;
    }
    return counts;
  }, [recurringTasks]);

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return recurringTasks.filter((t) => {
      if (freqTab !== "all" && t.frequency !== freqTab) return false;
      if (departmentFilter !== "all" && t.departmentId !== departmentFilter) {
        return false;
      }
      if (statusFilter !== "all" && t.effectiveStatus !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = [
          t.title,
          t.description ?? "",
          t.responsiblePerson ?? "",
          deptMap.get(t.departmentId)?.name ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [recurringTasks, freqTab, departmentFilter, statusFilter, search, deptMap]);

  const handleStatusChange = async (
    task: RecurringTaskWithComputed,
    status: TaskStatus
  ) => {
    setBusyId(task.id);
    try {
      const res = await updateRecurringTaskStatusAction({
        id: task.id,
        status,
      });
      if (!res.ok) {
        toast.error("Could not update status", { description: res.error });
        return;
      }
      const label =
        status === "in_progress"
          ? "In Progress"
          : status === "completed"
            ? "Completed"
            : status === "on_hold"
              ? "On Hold"
              : "Pending";
      toast.success(`"${task.title}" marked as ${label}`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePause = async (task: RecurringTaskWithComputed) => {
    setBusyId(task.id);
    try {
      const res = await toggleRecurringTaskPauseAction(task.id);
      if (!res.ok) {
        toast.error("Action failed", { description: res.error });
        return;
      }
      toast.success(
        task.isPaused
          ? `Resumed "${task.title}"`
          : `Paused "${task.title}"`
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (task: RecurringTaskWithComputed) => {
    setBusyId(task.id);
    try {
      const res = await softDeleteRecurringTaskAction(task.id);
      if (!res.ok) {
        toast.error("Delete failed", { description: res.error });
        return;
      }
      toast.success(`Removed "${task.title}"`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="glass-card flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground">
            <Repeat className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Recurring Tasks
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Daily, weekly, monthly &amp; yearly tasks that automatically reset
              each period
            </p>
          </div>
        </div>

        <Button
          size="sm"
          className="h-9 rounded-xl px-3.5 shadow-xs"
          onClick={() => {
            setEditingTask(null);
            setFormOpen(true);
          }}
        >
          <Plus className="size-4" />
          New Recurring Task
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {(
          [
            { key: "daily", label: "Daily", color: "text-foreground" },
            { key: "weekly", label: "Weekly", color: "text-violet-600 dark:text-violet-400" },
            { key: "monthly", label: "Monthly", color: "text-amber-600 dark:text-amber-400" },
            { key: "yearly", label: "Yearly", color: "text-emerald-600 dark:text-emerald-400" },
          ] as const
        ).map((item) => (
          <Card
            key={item.key}
            className="cursor-pointer transition-colors hover:border-primary/40"
            onClick={() => setFreqTab(item.key)}
          >
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                {item.label}
              </p>
              <p className={cn("mt-1 text-2xl font-bold", item.color)}>
                {countsByFrequency[item.key]}
              </p>
            </CardContent>
          </Card>
        ))}
        <Card className="col-span-2 sm:col-span-1">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Completed This Period
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              {countsByFrequency.completed}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                / {countsByFrequency.all}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Frequency Tabs + Filters */}
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: "all", label: `All (${countsByFrequency.all})` },
                { value: "daily", label: `Daily (${countsByFrequency.daily})` },
                { value: "weekly", label: `Weekly (${countsByFrequency.weekly})` },
                { value: "monthly", label: `Monthly (${countsByFrequency.monthly})` },
                { value: "yearly", label: `Yearly (${countsByFrequency.yearly})` },
              ] as const
            ).map((tab) => {
              const active = freqTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setFreqTab(tab.value)}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search recurring tasks..."
                className="pl-9"
              />
            </div>

            <AppSelect
              aria-label="Filter by department"
              value={departmentFilter}
              onValueChange={setDepartmentFilter}
              options={[
                { value: "all", label: "All Departments" },
                ...departments.map((d) => ({ value: d.id, label: d.name })),
              ]}
            />

            <AppSelect
              aria-label="Filter by status"
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as "all" | TaskStatus)}
              options={[
                { value: "all", label: "All Statuses" },
                { value: "pending", label: "Pending" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Completed" },
                { value: "on_hold", label: "On Hold" },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Repeat className="mb-3 size-10 text-muted-foreground/50" />
            <p className="text-sm font-medium text-foreground">
              No recurring tasks found
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add a daily, weekly, monthly, or yearly recurring task to get
              started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const dept = deptMap.get(task.departmentId);
            const isBusy = busyId === task.id;
            return (
              <Card
                key={task.id}
                className={cn(
                  "border-l-4 transition-all hover:shadow-sm",
                  FREQUENCY_ACCENT_BORDER[task.frequency],
                  task.isPaused && "opacity-70"
                )}
              >
                <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={cn(
                          "text-sm font-semibold text-foreground",
                          task.effectiveStatus === "completed" &&
                            "line-through decoration-muted-foreground/50"
                        )}
                      >
                        {task.title}
                      </h3>
                      <Badge
                        variant="outline"
                        className={FREQUENCY_BADGE_CLASS[task.frequency]}
                      >
                        {RECURRENCE_FREQUENCY_LABELS[task.frequency]}
                      </Badge>
                      <TaskStatusBadge status={task.effectiveStatus} />
                      <TaskPriorityBadge priority={task.priority} />
                      {task.isPaused && (
                        <Badge variant="secondary" className="text-[11px]">
                          Paused
                        </Badge>
                      )}
                    </div>

                    {task.description && (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {dept && <span>{dept.name}</span>}
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {task.periodLabel}
                      </span>
                      {task.responsiblePerson && (
                        <>
                          <span>•</span>
                          <span>Owner: {task.responsiblePerson}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Quick Status Controls + Edit/Pause/Delete */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label={`Status controls for ${task.title}`}
                      title={
                        task.isPaused
                          ? "Resume this task to update its status"
                          : undefined
                      }
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg border border-border/70 bg-muted/40 p-1",
                        task.isPaused && "opacity-50"
                      )}
                    >
                      <button
                        type="button"
                        disabled={isBusy || task.isPaused}
                        onClick={() => handleStatusChange(task, "pending")}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
                          !task.isPaused && "cursor-pointer",
                          task.effectiveStatus === "pending"
                            ? "bg-background text-foreground shadow-xs ring-1 ring-border/70"
                            : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                        )}
                        title={
                          task.isPaused
                            ? "Resume task to update status"
                            : "Mark Pending"
                        }
                      >
                        <RotateCcw className="size-3" />
                        <span className="hidden sm:inline">Pending</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || task.isPaused}
                        onClick={() => handleStatusChange(task, "in_progress")}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
                          !task.isPaused && "cursor-pointer",
                          task.effectiveStatus === "in_progress"
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                        )}
                        title={
                          task.isPaused
                            ? "Resume task to update status"
                            : "Start / In Progress"
                        }
                      >
                        <Play className="size-3" />
                        <span>In Progress</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || task.isPaused}
                        onClick={() => handleStatusChange(task, "completed")}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
                          !task.isPaused && "cursor-pointer",
                          task.effectiveStatus === "completed"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-muted-foreground hover:bg-background/60 hover:text-emerald-600"
                        )}
                        title={
                          task.isPaused
                            ? "Resume task to update status"
                            : "Mark Completed"
                        }
                      >
                        <CheckCircle2 className="size-3" />
                        <span>Completed</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || task.isPaused}
                        onClick={() => handleStatusChange(task, "on_hold")}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
                          !task.isPaused && "cursor-pointer",
                          task.effectiveStatus === "on_hold"
                            ? "bg-amber-500 text-white shadow-xs"
                            : "text-muted-foreground hover:bg-background/60 hover:text-amber-600"
                        )}
                        title={
                          task.isPaused
                            ? "Resume task to update status"
                            : "Put On Hold"
                        }
                      >
                        <PauseCircle className="size-3" />
                        <span>Hold</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingTask(task);
                          setFormOpen(true);
                        }}
                        title="Edit recurring task"
                        className="size-8"
                      >
                        <Edit2 className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={isBusy}
                        onClick={() => handleTogglePause(task)}
                        title={
                          task.isPaused
                            ? "Resume notifications"
                            : "Pause notifications"
                        }
                        className="size-8"
                      >
                        {task.isPaused ? (
                          <Play className="size-3.5" />
                        ) : (
                          <Pause className="size-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={isBusy}
                        onClick={() => handleDelete(task)}
                        title="Delete recurring task"
                        className="size-8 text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <RecurringTaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        departments={departments}
        users={users}
        employees={employees}
        canAssign={canAssign}
        defaultFrequency={freqTab === "all" ? "daily" : freqTab}
        editingTask={editingTask}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
