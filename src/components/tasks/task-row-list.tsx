"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PauseCircle,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  softDeleteTaskAction,
  updateTaskAction,
} from "@/actions/task-actions";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/tasks/task-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { TaskStatus, TaskWithComputed } from "@/types/domain";

interface TaskRowListProps {
  tasks: TaskWithComputed[];
  categoryNames?: Map<string, string>;
  showCategoryBadge?: boolean;
  emptyMessage?: string;
  onViewDetail: (taskId: string) => void;
  onEdit: (task: TaskWithComputed) => void;
  selectedIds?: Set<string>;
  onToggleSelect?: (taskId: string) => void;
}

const ROW_HEIGHT_PX = 86;
const PAGINATION_RESERVE_PX = 76;
const MIN_PAGE_SIZE = 3;
const DEFAULT_PAGE_SIZE = 8;

export function TaskRowList({
  tasks,
  categoryNames,
  showCategoryBadge = true,
  emptyMessage = "No tasks match your current filters.",
  onViewDetail,
  onEdit,
  selectedIds,
  onToggleSelect,
}: TaskRowListProps) {
  const router = useRouter();
  const listRef = React.useRef<HTMLDivElement>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [confirmDeleteTask, setConfirmDeleteTask] =
    React.useState<TaskWithComputed | null>(null);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_PAGE_SIZE);

  React.useEffect(() => {
    const updatePageSize = () => {
      const top = listRef.current?.getBoundingClientRect().top ?? 260;
      const available = window.innerHeight - top - PAGINATION_RESERVE_PX;
      const computed = Math.max(
        MIN_PAGE_SIZE,
        Math.floor(available / ROW_HEIGHT_PX)
      );
      setPageSize(computed);
    };

    updatePageSize();
    window.addEventListener("resize", updatePageSize);
    return () => window.removeEventListener("resize", updatePageSize);
  }, [tasks.length]);

  const orderedTasks = React.useMemo(
    () =>
      [...tasks].sort(
        (a, b) =>
          Number(a.status === "completed") - Number(b.status === "completed")
      ),
    [tasks]
  );

  const totalPages = Math.max(1, Math.ceil(orderedTasks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const visibleTasks =
    orderedTasks.length > pageSize
      ? orderedTasks.slice(startIndex, startIndex + pageSize)
      : orderedTasks;

  const handleStatusChange = async (
    task: TaskWithComputed,
    nextStatus: TaskStatus,
    actionLabel?: string
  ) => {
    if (task.status === nextStatus) return;
    setBusyId(task.id);
    try {
      const res = await updateTaskAction({ id: task.id, status: nextStatus });
      if (res.ok) {
        toast.success(actionLabel ?? "Task status updated");
        router.refresh();
      } else {
        toast.error(res.error ?? "Failed to update status.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeactivate = async (task: TaskWithComputed) => {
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

  if (tasks.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </CardContent>
      </Card>
    );
  }

  return (
    <div ref={listRef} className="space-y-3">
      {visibleTasks.map((task) => {
        const isBusy = busyId === task.id;
        const isCompleted = task.status === "completed";
        const isSelected = selectedIds?.has(task.id) ?? false;
        const isLongTitle = task.title.length > 60;
        const badges = (
          <>
            <TaskStatusBadge status={task.displayStatus} />
            <TaskPriorityBadge priority={task.priority} />
          </>
        );

        return (
          <Card
            key={task.id}
            className={cn(
              "group relative border-l-4 border-l-primary transition-all hover:bg-accent/20 hover:shadow-sm",
              isSelected && "bg-accent/20 ring-1 ring-primary/50"
            )}
          >
            <CardContent
              className={`flex flex-col gap-3 p-4 lg:flex-row lg:justify-between ${
                isLongTitle ? "lg:items-stretch" : "lg:items-center"
              }`}
            >
              {isLongTitle && (
                <div className="flex items-center justify-end gap-1.5 lg:hidden">
                  {badges}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {onToggleSelect && (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isSelected}
                      aria-label={`Select ${task.title}`}
                      onClick={() => onToggleSelect(task.id)}
                      className={cn(
                        "relative z-10 inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/50 bg-background hover:border-primary"
                      )}
                    >
                      {isSelected && <Check className="size-3 stroke-[3]" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onViewDetail(task.id)}
                    className={`cursor-pointer text-left font-semibold after:absolute after:inset-0 after:content-[''] group-hover:text-primary group-hover:underline ${
                      isCompleted ? "text-muted-foreground line-through" : ""
                    }`}
                  >
                    {task.title}
                  </button>
                  {!isLongTitle && badges}
                </div>

                {((showCategoryBadge && categoryNames) || task.projectName) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {showCategoryBadge && categoryNames && (
                      <span>
                        {categoryNames.get(task.categoryId) ?? "General"}
                      </span>
                    )}
                    {task.projectName && (
                      <span>Project: {task.projectName}</span>
                    )}
                  </div>
                )}
              </div>

              <div
                className={
                  isLongTitle
                    ? "flex shrink-0 flex-col items-end justify-between gap-2"
                    : "flex flex-wrap items-center gap-1.5 self-end lg:self-center"
                }
              >
                {isLongTitle && (
                  <div className="hidden items-center gap-1.5 lg:flex">
                    {badges}
                  </div>
                )}

                <div className="relative z-10 flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label={`Status controls for ${task.title}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-muted/40 p-1"
                  >
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleStatusChange(
                          task,
                          "pending",
                          `Marked "${task.title}" as Pending`
                        )
                      }
                      className={cn(
                        "inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium transition-all disabled:opacity-50",
                        task.status === "pending"
                          ? "bg-background text-foreground shadow-xs ring-1 ring-border/70"
                          : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                      )}
                      title="Mark Pending"
                    >
                      <RotateCcw className="size-3" />
                      <span className="hidden sm:inline">Pending</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleStatusChange(
                          task,
                          "in_progress",
                          `Started "${task.title}"`
                        )
                      }
                      className={cn(
                        "inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-all disabled:opacity-50",
                        task.status === "in_progress"
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                      )}
                      title="Start / In Progress"
                    >
                      <Play className="size-3" />
                      <span>In Progress</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleStatusChange(
                          task,
                          "completed",
                          `Marked "${task.title}" as Completed`
                        )
                      }
                      className={cn(
                        "inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-all disabled:opacity-50",
                        task.status === "completed"
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "text-muted-foreground hover:bg-background/60 hover:text-emerald-600"
                      )}
                      title="Mark Completed"
                    >
                      <CheckCircle2 className="size-3" />
                      <span>Completed</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleStatusChange(
                          task,
                          "on_hold",
                          `Put "${task.title}" On Hold`
                        )
                      }
                      className={cn(
                        "inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-all disabled:opacity-50",
                        task.status === "on_hold"
                          ? "bg-amber-500 text-white shadow-xs"
                          : "text-muted-foreground hover:bg-background/60 hover:text-amber-600"
                      )}
                      title="Put On Hold"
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
                      title="Edit task"
                      aria-label={`Edit ${task.title}`}
                      onClick={() => onEdit(task)}
                      className="size-8 rounded-lg border-border/70 bg-background/80 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Pencil className="size-3.5" />
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={isBusy}
                      title="Delete task"
                      aria-label={`Delete ${task.title}`}
                      onClick={() => setConfirmDeleteTask(task)}
                      className="size-8 rounded-lg border-red-200/70 bg-red-50/60 text-red-600 hover:bg-red-100/80 hover:text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {totalPages > 1 && (
        <div className="flex flex-col items-center justify-between gap-2 pt-2 text-xs text-muted-foreground sm:flex-row">
          <span>
            Showing {startIndex + 1}–
            {Math.min(startIndex + pageSize, tasks.length)} of {tasks.length}{" "}
            tasks
          </span>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-3.5" />
              Prev
            </Button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(
                (p) =>
                  p === 1 ||
                  p === totalPages ||
                  Math.abs(p - safePage) <= 1
              )
              .reduce<(number | "ellipsis")[]>((acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1) {
                  acc.push("ellipsis");
                }
                acc.push(p);
                return acc;
              }, [])
              .map((item, idx) =>
                item === "ellipsis" ? (
                  <span key={`e-${idx}`} className="px-1.5">
                    ...
                  </span>
                ) : (
                  <Button
                    key={item}
                    type="button"
                    variant={item === safePage ? "default" : "outline"}
                    size="sm"
                    className="h-8 min-w-8 px-2 text-xs"
                    onClick={() => setPage(item)}
                  >
                    {item}
                  </Button>
                )
              )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      <AppDialog
        open={Boolean(confirmDeleteTask)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteTask(null);
        }}
        title="Delete Task"
        maxWidthClassName="max-w-md"
      >
        <p className="mt-2 text-sm text-muted-foreground">
          Are you sure you want to delete &ldquo;{confirmDeleteTask?.title ?? ""}&rdquo;? This action cannot be undone.
        </p>
        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(busyId)}
            onClick={() => setConfirmDeleteTask(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={Boolean(busyId)}
            onClick={async () => {
              if (!confirmDeleteTask) return;
              const target = confirmDeleteTask;
              setConfirmDeleteTask(null);
              await handleDeactivate(target);
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </AppDialog>
    </div>
  );
}
