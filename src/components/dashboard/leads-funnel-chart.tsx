"use client";

import * as React from "react";
import { DonutChart } from "@/components/dashboard/donut-chart";

export interface LeadsStageChartItem {
  stage: string;
  count: number;
  fill: string;
}

export function LeadsFunnelChart({ data }: { data: LeadsStageChartItem[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const slices = React.useMemo(
    () =>
      data.map((item) => ({
        name: item.stage,
        value: item.count,
        color: item.fill,
      })),
    [data]
  );

  return (
    <div className="space-y-3">
      <DonutChart
        data={slices}
        centerValue={total}
        centerLabel="Leads"
        unitSingular="lead"
        unitPlural="leads"
        heightClassName="h-[210px] w-full"
        showLegend={false}
      />

      {/* Stage breakdown pills */}
      <div className="flex flex-wrap items-center justify-center gap-2 border-t border-border/50 pt-2.5">
        {data.map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <div
              key={item.stage}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/70 px-2.5 py-0.5 text-[11px]"
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: item.fill }}
              />
              <span className="font-medium text-muted-foreground">
                {item.stage}
              </span>
              <span className="font-semibold text-foreground">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
