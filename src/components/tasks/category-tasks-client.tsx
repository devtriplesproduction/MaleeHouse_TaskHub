"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  Columns3,
  ListTodo,
  Pencil,
  Plus,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  softDeleteTasksAction,
  upsertDepartmentCategoryAction,
} from "@/actions/task-actions";
import { TaskBoard } from "@/components/tasks/task-board";
import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { TaskRowList } from "@/components/tasks/task-row-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type {
  Category,
  Department,
  Employee,
  Meeting,
  SafeUser,
  Subtask,
  TaskHistory,
  TaskNote,
  TaskStatus,
  TaskWithComputed,
} from "@/types/domain";

const DELETE_STATE_OPTIONS: Array<{
  status: TaskStatus;
  label: string;
  dotColor: string;
}> = [
  { status: "pending", label: "New Tasks", dotColor: "bg-primary" },
  { status: "in_progress", label: "In Progress", dotColor: "bg-amber-500" },
  { status: "completed", label: "Completed", dotColor: "bg-emerald-500" },
  { status: "on_hold", label: "On Hold", dotColor: "bg-zinc-400" },
];

const ALL_DELETE_STATES: TaskStatus[] = [
  "pending",
  "in_progress",
  "completed",
  "on_hold",
];

interface CategoryTasksClientProps {
  department: Department;
  category: Category;
  categories: Category[];
  tasks: TaskWithComputed[];
  summary: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    onHold: number;
    overdue: number;
  };
  subtasks: Subtask[];
  notes: TaskNote[];
  history: TaskHistory[];
  meetings: Meeting[];
  users: SafeUser[];
  employees?: Employee[];
}

export function CategoryTasksClient({
  department,
  category,
  categories,
  tasks,
  summary,
  subtasks,
  notes,
  history,
  meetings,
  users,
  employees = [],
}: CategoryTasksClientProps) {
  const router = useRouter();

  const [formOpen, setFormOpen] = React.useState(false);
  const [isEditingDesc, setIsEditingDesc] = React.useState(false);
  const [descDraft, setDescDraft] = React.useState(category.description ?? "");
  const [savingDesc, setSavingDesc] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskWithComputed | null>(
    null
  );
  const [detailTaskId, setDetailTaskId] = React.useState<string | null>(null);
  const [kpiFilter, setKpiFilter] = React.useState<
    "all" | "completed" | "in_progress" | "pending" | "overdue"
  >("all");
  const [viewMode, setViewMode] = React.useState<"board" | "list">("board");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] =
    React.useState(false);
  const [deleteStates, setDeleteStates] = React.useState<Set<TaskStatus>>(
    () => new Set()
  );
  const [bulkDeleting, setBulkDeleting] = React.useState(false);

  const [prevCatDesc, setPrevCatDesc] = React.useState(
    category.description ?? ""
  );
  if (prevCatDesc !== (category.description ?? "")) {
    const next = category.description ?? "";
    setPrevCatDesc(next);
    setDescDraft(next);
  }

  const handleSaveDescription = async () => {
    setSavingDesc(true);
    try {
      const res = await upsertDepartmentCategoryAction({
        id: category.id,
        departmentId: department.id,
        name: category.name,
        description: descDraft.trim() || undefined,
        isActive: category.isActive,
      });
      if (!res.ok) {
        toast.error("Failed to update description", { description: res.error });
        return;
      }
      toast.success("Description updated");
      setIsEditingDesc(false);
      router.refresh();
    } finally {
      setSavingDesc(false);
    }
  };

  const displayedTasks = React.useMemo(() => {
    if (kpiFilter === "all") return tasks;
    if (kpiFilter === "overdue") return tasks.filter((t) => t.isOverdue);
    return tasks.filter((t) => t.status === kpiFilter);
  }, [tasks, kpiFilter]);

  const visibleIdSet = React.useMemo(
    () => new Set(displayedTasks.map((t) => t.id)),
    [displayedTasks]
  );

  const activeSelectedIds = React.useMemo(
    () => Array.from(selectedIds).filter((id) => visibleIdSet.has(id)),
    [selectedIds, visibleIdSet]
  );

  const activeSelectedSet = React.useMemo(
    () => new Set(activeSelectedIds),
    [activeSelectedIds]
  );

  const activeSelectedTasks = React.useMemo(
    () => displayedTasks.filter((t) => activeSelectedSet.has(t.id)),
    [displayedTasks, activeSelectedSet]
  );

  const selectedCountByStatus = React.useMemo(() => {
    const counts: Record<TaskStatus, number> = {
      pending: 0,
      in_progress: 0,
      completed: 0,
      on_hold: 0,
    };
    for (const t of activeSelectedTasks) {
      counts[t.status] += 1;
    }
    return counts;
  }, [activeSelectedTasks]);

  const tasksToDelete = React.useMemo(
    () => activeSelectedTasks.filter((t) => deleteStates.has(t.status)),
    [activeSelectedTasks, deleteStates]
  );

  const allDeleteStatesSelected = deleteStates.size === ALL_DELETE_STATES.length;

  const toggleDeleteState = (status: TaskStatus) => {
    setDeleteStates((prev) => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });
  };

  const allSelected =
    displayedTasks.length > 0 &&
    activeSelectedIds.length === displayedTasks.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(displayedTasks.map((t) => t.id)));
    }
  };

  const toggleSelectTask = (taskId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    const idsToDelete = tasksToDelete.map((t) => t.id);
    if (idsToDelete.length === 0) return;
    setBulkDeleting(true);
    try {
      const res = await softDeleteTasksAction(idsToDelete);
      if (!res.ok) {
        toast.error("Failed to delete tasks", { description: res.error });
        return;
      }
      const count = res.data?.deletedCount ?? idsToDelete.length;
      toast.success(`Deleted ${count} task${count === 1 ? "" : "s"}`);
      setSelectedIds(new Set());
      setConfirmBulkDeleteOpen(false);
      router.refresh();
    } finally {
      setBulkDeleting(false);
    }
  };

  const detailTask = detailTaskId
    ? tasks.find((t) => t.id === detailTaskId) ?? null
    : null;

  const completionPct =
    summary.total > 0
      ? Math.round((summary.completed / summary.total) * 100)
      : 0;

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={`/${department.slug}`}
            aria-label={`Back to ${department.name}`}
            className="glass-card inline-flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-accent"
          >
            <ChevronLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">
                {category.name}
              </h1>
              <Badge variant={category.isActive ? "default" : "secondary"}>
                {category.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {department.name} • Category Overview
            </p>
          </div>
        </div>

        <Button
          size="sm"
          className="h-9 self-start rounded-lg px-3.5 sm:self-auto"
          onClick={() => {
            setEditingTask(null);
            setFormOpen(true);
          }}
        >
          <Plus className="size-4" />
          New Task
        </Button>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Description & Scope */}
          <Card className="lg:col-span-5">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <FileText className="size-4 text-muted-foreground" />
                  <span>Description &amp; Scope</span>
                </div>
                {!isEditingDesc && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg"
                    title="Edit category description"
                    aria-label="Edit category description"
                    onClick={() => {
                      setDescDraft(category.description ?? "");
                      setIsEditingDesc(true);
                    }}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                )}
              </div>

              {isEditingDesc ? (
                <div className="space-y-2">
                  <Textarea
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    placeholder="Add a description or scope for this category..."
                    maxLength={300}
                    className="min-h-[80px] text-sm"
                    autoFocus
                  />
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={savingDesc}
                      onClick={() => {
                        setDescDraft(category.description ?? "");
                        setIsEditingDesc(false);
                      }}
                    >
                      <X className="size-3.5" />
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingDesc}
                      onClick={handleSaveDescription}
                    >
                      <Check className="size-3.5" />
                      {savingDesc ? "Saving..." : "Save"}
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {category.description ? (
                    category.description
                  ) : (
                    <span className="italic">
                      No description provided for this category.
                    </span>
                  )}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Target className="size-4 text-muted-foreground" />
                <span>Category Health</span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-bold">{completionPct}%</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-4 sm:grid-cols-4">
                {(
                  [
                    {
                      key: "completed",
                      label: "Completed",
                      count: summary.completed,
                      icon: <CheckCircle2 className="size-3.5 text-emerald-500" />,
                      valueClass: "",
                    },
                    {
                      key: "in_progress",
                      label: "In Progress",
                      count: summary.inProgress,
                      icon: <Clock className="size-3.5 text-blue-500" />,
                      valueClass: "",
                    },
                    {
                      key: "pending",
                      label: "Pending",
                      count: summary.pending,
                      icon: <ListTodo className="size-3.5 text-amber-500" />,
                      valueClass: "",
                    },
                    {
                      key: "overdue",
                      label: "Overdue",
                      count: summary.overdue,
                      icon: <AlertTriangle className="size-3.5 text-destructive" />,
                      valueClass: "text-destructive",
                    },
                  ] as const
                ).map((kpi) => {
                  const active = kpiFilter === kpi.key;
                  return (
                    <button
                      key={kpi.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setKpiFilter((prev) =>
                          prev === kpi.key ? "all" : kpi.key
                        )
                      }
                      className={`cursor-pointer rounded-lg border p-3 text-left transition-colors ${active
                          ? "border-primary bg-accent/50 ring-1 ring-primary"
                          : "border-border bg-muted/30 hover:bg-accent/40"
                        }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">
                          {kpi.label}
                        </span>
                        {kpi.icon}
                      </div>
                      <p className={`mt-1 text-xl font-bold ${kpi.valueClass}`}>
                        {kpi.count}
                      </p>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tasks List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ListTodo className="size-4 text-muted-foreground" />
              <span>
                Tasks ({displayedTasks.length})
                {kpiFilter !== "all" && (
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    • {kpiFilter.replace("_", " ")}
                  </span>
                )}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {kpiFilter !== "all" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setKpiFilter("all")}
                >
                  Show all
                </Button>
              )}
              {displayedTasks.length > 0 && (
                <>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={allSelected}
                    onClick={toggleSelectAll}
                    className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-border/70 bg-muted/60 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                  >
                    <span
                      className={`inline-flex size-3.5 items-center justify-center rounded border transition-colors ${
                        allSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/50 bg-background"
                      }`}
                    >
                      {allSelected && <Check className="size-2.5 stroke-[3]" />}
                    </span>
                    <span>{allSelected ? "Deselect All" : "Select All"}</span>
                  </button>
                  {activeSelectedIds.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={bulkDeleting}
                      onClick={() => {
                        setDeleteStates(new Set());
                        setConfirmBulkDeleteOpen(true);
                      }}
                      className="h-8 gap-1.5 rounded-lg border-red-200/70 bg-red-50/60 px-2.5 text-xs font-medium text-red-600 hover:bg-red-100/80 hover:text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                    >
                      <Trash2 className="size-3.5" />
                      <span>Delete ({activeSelectedIds.length})</span>
                    </Button>
                  )}
                </>
              )}
              <div
                role="group"
                aria-label="Task view mode"
                className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-border/70 bg-muted/60 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("board")}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs transition-all ${viewMode === "board"
                      ? "bg-background font-semibold text-foreground shadow-xs"
                      : "font-medium text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <Columns3 className="size-3.5" />
                  <span>Board</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs transition-all ${viewMode === "list"
                      ? "bg-background font-semibold text-foreground shadow-xs"
                      : "font-medium text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <ListTodo className="size-3.5" />
                  <span>List</span>
                </button>
              </div>
            </div>
          </div>

          {viewMode === "board" ? (
            <TaskBoard
              tasks={displayedTasks}
              selectedIds={activeSelectedSet}
              onToggleSelect={toggleSelectTask}
              onViewDetail={(id) => setDetailTaskId(id)}
              onEdit={(task) => {
                setEditingTask(task);
                setFormOpen(true);
              }}
            />
          ) : (
            <TaskRowList
              tasks={displayedTasks}
              showCategoryBadge={false}
              selectedIds={activeSelectedSet}
              onToggleSelect={toggleSelectTask}
              emptyMessage={
                kpiFilter === "all"
                  ? `No tasks in "${category.name}" yet. Click New Task to add one.`
                  : `No ${kpiFilter.replace("_", " ")} tasks in "${category.name}".`
              }
              onViewDetail={(id) => setDetailTaskId(id)}
              onEdit={(task) => {
                setEditingTask(task);
                setFormOpen(true);
              }}
            />
          )}
        </div>
      </div>

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        departments={[department]}
        categories={categories}
        employees={employees}
        defaultDepartmentId={department.id}
        defaultCategoryId={category.id}
        editingTask={editingTask}
        onSaved={() => router.refresh()}
      />

      <TaskDetailDialog
        task={detailTask}
        open={Boolean(detailTask)}
        onOpenChange={(open) => {
          if (!open) setDetailTaskId(null);
        }}
        departmentSlug={department.slug}
        categoryName={category.name}
        subtasks={subtasks}
        notes={notes}
        history={history}
        meetings={meetings}
        users={users}
      />

      <AppDialog
        open={confirmBulkDeleteOpen}
        onOpenChange={(open) => {
          if (!bulkDeleting) setConfirmBulkDeleteOpen(open);
        }}
        title="Delete Selected Tasks"
        maxWidthClassName="max-w-md"
      >
        <div className="mt-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            Filter which task state(s) you want to delete from your{" "}
            <span className="font-semibold text-foreground">
              {activeSelectedIds.length}
            </span>{" "}
            selected task{activeSelectedIds.length === 1 ? "" : "s"}:
          </p>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Task States
              </span>
              <button
                type="button"
                onClick={() =>
                  setDeleteStates(
                    allDeleteStatesSelected
                      ? new Set()
                      : new Set(ALL_DELETE_STATES)
                  )
                }
                className="cursor-pointer text-xs font-medium text-primary hover:underline"
              >
                {allDeleteStatesSelected ? "Clear all" : "Select all"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {DELETE_STATE_OPTIONS.map((opt) => {
                const checked = deleteStates.has(opt.status);
                const count = selectedCountByStatus[opt.status];
                return (
                  <button
                    key={opt.status}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleDeleteState(opt.status)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      checked
                        ? "border-primary bg-accent/50 font-medium text-foreground"
                        : "border-border bg-muted/20 text-muted-foreground hover:bg-accent/30"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`inline-flex size-3.5 shrink-0 items-center justify-center rounded border transition-colors ${
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/50 bg-background"
                        }`}
                      >
                        {checked && <Check className="size-2.5 stroke-[3]" />}
                      </span>
                      <span
                        className={`size-2 shrink-0 rounded-full ${opt.dotColor}`}
                      />
                      <span>{opt.label}</span>
                    </span>
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            {tasksToDelete.length === 0 ? (
              "No selected tasks match the chosen state filter."
            ) : (
              <>
                This will delete{" "}
                <span className="font-semibold text-foreground">
                  {tasksToDelete.length}
                </span>{" "}
                task{tasksToDelete.length === 1 ? "" : "s"}. This action cannot
                be undone.
              </>
            )}
          </p>
        </div>
        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            disabled={bulkDeleting}
            onClick={() => setConfirmBulkDeleteOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={bulkDeleting || tasksToDelete.length === 0}
            onClick={() => void handleBulkDelete()}
          >
            {bulkDeleting
              ? "Deleting..."
              : `Delete (${tasksToDelete.length})`}
          </Button>
        </DialogFooter>
      </AppDialog>
    </div>
  );
}
