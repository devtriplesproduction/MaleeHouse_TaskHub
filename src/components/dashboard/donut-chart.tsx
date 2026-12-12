"use client";

import * as React from "react";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export interface DonutChartSlice {
  name: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  data: DonutChartSlice[];
  centerValue?: number | string;
  centerLabel?: string;
  unitSingular?: string;
  unitPlural?: string;
  heightClassName?: string;
  showLegend?: boolean;
}

export function DonutChart({
  data,
  centerValue,
  centerLabel = "Total",
  unitSingular = "item",
  unitPlural = "items",
  heightClassName = "h-[230px] w-full",
  showLegend = true,
}: DonutChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const activeSlices = data.filter((item) => item.value > 0);
  const displayCenterValue = centerValue ?? total;
  const isEmpty = total === 0;

  const pieData = isEmpty
    ? [{ name: "No data", value: 1, color: "var(--muted)" }]
    : activeSlices;

  return (
    <div className={`relative ${heightClassName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={pieData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy={showLegend ? "46%" : "50%"}
            innerRadius="56%"
            outerRadius="80%"
            paddingAngle={!isEmpty && activeSlices.length > 1 ? 3 : 0}
            cornerRadius={isEmpty ? 0 : 4}
            stroke="none"
            isAnimationActive={!isEmpty}
          >
            {pieData.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          {!isEmpty && (
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const item = payload[0].payload as DonutChartSlice;
                const pct =
                  total > 0 ? Math.round((item.value / total) * 100) : 0;
                return (
                  <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                    <div className="flex items-center gap-2 font-semibold">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.name}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      <span className="font-bold text-foreground">
                        {item.value}
                      </span>{" "}
                      {item.value === 1 ? unitSingular : unitPlural} ({pct}%)
                    </p>
                  </div>
                );
              }}
            />
          )}
          {showLegend && !isEmpty && (
            <Legend
              verticalAlign="bottom"
              height={28}
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: "11px" }}
            />
          )}
        </PieChart>
      </ResponsiveContainer>

      <div
        className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center ${
          showLegend && !isEmpty ? "pb-7" : ""
        }`}
      >
        <span className="text-xl font-bold leading-none text-foreground">
          {displayCenterValue}
        </span>
        <span className="mt-1 text-[11px] font-medium text-muted-foreground">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}
