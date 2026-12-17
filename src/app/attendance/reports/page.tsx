"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowUpRight, BarChart3, Download, FileSpreadsheet, TrendingUp } from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import {
  attendanceHeatmap,
  attendanceSummary,
  courseComparison,
  dailyAttendanceSeries,
} from "@/lib/analytics";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  GlassStat,
  KpiCard,
  PageHero,
  ProgressBar,
  SectionCard,
  accentBar,
  accentHex,
} from "@/components/common";
import { DonutChart, HorizontalBars, TrendAreaChart } from "@/components/charts-lazy";
import { Button } from "@/components/ui/button";

function heatClass(rate: number | null) {
  if (rate === null) return "bg-muted/40 text-transparent";
  if (rate >= 95) return "bg-success text-white";
  if (rate >= 90) return "bg-success/60 text-foreground dark:text-white";
  if (rate >= 85) return "bg-warning/65 text-foreground";
  if (rate >= 80) return "bg-warning/85 text-foreground";
  return "bg-destructive/75 text-white";
}

export default function AttendanceReportsPage() {
  const { data, sessionDate, addNotification } = useData();
  const summary = attendanceSummary(data.attendance);
  const today = attendanceSummary(
    data.attendance.filter((record) => record.date === sessionDate),
  );
  const series = dailyAttendanceSeries(data, 14);
  const heatmap = attendanceHeatmap(data, 10);
  const comparison = courseComparison(data);

  const methods = [
    { name: "QR", value: data.attendance.filter((record) => record.method === "qr").length, color: accentHex("ams") },
    { name: "Biometric", value: data.attendance.filter((record) => record.method === "biometric").length, color: accentHex("gms") },
    { name: "Manual", value: data.attendance.filter((record) => record.method === "manual").length, color: accentHex("neutral") },
  ];
  const methodTotal = methods.reduce((sum, method) => sum + method.value, 0);

  const exportReport = () => {
    const rows = [
      ["Course", "Enrolled", "Capacity", "Attendance rate", "Average grade"],
      ...comparison.map((row) => [
        row.code,
        String(row.enrolled),
        String(row.capacity),
        `${row.attendance}%`,
        `${row.average}%`,
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `attendance-report-${sessionDate}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Attendance report exported", { description: `${comparison.length} courses · CSV` });
  };

  const lowCourses = [...comparison].sort((a, b) => a.attendance - b.attendance).slice(0, 4);

  return (
    <div className="space-y-4">
      <PageHero
        module="ams"
        eyebrow="Attendance · reporting"
        title="Turn presence into decisions."
        description="Term-level attendance analytics with course comparisons, a session heatmap and check-in channel mix. Export a clean report for the registrar."
        image={MODULES.attendance.image}
        actions={
          <>
            <Button size="sm" onClick={exportReport}>
              <Download className="size-3.5" /> Export report
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                addNotification({
                  title: "Attendance report scheduled",
                  detail: `PDF copy for ${comparison.length} courses will be sent to the registrar`,
                  kind: "info",
                  module: "attendance",
                });
                toast.success("Report scheduled", { description: "A PDF copy will be sent to the registrar" });
              }}
            >
              <FileSpreadsheet className="size-3.5" /> Schedule PDF
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/attendance/sessions">
                Session log <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Records" value={summary.total.toLocaleString()} accent="ams" />
          <GlassStat label="Term rate" value={formatPercent(summary.rate)} accent="success" />
          <GlassStat label="Today" value={formatPercent(today.rate)} accent="warning" />
          <GlassStat label="Courses" value={data.courses.length} accent="gms" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Term average"
          value={formatPercent(summary.rate)}
          hint={`${summary.present + summary.late} present of ${summary.total} check-ins`}
          icon={<TrendingUp className="size-3.5" />}
          accent="ams"
          delta={Number((today.rate - summary.rate).toFixed(1))}
          spark={series.map((point) => point.rate)}
        />
        <KpiCard
          label="Late rate"
          value={formatPercent(summary.total ? (summary.late / summary.total) * 100 : 0)}
          hint={`${summary.late} late arrivals this term`}
          icon={<BarChart3 className="size-3.5" />}
          accent="warning"
        />
        <KpiCard
          label="Absence rate"
          value={formatPercent(summary.total ? (summary.absent / summary.total) * 100 : 0)}
          hint={`${summary.absent} unexcused absences`}
          icon={<BarChart3 className="size-3.5" />}
          accent="danger"
        />
        <KpiCard
          label="Digital check-ins"
          value={formatPercent(
            methodTotal ? ((methods[0].value + methods[1].value) / methodTotal) * 100 : 0,
          )}
          hint={`QR + biometric of ${methodTotal.toLocaleString()} records`}
          icon={<BarChart3 className="size-3.5" />}
          accent="gms"
        />
      </div>

      <SectionCard
        title="Presence trend"
        description="Daily rate across the last 14 tracked sessions"
        accent="ams"
      >
        <TrendAreaChart
          data={series}
          dataKey="rate"
          label="Attendance rate"
          color={accentHex("ams")}
          suffix="%"
          domain={[60, 100]}
          target={90}
          height={240}
        />
      </SectionCard>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Attendance heatmap"
          description="Course × session presence rate · darker is lower"
          accent="ams"
          action={
            <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
              <span className="size-2.5 rounded-sm bg-destructive/75" /> Low
              <span className="ml-1 size-2.5 rounded-sm bg-warning/70" />
              <span className="size-2.5 rounded-sm bg-success/60" />
              <span className="size-2.5 rounded-sm bg-success" /> High
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0.5 text-[10px]">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-card pr-2 text-left font-medium text-muted-foreground">
                    Course
                  </th>
                  {heatmap.dates.map((dateItem) => (
                    <th key={dateItem} className="px-1 pb-1 text-center font-medium text-muted-foreground">
                      {new Date(`${dateItem}T00:00:00Z`).toLocaleDateString("en-US", {
                        month: "numeric",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmap.rows.map((row) => (
                  <tr key={row.course.id}>
                    <td className="sticky left-0 whitespace-nowrap bg-card py-0.5 pr-2 font-medium">
                      {row.course.code}
                    </td>
                    {row.cells.map((rate, index) => (
                      <td key={index} className="p-0">
                        <div
                          className={cn(
                            "flex h-6 min-w-7 items-center justify-center rounded-sm text-[9px] font-semibold tabular-nums",
                            heatClass(rate),
                          )}
                          title={`${row.course.code} · ${heatmap.dates[index]} · ${rate ?? "—"}%`}
                        >
                          {rate === null ? "" : Math.round(rate)}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Check-in channels" description="All records this term" accent="ams">
          <DonutChart
            data={methods}
            centerValue={methodTotal.toLocaleString()}
            centerLabel="Records"
            height={160}
          />
          <div className="mt-2 space-y-1.5 border-t border-border/60 pt-2">
            {methods.map((method) => (
              <div key={method.name} className="flex items-center justify-between text-[10px]">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="size-1.5 rounded-full" style={{ background: method.color }} />
                  {method.name}
                </span>
                <span className="font-semibold tabular-nums">{method.value}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Course comparison"
          description="Attendance rate by course · target 90%"
          accent="ams"
        >
          <HorizontalBars
            data={comparison.map((row) => ({ label: row.code, value: row.attendance }))}
            suffix="%"
            color={accentHex("ams")}
            height={250}
          />
        </SectionCard>

        <SectionCard title="Watchlist" description="Courses furthest from target" accent="danger">
          <div className="space-y-3">
            {lowCourses.map((row) => (
              <div key={row.course.id}>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-medium">{row.course.code}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatPercent(row.attendance)} · {row.enrolled} enrolled
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <ProgressBar
                    value={row.attendance}
                    accent={row.attendance < 80 ? "danger" : "warning"}
                    className="flex-1"
                  />
                  <span className={cn("size-1.5 rounded-full", accentBar.danger)} />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 rounded-lg bg-warning/8 px-2.5 py-2 text-[10px] leading-relaxed text-muted-foreground">
            {lowCourses.length} courses are below the 90% institutional target. Attendance alerts
            are routed to their instructors.
          </p>
        </SectionCard>
      </div>
    </div>
  );
}