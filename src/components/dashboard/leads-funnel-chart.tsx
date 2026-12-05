"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface LeadsStageChartItem {
  stage: string;
  count: number;
  fill: string;
}

const GRADIENT_MAP: Record<
  string,
  { id: string; top: string; bottom: string }
> = {
  "New Leads": { id: "grad-new", top: "#18181b", bottom: "#3f3f46" },
  "Follow Up": { id: "grad-followup", top: "#f59e0b", bottom: "#d97706" },
  "Sent to Account": { id: "grad-account", top: "#52525b", bottom: "#71717a" },
  Converted: { id: "grad-converted", top: "#10b981", bottom: "#059669" },
  Lost: { id: "grad-lost", top: "#ef4444", bottom: "#dc2626" },
};

export function LeadsFunnelChart({ data }: { data: LeadsStageChartItem[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <div className="space-y-3">
      <div className="h-[210px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 24, right: 12, left: -20, bottom: 4 }}
            barCategoryGap="24%"
          >
            <defs>
              {Object.values(GRADIENT_MAP).map((g) => (
                <linearGradient key={g.id} id={g.id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={g.top} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={g.bottom} stopOpacity={0.75} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="currentColor"
              className="text-border/50"
            />
            <XAxis
              dataKey="stage"
              tick={{ fontSize: 11, fontWeight: 500 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
            <YAxis
              allowDecimals={false}
              domain={[0, (max: number) => Math.max(max + 1, 2)]}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
            <Tooltip
              cursor={{ fill: "rgba(120,120,120,0.06)", radius: 10 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const item = payload[0].payload as LeadsStageChartItem;
                const pct =
                  total > 0 ? Math.round((item.count / total) * 100) : 0;
                return (
                  <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                    <div className="flex items-center gap-2 font-semibold">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: item.fill }}
                      />
                      <span>{item.stage}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      <span className="font-bold text-foreground">
                        {item.count}
                      </span>{" "}
                      {item.count === 1 ? "lead" : "leads"} ({pct}%)
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="count"
              name="Leads"
              radius={[10, 10, 4, 4]}
              maxBarSize={48}
              background={{ fill: "rgba(120,120,120,0.07)", radius: 10 }}
            >
              {data.map((entry) => {
                const grad = GRADIENT_MAP[entry.stage];
                return (
                  <Cell
                    key={entry.stage}
                    fill={grad ? `url(#${grad.id})` : entry.fill}
                  />
                );
              })}
              <LabelList
                dataKey="count"
                position="top"
                offset={6}
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  fill: "currentColor",
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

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
