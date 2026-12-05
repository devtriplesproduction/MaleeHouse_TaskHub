"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { MonthlyTaskSummary } from "@/lib/utils/task-helpers";

interface ReportsComparisonChartProps {
  data: MonthlyTaskSummary[];
}

export function ReportsComparisonChart({ data }: ReportsComparisonChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
        <XAxis
          dataKey="monthLabel"
          tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "var(--card)",
            borderColor: "var(--border)",
            color: "var(--foreground)",
            borderRadius: "0.5rem",
            fontSize: "12px",
          }}
        />
        <Legend wrapperStyle={{ fontSize: "12px" }} />
        <Bar
          dataKey="created"
          name="Created"
          fill="var(--chart-4)"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="completed"
          name="Completed"
          fill="var(--chart-2)"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="overdue"
          name="Overdue"
          fill="var(--destructive)"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
