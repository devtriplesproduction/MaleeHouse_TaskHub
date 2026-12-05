"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  ListTodo,
  PauseCircle,
  Plus,
  Users,
} from "lucide-react";

import { MeetingFormDialog } from "@/components/meetings/meeting-form-dialog";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";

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

const LeadsFunnelChart = dynamic(
  () =>
    import("@/components/dashboard/leads-funnel-chart").then(
      (mod) => mod.LeadsFunnelChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
        Loading chart...
      </div>
    ),
  }
);
import { Card, CardContent } from "@/components/ui/card";
import { AppSelect } from "@/components/ui/select";
import type { FinancialYearOption, MonthlyTaskSummary } from "@/lib/utils/task-helpers";
import type {
  Category,
  Company,
  Department,
  Employee,
  Lead,
  LeadStatus,
  SafeUser,
  TaskWithComputed,
} from "@/types/domain";

type KpiKey = "pending" | "on_hold" | "in_progress" | "completed" | "overdue";

interface DashboardTaskItem extends TaskWithComputed {
  departmentName: string;
  departmentColor: string;
  categoryName: string;
  assigneeName: string;
}

interface CompanyDashboardClientProps {
  fyStartYear: number;
  fyOptions: FinancialYearOption[];
  selectedDepartmentId: string;
  selectedCompanyId?: string;
  visibleDepartments: Department[];
  companies?: Company[];
  categories: Category[];
  users: SafeUser[];
  employees?: Employee[];
  canAssign: boolean;
  summary: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    onHold: number;
    overdue: number;
  };
  monthlyTrends: MonthlyTaskSummary[];
  tasks?: DashboardTaskItem[];
  upcomingTasks: DashboardTaskItem[];
  departmentStats: Array<{
    department: Department;
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    overdue: number;
  }>;
  marketingLeads?: {
    total: number;
    newLeads: number;
    followUp: number;
    followUpsToday: number;
    sentToAccount: number;
    won: number;
    lost?: number;
    recentLeads: Lead[];
  } | null;
}

const LEAD_STAGE_LABEL: Record<LeadStatus, string> = {
  lead_created: "New Lead",
  requirement_gathering: "Follow Up",
  payment_pending: "Sent to Account",
  won: "Won",
  lost: "Lost",
};

export function CompanyDashboardClient({
  fyStartYear,
  fyOptions,
  selectedDepartmentId,
  selectedCompanyId = "all",
  visibleDepartments,
  companies = [],
  categories,
  users,
  employees = [],
  canAssign,
  summary,
  monthlyTrends,
  tasks = [],
  upcomingTasks,
  marketingLeads,
}: CompanyDashboardClientProps) {
  const router = useRouter();
  const [taskDialogOpen, setTaskDialogOpen] = React.useState(false);
  const [meetingDialogOpen, setMeetingDialogOpen] = React.useState(false);
  const [selectedKpi, setSelectedKpi] = React.useState<KpiKey | null>(null);

  const kpiCards: Array<{
    key: KpiKey;
    label: string;
    cardTitle: string;
    count: number;
    valueClass?: string;
    iconBgClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: "pending",
      label: "Pending",
      cardTitle: "Pending Tasks",
      count: summary.pending,
      iconBgClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      icon: ListTodo,
    },
    {
      key: "on_hold",
      label: "On Hold",
      cardTitle: "On Hold Tasks",
      count: summary.onHold,
      iconBgClass: "bg-muted text-muted-foreground",
      icon: PauseCircle,
    },
    {
      key: "in_progress",
      label: "In Progress",
      cardTitle: "In Progress Tasks",
      count: summary.inProgress,
      iconBgClass: "bg-secondary text-foreground",
      icon: Clock,
    },
    {
      key: "completed",
      label: "Completed",
      cardTitle: "Completed Tasks",
      count: summary.completed,
      iconBgClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      icon: CheckCircle2,
    },
    {
      key: "overdue",
      label: "Overdue",
      cardTitle: "Overdue Tasks",
      count: summary.overdue,
      valueClass: "text-destructive",
      iconBgClass: "bg-destructive/10 text-destructive",
      icon: AlertTriangle,
    },
  ];

  const activeKpiMeta = kpiCards.find((k) => k.key === selectedKpi) ?? null;
  const displayedTasks = React.useMemo(() => {
    if (!selectedKpi) return upcomingTasks;
    if (selectedKpi === "overdue") {
      return tasks.filter((t) => t.isOverdue);
    }
    return tasks.filter((t) => t.status === selectedKpi);
  }, [selectedKpi, tasks, upcomingTasks]);

  const updateFilters = (
    nextFy: number,
    nextDept: string,
    nextCompany: string
  ) => {
    const params = new URLSearchParams();
    params.set("fy", String(nextFy));
    if (nextDept && nextDept !== "all") {
      params.set("dept", nextDept);
    }
    if (nextCompany && nextCompany !== "all") {
      params.set("company", nextCompany);
    }
    router.push(`/dashboard?${params.toString()}`);
  };

  return (
    <div className="space-y-6">
      {/* Top Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="glass-card flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground">
            <LayoutDashboard className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Dashboard
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Task &amp; activity overview
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AppSelect
            aria-label="Select Financial Year"
            value={String(fyStartYear)}
            onValueChange={(val) =>
              updateFilters(Number(val), selectedDepartmentId, selectedCompanyId)
            }
            className="w-36 bg-card text-xs font-medium"
            options={fyOptions.map((opt) => ({
              value: String(opt.startYear),
              label: opt.label,
            }))}
          />

          {companies.length > 0 && (
            <AppSelect
              aria-label="Filter by Company"
              value={selectedCompanyId}
              onValueChange={(val) =>
                updateFilters(fyStartYear, selectedDepartmentId, val)
              }
              className="w-48 bg-card text-xs font-medium"
              options={[
                { value: "all", label: "All Companies" },
                ...companies.map((c) => ({
                  value: c.id,
                  label: c.code ? `${c.name} (${c.code})` : c.name,
                })),
              ]}
            />
          )}

          <AppSelect
            aria-label="Filter by Department"
            value={selectedDepartmentId}
            onValueChange={(val) =>
              updateFilters(fyStartYear, val, selectedCompanyId)
            }
            className="w-48 bg-card text-xs font-medium"
            options={[
              { value: "all", label: "All Departments" },
              ...visibleDepartments.map((d) => ({
                value: d.id,
                label: d.name,
              })),
            ]}
          />
        </div>
      </div>

      {/* Task-Based Summary Cards (Section 3) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          const isSelected = selectedKpi === kpi.key;
          return (
            <button
              key={kpi.key}
              type="button"
              aria-pressed={isSelected}
              onClick={() =>
                setSelectedKpi((prev) => (prev === kpi.key ? null : kpi.key))
              }
              className="text-left cursor-pointer"
            >
              <Card
                className={`transition-all hover:-translate-y-0.5 hover:bg-accent/25 ${
                  isSelected
                    ? "border-primary/70 bg-accent/30 ring-2 ring-primary/40"
                    : ""
                }`}
              >
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      {kpi.label}
                    </p>
                    <p
                      className={`mt-1 text-3xl font-bold ${
                        kpi.valueClass ?? ""
                      }`}
                    >
                      {kpi.count}
                    </p>
                  </div>
                  <div
                    className={`flex size-11 items-center justify-center rounded-xl ${kpi.iconBgClass}`}
                  >
                    <Icon className="size-6" />
                  </div>
                </CardContent>
              </Card>
            </button>
          );
        })}
      </section>

      {/* Bottom Section (Trend Chart, Upcoming Tasks, Horizontal Quick Actions) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Monthly Task Trends */}
        <Card className="overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3 text-foreground">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <BarChart3 className="size-4" />
              Monthly Task Trends
            </div>
            <Link
              href="/reports"
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              View Details →
            </Link>
          </div>
          <CardContent className="p-4">
            <MonthlyTrendChart data={monthlyTrends} />
          </CardContent>
        </Card>

        {/* Upcoming / Selected KPI Tasks */}
        <Card className="overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3 text-foreground">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="size-4" />
              {activeKpiMeta ? activeKpiMeta.cardTitle : "Upcoming Tasks"}
            </div>
            <div className="flex items-center gap-3">
              {selectedKpi && (
                <button
                  type="button"
                  onClick={() => setSelectedKpi(null)}
                  className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              )}
              <Link
                href="/calendar"
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                View All →
              </Link>
            </div>
          </div>
          <CardContent className="max-h-[300px] divide-y overflow-y-auto p-0">
            {displayedTasks.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No{" "}
                {activeKpiMeta
                  ? activeKpiMeta.cardTitle.toLowerCase()
                  : "upcoming tasks"}{" "}
                for the selected filter.
              </p>
            ) : (
              displayedTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`h-7 w-1 shrink-0 rounded-full ${
                        task.isOverdue ? "bg-destructive" : "bg-primary/60"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {task.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {task.departmentName} • {task.assigneeName}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      task.isOverdue
                        ? "bg-destructive/15 text-destructive"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {task.dueDate ? dayjs(task.dueDate).format("DD MMM") : "—"}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Marketing Leads Overview (only when Marketing / Network is selected) */}
        {marketingLeads && (
          <Card className="overflow-hidden lg:col-span-12">
            <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3 text-foreground">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Users className="size-4" />
                Marketing Leads
              </div>
              <Link
                href="/marketing/leads"
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Manage Leads →
              </Link>
            </div>
            <CardContent className="space-y-4 p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Total Leads
                  </p>
                  <p className="mt-1 text-2xl font-bold">
                    {marketingLeads.total}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    New Leads
                  </p>
                  <p className="mt-1 text-2xl font-bold">
                    {marketingLeads.newLeads}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Follow Ups
                  </p>
                  <p className="mt-1 text-2xl font-bold">
                    {marketingLeads.followUp}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {marketingLeads.followUpsToday} today
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Sent to Account
                  </p>
                  <p className="mt-1 text-2xl font-bold">
                    {marketingLeads.sentToAccount}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Converted (Won)
                  </p>
                  <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {marketingLeads.won}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-xl border border-border bg-muted/15 p-4 lg:col-span-6">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Leads Pipeline &amp; Conversion Stage Graph
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Distribution across active &amp; converted stages
                      </p>
                    </div>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {marketingLeads.total > 0
                        ? Math.round(
                            (marketingLeads.won / marketingLeads.total) * 100
                          )
                        : 0}
                      % Converted
                    </span>
                  </div>
                  <LeadsFunnelChart
                    data={[
                      {
                        stage: "New Leads",
                        count: marketingLeads.newLeads,
                        fill: "#18181b",
                      },
                      {
                        stage: "Follow Up",
                        count: marketingLeads.followUp,
                        fill: "#f59e0b",
                      },
                      {
                        stage: "Sent to Account",
                        count: marketingLeads.sentToAccount,
                        fill: "#52525b",
                      },
                      {
                        stage: "Converted",
                        count: marketingLeads.won,
                        fill: "#16a34a",
                      },
                      ...(marketingLeads.lost
                        ? [
                            {
                              stage: "Lost",
                              count: marketingLeads.lost,
                              fill: "#ef4444",
                            },
                          ]
                        : []),
                    ]}
                  />
                </div>

                <div className="lg:col-span-6">
                  {marketingLeads.recentLeads.length === 0 ? (
                    <p className="py-12 text-center text-xs text-muted-foreground">
                      No marketing leads captured yet.
                    </p>
                  ) : (
                    <div className="divide-y rounded-xl border border-border">
                      {marketingLeads.recentLeads.map((lead) => (
                        <Link
                          key={lead.id}
                          href="/marketing/leads"
                          className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-accent/40"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold">
                              {lead.name}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {lead.phone} • {lead.city}, {lead.state}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-secondary-foreground">
                              {LEAD_STAGE_LABEL[lead.status]}
                            </span>
                            <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold">
                              {lead.priority}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <Card className="overflow-hidden lg:col-span-12">
          <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-4 py-3 text-sm font-semibold text-foreground">
            <span>Quick Actions</span>
          </div>
          <CardContent className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => setTaskDialogOpen(true)}
              className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-accent cursor-pointer"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Plus className="size-4" />
              </div>
              <span className="text-sm font-semibold">Add Task</span>
            </button>

            <button
              type="button"
              onClick={() => setMeetingDialogOpen(true)}
              className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-accent cursor-pointer"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <CalendarDays className="size-4" />
              </div>
              <span className="text-sm font-semibold">Add Meeting</span>
            </button>

            <Link
              href="/reports"
              className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-accent"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <BarChart3 className="size-4" />
              </div>
              <span className="text-sm font-semibold">View Reports</span>
            </Link>

            <Link
              href="/calendar"
              className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-accent"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <CalendarDays className="size-4" />
              </div>
              <span className="text-sm font-semibold">Calendar</span>
            </Link>
          </CardContent>
        </Card>
      </section>

      <TaskFormDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        departments={visibleDepartments}
        categories={categories}
        companies={companies}
        defaultCompanyId={selectedCompanyId}
        users={users}
        employees={employees}
        canAssign={canAssign}
        onSaved={() => router.refresh()}
      />

      <MeetingFormDialog
        open={meetingDialogOpen}
        onOpenChange={setMeetingDialogOpen}
        departments={visibleDepartments}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
