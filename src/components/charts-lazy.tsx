"use client";

/**
 * Lazy chart entrypoints. Recharts (~400KB) is code-split into its own chunk
 * that loads after the page itself is interactive, so navigations paint
 * instantly and charts stream in with a skeleton. Pure-CSS charts
 * (FunnelChart, MiniBars) stay eager via mini-charts.
 */
import dynamic from "next/dynamic";
import { FunnelChart, MiniBars } from "./mini-charts";

export { FunnelChart, MiniBars };

function ChartSkeleton() {
  return <div className="h-52 w-full animate-pulse rounded-lg bg-muted/40" />;
}

const loading = () => <ChartSkeleton />;

export const TrendAreaChart = dynamic(
  () => import("./charts").then((m) => m.TrendAreaChart),
  { ssr: false, loading },
);
export const DualTrendChart = dynamic(
  () => import("./charts").then((m) => m.DualTrendChart),
  { ssr: false, loading },
);
export const GroupedBarChart = dynamic(
  () => import("./charts").then((m) => m.GroupedBarChart),
  { ssr: false, loading },
);
export const HorizontalBars = dynamic(
  () => import("./charts").then((m) => m.HorizontalBars),
  { ssr: false, loading },
);
export const DonutChart = dynamic(() => import("./charts").then((m) => m.DonutChart), {
  ssr: false,
  loading,
});
export const CorrelationScatter = dynamic(
  () => import("./charts").then((m) => m.CorrelationScatter),
  { ssr: false, loading },
);
