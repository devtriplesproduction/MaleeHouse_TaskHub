"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import {
  Calendar,
  Check,
  CheckCircle2,
  PauseCircle,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

import {
  softDeleteTaskAction,
  updateTaskAction,
} from "@/actions/task-actions";
import { TaskPriorityBadge } from "@/components/tasks/task-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { TaskStatus, TaskWithComputed } from "@/types/domain";

interface TaskBoardProps {
  tasks: TaskWithComputed[];
  onViewDetail: (taskId: string) => void;
  onEdit: (task: TaskWithComputed) => void;
  selectedIds?: Set<string>;
  onToggleSelect?: (taskId: string) => void;
}

const COLUMNS: Array<{
  id: TaskStatus;
  title: string;
  dotColor: string;
  badgeClass: string;
}> = [
  {
    id: "pending",
    title: "New Tasks",
    dotColor: "bg-primary",
    badgeClass: "bg-secondary text-secondary-foreground",
  },
  {
    id: "in_progress",
    title: "In Progress",
    dotColor: "bg-amber-500",
    badgeClass:
      "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  },
  {
    id: "completed",
    title: "Completed",
    dotColor: "bg-emerald-500",
    badgeClass:
      "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  {
    id: "on_hold",
    title: "On Hold",
    dotColor: "bg-zinc-400",
    badgeClass:
      "bg-zinc-500/15 text-zinc-700 dark:bg-zinc-500/20 dark:text-zinc-300",
  },
];

export function TaskBoard({
  tasks,
  onViewDetail,
  onEdit,
  selectedIds,
  onToggleSelect,
}: TaskBoardProps) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [confirmDeleteTask, setConfirmDeleteTask] =
    React.useState<TaskWithComputed | null>(null);

  const handleStatusChange = async (
    task: TaskWithComputed,
    nextStatus: TaskStatus
  ) => {
    if (task.status === nextStatus) return;
    setBusyId(task.id);
    try {
      const res = await updateTaskAction({ id: task.id, status: nextStatus });
      if (res.ok) {
        toast.success(`Moved "${task.title}"`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Failed to update status.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (task: TaskWithComputed) => {
    setBusyId(task.id);
    try {
      const res = await softDeleteTaskAction(task.id);
      if (res.ok) {
        toast.success(`Deleted "${task.title}"`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Failed to delete task.");
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.id);

          return (
            <div
              key={col.id}
              className="flex flex-col rounded-2xl border border-border bg-muted/25 p-3.5"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${col.dotColor}`} />
                  <h3 className="text-sm font-bold">{col.title}</h3>
                </div>
                <Badge variant="secondary" className={col.badgeClass}>
                  {colTasks.length}
                </Badge>
              </div>

              <div className="space-y-3">
                {colTasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
                    No tasks in {col.title.toLowerCase()}.
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const isBusy = busyId === task.id;
                    const isCompleted = task.status === "completed";
                    const isSelected = selectedIds?.has(task.id) ?? false;

                    return (
                      <Card
                        key={task.id}
                        className={cn(
                          "group relative cursor-pointer transition-all hover:-translate-y-0.5 hover:bg-accent/20",
                          isSelected && "bg-accent/20 ring-1 ring-primary/50"
                        )}
                      >
                        <CardContent className="space-y-2.5 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-start gap-2">
                              {onToggleSelect && (
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={isSelected}
                                  aria-label={`Select ${task.title}`}
                                  onClick={() => onToggleSelect(task.id)}
                                  className={cn(
                                    "relative z-10 mt-0.5 inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors",
                                    isSelected
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-muted-foreground/50 bg-background hover:border-primary"
                                  )}
                                >
                                  {isSelected && (
                                    <Check className="size-3 stroke-[3]" />
                                  )}
                                </button>
                              )}
                              <button
                              type="button"
                              onClick={() => onViewDetail(task.id)}
                              className={cn(
                                "cursor-pointer text-left text-sm font-bold leading-snug after:absolute after:inset-0 after:content-[''] group-hover:text-primary group-hover:underline",
                                isCompleted &&
                                  "text-muted-foreground line-through"
                              )}
                            >
                              {task.title}
                              </button>
                            </div>
                            <TaskPriorityBadge priority={task.priority} />
                          </div>

                          <div className="space-y-1 text-xs text-muted-foreground">
                            {task.responsiblePerson && (
                              <p className="flex items-center gap-1.5">
                                <User className="size-3 shrink-0" />
                                <span className="truncate">
                                  {task.responsiblePerson}
                                </span>
                              </p>
                            )}
                            {task.dueDate && (
                              <p
                                className={cn(
                                  "flex items-center gap-1.5",
                                  task.isOverdue &&
                                    "font-medium text-destructive"
                                )}
                              >
                                <Calendar className="size-3 shrink-0" />
                                <span>
                                  {dayjs(task.dueDate).format("DD MMM YYYY")}
                                  {task.isOverdue ? " • Overdue" : ""}
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="relative z-10 flex items-center justify-between gap-1.5 border-t border-border/60 pt-2.5">
                            <div className="inline-flex items-center gap-0.5 rounded-lg border border-border/70 bg-muted/40 p-0.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleStatusChange(task, "pending")
                                }
                                title="Move to New Tasks"
                                className={cn(
                                  "inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors disabled:opacity-50",
                                  task.status === "pending"
                                    ? "bg-background text-foreground shadow-xs"
                                    : "text-muted-foreground hover:text-foreground"
                                )}
                              >
                                <RotateCcw className="size-3" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleStatusChange(task, "in_progress")
                                }
                                title="Move to In Progress"
                                className={cn(
                                  "inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors disabled:opacity-50",
                                  task.status === "in_progress"
                                    ? "bg-primary text-primary-foreground shadow-xs"
                                    : "text-muted-foreground hover:text-foreground"
                                )}
                              >
                                <Play className="size-3" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleStatusChange(task, "completed")
                                }
                                title="Move to Completed"
                                className={cn(
                                  "inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors disabled:opacity-50",
                                  task.status === "completed"
                                    ? "bg-emerald-600 text-white shadow-xs"
                                    : "text-muted-foreground hover:text-emerald-600"
                                )}
                              >
                                <CheckCircle2 className="size-3" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleStatusChange(task, "on_hold")
                                }
                                title="Move to On Hold"
                                className={cn(
                                  "inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors disabled:opacity-50",
                                  task.status === "on_hold"
                                    ? "bg-amber-500 text-white shadow-xs"
                                    : "text-muted-foreground hover:text-amber-600"
                                )}
                              >
                                <PauseCircle className="size-3" />
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onEdit(task)}
                                title="Edit task"
                                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border/70 bg-background/80 text-muted-foreground hover:bg-accent hover:text-foreground"
                              >
                                <Pencil className="size-3" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteTask(task)}
                                title="Delete task"
                                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-red-200/70 bg-red-50/60 text-red-600 hover:bg-red-100/80 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AppDialog
        open={Boolean(confirmDeleteTask)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteTask(null);
        }}
        title="Delete Task"
      >
        <p className="text-sm text-muted-foreground">
          Are you sure you want to remove{" "}
          <span className="font-semibold text-foreground">
            &ldquo;{confirmDeleteTask?.title}&rdquo;
          </span>
          ?
        </p>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmDeleteTask(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              if (confirmDeleteTask) {
                const t = confirmDeleteTask;
                setConfirmDeleteTask(null);
                void handleDelete(t);
              }
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </AppDialog>
    </>
  );
}
