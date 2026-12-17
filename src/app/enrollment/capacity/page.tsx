"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Download,
  Layers,
  Minus,
  Plus,
  Users,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { courseComparison } from "@/lib/analytics";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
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
import { HorizontalBars } from "@/components/charts-lazy";
import { Button } from "@/components/ui/button";

export default function EnrollmentCapacityPage() {
  const { data, updateCourse, advanceApplication, createCourse } = useData();

  const addSection = (course: (typeof data.courses)[number]) => {
    let suffix = "B";
    let code = `${course.code}-${suffix}`;
    while (data.courses.some((c) => c.code === code)) {
      suffix = String.fromCharCode(suffix.charCodeAt(0) + 1);
      code = `${course.code}-${suffix}`;
    }
    const created = createCourse({
      code,
      title: course.title,
      instructor: course.instructor,
      department: course.department,
      credits: course.credits,
      capacity: course.capacity,
      schedule: course.schedule,
      room: course.room,
      color: course.color,
    });
    toast.success(`Section created · ${created.code}`, {
      description: `Mirror of ${course.code} · ${course.capacity} seats · ${course.room}`,
    });
  };

  const exportCapacity = () => {
    const rows = [
      ["Course", "Title", "Department", "Instructor", "Enrolled", "Capacity", "Utilization %", "Open seats"],
      ...comparison.map((row) => [
        row.course.code,
        row.course.title,
        row.course.department,
        row.course.instructor,
        String(row.enrolled),
        String(row.capacity),
        row.capacity ? ((row.enrolled / row.capacity) * 100).toFixed(1) : "0",
        String(Math.max(0, row.capacity - row.enrolled)),
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "capacity-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Capacity report exported", { description: `${comparison.length} courses · CSV` });
  };
  const comparison = courseComparison(data);
  const totalCapacity = comparison.reduce((sum, row) => sum + row.capacity, 0);
  const totalSeats = comparison.reduce((sum, row) => sum + row.enrolled, 0);
  const utilization = totalCapacity ? (totalSeats / totalCapacity) * 100 : 0;
  const nearCapacity = comparison.filter((row) => row.enrolled / row.capacity >= 0.95);
  const openSeats = comparison.reduce(
    (sum, row) => sum + Math.max(0, row.capacity - row.enrolled),
    0,
  );
  const waitlisted = data.applications.filter((application) => application.stage === "waitlisted");

  const byDepartment = React.useMemo(() => {
    const map = new Map<string, { enrolled: number; capacity: number }>();
    for (const row of comparison) {
      const current = map.get(row.course.department) ?? { enrolled: 0, capacity: 0 };
      current.enrolled += row.enrolled;
      current.capacity += row.capacity;
      map.set(row.course.department, current);
    }
    return [...map.entries()]
      .map(([label, value]) => ({
        label,
        value: value.capacity ? Math.round((value.enrolled / value.capacity) * 100) : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [comparison]);

  return (
    <div className="space-y-4">
      <PageHero
        module="ems"
        eyebrow="Enrollment · capacity planning"
        title="Know where the seats run out."
        description="Course-level capacity, utilization by department and the live waitlist — the plan for sections, rooms and faculty allocation."
        image={MODULES.enrollment.image}
        actions={
          <>
            <Button
              size="sm"
              onClick={() => {
                const target = nearCapacity[0]?.course ?? comparison[0]?.course;
                if (target) addSection(target);
              }}
            >
              <Plus className="size-3.5" /> Open section
            </Button>
            <Button variant="outline" size="sm" onClick={exportCapacity}>
              <Download className="size-3.5" /> Export
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/courses">
                Courses <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Seats" value={totalCapacity.toLocaleString()} accent="ems" />
          <GlassStat label="Filled" value={totalSeats} accent="ams" />
          <GlassStat label="Utilization" value={formatPercent(utilization, 0)} accent="warning" />
          <GlassStat label="Waitlist" value={waitlisted.length} accent="danger" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Seats filled"
          value={`${totalSeats}/${totalCapacity}`}
          hint={`${openSeats} seats still available`}
          icon={<Layers className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="Utilization"
          value={formatPercent(utilization, 0)}
          hint="Across all active courses"
          icon={<Building2 className="size-3.5" />}
          accent="warning"
          spark={comparison.map((row) => (row.enrolled / row.capacity) * 100)}
        />
        <KpiCard
          label="Near capacity"
          value={nearCapacity.length}
          hint="Courses at 95% or above"
          icon={<AlertTriangle className="size-3.5" />}
          accent="danger"
        />
        <KpiCard
          label="Waitlisted"
          value={waitlisted.length}
          hint="Applicants awaiting a seat"
          icon={<Users className="size-3.5" />}
          accent="ams"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Course capacity"
          description="Seats filled per course · live from the shared roster"
          accent="ems"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {comparison.map((row) => {
              const percent = row.capacity ? (row.enrolled / row.capacity) * 100 : 0;
              return (
                <div
                  key={row.course.id}
                  className="rounded-xl border border-border/60 bg-muted/20 p-3 transition-colors hover:border-border"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold">{row.course.code}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{row.course.title}</p>
                    </div>
                    <StatusPill
                      status={percent >= 95 ? "high" : percent >= 80 ? "medium" : "active"}
                      label={percent >= 95 ? "Waitlist" : percent >= 80 ? "Filling" : "Open"}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px]">
                    <span className="text-muted-foreground">{row.course.instructor}</span>
                    <span className="font-semibold tabular-nums">
                      {row.enrolled}/{row.capacity}
                    </span>
                  </div>
                  <ProgressBar
                    value={percent}
                    accent={percent >= 95 ? "danger" : percent >= 80 ? "warning" : "ems"}
                    className="mt-1.5"
                  />
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[9px] uppercase tracking-wide text-muted-foreground">Capacity</span>
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="xs"
                        variant="outline"
                        className="h-5 w-5 p-0"
                        disabled={row.capacity <= row.enrolled}
                        onClick={() => updateCourse(row.course.id, { capacity: Math.max(row.enrolled, row.capacity - 1) })}
                        title="Decrease capacity"
                      >
                        <Minus className="size-3" />
                      </Button>
                      <span className="min-w-6 text-center text-[10px] font-semibold tabular-nums">{row.capacity}</span>
                      <Button
                        size="xs"
                        variant="outline"
                        className="h-5 w-5 p-0"
                        onClick={() => updateCourse(row.course.id, { capacity: row.capacity + 1 })}
                        title="Increase capacity"
                      >
                        <Plus className="size-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        <div className="space-y-3">
          <SectionCard title="Department load" description="Utilization by department" accent="ems">
            <HorizontalBars
              data={byDepartment}
              suffix="%"
              color={accentHex("ems")}
              height={Math.max(180, byDepartment.length * 34)}
            />
          </SectionCard>

          <SectionCard title="Waitlist" description="Applicants awaiting capacity" accent="danger">
            <div className="space-y-2">
              {waitlisted.slice(0, 5).map((application) => (
                <div key={application.id} className="flex items-center gap-2">
                  <Avatar name={application.name} tone={application.name.length % 6} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium">{application.name}</p>
                    <p className="truncate text-[9px] text-muted-foreground">{application.program}</p>
                  </div>
                  <span className="text-[10px] font-semibold tabular-nums">{application.score}</span>
                  <Button
                    size="xs"
                    className="h-6 shrink-0 px-2 text-[9px]"
                    onClick={() => {
                      advanceApplication(application.id, "enrolled");
                      toast.success(`Promoted to enrolled · ${application.name}`, {
                        description: "A student record was created across all systems.",
                      });
                    }}
                  >
                    Promote
                  </Button>
                </div>
              ))}
              {waitlisted.length === 0 ? (
                <p className="py-4 text-center text-[11px] text-muted-foreground">No one is waitlisted.</p>
              ) : null}
            </div>
            <Button asChild variant="outline" size="sm" className="mt-3 w-full">
              <Link href="/enrollment/applications">Manage waitlist</Link>
            </Button>
          </SectionCard>
        </div>
      </div>

      <SectionCard
        title="Near-capacity watchlist"
        description="Courses that may need an additional section"
        accent="warning"
      >
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {nearCapacity.map((row) => {
            const percent = (row.enrolled / row.capacity) * 100;
            return (
              <div key={row.course.id} className="rounded-xl border border-warning/25 bg-warning/6 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold">{row.course.code}</p>
                  <span className="text-[10px] font-semibold tabular-nums text-warning">
                    {Math.round(percent)}%
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {row.enrolled} of {row.capacity} seats · {row.course.room}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <ProgressBar value={percent} accent="warning" className="flex-1" />
                  <Button
                    size="xs"
                    variant="outline"
                    className="h-6"
                    onClick={() => addSection(row.course)}
                  >
                    Add section
                  </Button>
                </div>
              </div>
            );
          })}
          {nearCapacity.length === 0 ? (
            <p className={cn("col-span-full py-6 text-center text-[11px] text-muted-foreground")}>
              Every course has comfortable headroom.
            </p>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}