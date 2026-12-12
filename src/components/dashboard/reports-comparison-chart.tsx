"use client";

import * as React from "react";
import { DonutChart, type DonutChartSlice } from "@/components/dashboard/donut-chart";
import type { MonthlyTaskSummary } from "@/lib/utils/task-helpers";

interface ReportsComparisonChartProps {
  data: MonthlyTaskSummary[];
}

export function ReportsComparisonChart({ data }: ReportsComparisonChartProps) {
  const { slices, createdTotal } = React.useMemo(() => {
    const totals = data.reduce(
      (acc, month) => ({
        created: acc.created + month.created,
        completed: acc.completed + month.completed,
        overdue: acc.overdue + month.overdue,
      }),
      { created: 0, completed: 0, overdue: 0 }
    );

    const chartSlices: DonutChartSlice[] = [
      { name: "Created", value: totals.created, color: "#3b82f6" },
      { name: "Completed", value: totals.completed, color: "#10b981" },
      { name: "Overdue", value: totals.overdue, color: "#ef4444" },
    ];

    return { slices: chartSlices, createdTotal: totals.created };
  }, [data]);

  return (
    <DonutChart
      data={slices}
      centerValue={createdTotal}
      centerLabel="Created"
      unitSingular="task"
      unitPlural="tasks"
      heightClassName="h-full min-h-[240px] w-full"
    />
  );
}
