"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ListTodo, Plus, Search } from "lucide-react";

import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { TaskRowList } from "@/components/tasks/task-row-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AppSelect } from "@/components/ui/select";
import { filterAndSortTasks } from "@/lib/utils/task-helpers";
import type {
  Category,
  Department,
  DisplayTaskStatus,
  Employee,
  Meeting,
  SafeUser,
  Subtask,
  TaskHistory,
  TaskNote,
  TaskPriority,
  TaskWithComputed,
} from "@/types/domain";

interface DepartmentTasksClientProps {
  department: Department;
  categories: Category[];
  allCategories?: Category[];
  tasks: TaskWithComputed[];
  subtasks: Subtask[];
  notes: TaskNote[];
  history: TaskHistory[];
  meetings: Meeting[];
  users: SafeUser[];
  employees?: Employee[];
  canAssign: boolean;
}

export function DepartmentTasksClient({
  department,
  categories,
  tasks,
  subtasks,
  notes,
  history,
  meetings,
  users,
  employees = [],
  canAssign,
}: DepartmentTasksClientProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | DisplayTaskStatus>("all");
  const [priorityFilter, setPriorityFilter] = React.useState<"all" | TaskPriority>("all");
  const [sortBy, setSortBy] = React.useState<"updated" | "due" | "priority">("updated");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskWithComputed | null>(null);
  const [detailTaskId, setDetailTaskId] = React.useState<string | null>(null);

  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const userMap = new Map(users.map((u) => [u.id, u.name]));

  const filteredTasks = React.useMemo(
    () =>
      filterAndSortTasks(tasks, {
        search,
        categoryId: categoryFilter,
        status: statusFilter,
        priority: priorityFilter,
        sortBy,
      }),
    [tasks, search, categoryFilter, statusFilter, priorityFilter, sortBy]
  );

  const detailTask = detailTaskId
    ? tasks.find((t) => t.id === detailTaskId) ?? null
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="glass-card flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground">
            <ListTodo className="size-5" />
          </div>
          <div>
            <Link
              href={`/${department.slug}`}
              className="mb-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Back to {department.name}
            </Link>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {department.name} — Tasks
            </h1>
          </div>
        </div>

        <Button
          size="sm"
          onClick={() => {
            setEditingTask(null);
            setFormOpen(true);
          }}
        >
          <Plus className="size-4" />
          New Task
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, description, project..."
              className="pl-9"
            />
          </div>

          <AppSelect
            aria-label="Filter by category"
            value={categoryFilter}
            onValueChange={setCategoryFilter}
            options={[
              { value: "all", label: "All Categories" },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />

          <AppSelect
            aria-label="Filter by status"
            value={statusFilter}
            onValueChange={(val) =>
              setStatusFilter(val as "all" | DisplayTaskStatus)
            }
            options={[
              { value: "all", label: "All Statuses" },
              { value: "pending", label: "Pending" },
              { value: "in_progress", label: "In Progress" },
              { value: "completed", label: "Completed" },
              { value: "on_hold", label: "On Hold" },
              { value: "overdue", label: "Overdue" },
            ]}
          />

          <AppSelect
            aria-label="Filter by priority"
            value={priorityFilter}
            onValueChange={(val) =>
              setPriorityFilter(val as "all" | TaskPriority)
            }
            options={[
              { value: "all", label: "All Priority" },
              { value: "urgent", label: "Urgent" },
              { value: "high", label: "High" },
              { value: "medium", label: "Medium" },
              { value: "low", label: "Low" },
            ]}
          />

          <AppSelect
            aria-label="Sort tasks"
            value={sortBy}
            onValueChange={(val) =>
              setSortBy(val as "updated" | "due" | "priority")
            }
            options={[
              { value: "updated", label: "Recent" },
              { value: "due", label: "Due Date" },
              { value: "priority", label: "Priority" },
            ]}
          />
        </CardContent>
      </Card>

      {/* Task List with inline Status Dropdown, Resume, Edit & Delete */}
      <TaskRowList
        tasks={filteredTasks}
        categoryNames={catMap}
        onViewDetail={(id) => setDetailTaskId(id)}
        onEdit={(task) => {
          setEditingTask(task);
          setFormOpen(true);
        }}
      />

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        departments={[department]}
        categories={categories}
        users={users}
        employees={employees}
        defaultDepartmentId={department.id}
        canAssign={canAssign}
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
        categoryName={
          detailTask ? catMap.get(detailTask.categoryId) ?? "General" : ""
        }
        assigneeName={
          detailTask?.assigneeId
            ? userMap.get(detailTask.assigneeId) ?? "Unassigned"
            : "Unassigned"
        }
        subtasks={subtasks}
        notes={notes}
        history={history}
        meetings={meetings}
        users={users}
      />
    </div>
  );
}
