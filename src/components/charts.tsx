"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

const AXIS = {
  tick: { fill: "var(--muted-foreground)", fontSize: 10 },
  axisLine: false,
  tickLine: false,
};

/**
 * Measures its own box with a ResizeObserver and hands explicit pixel
 * dimensions to the chart. This replaces Recharts' ResponsiveContainer,
 * which renders (and warns about) a -1×-1 size before its first measure.
 * Charts mount once, at a real size, and resize without warnings.
 */
function ChartShell({
  height,
  children,
}: {
  height: number;
  children: (size: { width: number; height: number }) => React.ReactNode;
}) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      setSize((prev) =>
        Math.abs(prev.width - rect.width) < 0.5 && Math.abs(prev.height - rect.height) < 0.5
          ? prev
          : { width: rect.width, height: rect.height },
      );
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const ready = size.width > 8 && size.height > 8;
  return (
    <div ref={ref} className="w-full" style={{ height }}>
      {ready ? (
        children(size)
      ) : (
        <div className="h-full w-full animate-pulse rounded-lg bg-muted/40" />
      )}
    </div>
  );
}

interface TipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
}

function ChartTip({
  active,
  payload,
  label,
  suffix = "",
  hideLabel = false,
}: {
  active?: boolean;
  payload?: TipPayloadItem[];
  label?: string | number;
  suffix?: string;
  hideLabel?: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-border/80 bg-popover/95 px-2.5 py-2 text-[11px] shadow-xl backdrop-blur">
      {!hideLabel && label !== undefined ? (
        <p className="mb-1 font-medium text-foreground">{label}</p>
      ) : null}
      <div className="space-y-0.5">
        {payload.map((item, index) => (
          <div key={index} className="flex items-center gap-2">
            <span
              className="size-1.5 rounded-full"
              style={{ background: item.color ?? "var(--ams)" }}
            />
            <span className="text-muted-foreground">{item.name}</span>
            <span className="ml-auto font-semibold tabular-nums text-foreground">
              {typeof item.value === "number"
                ? `${item.value}${suffix}`
                : String(item.value ?? "")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function tipRenderer(suffix = "", hideLabel = false) {
  return (props: unknown) => {
    const p = props as { active?: boolean; payload?: TipPayloadItem[]; label?: string | number };
    return (
      <ChartTip
        active={p.active}
        payload={p.payload}
        label={p.label}
        suffix={suffix}
        hideLabel={hideLabel}
      />
    );
  };
}

export function TrendAreaChart({
  data,
  dataKey,
  label = "Rate",
  color = "#3b82f6",
  suffix = "",
  height = 210,
  domain,
  target,
}: {
  data: Array<Record<string, unknown>>;
  dataKey: string;
  label?: string;
  color?: string;
  suffix?: string;
  height?: number;
  domain?: [number, number];
  target?: number;
}) {
  const gradientId = React.useId().replace(/:/g, "");
  return (
    <ChartShell height={height}>
      {({ width, height: chartHeight }) => (
        <AreaChart width={width} height={chartHeight} data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" />
          <YAxis {...AXIS} domain={domain} width={40} />
          <Tooltip content={tipRenderer(suffix)} />
          {typeof target === "number" ? (
            <ReferenceLine
              y={target}
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
              strokeOpacity={0.5}
            />
          ) : null}
          <Area
            type="monotone"
            dataKey={dataKey}
            name={label}
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </ChartShell>
  );
}

export function DualTrendChart({
  data,
  keys,
  height = 230,
}: {
  data: Array<Record<string, unknown>>;
  keys: Array<{ key: string; label: string; color: string }>;
  height?: number;
}) {
  return (
    <ChartShell height={height}>
      {({ width, height: chartHeight }) => (
        <LineChart width={width} height={chartHeight} data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" />
          <YAxis {...AXIS} width={40} />
          <Tooltip content={tipRenderer("%")} />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 10, color: "var(--muted-foreground)" }}
          />
          {keys.map((series) => (
            <Line
              key={series.key}
              type="monotone"
              dataKey={series.key}
              name={series.label}
              stroke={series.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      )}
    </ChartShell>
  );
}

export function GroupedBarChart({
  data,
  keys,
  height = 230,
  suffix = "",
  stacked = false,
}: {
  data: Array<Record<string, unknown>>;
  keys: Array<{ key: string; label: string; color: string }>;
  height?: number;
  suffix?: string;
  stacked?: boolean;
}) {
  return (
    <ChartShell height={height}>
      {({ width, height: chartHeight }) => (
        <BarChart width={width} height={chartHeight} data={data} margin={{ top: 8, right: 6, left: -20, bottom: 0 }} barGap={3}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" {...AXIS} />
          <YAxis {...AXIS} width={42} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.4 }}
            content={tipRenderer(suffix)}
          />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 10, color: "var(--muted-foreground)" }}
          />
          {keys.map((series) => (
            <Bar
              key={series.key}
              dataKey={series.key}
              name={series.label}
              fill={series.color}
              radius={[4, 4, 0, 0]}
              stackId={stacked ? "a" : undefined}
              maxBarSize={30}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      )}
    </ChartShell>
  );
}

export function HorizontalBars({
  data,
  height = 260,
  suffix = "%",
  color = "#3b82f6",
}: {
  data: Array<{ label: string; value: number; second?: number }>;
  height?: number;
  suffix?: string;
  color?: string;
}) {
  return (
    <ChartShell height={height}>
      {({ width, height: chartHeight }) => (
        <BarChart
          width={width}
          height={chartHeight}
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 12, left: 2, bottom: 0 }}
          barGap={2}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
          <XAxis type="number" {...AXIS} hide />
          <YAxis type="category" dataKey="label" {...AXIS} width={58} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.4 }}
            content={tipRenderer(suffix)}
          />
          <Bar dataKey="value" name="Value" fill={color} radius={[0, 4, 4, 0]} maxBarSize={14} isAnimationActive={false} />
          {data.some((d) => typeof d.second === "number") ? (
            <Bar
              dataKey="second"
              name="Average grade"
              fill="#8b5cf6"
              radius={[0, 4, 4, 0]}
              maxBarSize={14}
              isAnimationActive={false}
            />
          ) : null}
        </BarChart>
      )}
    </ChartShell>
  );
}

export function DonutChart({
  data,
  height = 170,
  centerLabel,
  centerValue,
}: {
  data: Array<{ name: string; value: number; color: string }>;
  height?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0) || 1;
  return (
    <div className="relative">
      <ChartShell height={height}>
        {({ width, height: chartHeight }) => (
          <PieChart width={width} height={chartHeight}>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={2}
              strokeWidth={0}
              isAnimationActive={false}
            >
              {data.map((item) => (
                <Cell key={item.name} fill={item.color} />
              ))}
            </Pie>
            <Tooltip content={tipRenderer()} />
          </PieChart>
        )}
      </ChartShell>
      {centerValue ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular-nums">{centerValue}</span>
          {centerLabel ? (
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {centerLabel}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        {data.map((item) => (
          <span key={item.name} className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
            <span className="size-1.5 rounded-full" style={{ background: item.color }} />
            {item.name}
            <span className="font-semibold tabular-nums text-foreground">
              {Math.round((item.value / total) * 100)}%
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function CorrelationScatter({
  points,
  height = 300,
  color = "#3b82f6",
}: {
  points: Array<{ name: string; attendance: number; grade: number; gpa: number }>;
  height?: number;
  color?: string;
}) {
  const data = points.map((p) => ({ ...p, z: Math.max(1, p.gpa) * 12 }));
  return (
    <ChartShell height={height}>
      {({ width, height: chartHeight }) => (
        <ScatterChart width={width} height={chartHeight} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            type="number"
            dataKey="attendance"
            name="Attendance"
            domain={[50, 100]}
            {...AXIS}
            tickFormatter={(value) => `${value}%`}
          />
          <YAxis
            type="number"
            dataKey="grade"
            name="Grade"
            domain={[30, 100]}
            {...AXIS}
            width={40}
          />
          <ZAxis type="number" dataKey="z" range={[30, 130]} />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const point = payload[0]?.payload as
                | { name: string; attendance: number; grade: number; gpa: number }
                | undefined;
              if (!point) return null;
              return (
                <div className="rounded-lg border border-border/80 bg-popover/95 px-2.5 py-2 text-[11px] shadow-xl backdrop-blur">
                  <p className="mb-1 font-medium">{point.name}</p>
                  <p className="text-muted-foreground">
                    Attendance <span className="font-semibold text-foreground">{point.attendance}%</span>
                  </p>
                  <p className="text-muted-foreground">
                    Grade <span className="font-semibold text-foreground">{point.grade}%</span> · GPA{" "}
                    <span className="font-semibold text-foreground">{point.gpa.toFixed(2)}</span>
                  </p>
                </div>
              );
            }}
          />
          <Scatter data={data} fill={color} fillOpacity={0.55} stroke={color} isAnimationActive={false} />
        </ScatterChart>
      )}
    </ChartShell>
  );
}
