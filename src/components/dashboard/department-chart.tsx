"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DonutChart, type DonutChartSlice } from "@/components/dashboard/donut-chart";
import type { MonthlyTaskSummary } from "@/lib/utils/task-helpers";

export type DepartmentChartVariant =
  | "donut"
  | "bar"
  | "area"
  | "horizontal_bar"
  | "line"
  | "composed";

const DEPT_CHART_BY_SLUG: Record<string, DepartmentChartVariant> = {
  account: "donut",
  hr: "bar",
  marketing: "area",
  "project-management": "horizontal_bar",
  rnd: "line",
  "business-development": "composed",
};

const VARIANT_ORDER: DepartmentChartVariant[] = [
  "donut",
  "bar",
  "area",
  "horizontal_bar",
  "line",
  "composed",
];

export function getDepartmentChartVariant(
  slug: string,
  index: number
): DepartmentChartVariant {
  return (
    DEPT_CHART_BY_SLUG[slug] ?? VARIANT_ORDER[index % VARIANT_ORDER.length]
  );
}

interface DepartmentChartProps {
  variant: DepartmentChartVariant;
  monthlyTrends: MonthlyTaskSummary[];
  counts: {
    pending: number;
    inProgress: number;
    completed: number;
    onHold: number;
    overdue: number;
  };
  heightClassName?: string;
}

const TOOLTIP_STYLE = {
  backgroundColor: "var(--card)",
  borderColor: "var(--border)",
  color: "var(--foreground)",
  borderRadius: "0.5rem",
  fontSize: "12px",
};

export function DepartmentChart({
  variant,
  monthlyTrends,
  counts,
  heightClassName = "h-[210px] w-full",
}: DepartmentChartProps) {
  const uid = React.useId().replace(/:/g, "");

  if (variant === "donut") {
    const slices: DonutChartSlice[] = [
      { name: "Completed", value: counts.completed, color: "#10b981" },
      { name: "In Progress", value: counts.inProgress, color: "#3b82f6" },
      { name: "Pending", value: counts.pending, color: "#f59e0b" },
      { name: "On Hold", value: counts.onHold, color: "#71717a" },
    ];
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

  if (variant === "horizontal_bar") {
    const statusData = [
      { name: "Completed", count: counts.completed, color: "#10b981" },
      { name: "In Progress", count: counts.inProgress, color: "#3b82f6" },
      { name: "Pending", count: counts.pending, color: "#f59e0b" },
      { name: "On Hold", count: counts.onHold, color: "#71717a" },
      { name: "Overdue", count: counts.overdue, color: "#ef4444" },
    ];
    return (
      <div className={heightClassName}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={statusData}
            layout="vertical"
            margin={{ top: 4, right: 18, left: 8, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={78}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Bar dataKey="count" name="Tasks" radius={[0, 6, 6, 0]} barSize={18}>
              {statusData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (variant === "bar") {
    return (
      <div className={heightClassName}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={monthlyTrends}
            margin={{ top: 8, right: 10, left: -18, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
            <XAxis
              dataKey="monthLabel"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Bar
              dataKey="completed"
              name="Completed"
              stackId="tasks"
              fill="#10b981"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="inProgress"
              name="In Progress"
              stackId="tasks"
              fill="#3b82f6"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="pending"
              name="Pending"
              stackId="tasks"
              fill="#f59e0b"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (variant === "area") {
    const gradCompleted = `areaCompleted-${uid}`;
    const gradInProgress = `areaInProgress-${uid}`;
    const gradPending = `areaPending-${uid}`;
    return (
      <div className={heightClassName}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={monthlyTrends}
            margin={{ top: 8, right: 10, left: -18, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gradCompleted} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={gradInProgress} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={gradPending} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
            <XAxis
              dataKey="monthLabel"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Area
              type="monotone"
              dataKey="completed"
              name="Completed"
              stroke="#10b981"
              fill={`url(#${gradCompleted})`}
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="inProgress"
              name="In Progress"
              stroke="#3b82f6"
              fill={`url(#${gradInProgress})`}
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="pending"
              name="Pending"
              stroke="#f59e0b"
              fill={`url(#${gradPending})`}
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (variant === "line") {
    return (
      <div className={heightClassName}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={monthlyTrends}
            margin={{ top: 8, right: 10, left: -18, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
            <XAxis
              dataKey="monthLabel"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Line
              type="monotone"
              dataKey="completed"
              name="Completed"
              stroke="#10b981"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="inProgress"
              name="In Progress"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="pending"
              name="Pending"
              stroke="#f59e0b"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  // "composed"
  return (
    <div className={heightClassName}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={monthlyTrends}
          margin={{ top: 8, right: 10, left: -18, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
          <XAxis
            dataKey="monthLabel"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "11px" }} />
          <Bar
            dataKey="pending"
            name="Pending"
            fill="#f59e0b"
            radius={[4, 4, 0, 0]}
            barSize={12}
          />
          <Bar
            dataKey="inProgress"
            name="In Progress"
            fill="#3b82f6"
            radius={[4, 4, 0, 0]}
            barSize={12}
          />
          <Line
            type="monotone"
            dataKey="completed"
            name="Completed"
            stroke="#10b981"
            strokeWidth={2.5}
            dot={{ r: 3 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
