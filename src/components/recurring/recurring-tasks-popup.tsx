"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  PauseCircle,
  Play,
  Repeat,
  RotateCcw,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { updateRecurringTaskStatusAction } from "@/actions/recurring-actions";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/tasks/task-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { RECURRENCE_FREQUENCY_LABELS } from "@/lib/utils/recurring-helpers";
import { cn } from "@/lib/utils";
import type {
  RecurrenceFrequency,
  RecurringTaskWithComputed,
  TaskStatus,
} from "@/types/domain";

export interface PopupRecurringTask extends RecurringTaskWithComputed {
  departmentName: string;
  departmentSlug: string;
}

interface RecurringTasksPopupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: PopupRecurringTask[];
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

export function RecurringTasksPopupDialog({
  open,
  onOpenChange,
  tasks,
}: RecurringTasksPopupDialogProps) {
  const router = useRouter();
  const [filterFreq, setFilterFreq] = React.useState<
    "all" | RecurrenceFrequency
  >("all");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const activeTasks = React.useMemo(
    () => tasks.filter((t) => !t.isPaused && t.isActive !== false),
    [tasks]
  );

  const visibleTasks = React.useMemo(() => {
    if (filterFreq === "all") return activeTasks;
    return activeTasks.filter((t) => t.frequency === filterFreq);
  }, [activeTasks, filterFreq]);

  const counts = React.useMemo(() => {
    const c = {
      all: activeTasks.length,
      daily: 0,
      weekly: 0,
      monthly: 0,
      yearly: 0,
      completed: 0,
      incomplete: 0,
    };
    for (const t of activeTasks) {
      c[t.frequency] += 1;
      if (t.effectiveStatus === "completed") {
        c.completed += 1;
      } else {
        c.incomplete += 1;
      }
    }
    return c;
  }, [activeTasks]);

  const completionPct =
    counts.all > 0 ? Math.round((counts.completed / counts.all) * 100) : 0;

  const handleStatusChange = async (
    task: PopupRecurringTask,
    status: TaskStatus
  ) => {
    setBusyId(task.id);
    try {
      const res = await updateRecurringTaskStatusAction({
        id: task.id,
        status,
      });
      if (!res.ok) {
        toast.error("Could not update task", { description: res.error });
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

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      maxWidthClassName="max-w-2xl"
      title={
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Repeat className="size-4" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight">
              Your Recurring Tasks
            </span>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Progress & Frequency Filter Banner */}
        <div className="space-y-3 rounded-xl border border-border/70 bg-muted/35 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {counts.incomplete > 0 ? (
                <>
                  <span className="font-semibold text-foreground">
                    {counts.incomplete} task{counts.incomplete === 1 ? "" : "s"}
                  </span>{" "}
                  waiting for action in the current period
                </>
              ) : (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  All recurring tasks for this period are completed!
                </span>
              )}
            </p>
            <span className="text-xs font-semibold text-foreground">
              {counts.completed}/{counts.all} done ({completionPct}%)
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {(
              [
                { value: "all", label: `All (${counts.all})` },
                { value: "daily", label: `Daily (${counts.daily})` },
                { value: "weekly", label: `Weekly (${counts.weekly})` },
                { value: "monthly", label: `Monthly (${counts.monthly})` },
                { value: "yearly", label: `Yearly (${counts.yearly})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilterFreq(tab.value)}
                className={cn(
                  "cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all",
                  filterFreq === tab.value
                    ? "bg-background text-foreground shadow-xs ring-1 ring-border/70"
                    : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Task Cards */}
        <div className="max-h-[52vh] space-y-2.5 overflow-y-auto pr-1">
          {visibleTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
              No recurring tasks in this frequency.
            </div>
          ) : (
            visibleTasks.map((task) => {
              const isBusy = busyId === task.id;
              return (
                <div
                  key={task.id}
                  className={cn(
                    "group rounded-xl border border-border/70 border-l-4 bg-card/90 p-3.5 shadow-xs transition-all hover:border-border hover:shadow-sm",
                    FREQUENCY_ACCENT_BORDER[task.frequency],
                    task.effectiveStatus === "completed" && "bg-card/60 opacity-85"
                  )}
                >
                  {/* Top Row: Title + Badges */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4
                        className={cn(
                          "truncate text-sm font-semibold text-foreground",
                          task.effectiveStatus === "completed" &&
                            "line-through decoration-muted-foreground/50"
                        )}
                        title={task.title}
                      >
                        {task.title}
                      </h4>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="size-3 opacity-75" />
                          {task.departmentName}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3 opacity-75" />
                          {task.periodLabel}
                        </span>
                        {task.responsiblePerson && (
                          <span className="inline-flex items-center gap-1">
                            <User className="size-3 opacity-75" />
                            {task.responsiblePerson}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[11px]",
                          FREQUENCY_BADGE_CLASS[task.frequency]
                        )}
                      >
                        {RECURRENCE_FREQUENCY_LABELS[task.frequency]}
                      </Badge>
                      <TaskPriorityBadge priority={task.priority} />
                      <TaskStatusBadge status={task.effectiveStatus} />
                    </div>
                  </div>

                  {/* Bottom Action Bar */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2.5">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Update status:
                    </span>
                    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-0.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(task, "in_progress")}
                        className={cn(
                          "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all disabled:opacity-50",
                          task.effectiveStatus === "in_progress"
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "text-muted-foreground hover:bg-background hover:text-foreground"
                        )}
                      >
                        <Play className="size-3" />
                        <span>In Progress</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(task, "completed")}
                        className={cn(
                          "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all disabled:opacity-50",
                          task.effectiveStatus === "completed"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-muted-foreground hover:bg-background hover:text-emerald-600"
                        )}
                      >
                        <CheckCircle2 className="size-3" />
                        <span>Completed</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(task, "on_hold")}
                        className={cn(
                          "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all disabled:opacity-50",
                          task.effectiveStatus === "on_hold"
                            ? "bg-amber-500 text-white shadow-xs"
                            : "text-muted-foreground hover:bg-background hover:text-amber-600"
                        )}
                      >
                        <PauseCircle className="size-3" />
                        <span>Hold</span>
                      </button>

                      {task.effectiveStatus !== "pending" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusChange(task, "pending")}
                          title="Reset to Pending"
                          aria-label="Reset to Pending"
                          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-50"
                        >
                          <RotateCcw className="size-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <DialogFooter className="justify-between border-t border-border/60 pt-3 sm:justify-between">
          <Link
            href="/recurring"
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Open Recurring Tasks Section</span>
            <ArrowUpRight className="size-3.5" />
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Dismiss
          </Button>
        </DialogFooter>
      </div>
    </AppDialog>
  );
}
