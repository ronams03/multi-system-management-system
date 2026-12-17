"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  BellRing,
  CalendarDays,
  Check,
  CheckCheck,
  Clock,
  Download,
  FileCheck2,
  Fingerprint,
  QrCode,
  ScanLine,
  Search,
  PenLine,
  Users,
  X,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { attendanceHeatmap, attendanceSummary } from "@/lib/analytics";
import { formatDay, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Avatar,
  GlassStat,
  KpiCard,
  PageHero,
  SectionCard,
  StatusPill,
  accentHex,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DonutChart, TrendAreaChart } from "@/components/charts-lazy";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const statusOptions = [
  { value: "present", label: "Present", Icon: Check, active: "bg-success text-white" },
  { value: "late", label: "Late", Icon: Clock, active: "bg-warning text-black" },
  { value: "absent", label: "Absent", Icon: X, active: "bg-destructive text-white" },
  { value: "excused", label: "Excused", Icon: FileCheck2, active: "bg-foreground text-background" },
] as const;

const methodMeta = {
  qr: { label: "QR", Icon: QrCode, className: "text-ams" },
  biometric: { label: "Biometric", Icon: Fingerprint, className: "text-gms" },
  manual: { label: "Manual", Icon: PenLine, className: "text-muted-foreground" },
} as const;

function heatClass(rate: number | null) {
  if (rate === null) return "bg-muted/40 text-transparent";
  if (rate >= 95) return "bg-success text-white";
  if (rate >= 90) return "bg-success/60 text-foreground dark:text-white";
  if (rate >= 85) return "bg-warning/65 text-foreground";
  if (rate >= 80) return "bg-warning/85 text-foreground";
  return "bg-destructive/75 text-white";
}

function qrPattern(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Array.from({ length: 121 }, (_, i) => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> (i % 29)) & 1) === 1 || (i * 7) % 11 === 0;
  });
}

export default function AttendancePage() {
  const { data, sessionDate, markAttendance, bulkMark, addNotification } = useData();
  const [courseId, setCourseId] = React.useState(data.courses[0]?.id ?? "");
  const [date, setDate] = React.useState(sessionDate);
  const [query, setQuery] = React.useState("");
  const [qrOpen, setQrOpen] = React.useState(false);

  const course = data.courses.find((c) => c.id === courseId) ?? data.courses[0];
  const roster = React.useMemo(
    () =>
      data.students
        .filter((s) => s.enrolledCourseIds.includes(course.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data.students, course.id],
  );

  const dates = React.useMemo(
    () => [...new Set(data.attendance.map((r) => r.date))].sort().reverse(),
    [data.attendance],
  );

  const records = React.useMemo(
    () => data.attendance.filter((r) => r.courseId === course.id && r.date === date),
    [data.attendance, course.id, date],
  );
  const summary = attendanceSummary(records);
  const todayOverall = attendanceSummary(
    data.attendance.filter((r) => r.date === sessionDate),
  );

  const courseRecords = data.attendance.filter((r) => r.courseId === course.id);
  const courseAverage = attendanceSummary(courseRecords).rate;

  const filteredRoster = roster.filter(
    (s) =>
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.id.toLowerCase().includes(query.toLowerCase()),
  );

  const courseSeries = React.useMemo(() => {
    const sessionDates = [...new Set(courseRecords.map((r) => r.date))].sort();
    return sessionDates.map((session) => {
      const s = attendanceSummary(courseRecords.filter((r) => r.date === session));
      return {
        label: new Date(`${session}T00:00:00Z`).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }),
        rate: s.rate,
        present: s.present,
        late: s.late,
        absent: s.absent,
        total: s.total,
      };
    });
  }, [courseRecords]);

  const heatmap = attendanceHeatmap(data, 10);

  const alerts = React.useMemo(
    () =>
      roster
        .map((student) => {
          const studentRecords = courseRecords.filter((r) => r.studentId === student.id);
          return { student, ...attendanceSummary(studentRecords) };
        })
        .filter((entry) => entry.rate < 86)
        .sort((a, b) => a.rate - b.rate)
        .slice(0, 5),
    [roster, courseRecords],
  );

  const methodCounts = React.useMemo(() => {
    const qr = courseRecords.filter((r) => r.method === "qr").length;
    const biometric = courseRecords.filter((r) => r.method === "biometric").length;
    const manual = courseRecords.filter((r) => r.method === "manual").length;
    return [
      { name: "QR", value: qr, color: accentHex("ams") },
      { name: "Biometric", value: biometric, color: accentHex("gms") },
      { name: "Manual", value: manual, color: accentHex("neutral") },
    ];
  }, [courseRecords]);

  const qrCells = React.useMemo(() => qrPattern(`${course.id}-${date}`), [course.id, date]);

  const recordFor = (studentId: string) =>
    records.find((r) => r.studentId === studentId);

  const mark = (studentId: string, status: "present" | "late" | "absent" | "excused") => {
    markAttendance({ courseId: course.id, studentId, status, date, method: "manual" });
  };

  const handleBulkPresent = () => {
    bulkMark({ courseId: course.id, date, status: "present", method: "manual" });
    toast.success(`${roster.length} students marked present`, {
      description: `${course.code} · ${formatDay(date)}`,
    });
  };

  const handleBiometric = () => {
    const pending = roster.filter((s) => {
      const record = recordFor(s.id);
      return !record || record.status !== "present";
    });
    if (pending.length === 0) {
      toast.info("All students already checked in for this session");
      return;
    }
    const batch = pending.slice(0, 3);
    for (const student of batch) {
      markAttendance({
        courseId: course.id,
        studentId: student.id,
        status: "present",
        date,
        method: "biometric",
      });
    }
    toast.success(`Biometric sync complete · ${batch.length} check-ins`, {
      description: `${course.code} · ${formatDay(date)}`,
    });
  };

  const handleNotify = () => {
    addNotification({
      title: `Absence notices · ${course.code}`,
      detail: `${alerts.length} guardians will be contacted for ${course.code} · ${date}`,
      kind: "warning",
      module: "attendance",
    });
    toast.success(`Absence notifications queued`, {
      description: `${alerts.length} guardians will be contacted for ${course.code}`,
    });
  };

  const handleExport = () => {
    const rows = [
      ["Student ID", "Name", "Email", "Course", "Date", "Status", "Method"],
      ...roster.map((student) => {
        const record = recordFor(student.id);
        return [
          student.id,
          student.name,
          student.email,
          course.code,
          date,
          record?.status ?? "unmarked",
          record?.method ?? "",
        ];
      }),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${course.code}-${date}-attendance.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Register exported as CSV");
  };

  const simulateQrScan = () => {
    const candidate =
      roster.find((s) => !recordFor(s.id)) ??
      roster.find((s) => recordFor(s.id)?.status === "absent") ??
      roster[0];
    if (!candidate) return;
    markAttendance({
      courseId: course.id,
      studentId: candidate.id,
      status: "present",
      date,
      method: "qr",
    });
    toast.success(`${candidate.name} checked in`, {
      description: `${course.code} · QR session ${date.replace(/-/g, "")}`,
    });
  };

  const absentTotal = data.students.filter((s) => s.attendanceRate < 80).length;

  return (
    <div className="space-y-4">
      <PageHero
        module="ams"
        eyebrow="Attendance Management System · AMS"
        title="Every session, accounted for."
        description="Capture presence with QR, biometric or manual entry. The register updates live, flags absence patterns and notifies the right people."
        image={MODULES.attendance.image}
        actions={
          <>
            <Button size="sm" onClick={() => setQrOpen(true)}>
              <QrCode className="size-3.5" /> Start QR check-in
            </Button>
            <Button variant="outline" size="sm" onClick={handleBulkPresent}>
              <CheckCheck className="size-3.5" /> Mark register present
            </Button>
            <Button variant="ghost" size="sm" onClick={handleExport}>
              <Download className="size-3.5" /> Export
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Today" value={formatPercent(todayOverall.rate)} accent="ams" />
          <GlassStat label="Present" value={todayOverall.present} accent="success" />
          <GlassStat label="Late" value={todayOverall.late} accent="warning" />
          <GlassStat label="Absent" value={todayOverall.absent} accent="danger" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Today's attendance"
          value={formatPercent(todayOverall.rate)}
          hint={`${todayOverall.total} check-ins across all courses`}
          icon={<CalendarDays className="size-3.5" />}
          accent="ams"
          spark={courseSeries.map((s) => s.rate)}
        />
        <KpiCard
          label={`${course.code} average`}
          value={formatPercent(courseAverage)}
          hint={`${roster.length} enrolled · ${course.schedule}`}
          icon={<Users className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="Late arrivals"
          value={todayOverall.late}
          hint="Across today's sessions"
          icon={<Clock className="size-3.5" />}
          accent="warning"
        />
        <KpiCard
          label="Absence alerts"
          value={absentTotal}
          hint="Students below the 80% threshold"
          icon={<AlertTriangle className="size-3.5" />}
          accent="danger"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Live register"
          description={`${course.code} · ${course.title}`}
          accent="ams"
          contentClassName="p-0"
          action={
            <div className="flex items-center gap-2">
              <div className="relative hidden sm:block">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search roster"
                  className="h-7 w-[150px] rounded-lg pl-7 text-[11px]"
                />
              </div>
              <Select value={courseId} onValueChange={setCourseId}>
                <SelectTrigger className="h-7 w-[120px] rounded-lg text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {data.courses.map((item) => (
                    <SelectItem key={item.id} value={item.id} className="text-[11px]">
                      {item.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={date} onValueChange={setDate}>
                <SelectTrigger className="h-7 w-[108px] rounded-lg text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {dates.slice(0, 12).map((item) => (
                    <SelectItem key={item} value={item} className="text-[11px]">
                      {formatDay(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        >
          <div className="max-h-[430px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-8 text-[10px] uppercase tracking-wide">Student</TableHead>
                  <TableHead className="h-8 text-[10px] uppercase tracking-wide">Term rate</TableHead>
                  <TableHead className="h-8 text-[10px] uppercase tracking-wide">Status</TableHead>
                  <TableHead className="h-8 text-right text-[10px] uppercase tracking-wide">
                    Mark
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRoster.map((student) => {
                  const record = recordFor(student.id);
                  const studentRate = attendanceSummary(
                    courseRecords.filter((r) => r.studentId === student.id),
                  ).rate;
                  return (
                    <TableRow key={student.id} className="text-[11px]">
                      <TableCell className="py-2">
                        <div className="flex items-center gap-2">
                          <Avatar name={student.name} tone={student.avatarTone} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{student.name}</p>
                            <p className="truncate text-[10px] text-muted-foreground">
                              {student.id} · {student.program}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "text-[11px] font-semibold tabular-nums",
                              studentRate < 80 ? "text-destructive" : "text-foreground",
                            )}
                          >
                            {studentRate.toFixed(0)}%
                          </span>
                          {studentRate < 80 ? (
                            <StatusPill status="high" label="Low" className="scale-90" />
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        {record ? (
                          <div className="flex items-center gap-1.5">
                            <StatusPill status={record.status} />
                            {(() => {
                              const meta = methodMeta[record.method];
                              return (
                                <span
                                  className={cn("inline-flex items-center gap-0.5 text-[9px]", meta.className)}
                                  title={meta.label}
                                >
                                  <meta.Icon className="size-3" />
                                  {meta.label}
                                </span>
                              );
                            })()}
                          </div>
                        ) : (
                          <StatusPill status="excused" label="Unmarked" />
                        )}
                      </TableCell>
                      <TableCell className="py-2 text-right">
                        <div className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
                          {statusOptions.map((option) => {
                            const active = record?.status === option.value;
                            return (
                              <button
                                key={option.value}
                                title={option.label}
                                aria-label={`${option.label} ${student.name}`}
                                onClick={() => mark(student.id, option.value)}
                                className={cn(
                                  "flex size-6 items-center justify-center rounded-md transition-colors",
                                  active
                                    ? option.active
                                    : "text-muted-foreground hover:bg-background hover:text-foreground",
                                )}
                              >
                                <option.Icon className="size-3" strokeWidth={2.4} />
                              </button>
                            );
                          })}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-2.5">
            <div className="flex items-center gap-3 text-[10px]">
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-success" /> {summary.present} present
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-warning" /> {summary.late} late
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-destructive" /> {summary.absent} absent
              </span>
            </div>
            <Button size="xs" variant="outline" onClick={() => setQrOpen(true)}>
              <ScanLine className="size-3" /> Launch scanner
            </Button>
          </div>
        </SectionCard>

        <div className="space-y-3">
          <SectionCard
            title="Session summary"
            description={`${formatDay(date)} · ${summary.total} students`}
            accent="ams"
          >
            <DonutChart
              data={[
                { name: "Present", value: summary.present, color: "#22c55e" },
                { name: "Late", value: summary.late, color: "#eab308" },
                { name: "Absent", value: summary.absent, color: "#ef4444" },
                { name: "Excused", value: summary.excused, color: "#94a3b8" },
              ]}
              centerValue={formatPercent(summary.rate, 0)}
              centerLabel="Present"
              height={150}
            />
            <div className="mt-3 space-y-1.5 border-t border-border/60 pt-2 text-[10px]">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Late arrival rate</span>
                <span className="font-semibold tabular-nums">
                  {summary.total ? ((summary.late / summary.total) * 100).toFixed(1) : "0.0"}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Unaccounted</span>
                <span className="font-semibold tabular-nums">{summary.absent}</span>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Quick actions" description="Session-level controls" accent="ams">
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" className="justify-start" onClick={handleBulkPresent}>
                <CheckCheck className="size-3.5 text-success" /> All present
              </Button>
              <Button variant="outline" size="sm" className="justify-start" onClick={handleBiometric}>
                <Fingerprint className="size-3.5 text-gms" /> Sync biometric
              </Button>
              <Button variant="outline" size="sm" className="justify-start" onClick={handleNotify}>
                <BellRing className="size-3.5 text-warning" /> Notify absent
              </Button>
              <Button variant="outline" size="sm" className="justify-start" onClick={handleExport}>
                <Download className="size-3.5" /> Export CSV
              </Button>
            </div>
            <div className="mt-3 rounded-lg border border-border/60 bg-muted/40 p-2.5">
              <p className="flex items-center gap-1.5 text-[10px] font-medium">
                <RefreshCw className="size-3 text-ams" /> Auto-propagation
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                Presence feeds participation scores in the gradebook and eligibility lists in
                surveys — no re-import required.
              </p>
            </div>
          </SectionCard>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title={`${course.code} attendance trend`}
          description="Presence rate per session · target 90%"
          accent="ams"
          action={
            <span className="inline-flex items-center gap-1 rounded-full bg-ams/10 px-2 py-0.5 text-[10px] font-medium text-ams">
              <span className="size-1.5 rounded-full bg-ams" /> Live
            </span>
          }
        >
          <TrendAreaChart
            data={courseSeries}
            dataKey="rate"
            label="Attendance rate"
            color={accentHex("ams")}
            suffix="%"
            domain={[60, 100]}
            target={90}
            height={220}
          />
        </SectionCard>

        <SectionCard
          title="Absence alerts"
          description={`${course.code} · below 86%`}
          accent="warning"
          action={
            <Button variant="ghost" size="xs" onClick={handleNotify}>
              Notify all
            </Button>
          }
        >
          {alerts.length === 0 ? (
            <p className="py-8 text-center text-[11px] text-muted-foreground">
              No absence patterns in this course.
            </p>
          ) : (
            <div className="space-y-1">
              {alerts.map(({ student, rate, absent }) => (
                <div key={student.id} className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-muted/60">
                  <Avatar name={student.name} tone={student.avatarTone} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium">{student.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {absent} absences · {formatPercent(rate)}
                    </p>
                  </div>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => {
                      addNotification({
                        title: `Guardian notified · ${student.name}`,
                        detail: `${absent} absences · ${formatPercent(rate)} presence · ${course.code}`,
                        kind: "warning",
                        module: "attendance",
                      });
                      toast.success(`Guardian notified for ${student.name}`);
                    }}
                  >
                    <BellRing className="size-3 text-warning" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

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

        <SectionCard title="Check-in methods" description="All sessions this term" accent="ams">
          <DonutChart
            data={methodCounts}
            centerValue={methodCounts.reduce((sum, item) => sum + item.value, 0).toLocaleString()}
            centerLabel="Scans"
            height={150}
          />
          <div className="mt-2 space-y-1.5 border-t border-border/60 pt-2">
            {methodCounts.map((method) => (
              <div key={method.name} className="flex items-center justify-between text-[10px]">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="size-1.5 rounded-full" style={{ background: method.color }} />
                  {method.name}
                </span>
                <span className="font-semibold tabular-nums">{method.value}</span>
              </div>
            ))}
          </div>
          <Button asChild variant="outline" size="xs" className="mt-3 w-full">
            <Link href="/analytics">Cross-system attendance report</Link>
          </Button>
        </SectionCard>
      </div>

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <QrCode className="size-4 text-ams" /> QR session check-in
            </DialogTitle>
            <DialogDescription className="text-[11px]">
              {course.code} · {formatDay(date)} · session {date.replace(/-/g, "")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3">
            <div className="relative rounded-2xl border border-border bg-white p-3 shadow-sm">
              <div className="grid grid-cols-11 gap-0.5">
                {qrCells.map((filled, index) => (
                  <span
                    key={index}
                    className={cn("size-2.5 rounded-[1px]", filled ? "bg-slate-900" : "bg-white")}
                  />
                ))}
              </div>
              <div className="pointer-events-none absolute left-3 top-3 size-9 rounded-md border-[3px] border-slate-900 bg-white">
                <div className="absolute inset-1 rounded-sm bg-slate-900" />
              </div>
              <div className="pointer-events-none absolute right-3 top-3 size-9 rounded-md border-[3px] border-slate-900 bg-white">
                <div className="absolute inset-1 rounded-sm bg-slate-900" />
              </div>
              <div className="pointer-events-none absolute bottom-3 left-3 size-9 rounded-md border-[3px] border-slate-900 bg-white">
                <div className="absolute inset-1 rounded-sm bg-slate-900" />
              </div>
            </div>
            <div className="text-center">
              <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium">
                <span className="live-dot size-1.5 rounded-full bg-success" /> Waiting for scans
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                Students scan from the Nexus mobile portal. Check-ins appear live.
              </p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2">
              <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-center">
                <p className="text-lg font-semibold tabular-nums">
                  {records.filter((r) => r.status !== "absent").length}
                </p>
                <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Checked in</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-center">
                <p className="text-lg font-semibold tabular-nums">
                  {roster.length - records.filter((r) => r.status !== "absent").length}
                </p>
                <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Remaining</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setQrOpen(false)}>
              Close
            </Button>
            <Button size="sm" onClick={simulateQrScan}>
              <ScanLine className="size-3.5" /> Simulate scan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}