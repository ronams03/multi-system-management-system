"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  XCircle,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { attendanceSummary, dailyAttendanceSeries } from "@/lib/analytics";
import { formatDay, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  EmptyState,
  GlassStat,
  KpiCard,
  PageHero,
  ProgressBar,
  SectionCard,
  accentHex,
} from "@/components/common";
import { TrendAreaChart } from "@/components/charts-lazy";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function AttendanceSessionsPage() {
  const { data, sessionDate, bulkMark } = useData();
  const [selectedDate, setSelectedDate] = React.useState(sessionDate);
  const [courseId, setCourseId] = React.useState(data.courses[0]?.id ?? "");

  const sessions = React.useMemo(() => {
    const dates = [...new Set(data.attendance.map((record) => record.date))].sort().reverse();
    return dates.map((date) => {
      const records = data.attendance.filter((record) => record.date === date);
      return {
        date,
        summary: attendanceSummary(records),
        courseCount: new Set(records.map((record) => record.courseId)).size,
      };
    });
  }, [data.attendance]);

  const selected = sessions.find((session) => session.date === selectedDate) ?? sessions[0];
  const series = React.useMemo(() => dailyAttendanceSeries(data, 14), [data]);
  const overall = attendanceSummary(data.attendance);
  const best = [...sessions].sort((a, b) => b.summary.rate - a.summary.rate)[0];
  const absences = sessions.reduce((sum, session) => sum + session.summary.absent, 0);

  const courseRows = React.useMemo(() => {
    if (!selected) return [];
    return data.courses
      .map((course) => {
        const records = data.attendance.filter(
          (record) => record.date === selected.date && record.courseId === course.id,
        );
        return { course, summary: attendanceSummary(records) };
      })
      .filter((row) => row.summary.total > 0);
  }, [data.attendance, data.courses, selected]);

  const selectedCourseRows = courseRows;
  const course = data.courses.find((option) => option.id === courseId) ?? data.courses[0];

  const markAllPresent = () => {
    if (!selected) return;
    const roster = data.students.filter((student) =>
      student.enrolledCourseIds.includes(course.id),
    ).length;
    bulkMark({ courseId: course.id, date: selected.date, status: "present", method: "manual" });
    toast.success(`${roster} students marked present`, {
      description: `${course.code} · ${formatDay(selected.date)}`,
    });
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="ams"
        eyebrow="Attendance · session log"
        title="A complete record of every class."
        description="Browse each tracked session, inspect the course-by-course breakdown and correct a register in one click from the shared store."
        image={MODULES.attendance.image}
        actions={
          <>
            <Button size="sm" onClick={markAllPresent}>
              <CheckCheck className="size-3.5" /> Mark course present
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                toast.success("Session log exported", { description: `${sessions.length} sessions · CSV` })
              }
            >
              <Download className="size-3.5" /> Export log
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/attendance">
                Live register <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Sessions" value={sessions.length} accent="ams" />
          <GlassStat label="Term rate" value={formatPercent(overall.rate)} accent="success" />
          <GlassStat label="Absences" value={absences} accent="danger" />
          <GlassStat label="Best session" value={best ? formatPercent(best.summary.rate) : "—"} accent="gms" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Tracked sessions"
          value={sessions.length}
          hint={`${overall.total.toLocaleString()} attendance records`}
          icon={<CalendarDays className="size-3.5" />}
          accent="ams"
        />
        <KpiCard
          label="Average presence"
          value={formatPercent(overall.rate)}
          hint="Across every course and session"
          icon={<CheckCircle2 className="size-3.5" />}
          accent="success"
          spark={series.map((point) => point.rate)}
        />
        <KpiCard
          label="Late arrivals"
          value={overall.late}
          hint={`${formatPercent(overall.total ? (overall.late / overall.total) * 100 : 0)} of check-ins`}
          icon={<Clock className="size-3.5" />}
          accent="warning"
        />
        <KpiCard
          label="Unexcused absences"
          value={overall.absent}
          hint={`${overall.excused} excused absences`}
          icon={<XCircle className="size-3.5" />}
          accent="danger"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Session history"
          description={`${sessions.length} tracked sessions · newest first`}
          accent="ams"
          contentClassName="p-0"
        >
          <div className="max-h-[460px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[10px] uppercase tracking-wide">Session</TableHead>
                  <TableHead className="text-center text-[10px] uppercase tracking-wide">Courses</TableHead>
                  <TableHead className="hidden text-center text-[10px] uppercase tracking-wide sm:table-cell">
                    Present
                  </TableHead>
                  <TableHead className="hidden text-center text-[10px] uppercase tracking-wide sm:table-cell">
                    Late
                  </TableHead>
                  <TableHead className="text-center text-[10px] uppercase tracking-wide">Absent</TableHead>
                  <TableHead className="min-w-[120px] text-[10px] uppercase tracking-wide">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((session) => (
                  <TableRow
                    key={session.date}
                    onClick={() => setSelectedDate(session.date)}
                    className={cn(
                      "cursor-pointer text-[11px]",
                      selected?.date === session.date && "bg-ams/5",
                    )}
                  >
                    <TableCell className="py-2 font-medium">{formatDay(session.date)}</TableCell>
                    <TableCell className="text-center text-[10px] tabular-nums text-muted-foreground">
                      {session.courseCount}
                    </TableCell>
                    <TableCell className="hidden text-center text-[10px] tabular-nums text-success sm:table-cell">
                      {session.summary.present}
                    </TableCell>
                    <TableCell className="hidden text-center text-[10px] tabular-nums text-warning sm:table-cell">
                      {session.summary.late}
                    </TableCell>
                    <TableCell className="text-center text-[10px] tabular-nums text-destructive">
                      {session.summary.absent}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={session.summary.rate}
                          accent={session.summary.rate >= 90 ? "success" : session.summary.rate >= 80 ? "warning" : "danger"}
                          className="w-14"
                        />
                        <span className="text-[10px] font-semibold tabular-nums">
                          {session.summary.rate.toFixed(0)}%
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SectionCard>

        <div className="space-y-3">
          <SectionCard
            title={selected ? formatDay(selected.date) : "Select a session"}
            description={selected ? `${selected.summary.total} check-ins` : "Pick a session from the log"}
            accent="ams"
          >
            {selected ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Present", value: selected.summary.present, tone: "text-success" },
                    { label: "Late", value: selected.summary.late, tone: "text-warning" },
                    { label: "Absent", value: selected.summary.absent, tone: "text-destructive" },
                    { label: "Excused", value: selected.summary.excused, tone: "text-muted-foreground" },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2">
                      <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
                        {stat.label}
                      </p>
                      <p className={cn("text-lg font-semibold tabular-nums", stat.tone)}>{stat.value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Course breakdown
                  </p>
                  {selectedCourseRows.map((row) => (
                    <div key={row.course.id} className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="truncate font-medium">{row.course.code}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {row.summary.present + row.summary.late}/{row.summary.total} ·{" "}
                        {row.summary.rate.toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState title="No session selected" description="Choose a date in the session log." />
            )}
          </SectionCard>

          <SectionCard title="Correct a session" description="Bulk action for the selected date" accent="ams">
            <Select value={courseId} onValueChange={setCourseId}>
              <SelectTrigger className="h-8 rounded-lg text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.courses.map((option) => (
                  <SelectItem key={option.id} value={option.id} className="text-[11px]">
                    {option.code} · {option.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" className="mt-2 w-full" onClick={markAllPresent}>
              <CheckCheck className="size-3.5" /> Mark all present
            </Button>
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
              This rewrites {formatDay(selected?.date ?? sessionDate)} for {course.code}. Existing
              records are updated in place.
            </p>
          </SectionCard>
        </div>
      </div>

      <SectionCard
        title="Session trend"
        description="Presence rate across the last 14 tracked days"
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
          height={220}
        />
      </SectionCard>
    </div>
  );
}