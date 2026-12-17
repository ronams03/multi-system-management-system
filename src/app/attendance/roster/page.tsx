"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  MailCheck,
  Search,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { attendanceSummary } from "@/lib/analytics";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Avatar,
  EmptyState,
  GlassStat,
  KpiCard,
  PageHero,
  ProgressBar,
  SectionCard,
  StatusPill,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export default function AttendanceRosterPage() {
  const router = useRouter();
  const { data, markAttendance, addNotification } = useData();
  const [courseId, setCourseId] = React.useState(data.courses[0]?.id ?? "");
  const latestDate = React.useMemo(() => {
    const dates = data.attendance.filter((r) => r.courseId === courseId).map((r) => r.date);
    return dates.length ? [...dates].sort().slice(-1)[0] : null;
  }, [data.attendance, courseId]);
  const [query, setQuery] = React.useState("");
  const [band, setBand] = React.useState("all");

  const course = data.courses.find((c) => c.id === courseId) ?? data.courses[0];

  const roster = React.useMemo(() => {
    const records = data.attendance.filter((r) => r.courseId === course.id);
    return data.students
      .filter((student) => student.enrolledCourseIds.includes(course.id))
      .map((student) => {
        const studentRecords = records.filter((r) => r.studentId === student.id);
        const summary = attendanceSummary(studentRecords);
        return {
          student,
          rate: summary.rate,
          present: summary.present,
          late: summary.late,
          absent: summary.absent,
          excused: summary.excused,
          sessions: summary.total,
        };
      })
      .sort((a, b) => a.rate - b.rate);
  }, [data.attendance, data.students, course.id]);

  const filtered = roster.filter((entry) => {
    const matchesQuery =
      entry.student.name.toLowerCase().includes(query.toLowerCase()) ||
      entry.student.id.toLowerCase().includes(query.toLowerCase());
    const matchesBand =
      band === "all" ||
      (band === "critical" && entry.rate < 78) ||
      (band === "watch" && entry.rate >= 78 && entry.rate < 88) ||
      (band === "healthy" && entry.rate >= 88);
    return matchesQuery && matchesBand;
  });

  const average = roster.length
    ? roster.reduce((sum, entry) => sum + entry.rate, 0) / roster.length
    : 0;
  const critical = roster.filter((entry) => entry.rate < 78).length;
  const watch = roster.filter((entry) => entry.rate >= 78 && entry.rate < 88).length;
  const flagged = roster.filter((entry) => entry.student.atRisk).length;

  const exportRoster = () => {
    const rows = [
      ["Student", "ID", "Program", "Sessions", "Present", "Late", "Absent", "Rate"],
      ...filtered.map((entry) => [
        entry.student.name,
        entry.student.id,
        entry.student.program,
        String(entry.sessions),
        String(entry.present),
        String(entry.late),
        String(entry.absent),
        `${entry.rate}%`,
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${course.code}-roster.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Roster exported", { description: `${filtered.length} students · CSV` });
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="ams"
        eyebrow="Attendance · roster management"
        title="Catch absence before it compounds."
        description="Every enrolled student, their presence rate and the intervention queue — filtered by course and risk band, ready for advisor outreach."
        image={MODULES.attendance.image}
        actions={
          <>
            <Button
              size="sm"
              onClick={() => {
                addNotification({
                  title: `Check-ins sent · ${course.code}`,
                  detail: `${critical + watch} students in the critical/watch bands were contacted`,
                  kind: "info",
                  module: "attendance",
                });
                toast.success(`Check-in sent to ${critical + watch} students`, {
                  description: `${course.code} · critical and watch bands`,
                });
              }}
            >
              <MailCheck className="size-3.5" /> Send check-ins
            </Button>
            <Button variant="outline" size="sm" onClick={exportRoster}>
              <Download className="size-3.5" /> Export roster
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
          <GlassStat label="Roster" value={roster.length} accent="ams" />
          <GlassStat label="Average" value={formatPercent(average)} accent="success" />
          <GlassStat label="Critical" value={critical} accent="danger" />
          <GlassStat label="Flagged" value={flagged} accent="warning" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Course average"
          value={formatPercent(average)}
          hint={`${course.code} · target 90%`}
          icon={<Users className="size-3.5" />}
          accent="ams"
          delta={Number((average - 90).toFixed(1))}
        />
        <KpiCard
          label="Critical band"
          value={critical}
          hint="Below 78% presence"
          icon={<ShieldAlert className="size-3.5" />}
          accent="danger"
          spark={roster.map((entry) => entry.rate)}
        />
        <KpiCard
          label="Watch band"
          value={watch}
          hint="Between 78% and 88%"
          icon={<AlertTriangle className="size-3.5" />}
          accent="warning"
        />
        <KpiCard
          label="Sessions tracked"
          value={roster[0]?.sessions ?? 0}
          hint={`${course.title}`}
          icon={<Users className="size-3.5" />}
          accent="gms"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Roster & risk bands"
          description={`${course.code} · ${course.title}`}
          accent="ams"
          contentClassName="p-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search students"
                  className="h-7 w-[140px] rounded-lg pl-7 text-[11px]"
                />
              </div>
              <Select value={band} onValueChange={setBand}>
                <SelectTrigger className="h-7 w-[104px] rounded-lg text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-[11px]">All bands</SelectItem>
                  <SelectItem value="critical" className="text-[11px]">Critical</SelectItem>
                  <SelectItem value="watch" className="text-[11px]">Watch</SelectItem>
                  <SelectItem value="healthy" className="text-[11px]">Healthy</SelectItem>
                </SelectContent>
              </Select>
            </div>
          }
        >
          <div className="max-h-[520px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="min-w-[200px] text-[10px] uppercase tracking-wide">Student</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Presence</TableHead>
                  <TableHead className="hidden text-center text-[10px] uppercase tracking-wide sm:table-cell">
                    P / L / A
                  </TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Band</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Latest session</TableHead>
                  <TableHead className="text-right text-[10px] uppercase tracking-wide">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((entry) => (
                  <TableRow key={entry.student.id} className="text-[11px]">
                    <TableCell className="py-2">
                      <button
                        className="flex items-center gap-2 text-left"
                        onClick={() => router.push(`/students?student=${entry.student.id}`)}
                      >
                        <Avatar name={entry.student.name} tone={entry.student.avatarTone} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{entry.student.name}</span>
                          <span className="block truncate text-[9px] text-muted-foreground">
                            {entry.student.program}
                          </span>
                        </span>
                      </button>
                    </TableCell>
                    <TableCell className="min-w-[120px]">
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={entry.rate}
                          accent={entry.rate < 78 ? "danger" : entry.rate < 88 ? "warning" : "success"}
                          className="w-16"
                        />
                        <span className="text-[10px] font-semibold tabular-nums">
                          {entry.rate.toFixed(0)}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-center text-[10px] tabular-nums text-muted-foreground sm:table-cell">
                      {entry.present} / {entry.late} / {entry.absent}
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        status={entry.rate < 78 ? "low" : entry.rate < 88 ? "medium" : "high"}
                        label={entry.rate < 78 ? "Critical" : entry.rate < 88 ? "Watch" : "Healthy"}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-0.5">
                        {(["present", "late", "absent", "excused"] as const).map((status) => {
                          const current = latestDate
                            ? data.attendance.find(
                                (r) =>
                                  r.courseId === course.id &&
                                  r.studentId === entry.student.id &&
                                  r.date === latestDate,
                              )?.status
                            : undefined;
                          const active = current === status;
                          return (
                            <button
                              key={status}
                              title={`Mark ${entry.student.name} ${status}`}
                              onClick={() => {
                                markAttendance({
                                  courseId: course.id,
                                  studentId: entry.student.id,
                                  status,
                                  method: "manual",
                                  ...(latestDate ? { date: latestDate } : {}),
                                });
                                toast.success(`${entry.student.name} marked ${status}`, {
                                  description: `${course.code}${latestDate ? ` · ${latestDate}` : ""}`,
                                });
                              }}
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase transition-colors",
                                active
                                  ? "bg-ams text-white"
                                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
                              )}
                            >
                              {status === "present" ? "P" : status === "late" ? "L" : status === "absent" ? "A" : "E"}
                            </button>
                          );
                        })}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => {
                          addNotification({
                            title: `Advisor notified · ${entry.student.name}`,
                            detail: `${entry.rate.toFixed(0)}% presence · ${course.code} · ${entry.student.id}`,
                            kind: "warning",
                            module: "attendance",
                          });
                          toast.success(`Advisor notified about ${entry.student.name}`, {
                            description: `${entry.rate.toFixed(0)}% presence · ${course.code}`,
                          });
                        }}
                      >
                        Notify
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No students in this band" description="Adjust the search or band filter." />
              </div>
            ) : null}
          </div>
          <div className="flex items-center justify-between border-t border-border/70 px-4 py-2.5 text-[10px] text-muted-foreground">
            <span>
              {filtered.length} of {roster.length} students
            </span>
            <button
              className="font-medium text-ams hover:underline"
              onClick={() => router.push("/courses")}
            >
              Roster synced from enrollment — manage courses
            </button>
          </div>
        </SectionCard>

        <div className="space-y-3">
          <SectionCard title="Course" description="Switch roster scope" accent="ams">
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
            <div className="mt-3 space-y-2">
              {[
                { label: "Instructor", value: course.instructor },
                { label: "Schedule", value: course.schedule },
                { label: "Room", value: course.room },
                { label: "Capacity", value: `${roster.length} / ${course.capacity}` },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-2 text-[10px]">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="text-right font-medium">{row.value}</span>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Intervention queue" description="Lowest presence first" accent="danger">
            <div className="space-y-2.5">
              {roster.slice(0, 5).map((entry) => (
                <div key={entry.student.id} className="flex items-center gap-2">
                  <Avatar name={entry.student.name} tone={entry.student.avatarTone} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium">{entry.student.name}</p>
                    <ProgressBar
                      value={entry.rate}
                      accent={entry.rate < 78 ? "danger" : "warning"}
                      className="mt-1"
                    />
                  </div>
                  <span className="text-[10px] font-semibold tabular-nums">
                    {entry.rate.toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full"
              onClick={() => {
                addNotification({
                  title: `Check-ins queued · ${course.code}`,
                  detail: `${roster.slice(0, 5).length} lowest-presence students contacted`,
                  kind: "info",
                  module: "attendance",
                });
                toast.success(`Check-in queued for ${roster.slice(0, 5).length} students`);
              }}
            >
              <MailCheck className="size-3.5" /> Queue check-ins
            </Button>
          </SectionCard>

          <div className={cn("rounded-xl border border-warning/25 bg-warning/8 p-3")}>
            <p className="flex items-center gap-1.5 text-[10px] font-semibold text-warning">
              <AlertTriangle className="size-3" /> Attendance policy
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Students below 78% presence are automatically flagged for an advisor review and
              included in the early-alert survey audience.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}