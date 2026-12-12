"use client";

import * as React from "react";
import { DonutChart, type DonutChartSlice } from "@/components/dashboard/donut-chart";
import type { MonthlyTaskSummary } from "@/lib/utils/task-helpers";

interface MonthlyTrendChartProps {
  data: MonthlyTaskSummary[];
  heightClassName?: string;
}

export function MonthlyTrendChart({
  data,
  heightClassName = "h-[230px] w-full",
}: MonthlyTrendChartProps) {
  const slices = React.useMemo<DonutChartSlice[]>(() => {
    const totals = data.reduce(
      (acc, month) => ({
        completed: acc.completed + month.completed,
        inProgress: acc.inProgress + month.inProgress,
        pending: acc.pending + month.pending,
        onHold: acc.onHold + month.onHold,
      }),
      { completed: 0, inProgress: 0, pending: 0, onHold: 0 }
    );

    return [
      { name: "Completed", value: totals.completed, color: "#10b981" },
      { name: "In Progress", value: totals.inProgress, color: "#3b82f6" },
      { name: "Pending", value: totals.pending, color: "#f59e0b" },
      { name: "On Hold", value: totals.onHold, color: "#71717a" },
    ];
  }, [data]);

  return (
    <DonutChart
      data={slices}
      centerLabel="Tasks"
      unitSingular="task"
      unitPlural="tasks"
      heightClassName={heightClassName}
    />
  );
}
