"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  CalendarDays,
  Handshake,
  Lightbulb,
  ListTodo,
  Megaphone,
  Plus,
  Search,
  Tags,
  Users,
  Wallet,
} from "lucide-react";

const MonthlyTrendChart = dynamic(
  () =>
    import("@/components/dashboard/monthly-trend-chart").then(
      (mod) => mod.MonthlyTrendChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[260px] items-center justify-center text-xs text-muted-foreground">
        Loading chart...
      </div>
    ),
  }
);

import { DepartmentCategoriesPanel } from "@/components/tasks/department-categories-panel";
import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { TaskRowList } from "@/components/tasks/task-row-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AppSelect } from "@/components/ui/select";
import {
  filterAndSortTasks,
  type MonthlyTaskSummary,
} from "@/lib/utils/task-helpers";
import type {
  Category,
  Company,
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

const DEPT_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  wallet: Wallet,
  users: Users,
  megaphone: Megaphone,
  briefcase: Briefcase,
  lightbulb: Lightbulb,
  handshake: Handshake,
};

interface DepartmentDashboardClientProps {
  department: Department;
  categories: Category[];
  allCategories: Category[];
  tasks: TaskWithComputed[];
  subtasks?: Subtask[];
  notes?: TaskNote[];
  history?: TaskHistory[];
  meetings: Meeting[];
  leadsCount?: number;
  users?: SafeUser[];
  employees?: Employee[];
  companies?: Company[];
  canAssign?: boolean;
  summary?: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    onHold: number;
    overdue: number;
  };
  monthlyTrends?: MonthlyTaskSummary[];
  projectProgress?: Array<{
    projectName: string;
    total: number;
    completed: number;
    inProgress: number;
    overdue: number;
  }>;
}

export function DepartmentDashboardClient({
  department,
  categories,
  allCategories,
  tasks,
  subtasks = [],
  notes = [],
  history = [],
  meetings,
  leadsCount = 0,
  users = [],
  employees = [],
  companies = [],
  canAssign = false,
  summary,
  monthlyTrends = [],
  projectProgress = [],
}: DepartmentDashboardClientProps) {
  const router = useRouter();
  const DeptIcon = DEPT_ICON_MAP[department.icon] ?? Briefcase;

  const [activeTab, setActiveTab] = React.useState<
    "category" | "tasks" | "analytics"
  >("category");
  const [selectedCompanyId, setSelectedCompanyId] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | DisplayTaskStatus
  >("all");
  const [priorityFilter, setPriorityFilter] = React.useState<
    "all" | TaskPriority
  >("all");
  const [sortBy, setSortBy] = React.useState<"updated" | "due" | "priority">(
    "updated"
  );
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskWithComputed | null>(
    null
  );
  const [defaultCategoryIdForTask, setDefaultCategoryIdForTask] =
    React.useState<string | undefined>(undefined);
  const [detailTaskId, setDetailTaskId] = React.useState<string | null>(null);

  const catMap = React.useMemo(
    () => new Map(allCategories.map((c) => [c.id, c.name])),
    [allCategories]
  );

  const companyCategories = React.useMemo(() => {
    if (selectedCompanyId === "all") return allCategories;
    return allCategories.filter((c) => c.companyId === selectedCompanyId);
  }, [allCategories, selectedCompanyId]);

  const activeCompanyCategories = React.useMemo(
    () => companyCategories.filter((c) => c.isActive !== false),
    [companyCategories]
  );

  const companyTasks = React.useMemo(() => {
    if (selectedCompanyId === "all") return tasks;
    const matchingCatIds = new Set(companyCategories.map((c) => c.id));
    return tasks.filter(
      (t) =>
        t.companyId === selectedCompanyId ||
        (t.categoryId && matchingCatIds.has(t.categoryId))
    );
  }, [tasks, companyCategories, selectedCompanyId]);

  const companySummary = React.useMemo(() => {
    if (selectedCompanyId === "all" && summary) return summary;
    return {
      total: companyTasks.length,
      pending: companyTasks.filter((t) => t.status === "pending").length,
      inProgress: companyTasks.filter((t) => t.status === "in_progress").length,
      completed: companyTasks.filter((t) => t.status === "completed").length,
      onHold: companyTasks.filter((t) => t.status === "on_hold").length,
      overdue: companyTasks.filter((t) => t.isOverdue).length,
    };
  }, [selectedCompanyId, summary, companyTasks]);

  const standaloneTasks = React.useMemo(
    () => companyTasks.filter((t) => !t.categoryId),
    [companyTasks]
  );

  const filteredTasks = React.useMemo(
    () =>
      filterAndSortTasks(standaloneTasks, {
        search,
        status: statusFilter,
        priority: priorityFilter,
        sortBy,
      }),
    [standaloneTasks, search, statusFilter, priorityFilter, sortBy]
  );

  const detailTask = detailTaskId
    ? tasks.find((t) => t.id === detailTaskId) ?? null
    : null;

  const headerLeft = (
    <div className="flex items-center gap-3">
      <div className="glass-card flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground">
        <DeptIcon className="size-5" />
      </div>
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          {department.name}
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {department.subtitle} •{" "}
          {activeTab === "category"
            ? `${activeCompanyCategories.length} active categories`
            : activeTab === "tasks"
              ? `${standaloneTasks.length} tasks`
              : `${companySummary.total} total tasks`}
        </p>
      </div>
    </div>
  );

  const tabToggle = (
    <div
      role="group"
      aria-label="Department view"
      className="inline-flex h-9 items-center gap-0.5 rounded-xl border border-border/70 bg-muted/60 p-1 shadow-xs"
    >
      {(
        [
          { value: "category", label: "Category", icon: Tags },
          { value: "tasks", label: "Tasks", icon: ListTodo },
          { value: "analytics", label: "Analytics", icon: BarChart3 },
        ] as const
      ).map((tab) => {
        const active = activeTab === tab.value;
        const Icon = tab.icon;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => setActiveTab(tab.value)}
            className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs transition-all ${
              active
                ? "bg-background font-semibold text-foreground shadow-sm"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-3.5" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  const meetingsButton = (
    <Link href={`/${department.slug}/meetings`}>
      <Button
        variant="outline"
        size="sm"
        className="h-9 gap-1.5 rounded-xl border-border/70 bg-background/90 px-3 shadow-xs hover:bg-accent/60"
      >
        <CalendarDays className="size-3.5 text-muted-foreground" />
        <span>Meetings</span>
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold leading-none text-foreground">
          {meetings.length}
        </span>
      </Button>
    </Link>
  );

  const leadsButton =
    department.slug === "marketing" ? (
      <Link href="/marketing/leads">
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 rounded-xl border-border/70 bg-background/90 px-3 shadow-xs hover:bg-accent/60"
        >
          <Users className="size-3.5 text-muted-foreground" />
          <span>Leads</span>
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold leading-none text-foreground">
            {leadsCount}
          </span>
        </Button>
      </Link>
    ) : null;

  const companyFilter =
    companies.length > 0 ? (
      <AppSelect
        aria-label="Filter by company"
        value={selectedCompanyId}
        onValueChange={setSelectedCompanyId}
        className="h-9 w-44 rounded-xl text-xs"
        options={[
          { value: "all", label: "All Companies" },
          ...companies.map((c) => ({
            value: c.id,
            label: c.code ? `${c.name} (${c.code})` : c.name,
          })),
        ]}
      />
    ) : null;

  if (activeTab === "category") {
    return (
      <>
        <DepartmentCategoriesPanel
          departmentId={department.id}
          departmentSlug={department.slug}
          departmentName={department.name}
          categories={companyCategories}
          tasks={companyTasks}
          companies={companies}
          selectedCompanyId={selectedCompanyId}
          headerLeft={headerLeft}
          onViewTask={(id) => setDetailTaskId(id)}
          onAddTask={(categoryId) => {
            setEditingTask(null);
            setDefaultCategoryIdForTask(categoryId);
            setFormOpen(true);
          }}
          headerExtraActions={
            <>
              {companyFilter}
              {tabToggle}
              {leadsButton}
              {meetingsButton}
            </>
          }
        />

        <TaskFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          departments={[department]}
          categories={companyCategories}
          companies={companies}
          users={users}
          employees={employees}
          defaultDepartmentId={department.id}
          defaultCategoryId={defaultCategoryIdForTask}
          defaultCompanyId={selectedCompanyId}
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
          subtasks={subtasks}
          notes={notes}
          history={history}
          meetings={meetings}
          users={users}
        />
      </>
    );
  }

  if (activeTab === "analytics") {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {headerLeft}
          <div className="flex flex-wrap items-center gap-2">
            {companyFilter}
            {tabToggle}
            {leadsButton}
            {meetingsButton}
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: "Total Tasks", value: companySummary.total, accent: "text-foreground" },
            { label: "Pending", value: companySummary.pending, accent: "text-amber-600 dark:text-amber-400" },
            { label: "In Progress", value: companySummary.inProgress, accent: "text-foreground" },
            { label: "Completed", value: companySummary.completed, accent: "text-emerald-600 dark:text-emerald-400" },
            { label: "Overdue", value: companySummary.overdue, accent: "text-destructive" },
          ].map((kpi) => (
            <Card key={kpi.label}>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {kpi.label}
                </p>
                <p className={`mt-1 text-2xl font-bold ${kpi.accent}`}>
                  {kpi.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Monthly Graphical View */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Monthly Graphical View — {department.name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyTrendChart data={monthlyTrends} />
          </CardContent>
        </Card>

        {/* Project-wise Progress View */}
        {projectProgress.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Project-wise Progress View
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {projectProgress.map((proj) => {
                const pct =
                  proj.total > 0
                    ? Math.round((proj.completed / proj.total) * 100)
                    : 0;
                return (
                  <div
                    key={proj.projectName}
                    className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {proj.projectName}
                      </span>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span>{proj.completed}/{proj.total} completed ({pct}%)</span>
                        <span>• {proj.inProgress} in progress</span>
                        {proj.overdue > 0 && (
                          <span className="font-medium text-destructive">
                            • {proj.overdue} overdue
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {headerLeft}

        <div className="flex flex-wrap items-center gap-2">
          {companyFilter}
          {tabToggle}
          {leadsButton}
          {meetingsButton}
          <Button
            size="sm"
            className="h-9 rounded-xl px-3.5 shadow-xs"
            onClick={() => {
              setEditingTask(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" />
            New Task
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="pl-9"
            />
          </div>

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

      <TaskRowList
        tasks={filteredTasks}
        showCategoryBadge={false}
        emptyMessage={`No tasks in ${department.name} yet. Click New Task to add one.`}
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
        categories={companyCategories}
        companies={companies}
        users={users}
        employees={employees}
        defaultDepartmentId={department.id}
        defaultCompanyId={selectedCompanyId}
        hideCategoryField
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
        subtasks={subtasks}
        notes={notes}
        history={history}
        meetings={meetings}
        users={users}
      />
    </div>
  );
}
