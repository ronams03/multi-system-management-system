"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  GraduationCap,
  Mail,
  MapPin,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserRoundPlus,
  Users,
} from "lucide-react";
import { useData } from "@/lib/store";
import { HERO_IMAGES } from "@/lib/modules";
import { courseAttendanceRate, courseById, weightedPercentage } from "@/lib/analytics";
import { formatDate, formatPercent } from "@/lib/format";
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
  accentHex,
} from "@/components/common";
import { MiniBars } from "@/components/charts-lazy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

const PAGE_SIZE = 10;

const attendanceTone: Record<string, string> = {
  present: "bg-success/15 text-success",
  late: "bg-warning/18 text-warning",
  absent: "bg-destructive/12 text-destructive",
  excused: "bg-muted text-muted-foreground",
};

export default function StudentsPage() {
  return (
    <React.Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted/40" />}>
      <StudentsView />
    </React.Suspense>
  );
}

function StudentsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, updateStudent, createStudent, deleteStudent } = useData();
  const [addOpen, setAddOpen] = React.useState(false);

  const [query, setQuery] = React.useState("");
  const [program, setProgram] = React.useState("all");
  const [year, setYear] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [sort, setSort] = React.useState("risk");
  const [flaggedOnly, setFlaggedOnly] = React.useState(searchParams.get("risk") === "1");
  const [selectedId, setSelectedId] = React.useState<string | null>(
    searchParams.get("student"),
  );
  const [page, setPage] = React.useState(0);
  const [noteDraft, setNoteDraft] = React.useState("");

  React.useEffect(() => {
    setFlaggedOnly(searchParams.get("risk") === "1");
    setSelectedId(searchParams.get("student"));
  }, [searchParams]);

  React.useEffect(() => {
    setPage(0);
  }, [query, program, year, status, sort, flaggedOnly]);

  const programs = React.useMemo(
    () => [...new Set(data.students.map((student) => student.program))].sort(),
    [data.students],
  );

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = data.students.filter((student) => {
      if (flaggedOnly && !student.atRisk) return false;
      if (program !== "all" && student.program !== program) return false;
      if (year !== "all" && String(student.year) !== year) return false;
      if (status !== "all" && student.status !== status) return false;
      if (!needle) return true;
      return (
        student.name.toLowerCase().includes(needle) ||
        student.id.toLowerCase().includes(needle) ||
        student.email.toLowerCase().includes(needle) ||
        student.program.toLowerCase().includes(needle)
      );
    });
    return rows.sort((a, b) => {
      switch (sort) {
        case "name":
          return a.name.localeCompare(b.name);
        case "gpa":
          return a.gpa - b.gpa;
        case "attendance":
          return a.attendanceRate - b.attendanceRate;
        case "year":
          return a.year - b.year;
        default:
          return (
            Number(b.atRisk) - Number(a.atRisk) ||
            a.gpa - b.gpa ||
            a.attendanceRate - b.attendanceRate
          );
      }
    });
  }, [data.students, flaggedOnly, program, year, status, query, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);

  const risk = data.students.filter((student) => student.atRisk);
  const active = data.students.filter((student) => student.status === "active");
  const graded = data.students.filter((student) => student.gpa > 0);
  const avgGpa = graded.length
    ? graded.reduce((sum, student) => sum + student.gpa, 0) / graded.length
    : 0;
  const avgAttendance = data.students.length
    ? data.students.reduce((sum, student) => sum + student.attendanceRate, 0) /
      data.students.length
    : 0;

  const selected = data.students.find((student) => student.id === selectedId) ?? null;

  const closeProfile = () => {
    setSelectedId(null);
    setNoteDraft("");
    if (searchParams.get("student")) router.replace("/students", { scroll: false });
  };

  const exportCsv = () => {
    const rows = [
      ["Student ID", "Name", "Email", "Program", "Department", "Year", "Status", "Attendance %", "GPA", "At risk"],
      ...filtered.map((student) => [
        student.id,
        student.name,
        student.email,
        student.program,
        student.department,
        String(student.year),
        student.status,
        student.attendanceRate.toFixed(1),
        student.gpa.toFixed(2),
        student.atRisk ? "yes" : "no",
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "student-records.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Student records exported", { description: `${filtered.length} records · CSV` });
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="neutral"
        eyebrow="Student records"
        title="Every learner, one record."
        description="A shared student record joins enrollment history, attendance sessions, weighted grades and survey participation — the same identity across all four systems."
        image={HERO_IMAGES.students}
        actions={
          <>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <UserRoundPlus className="size-3.5" /> Add student
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="size-3.5" /> Export CSV
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/enrollment">
                <UserRoundPlus className="size-3.5" /> Register applicant
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[320px] grid-cols-2 gap-2">
          <GlassStat label="Records" value={data.students.length} accent="ams" />
          <GlassStat label="Active" value={active.length} accent="ems" />
          <GlassStat label="At risk" value={risk.length} accent="danger" />
          <GlassStat label="Avg GPA" value={avgGpa.toFixed(2)} accent="gms" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Enrolled students"
          value={data.students.length}
          hint={`${programs.length} programs · ${active.length} active`}
          icon={<Users className="size-3.5" />}
          accent="ams"
        />
        <KpiCard
          label="Average GPA"
          value={avgGpa.toFixed(2)}
          hint="Credit-weighted across all courses"
          icon={<GraduationCap className="size-3.5" />}
          accent="gms"
          spark={graded.map((student) => student.gpa)}
        />
        <KpiCard
          label="Average attendance"
          value={formatPercent(avgAttendance)}
          hint="Present + late across sessions"
          icon={<Activity className="size-3.5" />}
          accent="success"
          spark={data.students.map((student) => student.attendanceRate)}
        />
        <KpiCard
          label="Needs intervention"
          value={risk.length}
          hint="GPA < 2.30 or attendance < 80%"
          icon={<AlertTriangle className="size-3.5" />}
          accent="danger"
          href="/students?risk=1"
        />
      </div>

      {flaggedOnly ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/6 px-3 py-2.5">
          <ShieldAlert className="size-4 text-destructive" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium">
              Showing {risk.length} students flagged for intervention
            </p>
            <p className="text-[10px] text-muted-foreground">
              Sorted by lowest GPA, then lowest attendance. Advisors are notified automatically.
            </p>
          </div>
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              setFlaggedOnly(false);
              router.replace("/students", { scroll: false });
            }}
          >
            Show all students
          </Button>
        </div>
      ) : null}

      <SectionCard
        title="Student directory"
        description={`${filtered.length} of ${data.students.length} records match the current filters`}
        accent="ams"
        contentClassName="p-0"
        action={
          <Button
            size="xs"
            variant={flaggedOnly ? "default" : "outline"}
            onClick={() => setFlaggedOnly((value) => !value)}
          >
            <ShieldAlert className="size-3" /> At risk
          </Button>
        }
      >
        <div className="flex flex-col gap-2 border-b border-border/70 p-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, ID, email or program…"
              className="h-8 rounded-lg pl-8 text-[11px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-auto">
            <Select value={program} onValueChange={setProgram}>
              <SelectTrigger className="h-8 min-w-0 text-[11px] lg:w-[168px]">
                <SelectValue placeholder="Program" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[11px]">All programs</SelectItem>
                {programs.map((option) => (
                  <SelectItem key={option} value={option} className="text-[11px]">
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="h-8 text-[11px] lg:w-[104px]">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[11px]">All years</SelectItem>
                {[1, 2, 3, 4].map((option) => (
                  <SelectItem key={option} value={String(option)} className="text-[11px]">
                    Year {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-8 text-[11px] lg:w-[124px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[11px]">All statuses</SelectItem>
                {["active", "probation", "graduated"].map((option) => (
                  <SelectItem key={option} value={option} className="text-[11px] capitalize">
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-8 text-[11px] lg:w-[140px]">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="risk" className="text-[11px]">Risk first</SelectItem>
                <SelectItem value="name" className="text-[11px]">Name</SelectItem>
                <SelectItem value="gpa" className="text-[11px]">Lowest GPA</SelectItem>
                <SelectItem value="attendance" className="text-[11px]">Lowest attendance</SelectItem>
                <SelectItem value="year" className="text-[11px]">Year</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Users className="size-5" />}
              title="No students match those filters"
              description="Try a different program, year or status, or clear the search." 
              action={
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setProgram("all");
                    setYear("all");
                    setStatus("all");
                    setFlaggedOnly(false);
                    router.replace("/students", { scroll: false });
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[10px] uppercase tracking-wide">Student</TableHead>
                  <TableHead className="hidden text-[10px] uppercase tracking-wide md:table-cell">
                    Program
                  </TableHead>
                  <TableHead className="hidden text-center text-[10px] uppercase tracking-wide lg:table-cell">
                    Year
                  </TableHead>
                  <TableHead className="text-center text-[10px] uppercase tracking-wide">
                    Courses
                  </TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Attendance</TableHead>
                  <TableHead className="text-center text-[10px] uppercase tracking-wide">GPA</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Status</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((student) => (
                  <TableRow
                    key={student.id}
                    onClick={() => setSelectedId(student.id)}
                    className="cursor-pointer text-[11px]"
                  >
                    <TableCell className="py-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={student.name} tone={student.avatarTone} size="sm" />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-medium">
                            {student.name}
                            {student.atRisk ? (
                              <AlertTriangle className="size-3 shrink-0 text-destructive" />
                            ) : null}
                          </p>
                          <p className="truncate text-[9px] text-muted-foreground">
                            {student.id} · {student.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <p className="text-[10px] font-medium">{student.program}</p>
                      <p className="text-[9px] text-muted-foreground">{student.department}</p>
                    </TableCell>
                    <TableCell className="hidden text-center tabular-nums lg:table-cell">
                      {student.year}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {student.enrolledCourseIds.length}
                    </TableCell>
                    <TableCell>
                      <div className="flex w-28 items-center gap-1.5">
                        <ProgressBar
                          value={student.attendanceRate}
                          accent={student.attendanceRate < 80 ? "danger" : "ams"}
                          className="flex-1"
                        />
                        <span className="w-9 text-right text-[10px] tabular-nums">
                          {Math.round(student.attendanceRate)}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <span
                        className={cn(
                          "font-semibold tabular-nums",
                          student.gpa < 2.0
                            ? "text-destructive"
                            : student.gpa < 2.3
                              ? "text-warning"
                              : "text-foreground",
                        )}
                      >
                        {student.gpa.toFixed(2)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusPill status={student.status} />
                    </TableCell>
                    <TableCell>
                      <ChevronRight className="size-3.5 text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-3 py-2">
          <p className="text-[10px] text-muted-foreground">
            Showing {filtered.length === 0 ? 0 : currentPage * PAGE_SIZE + 1}–
            {Math.min(filtered.length, (currentPage + 1) * PAGE_SIZE)} of {filtered.length}
          </p>
          <div className="flex items-center gap-1.5">
            <Button
              size="xs"
              variant="outline"
              disabled={currentPage === 0}
              onClick={() => setPage((value) => Math.max(0, value - 1))}
            >
              <ChevronLeft className="size-3" /> Prev
            </Button>
            <span className="px-1 text-[10px] tabular-nums text-muted-foreground">
              {currentPage + 1} / {pageCount}
            </span>
            <Button
              size="xs"
              variant="outline"
              disabled={currentPage >= pageCount - 1}
              onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
            >
              Next <ChevronRight className="size-3" />
            </Button>
          </div>
        </div>
      </SectionCard>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Cohort health"
          description="GPA distribution and attendance bands across the active student body"
          accent="gms"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-[10px] font-medium text-muted-foreground">GPA bands</p>
              <div className="space-y-1.5">
                {[
                  { label: "3.50 – 4.00", min: 3.5, accent: "success" as const },
                  { label: "3.00 – 3.49", min: 3.0, accent: "ams" as const },
                  { label: "2.30 – 2.99", min: 2.3, accent: "warning" as const },
                  { label: "0.00 – 2.29", min: 0, accent: "danger" as const },
                ].map((band, index, bands) => {
                  const upper = index === 0 ? Number.POSITIVE_INFINITY : bands[index - 1].min;
                  const count = data.students.filter(
                    (student) => student.gpa >= band.min && student.gpa < upper,
                  ).length;
                  return (
                    <div key={band.label} className="flex items-center gap-2">
                      <span className="w-20 text-[10px] text-muted-foreground">{band.label}</span>
                      <ProgressBar
                        value={(count / (data.students.length || 1)) * 100}
                        accent={band.accent}
                        className="flex-1"
                      />
                      <span className="w-7 text-right text-[10px] font-medium tabular-nums">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[10px] font-medium text-muted-foreground">
                Attendance bands
              </p>
              <div className="space-y-1.5">
                {[
                  { label: "95% +", min: 95, accent: "success" as const },
                  { label: "85 – 94%", min: 85, accent: "ams" as const },
                  { label: "80 – 84%", min: 80, accent: "warning" as const },
                  { label: "Below 80%", min: 0, accent: "danger" as const },
                ].map((band, index, bands) => {
                  const upper = index === 0 ? Number.POSITIVE_INFINITY : bands[index - 1].min;
                  const count = data.students.filter(
                    (student) =>
                      student.attendanceRate >= band.min && student.attendanceRate < upper,
                  ).length;
                  return (
                    <div key={band.label} className="flex items-center gap-2">
                      <span className="w-20 text-[10px] text-muted-foreground">{band.label}</span>
                      <ProgressBar
                        value={(count / (data.students.length || 1)) * 100}
                        accent={band.accent}
                        className="flex-1"
                      />
                      <span className="w-7 text-right text-[10px] font-medium tabular-nums">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2">
            <CheckCircle2 className="size-3.5 text-success" />
            <p className="text-[10px] text-muted-foreground">
              {active.length} active records are scoring in both systems;{" "}
              {data.students.length - active.length} are on probation or graduated.
            </p>
          </div>
        </SectionCard>

        <SectionCard title="Intervention queue" description="Lowest GPA first" accent="danger">
          <div className="space-y-1.5">
            {risk.slice(0, 5).map((student) => (
              <button
                key={student.id}
                onClick={() => setSelectedId(student.id)}
                className="flex w-full items-center gap-2 rounded-lg border border-border/60 px-2 py-1.5 text-left transition-colors hover:bg-muted/40"
              >
                <Avatar name={student.name} tone={student.avatarTone} size="xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-medium">{student.name}</p>
                  <p className="text-[9px] text-muted-foreground">
                    GPA {student.gpa.toFixed(2)} · {Math.round(student.attendanceRate)}% attendance
                  </p>
                </div>
                <ArrowRight className="size-3 text-muted-foreground" />
              </button>
            ))}
            {risk.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                No students are currently flagged. Nice.
              </p>
            ) : null}
          </div>
          {risk.length > 5 ? (
            <Button asChild size="xs" variant="ghost" className="mt-2 w-full">
              <Link href="/students?risk=1">
                View all {risk.length} flagged <ArrowRight className="size-3" />
              </Link>
            </Button>
          ) : null}
        </SectionCard>
      </div>

      <StudentProfileDialog
        studentId={selected?.id ?? null}
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) closeProfile();
        }}
        onUpdate={(id, patch, message) => {
          updateStudent(id, patch);
          if (message) toast.success(message);
        }}
        noteDraft={noteDraft}
        setNoteDraft={setNoteDraft}
        onDeleteStudent={(id) => {
          deleteStudent(id);
          toast.success(`Student withdrawn · ${id}`, {
            description: "Their attendance and grades were removed from every system.",
          });
        }}
      />
      <AddStudentDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onCreate={(input) => {
          const student = createStudent(input);
          toast.success(`Student created · ${student.id}`, {
            description: `${student.name} can now be marked, graded and surveyed.`,
          });
          setAddOpen(false);
          setSelectedId(student.id);
        }}
      />
    </div>
  );
}

function StudentProfileDialog({
  studentId,
  open,
  onOpenChange,
  onUpdate,
  noteDraft,
  setNoteDraft,
  onDeleteStudent,
}: {
  studentId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: (id: string, patch: { atRisk?: boolean; status?: "active" | "probation" | "graduated" }, message?: string) => void;
  noteDraft: string;
  setNoteDraft: (value: string) => void;
  onDeleteStudent: (id: string) => void;
}) {
  const { data } = useData();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  React.useEffect(() => setConfirmDelete(false), [studentId, open]);
  const student = data.students.find((entry) => entry.id === studentId) ?? null;

  const courseRows = React.useMemo(() => {
    if (!student) return [];
    return student.enrolledCourseIds
      .map((courseId) => {
        const course = courseById(data, courseId);
        if (!course) return null;
        const assessments = data.assessments.filter((entry) => entry.courseId === courseId);
        return {
          course,
          percentage: weightedPercentage(assessments, data.grades, student.id),
          attendance: courseAttendanceRate(data, courseId),
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));
  }, [data, student]);

  const recentSessions = React.useMemo(() => {
    if (!student) return [];
    const dates = [...new Set(data.attendance.map((record) => record.date))].sort().slice(-10);
    return dates.map((date) => ({
      date,
      status:
        data.attendance.find(
          (record) => record.studentId === student.id && record.date === date,
        )?.status ?? "excused",
    }));
  }, [data.attendance, student]);

  if (!student) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Student not found</DialogTitle>
            <DialogDescription className="text-[11px]">
              This record may have been removed from the demo dataset.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  const credits = courseRows.reduce((sum, row) => sum + row.course.credits, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[740px]">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <Avatar name={student.name} tone={student.avatarTone} size="lg" />
            <div className="min-w-0 flex-1">
              <DialogTitle className="flex flex-wrap items-center gap-1.5 text-base">
                {student.name}
                <StatusPill status={student.status} />
                {student.atRisk ? <StatusPill status="high" label="at risk" /> : null}
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-[11px]">
                {student.id} · {student.program} · Year {student.year}
              </DialogDescription>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Mail className="size-3" /> {student.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" /> {student.location}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3" /> Joined {formatDate(student.enrolledAt)}
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <GlassStat label="GPA" value={student.gpa.toFixed(2)} accent="gms" />
          <GlassStat label="Attendance" value={formatPercent(student.attendanceRate, 0)} accent="ams" />
          <GlassStat label="Courses" value={student.enrolledCourseIds.length} accent="ems" />
          <GlassStat label="Credits" value={credits} accent="sms" />
        </div>

        <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Enrolled courses
            </p>
            <div className="overflow-hidden rounded-xl border border-border/70">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="h-7 text-[9px] uppercase tracking-wide">Course</TableHead>
                    <TableHead className="h-7 text-center text-[9px] uppercase tracking-wide">Att.</TableHead>
                    <TableHead className="h-7 text-center text-[9px] uppercase tracking-wide">Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {courseRows.map((row) => (
                    <TableRow key={row.course.id} className="text-[10px]">
                      <TableCell className="py-1.5">
                        <p className="font-medium">{row.course.code}</p>
                        <p className="truncate text-[9px] text-muted-foreground">
                          {row.course.title}
                        </p>
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        <span
                          className={cn(
                            row.attendance < 80 ? "text-destructive" : "text-foreground",
                          )}
                        >
                          {Math.round(row.attendance)}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span
                          className="font-semibold tabular-nums"
                          style={{ color: row.percentage < 60 ? "#ef4444" : accentHex("gms") }}
                        >
                          {row.percentage.toFixed(1)}%
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Button asChild size="xs" variant="ghost" className="w-full">
              <Link href="/grading">
                <BookOpen className="size-3" /> Open the gradebook
              </Link>
            </Button>
          </div>

          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Last 10 sessions
            </p>
            <div className="flex flex-wrap gap-1">
              {recentSessions.map((session) => (
                <span
                  key={session.date}
                  title={`${formatDate(session.date)} · ${session.status}`}
                  className={cn(
                    "flex size-6 items-center justify-center rounded-md text-[9px] font-semibold uppercase",
                    attendanceTone[session.status],
                  )}
                >
                  {session.status[0]}
                </span>
              ))}
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/20 p-2">
              <p className="mb-1 flex items-center gap-1 text-[9px] font-medium">
                <Activity className="size-3 text-ams" /> Attendance across courses
              </p>
              <MiniBars
                data={courseRows.map((row) => ({
                  label: row.course.code,
                  value: Math.round(row.attendance),
                }))}
                color={accentHex("ams")}
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border/70 p-2.5">
          <Label htmlFor="advisor-note" className="text-[10px] font-medium">
            Advisor note
          </Label>
          <textarea
            id="advisor-note"
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            placeholder="Log an intervention, accommodation or follow-up…"
            className="mt-1 min-h-16 w-full resize-none rounded-lg border border-input bg-transparent px-2 py-1.5 text-[11px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
          />
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Button
              size="xs"
              onClick={() => {
                toast.success("Advisor note saved", {
                  description: noteDraft.trim()
                    ? noteDraft.trim().slice(0, 90)
                    : `Follow-up logged for ${student.name}`,
                });
                if (!noteDraft.trim()) {
                  onUpdate(
                    student.id,
                    { atRisk: true },
                    `${student.name} added to the intervention queue`,
                  );
                }
                setNoteDraft("");
              }}
            >
              <CheckCircle2 className="size-3" /> Save note
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                onUpdate(
                  student.id,
                  { atRisk: !student.atRisk },
                  student.atRisk
                    ? `${student.name} cleared from the intervention queue`
                    : `${student.name} flagged for follow-up`,
                )
              }
            >
              {student.atRisk ? "Clear flag" : "Flag at risk"}
            </Button>
            <div className="ml-auto flex items-center gap-1.5">
              <span className="text-[9px] text-muted-foreground">Status</span>
              <Select
                value={student.status}
                onValueChange={(value) =>
                  onUpdate(
                    student.id,
                    { status: value as "active" | "probation" | "graduated" },
                    `Status updated to ${value}`,
                  )
                }
              >
                <SelectTrigger className="h-6 w-[108px] text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["active", "probation", "graduated"].map((option) => (
                    <SelectItem key={option} value={option} className="text-[11px] capitalize">
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-1.5">
          {confirmDelete ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                onDeleteStudent(student.id);
                onOpenChange(false);
              }}
            >
              <Trash2 className="size-3.5" /> Confirm withdraw
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-3.5" /> Withdraw
            </Button>
          )}
          <Button asChild size="sm" variant="outline">
            <Link href="/attendance">
              <UserCheck className="size-3.5" /> Attendance
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/survey">
              <Activity className="size-3.5" /> Surveys
            </Link>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              const url = `${window.location.origin}/students?student=${student.id}`;
              const clipboard = navigator.clipboard;
              if (!clipboard) {
                toast.error("Clipboard access is unavailable");
                return;
              }
              clipboard
                .writeText(url)
                .then(() => toast.success("Record link copied", { description: url }))
                .catch(() => toast.error("Could not copy the link"));
            }}
          >
            Copy record link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddStudentDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (input: {
    name: string;
    email: string;
    program: string;
    department: string;
    year: number;
    enrolledCourseIds: string[];
  }) => void;
}) {
  const { data } = useData();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [program, setProgram] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [year, setYear] = React.useState("1");
  const [courseIds, setCourseIds] = React.useState<string[]>([]);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setName("");
      setEmail("");
      setProgram("");
      setDepartment("");
      setYear("1");
      setCourseIds([]);
      setError("");
    }
  }, [open]);

  const toggleCourse = (id: string, checked: boolean) =>
    setCourseIds((prev) => (checked ? [...prev, id] : prev.filter((c) => c !== id)));

  const submit = () => {
    if (name.trim().length < 2) return setError("Full name is required.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Enter a valid email address.");
    if (data.students.some((s) => s.email.toLowerCase() === email.trim().toLowerCase()))
      return setError("A student with this email already exists.");
    if (!program.trim() || !department.trim()) return setError("Program and department are required.");
    onCreate({
      name: name.trim(),
      email: email.trim(),
      program: program.trim(),
      department: department.trim(),
      year: Number(year),
      enrolledCourseIds: courseIds,
    });
  };

  const field = (label: string, node: React.ReactNode) => (
    <div className="space-y-1">
      <Label className="text-[10px]">{label}</Label>
      {node}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm">Add student</DialogTitle>
          <DialogDescription className="text-[11px]">
            Creates a record across every system — pick courses to enroll immediately.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2.5">
          {field("Full name", <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ada Lovelace" className="col-span-2 h-8 text-[11px]" />)}
          {field("Email", <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ada@mail.com" className="col-span-2 h-8 text-[11px]" />)}
          {field("Program", <Input value={program} onChange={(e) => setProgram(e.target.value)} placeholder="B.Sc. Computer Science" className="h-8 text-[11px]" />)}
          {field("Department", <Input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Computer Science" className="h-8 text-[11px]" />)}
          {field("Year", (
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4].map((y) => (
                  <SelectItem key={y} value={String(y)} className="text-[11px]">Year {y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
          <div className="space-y-1">
            <Label className="text-[10px]">Enroll in courses</Label>
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-border/70 p-2">
              {data.courses.map((course) => (
                <label key={course.id} className="flex cursor-pointer items-center gap-2 text-[11px]">
                  <Checkbox
                    checked={courseIds.includes(course.id)}
                    onCheckedChange={(checked) => toggleCourse(course.id, checked === true)}
                  />
                  <span className="font-medium">{course.code}</span>
                  <span className="truncate text-muted-foreground">{course.title}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        {error ? <p className="text-[11px] font-medium text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button size="sm" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button size="sm" onClick={submit}>Create student</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}