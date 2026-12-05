"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import { BarChart3, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";

const ReportsComparisonChart = dynamic(
  () =>
    import("@/components/dashboard/reports-comparison-chart").then(
      (mod) => mod.ReportsComparisonChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
        Loading chart...
      </div>
    ),
  }
);

import { TaskStatusBadge } from "@/components/tasks/task-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { AppSelect } from "@/components/ui/select";
import type { FinancialYearOption, MonthlyTaskSummary } from "@/lib/utils/task-helpers";
import type { Department, TaskWithComputed } from "@/types/domain";

interface EnrichedTask extends TaskWithComputed {
  departmentName: string;
  categoryName: string;
  assigneeName: string;
}

interface ReportsClientProps {
  fyStartYear: number;
  fyOptions: FinancialYearOption[];
  selectedDepartmentId: string;
  fromDate: string;
  toDate: string;
  visibleDepartments: Department[];
  enrichedTasks: EnrichedTask[];
  departmentSummary: Array<{
    departmentId: string;
    departmentName: string;
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    onHold: number;
    overdue: number;
  }>;
  monthlyComparison: MonthlyTaskSummary[];
  overdueTasks: EnrichedTask[];
  upcomingTasks: EnrichedTask[];
}

export function ReportsClient({
  fyStartYear,
  fyOptions,
  selectedDepartmentId,
  fromDate,
  toDate,
  visibleDepartments,
  enrichedTasks,
  departmentSummary,
  monthlyComparison,
  overdueTasks,
  upcomingTasks,
}: ReportsClientProps) {
  const router = useRouter();
  const [from, setFrom] = React.useState(
    () => fromDate || dayjs().format("YYYY-MM-DD")
  );
  const [to, setTo] = React.useState(
    () => toDate || dayjs().format("YYYY-MM-DD")
  );

  const applyFilters = (nextFy: number, nextDept: string, f?: string, t?: string) => {
    const params = new URLSearchParams();
    params.set("fy", String(nextFy));
    if (nextDept && nextDept !== "all") params.set("dept", nextDept);
    if (f) params.set("from", f);
    if (t) params.set("to", t);
    router.push(`/reports?${params.toString()}`);
  };

  const handleExportPdf = async () => {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("MaleeHouse TaskHub — Activity Report", 14, 18);
    doc.setFontSize(10);
    doc.text(
      `Period: ${from || "FY Start"} to ${to || "FY End"} | Generated: ${dayjs().format("YYYY-MM-DD HH:mm")}`,
      14,
      25
    );

    autoTable(doc, {
      startY: 32,
      head: [["Department", "Total", "Pending", "In Progress", "Completed", "Overdue"]],
      body: departmentSummary.map((d) => [
        d.departmentName,
        d.total,
        d.pending,
        d.inProgress,
        d.completed,
        d.overdue,
      ]),
    });

    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY ?? 80;

    autoTable(doc, {
      startY: finalY + 10,
      head: [["Title", "Department", "Category", "Assignee", "Status", "Due Date"]],
      body: enrichedTasks.map((t) => [
        t.title,
        t.departmentName,
        t.categoryName,
        t.assigneeName,
        t.displayStatus,
        t.dueDate ?? "—",
      ]),
    });

    doc.save(`maleehouse-report-${dayjs().format("YYYY-MM-DD")}.pdf`);
    toast.success("Exported PDF report");
  };

  const handleExportExcel = async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.json_to_sheet(
      departmentSummary.map((d) => ({
        Department: d.departmentName,
        Total: d.total,
        Pending: d.pending,
        "In Progress": d.inProgress,
        Completed: d.completed,
        "On Hold": d.onHold,
        Overdue: d.overdue,
      }))
    );
    const tasksSheet = XLSX.utils.json_to_sheet(
      enrichedTasks.map((t) => ({
        Title: t.title,
        Department: t.departmentName,
        Category: t.categoryName,
        Priority: t.priority,
        Status: t.displayStatus,
        Assignee: t.assigneeName,
        "Due Date": t.dueDate ?? "",
        "Follow-up Date": t.followUpDate ?? "",
        Project: t.projectName ?? "",
      }))
    );

    XLSX.utils.book_append_sheet(wb, summarySheet, "Department Summary");
    XLSX.utils.book_append_sheet(wb, tasksSheet, "Tasks");
    XLSX.writeFile(
      wb,
      `maleehouse-report-${dayjs().format("YYYY-MM-DD")}.xlsx`
    );
    toast.success("Exported Excel workbook");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="glass-card flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground">
            <BarChart3 className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Reports &amp; Graphical Views
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Department &amp; monthly summaries
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportPdf}>
            <FileText className="size-4 text-rose-600" />
            Export PDF
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="size-4 text-emerald-600" />
            Export Excel
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 items-end gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              Financial Year
            </label>
            <AppSelect
              aria-label="Financial Year"
              value={String(fyStartYear)}
              onValueChange={(val) =>
                applyFilters(Number(val), selectedDepartmentId)
              }
              options={fyOptions.map((o) => ({
                value: String(o.startYear),
                label: o.label,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              Department
            </label>
            <AppSelect
              aria-label="Department"
              value={selectedDepartmentId}
              onValueChange={(val) =>
                applyFilters(fyStartYear, val, from, to)
              }
              options={[
                { value: "all", label: "All Departments" },
                ...visibleDepartments.map((d) => ({
                  value: d.id,
                  label: d.name,
                })),
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              From
            </label>
            <DatePicker
              aria-label="From date"
              value={from}
              onChange={setFrom}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              To
            </label>
            <DatePicker
              aria-label="To date"
              value={to}
              onChange={setTo}
            />
          </div>

          <Button
            className="h-9 w-full rounded-lg px-4 lg:w-auto"
            onClick={() => applyFilters(fyStartYear, selectedDepartmentId, from, to)}
          >
            Apply Range
          </Button>
        </CardContent>
      </Card>

      {/* Monthly Created vs Completed Chart */}
      <Card className="overflow-hidden">
        <div className="border-b border-border bg-muted/50 px-4 py-3 text-sm font-semibold text-foreground">
          Monthly Comparison — Tasks Created vs Completed
        </div>
        <CardContent className="h-[280px] p-4">
          <ReportsComparisonChart data={monthlyComparison} />
        </CardContent>
      </Card>

      {/* Department-wise Summary Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Department-wise Task Summary</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-20 border-b bg-secondary/90 text-xs text-muted-foreground backdrop-blur-md">
              <tr>
                <th className="py-2 pr-4">Department</th>
                <th className="py-2 px-3">Total</th>
                <th className="py-2 px-3">Pending</th>
                <th className="py-2 px-3">In Progress</th>
                <th className="py-2 px-3">Completed</th>
                <th className="py-2 px-3">On Hold</th>
                <th className="py-2 pl-3 text-destructive">Overdue</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {departmentSummary.map((row) => (
                <tr key={row.departmentId}>
                  <td className="py-2.5 pr-4 font-medium">{row.departmentName}</td>
                  <td className="py-2.5 px-3">{row.total}</td>
                  <td className="py-2.5 px-3">{row.pending}</td>
                  <td className="py-2.5 px-3">{row.inProgress}</td>
                  <td className="py-2.5 px-3">{row.completed}</td>
                  <td className="py-2.5 px-3">{row.onHold}</td>
                  <td className="py-2.5 pl-3 font-semibold text-destructive">
                    {row.overdue}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Overdue & Upcoming Lists */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base text-destructive">
              Overdue Tasks ({overdueTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-[372px] divide-y overflow-y-auto p-0">
            {overdueTasks.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No overdue tasks.
              </p>
            ) : (
              overdueTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.departmentName} • Due {t.dueDate}
                    </p>
                  </div>
                  <TaskStatusBadge status="overdue" />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Upcoming Deadlines ({upcomingTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-[372px] divide-y overflow-y-auto p-0">
            {upcomingTasks.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No upcoming tasks in range.
              </p>
            ) : (
              upcomingTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.departmentName} • Due {t.dueDate}
                    </p>
                  </div>
                  <TaskStatusBadge status={t.displayStatus} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
