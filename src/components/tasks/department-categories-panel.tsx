"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import {
  Calendar,
  CheckCircle2,
  PauseCircle,
  Pencil,
  Play,
  Plus,
  Power,
  RotateCcw,
  Tags,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

import {
  deleteDepartmentCategoryAction,
  toggleDepartmentCategoryAction,
  updateTaskAction,
} from "@/actions/task-actions";
import { CategoryFormDialog } from "@/components/tasks/category-form-dialog";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/tasks/task-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { Category, Company, TaskStatus, TaskWithComputed } from "@/types/domain";

interface DepartmentCategoriesPanelProps {
  departmentId: string;
  departmentSlug: string;
  departmentName: string;
  categories: Category[];
  tasks: TaskWithComputed[];
  companies?: Company[];
  selectedCompanyId?: string;
  headerLeft?: React.ReactNode;
  headerExtraActions?: React.ReactNode;
  onViewTask?: (taskId: string) => void;
  onAddTask?: (categoryId: string) => void;
}

export function DepartmentCategoriesPanel({
  departmentId,
  departmentSlug,
  departmentName,
  categories,
  tasks,
  companies = [],
  selectedCompanyId = "all",
  headerLeft,
  headerExtraActions,
  onViewTask,
  onAddTask,
}: DepartmentCategoriesPanelProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<Category | null>(
    null
  );
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);
  const [confirmDeleteCategory, setConfirmDeleteCategory] =
    React.useState<Category | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const sortedCategories = React.useMemo(
    () =>
      [...categories].sort(
        (a, b) => Number(b.isActive !== false) - Number(a.isActive !== false)
      ),
    [categories]
  );

  const statsByCategory = React.useMemo(() => {
    const map = new Map<
      string,
      {
        total: number;
        pending: number;
        inProgress: number;
        completed: number;
        overdue: number;
      }
    >();
    for (const t of tasks) {
      const curr = map.get(t.categoryId) ?? {
        total: 0,
        pending: 0,
        inProgress: 0,
        completed: 0,
        overdue: 0,
      };
      curr.total += 1;
      if (t.status === "pending") curr.pending += 1;
      if (t.status === "in_progress") curr.inProgress += 1;
      if (t.status === "completed") curr.completed += 1;
      if (t.isOverdue) curr.overdue += 1;
      map.set(t.categoryId, curr);
    }
    return map;
  }, [tasks]);

  const handleToggle = async (cat: Category) => {
    const res = await toggleDepartmentCategoryAction(cat.id, !cat.isActive);
    if (res.ok) {
      toast.success(
        `${cat.isActive ? "Deactivated" : "Activated"} "${cat.name}"`
      );
      router.refresh();
    } else {
      toast.error(res.error ?? "Failed to update category.");
    }
  };

  const handleDelete = async (cat: Category) => {
    setDeletingId(cat.id);
    try {
      const res = await deleteDepartmentCategoryAction(cat.id);
      if (res.ok) {
        toast.success(`Deleted "${cat.name}"`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Failed to delete category.");
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleTaskStatusChange = async (
    task: TaskWithComputed,
    nextStatus: TaskStatus
  ) => {
    if (task.status === nextStatus) return;
    setBusyTaskId(task.id);
    try {
      const res = await updateTaskAction({ id: task.id, status: nextStatus });
      if (res.ok) {
        toast.success(`Updated "${task.title}"`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Failed to update task status.");
      }
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {headerLeft ?? (
          <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Tags className="size-4" />
            <span>
              {categories.filter((c) => c.isActive !== false).length} active
              categories in {departmentName}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {headerExtraActions}

          <Button
            size="sm"
            className="h-9 rounded-xl px-3.5 shadow-xs"
            onClick={() => {
              setEditingCategory(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-4" />
            New Category
          </Button>
        </div>
      </div>

      {categories.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No categories created for {departmentName} yet. Click New Category to
            create one.
          </CardContent>
        </Card>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-3">
          {sortedCategories.map((cat) => {
            const catTasks = tasks
              .filter((t) => t.categoryId === cat.id)
              .sort(
                (a, b) =>
                  Number(a.status === "completed") -
                  Number(b.status === "completed")
              );
            const href = `/${departmentSlug}/categories/${cat.id}`;

            return (
              <div
                key={cat.id}
                className="flex min-h-[580px] w-[calc((100%-2rem)/3)] min-w-[310px] shrink-0 flex-col rounded-2xl border border-border bg-muted/25 p-3"
              >
                {/* Category Column Header */}
                <div className="mb-3 flex items-start justify-between gap-2 px-1">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "size-2.5 shrink-0 rounded-full",
                          cat.isActive ? "bg-primary" : "bg-zinc-400"
                        )}
                      />
                      <Link
                        href={href}
                        className="truncate text-sm font-bold hover:underline"
                        title={cat.name}
                      >
                        {cat.name}
                      </Link>
                      <Badge variant="secondary" className="shrink-0">
                        {catTasks.length}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {onAddTask && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 rounded-lg text-foreground transition-colors hover:bg-zinc-200/80 hover:text-foreground dark:hover:bg-zinc-800"
                        title={`New task in ${cat.name}`}
                        aria-label={`New task in ${cat.name}`}
                        onClick={() => onAddTask(cat.id)}
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 rounded-lg text-muted-foreground transition-colors hover:bg-zinc-200/80 hover:text-foreground dark:hover:bg-zinc-800"
                      title="Edit category"
                      aria-label={`Edit ${cat.name}`}
                      onClick={() => {
                        setEditingCategory(cat);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 rounded-lg text-muted-foreground transition-colors hover:bg-zinc-200/80 hover:text-foreground dark:hover:bg-zinc-800"
                      title={
                        cat.isActive
                          ? "Deactivate category"
                          : "Activate category"
                      }
                      aria-label={
                        cat.isActive
                          ? `Deactivate ${cat.name}`
                          : `Activate ${cat.name}`
                      }
                      onClick={() => void handleToggle(cat)}
                    >
                      <Power className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 rounded-lg text-muted-foreground transition-colors hover:bg-red-500/15 hover:text-destructive"
                      title="Delete category"
                      aria-label={`Delete ${cat.name}`}
                      disabled={deletingId === cat.id}
                      onClick={() => setConfirmDeleteCategory(cat)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Tasks listed under this category (Leads-style cards) */}
                <div className="space-y-3">
                  {catTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                      No tasks in {cat.name} yet.
                    </div>
                  ) : (
                    catTasks.map((task) => {
                      const isBusy = busyTaskId === task.id;
                      const isCompleted = task.status === "completed";

                      return (
                        <Card
                          key={task.id}
                          className={cn(
                            "group relative cursor-pointer border-border/60 shadow-none transition-all hover:-translate-y-0.5 hover:bg-accent/20",
                            isCompleted && "bg-muted/35 opacity-65"
                          )}
                        >
                          <CardContent className="space-y-2 p-3">
                            <div className="flex items-start justify-between gap-2">
                              {onViewTask ? (
                                <button
                                  type="button"
                                  onClick={() => onViewTask(task.id)}
                                  className={cn(
                                    "cursor-pointer text-left text-sm font-bold leading-snug after:absolute after:inset-0 after:content-[''] group-hover:text-primary group-hover:underline",
                                    isCompleted &&
                                      "text-muted-foreground line-through"
                                  )}
                                >
                                  {task.title}
                                </button>
                              ) : (
                                <Link
                                  href={href}
                                  className={cn(
                                    "text-left text-sm font-bold leading-snug after:absolute after:inset-0 after:content-[''] group-hover:text-primary group-hover:underline",
                                    isCompleted &&
                                      "text-muted-foreground line-through"
                                  )}
                                >
                                  {task.title}
                                </Link>
                              )}
                              <TaskPriorityBadge priority={task.priority} />
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              {task.responsiblePerson && (
                                <span className="inline-flex items-center gap-1">
                                  <User className="size-3 shrink-0" />
                                  {task.responsiblePerson}
                                </span>
                              )}
                              {task.dueDate && (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1",
                                    task.isOverdue &&
                                      "font-medium text-destructive"
                                  )}
                                >
                                  <Calendar className="size-3 shrink-0" />
                                  {dayjs(task.dueDate).format("DD MMM")}
                                </span>
                              )}
                            </div>

                            <div className="relative z-10 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                              <TaskStatusBadge status={task.displayStatus} />
                              <div className="inline-flex items-center gap-0.5 rounded-lg border border-border/70 bg-muted/40 p-0.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleTaskStatusChange(task, "pending")
                                  }
                                  title="Pending"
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
                                    void handleTaskStatusChange(
                                      task,
                                      "in_progress"
                                    )
                                  }
                                  title="In Progress"
                                  className={cn(
                                    "inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors disabled:opacity-50",
                                    task.status === "in_progress"
                                      ? "bg-primary/15 text-foreground shadow-none ring-1 ring-primary/30"
                                      : "text-muted-foreground hover:text-foreground"
                                  )}
                                >
                                  <Play className="size-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleTaskStatusChange(
                                      task,
                                      "completed"
                                    )
                                  }
                                  title="Completed"
                                  className={cn(
                                    "inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors disabled:opacity-50",
                                    task.status === "completed"
                                      ? "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300"
                                      : "text-muted-foreground hover:text-emerald-600"
                                  )}
                                >
                                  <CheckCircle2 className="size-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleTaskStatusChange(task, "on_hold")
                                  }
                                  title="On Hold"
                                  className={cn(
                                    "inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors disabled:opacity-50",
                                    task.status === "on_hold"
                                      ? "bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300"
                                      : "text-muted-foreground hover:text-amber-600"
                                  )}
                                >
                                  <PauseCircle className="size-3" />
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
      )}

      <CategoryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        departmentId={departmentId}
        companies={companies}
        defaultCompanyId={selectedCompanyId}
        editingCategory={editingCategory}
        onSaved={() => router.refresh()}
      />

      <AppDialog
        open={Boolean(confirmDeleteCategory)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteCategory(null);
        }}
        title="Delete Category"
        maxWidthClassName="max-w-md"
      >
        <p className="mt-2 text-sm text-muted-foreground">
          Are you sure you want to delete &ldquo;
          {confirmDeleteCategory?.name ?? ""}&rdquo;? This action cannot be
          undone.
          {confirmDeleteCategory &&
            (statsByCategory.get(confirmDeleteCategory.id)?.total ?? 0) > 0 && (
              <>
                {" "}
                Its {statsByCategory.get(confirmDeleteCategory.id)?.total}{" "}
                task
                {statsByCategory.get(confirmDeleteCategory.id)?.total === 1
                  ? ""
                  : "s"}{" "}
                will be unassigned from this category and remain in the
                department Tasks tab.
              </>
            )}
        </p>
        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(deletingId)}
            onClick={() => setConfirmDeleteCategory(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={Boolean(deletingId)}
            onClick={async () => {
              if (!confirmDeleteCategory) return;
              const target = confirmDeleteCategory;
              setConfirmDeleteCategory(null);
              await handleDelete(target);
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </AppDialog>
    </div>
  );
}
