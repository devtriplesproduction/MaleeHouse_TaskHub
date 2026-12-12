"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Briefcase,
  CalendarDays,
  Download,
  Handshake,
  LayoutDashboard,
  Lightbulb,
  Megaphone,
  Plus,
  Users,
  Wallet,
} from "lucide-react";

import { getDepartmentChartVariant } from "@/components/dashboard/department-chart";
import { MeetingFormDialog } from "@/components/meetings/meeting-form-dialog";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { Button } from "@/components/ui/button";
import { downloadOrgTreeTasksPdf } from "@/lib/utils/org-tree-pdf";

const DepartmentChart = dynamic(
  () =>
    import("@/components/dashboard/department-chart").then(
      (mod) => mod.DepartmentChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[210px] items-center justify-center text-xs text-muted-foreground">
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
    onHold: number;
    overdue: number;
    monthlyTrends: MonthlyTaskSummary[];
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

const DEPT_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  wallet: Wallet,
  users: Users,
  megaphone: Megaphone,
  briefcase: Briefcase,
  lightbulb: Lightbulb,
  handshake: Handshake,
};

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
  tasks = [],
  departmentStats,
  marketingLeads,
}: CompanyDashboardClientProps) {
  const router = useRouter();
  const [taskDialogOpen, setTaskDialogOpen] = React.useState(false);
  const [meetingDialogOpen, setMeetingDialogOpen] = React.useState(false);
  const [exportingPdf, setExportingPdf] = React.useState(false);

  const selectedCompanyName = React.useMemo(() => {
    if (!selectedCompanyId || selectedCompanyId === "all") {
      return "All Companies";
    }
    return (
      companies.find((c) => c.id === selectedCompanyId)?.name ?? "All Companies"
    );
  }, [companies, selectedCompanyId]);

  const selectedFyLabel = React.useMemo(
    () =>
      fyOptions.find((opt) => opt.startYear === fyStartYear)?.label ??
      String(fyStartYear),
    [fyOptions, fyStartYear]
  );

  const handleDownloadOrgPdf = async () => {
    setExportingPdf(true);
    try {
      await downloadOrgTreeTasksPdf({
        companyName: selectedCompanyName,
        selectedCompanyId,
        fyLabel: selectedFyLabel,
        departments: displayedDepartmentStats.map((s) => s.department),
        categories,
        tasks,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const displayedDepartmentStats = React.useMemo(() => {
    if (selectedDepartmentId === "all") return departmentStats;
    return departmentStats.filter(
      (item) => item.department.id === selectedDepartmentId
    );
  }, [departmentStats, selectedDepartmentId]);

  const updateFilters = (nextFy: number, nextCompany: string) => {
    const params = new URLSearchParams();
    params.set("fy", String(nextFy));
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
              updateFilters(Number(val), selectedCompanyId)
            }
            className="w-36 bg-card text-xs font-medium"
            options={fyOptions.map((opt) => ({
              value: String(opt.startYear),
              label: opt.label,
            }))}
          />

          <AppSelect
            aria-label="Filter by Company"
            value={selectedCompanyId}
            onValueChange={(val) => updateFilters(fyStartYear, val)}
            className="w-48 bg-card text-xs font-medium"
            options={[
              { value: "all", label: "All Companies" },
              ...companies.map((c) => ({
                value: c.id,
                label: c.code ? `${c.name} (${c.code})` : c.name,
              })),
            ]}
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadOrgPdf}
            disabled={exportingPdf}
            className="h-9 gap-1.5 rounded-xl bg-card text-xs font-medium"
          >
            <Download className="size-3.5" />
            {exportingPdf ? "Generating..." : "Download PDF"}
          </Button>
        </div>
      </div>

      {/* Main Content (Department Dashboards, Leads, Quick Actions) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Department-Wise Dashboards & Charts */}
        {displayedDepartmentStats.length > 0 && (
          <div className="lg:col-span-12">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {displayedDepartmentStats.map((stat, index) => {
                const DeptIcon =
                  DEPT_ICON_MAP[stat.department.icon] ?? Briefcase;
                const chartVariant = getDepartmentChartVariant(
                  stat.department.slug,
                  index
                );
                const deptMetrics = [
                  {
                    label: "Pending",
                    value: stat.pending,
                    className: "text-amber-600 dark:text-amber-400",
                  },
                  {
                    label: "In Progress",
                    value: stat.inProgress,
                    className: "text-foreground",
                  },
                  {
                    label: "Completed",
                    value: stat.completed,
                    className: "text-emerald-600 dark:text-emerald-400",
                  },
                  {
                    label: "On Hold",
                    value: stat.onHold,
                    className: "text-muted-foreground",
                  },
                  {
                    label: "Overdue",
                    value: stat.overdue,
                    className:
                      stat.overdue > 0
                        ? "text-destructive"
                        : "text-muted-foreground",
                  },
                ];

                return (
                  <Card key={stat.department.id} className="overflow-hidden">
                    <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3 text-foreground">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground">
                          <DeptIcon className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold">
                              {stat.department.name}
                            </span>
                            <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                              {stat.total} {stat.total === 1 ? "task" : "tasks"}
                            </span>
                          </div>
                          {stat.department.subtitle && (
                            <p className="truncate text-[11px] text-muted-foreground">
                              {stat.department.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                      <Link
                        href={`/${stat.department.slug}`}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                      >
                        Open
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </div>

                    <CardContent className="space-y-4 p-4">
                      <div className="grid grid-cols-5 gap-2">
                        {deptMetrics.map((m) => (
                          <div
                            key={m.label}
                            className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2 text-center"
                          >
                            <p className="truncate text-[10px] font-medium text-muted-foreground">
                              {m.label}
                            </p>
                            <p className={`mt-0.5 text-base font-bold ${m.className}`}>
                              {m.value}
                            </p>
                          </div>
                        ))}
                      </div>

                      <DepartmentChart
                        variant={chartVariant}
                        monthlyTrends={stat.monthlyTrends}
                        counts={{
                          pending: stat.pending,
                          inProgress: stat.inProgress,
                          completed: stat.completed,
                          onHold: stat.onHold,
                          overdue: stat.overdue,
                        }}
                        heightClassName="h-[210px] w-full"
                      />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Marketing Leads Overview (above Quick Actions) */}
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
        employees={employees}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
