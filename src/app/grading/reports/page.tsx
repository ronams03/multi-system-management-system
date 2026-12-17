"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Award,
  BarChart3,
  Download,
  GraduationCap,
  TrendingUp,
  Users,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { atRiskStudents, courseComparison, gradeDistribution } from "@/lib/analytics";
import { formatPercent } from "@/lib/format";
import {
  Avatar,
  GlassStat,
  KpiCard,
  PageHero,
  ProgressBar,
  SectionCard,
  StatusPill,
  accentHex,
} from "@/components/common";
import { DonutChart, GroupedBarChart, HorizontalBars } from "@/components/charts-lazy";
import { AnimatedValue } from "@/components/animated";
import { Button } from "@/components/ui/button";

export default function GradingReportsPage() {
  const { data } = useData();
  const distribution = gradeDistribution(data);
  const comparison = courseComparison(data);
  const risk = atRiskStudents(data);
  const graded = data.students.filter((student) => student.gpa > 0);
  const averageGpa = graded.reduce((sum, student) => sum + student.gpa, 0) / (graded.length || 1);
  const passing = graded.filter((student) => student.gpa >= 2).length;
  const honours = graded.filter((student) => student.gpa >= 3.5).length;
  const abShare = distribution[0].count + distribution[1].count;
  const abPercent = (abShare / (data.students.length || 1)) * 100;
  const bestCourse = [...comparison].sort((a, b) => b.average - a.average)[0];

  const exportReport = () => {
    const rows = [
      ["Course", "Instructor", "Enrolled", "Average", "Attendance"],
      ...comparison.map((row) => [
        row.code,
        row.course.instructor,
        String(row.enrolled),
        `${row.average}%`,
        `${row.attendance}%`,
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "grading-performance.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Performance report exported", { description: `${comparison.length} courses · CSV` });
  };

  const exportDeansSummary = () => {
    const rows = [
      ["Dean's summary — academic performance"],
      ["Generated", new Date().toISOString()],
      [],
      ["Average GPA", averageGpa.toFixed(2)],
      ["Passing students", `${passing} of ${graded.length}`],
      ["Honours students", String(honours)],
      ["A/B share %", abPercent.toFixed(1)],
      [],
      ["Course", "Instructor", "Enrolled", "Average", "Attendance"],
      ...comparison.map((row) => [
        row.code,
        row.course.instructor,
        String(row.enrolled),
        `${row.average}%`,
        `${row.attendance}%`,
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "deans-summary.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Dean's summary exported", { description: `${comparison.length} courses · CSV` });
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="gms"
        eyebrow="Grading · performance"
        title="See the shape of the cohort."
        description="Grade distribution, course-level averages and the at-risk queue — the signals academic leadership needs in one place."
        image={MODULES.grading.image}
        actions={
          <>
            <Button size="sm" onClick={exportReport}>
              <Download className="size-3.5" /> Export report
            </Button>
            <Button variant="outline" size="sm" onClick={exportDeansSummary}>
              <Award className="size-3.5" /> Dean's summary
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/grading">
                Gradebook <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Average GPA" value={averageGpa.toFixed(2)} accent="gms" />
          <GlassStat label="A / B share" value={formatPercent(abPercent, 0)} accent="success" />
          <GlassStat label="Honours" value={honours} accent="ems" />
          <GlassStat label="At risk" value={risk.length} accent="danger" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Cohort GPA"
          value={averageGpa.toFixed(2)}
          hint={`${graded.length} graded students`}
          icon={<GraduationCap className="size-3.5" />}
          accent="gms"
          spark={comparison.map((row) => row.average)}
        />
        <KpiCard
          label="Pass rate"
          value={formatPercent((passing / (graded.length || 1)) * 100, 0)}
          hint={`${passing} of ${graded.length} at GPA 2.00+`}
          icon={<TrendingUp className="size-3.5" />}
          accent="success"
        />
        <KpiCard
          label="A / B grades"
          value={abShare}
          hint={`${formatPercent(abPercent, 0)} of the cohort`}
          icon={<BarChart3 className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="At-risk students"
          value={risk.length}
          hint="GPA below 2.30 or attendance under 80%"
          icon={<Users className="size-3.5" />}
          accent="danger"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard title="Grade distribution" description="Weighted averages across all courses" accent="gms">
          <DonutChart
            data={distribution.map((bucket) => ({
              name: bucket.grade,
              value: bucket.count,
              color: bucket.color,
            }))}
            centerValue={averageGpa.toFixed(2)}
            centerLabel="Avg GPA"
            height={160}
          />
          <div className="mt-3 space-y-1.5 border-t border-border/60 pt-2">
            {distribution.map((bucket) => (
              <div key={bucket.grade} className="flex items-center justify-between text-[10px]">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="size-1.5 rounded-full" style={{ background: bucket.color }} />
                  {bucket.grade} band
                </span>
                <span className="font-semibold tabular-nums">{bucket.count}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-2"
          title="Attendance vs. performance"
          description="Course-level averages side by side"
          accent="gms"
        >
          <GroupedBarChart
            data={comparison.map((row) => ({
              label: row.code,
              attendance: Number(row.attendance.toFixed(1)),
              grade: Number(row.average.toFixed(1)),
            }))}
            keys={[
              { key: "attendance", label: "Attendance", color: accentHex("ams") },
              { key: "grade", label: "Average grade", color: accentHex("gms") },
            ]}
            suffix="%"
            height={240}
          />
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Course averages"
          description={`Best performer: ${bestCourse?.code ?? "—"} at ${formatPercent(bestCourse?.average ?? 0)}`}
          accent="gms"
        >
          <HorizontalBars
            data={comparison.map((row) => ({ label: row.code, value: row.average }))}
            suffix="%"
            color={accentHex("gms")}
            height={250}
          />
        </SectionCard>

        <SectionCard title="At-risk queue" description="Lowest GPA first" accent="danger">
          <div className="space-y-2.5">
            {risk.slice(0, 6).map((student) => (
              <div key={student.id} className="flex items-center gap-2">
                <Avatar name={student.name} tone={student.avatarTone} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium">{student.name}</p>
                  <ProgressBar
                    value={(student.gpa / 4) * 100}
                    accent={student.gpa < 2 ? "danger" : "warning"}
                    className="mt-1"
                  />
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold tabular-nums">{student.gpa.toFixed(2)}</p>
                  <p className="text-[9px] tabular-nums text-muted-foreground">
                    {student.attendanceRate.toFixed(0)}%
                  </p>
                </div>
              </div>
            ))}
            {risk.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                No students at risk.
              </p>
            ) : null}
          </div>
          <Button asChild variant="outline" size="sm" className="mt-3 w-full">
            <Link href="/students?risk=1">Open intervention queue</Link>
          </Button>
        </SectionCard>
      </div>

      <SectionCard
        title="Standing breakdown"
        description="Distribution of academic standing across the cohort"
        accent="gms"
      >
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Honours", value: honours, tone: "success" as const, hint: "GPA 3.50+" },
            { label: "Good standing", value: passing - honours, tone: "ams" as const, hint: "GPA 2.00–3.49" },
            { label: "Probation", value: graded.length - passing, tone: "warning" as const, hint: "GPA below 2.00" },
            { label: "Ungraded", value: data.students.length - graded.length, tone: "neutral" as const, hint: "No scores yet" },
          ].map((bucket) => (
            <div key={bucket.label} className="rounded-xl border border-border/60 bg-muted/20 p-3">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {bucket.label}
                </p>
                <StatusPill status={bucket.tone === "neutral" ? "draft" : bucket.tone} label={bucket.hint} />
              </div>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                <AnimatedValue value={bucket.value} duration={1200} />
              </p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}