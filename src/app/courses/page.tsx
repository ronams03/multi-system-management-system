"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronRight,
  Clock,
  Download,
  GraduationCap,
  Layers,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/lib/store";
import { HERO_IMAGES } from "@/lib/modules";
import {
  courseAssessmentAverage,
  courseAttendanceRate,
  courseComparison,
  courseRoster,
  letterGrade,
  weightedPercentage,
} from "@/lib/analytics";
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
  accentHex,
} from "@/components/common";
import { DonutChart, HorizontalBars } from "@/components/charts-lazy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const DEPT_COLORS = ["#2563eb", "#7c3aed", "#059669", "#ea580c", "#db2777", "#0891b2", "#d97706", "#4f46e5"];

export default function CoursesPage() {
  return (
    <React.Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted/40" />}>
      <CoursesView />
    </React.Suspense>
  );
}

function CoursesView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data } = useData();
  const [courseForm, setCourseForm] = React.useState<{ open: boolean; id: string | null }>({
    open: false,
    id: null,
  });

  const [query, setQuery] = React.useState("");
  const [department, setDepartment] = React.useState("all");
  const [sort, setSort] = React.useState("code");
  const [selectedId, setSelectedId] = React.useState<string | null>(
    searchParams.get("course"),
  );

  React.useEffect(() => {
    setSelectedId(searchParams.get("course"));
  }, [searchParams]);

  const comparison = React.useMemo(() => courseComparison(data), [data]);

  const departments = React.useMemo(
    () => [...new Set(data.courses.map((course) => course.department))].sort(),
    [data.courses],
  );

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return comparison
      .filter((row) => {
        if (department !== "all" && row.course.department !== department) return false;
        if (!needle) return true;
        return (
          row.course.code.toLowerCase().includes(needle) ||
          row.course.title.toLowerCase().includes(needle) ||
          row.course.instructor.toLowerCase().includes(needle) ||
          row.course.department.toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => {
        switch (sort) {
          case "enrolled":
            return b.enrolled - a.enrolled;
          case "attendance":
            return b.attendance - a.attendance;
          case "average":
            return b.average - a.average;
          case "capacity":
            return b.enrolled / b.capacity - a.enrolled / a.capacity;
          default:
            return a.code.localeCompare(b.code);
        }
      });
  }, [comparison, department, query, sort]);

  const totalEnrolled = comparison.reduce((sum, row) => sum + row.enrolled, 0);
  const totalCapacity = comparison.reduce((sum, row) => sum + row.capacity, 0);
  const utilization = totalCapacity ? (totalEnrolled / totalCapacity) * 100 : 0;
  const avgClass = comparison.length ? totalEnrolled / comparison.length : 0;
  const avgGrade = comparison.length
    ? comparison.reduce((sum, row) => sum + row.average, 0) / comparison.length
    : 0;

  const deptBreakdown = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const row of comparison) {
      map.set(row.course.department, (map.get(row.course.department) ?? 0) + row.enrolled);
    }
    return [...map.entries()].map(([name, value], index) => ({
      name,
      value,
      color: DEPT_COLORS[index % DEPT_COLORS.length],
    }));
  }, [comparison]);

  const closeCourse = () => {
    setSelectedId(null);
    if (searchParams.get("course")) router.replace("/courses", { scroll: false });
  };

  const selected = comparison.find((row) => row.course.id === selectedId) ?? null;

  const exportCsv = () => {
    const rows = [
      ["Code", "Title", "Instructor", "Department", "Credits", "Enrolled", "Capacity", "Attendance %", "Average %", "Letter"],
      ...comparison.map((row) => [
        row.code,
        row.course.title,
        row.course.instructor,
        row.course.department,
        String(row.course.credits),
        String(row.enrolled),
        String(row.capacity),
        row.attendance.toFixed(1),
        row.average.toFixed(1),
        letterGrade(row.average),
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "course-catalog.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Course catalog exported", { description: `${comparison.length} courses` });
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="neutral"
        eyebrow="Course catalog"
        title="Sections, seats and signals."
        description="Every course carries its roster, schedule, capacity and live performance — enrollment feeds the roster, attendance and gradebook read from the same source."
        image={HERO_IMAGES.courses}
        actions={
          <>
            <Button size="sm" onClick={() => setCourseForm({ open: true, id: null })}>
              <Plus className="size-3.5" /> New course
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="size-3.5" /> Export catalog
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/enrollment">
                <Users className="size-3.5" /> Manage enrollment
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[320px] grid-cols-2 gap-2">
          <GlassStat label="Courses" value={comparison.length} accent="gms" />
          <GlassStat label="Seats filled" value={totalEnrolled} accent="ems" />
          <GlassStat label="Utilisation" value={formatPercent(utilization, 0)} accent="sms" />
          <GlassStat label="Avg grade" value={letterGrade(avgGrade)} accent="ams" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active courses"
          value={comparison.length}
          hint={`${departments.length} departments · ${data.courses.reduce((sum, course) => sum + course.credits, 0)} credits offered`}
          icon={<BookOpen className="size-3.5" />}
          accent="gms"
        />
        <KpiCard
          label="Students enrolled"
          value={totalEnrolled}
          hint={`${avgClass.toFixed(1)} per section on average`}
          icon={<Users className="size-3.5" />}
          accent="ems"
          spark={comparison.map((row) => row.enrolled)}
        />
        <KpiCard
          label="Capacity utilisation"
          value={formatPercent(utilization, 0)}
          hint={`${totalCapacity - totalEnrolled} seats remaining`}
          icon={<Layers className="size-3.5" />}
          accent="sms"
        />
        <KpiCard
          label="Average course grade"
          value={letterGrade(avgGrade)}
          hint={`${formatPercent(avgGrade)} weighted across sections`}
          icon={<GraduationCap className="size-3.5" />}
          accent="ams"
        />
      </div>

      <SectionCard
        title="Course sections"
        description={`${filtered.length} of ${comparison.length} sections`}
        accent="gms"
        contentClassName="p-3"
      >
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search course, code, instructor or department…"
              className="h-8 rounded-lg pl-8 text-[11px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:w-auto">
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="h-8 text-[11px] sm:w-[180px]">
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[11px]">All departments</SelectItem>
                {departments.map((option) => (
                  <SelectItem key={option} value={option} className="text-[11px]">
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-8 text-[11px] sm:w-[150px]">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="code" className="text-[11px]">Course code</SelectItem>
                <SelectItem value="enrolled" className="text-[11px]">Most enrolled</SelectItem>
                <SelectItem value="attendance" className="text-[11px]">Best attendance</SelectItem>
                <SelectItem value="average" className="text-[11px]">Highest average</SelectItem>
                <SelectItem value="capacity" className="text-[11px]">Most full</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="size-5" />}
            title="No courses match that search"
            description="Try another code, instructor or department."
            action={
              <Button
                size="xs"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setDepartment("all");
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((row) => {
              const roster = courseRoster(data, row.course.id);
              const fill = row.capacity ? (row.enrolled / row.capacity) * 100 : 0;
              return (
                <button
                  key={row.course.id}
                  onClick={() => setSelectedId(row.course.id)}
                  className="group overflow-hidden rounded-xl border border-border/70 bg-card text-left transition-all hover:-translate-y-0.5 hover:border-border hover:shadow-md"
                >
                  <div className="h-1" style={{ background: row.course.color }} />
                  <div className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold tracking-tight">
                            {row.code}
                          </span>
                          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
                            {row.course.credits} cr
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] font-medium text-foreground">
                          {row.course.title}
                        </p>
                        <p className="truncate text-[9px] text-muted-foreground">
                          {row.course.instructor}
                        </p>
                      </div>
                      <ChevronRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-2.5" /> {row.course.schedule}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-2.5" /> {row.course.room}
                      </span>
                    </div>

                    <div className="mt-2.5">
                      <div className="mb-1 flex items-center justify-between text-[9px]">
                        <span className="text-muted-foreground">
                          {row.enrolled} / {row.capacity} seats
                        </span>
                        <span
                          className={cn(
                            "font-semibold tabular-nums",
                            fill > 92 ? "text-destructive" : fill > 75 ? "text-warning" : "text-success",
                          )}
                        >
                          {Math.round(fill)}% full
                        </span>
                      </div>
                      <ProgressBar
                        value={fill}
                        accent={fill > 92 ? "danger" : fill > 75 ? "warning" : "ems"}
                      />
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2">
                      <div className="flex -space-x-1.5">
                        {roster.slice(0, 4).map((student) => (
                          <Avatar
                            key={student.id}
                            name={student.name}
                            tone={student.avatarTone}
                            size="xs"
                            className="ring-2 ring-card"
                          />
                        ))}
                        {roster.length > 4 ? (
                          <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[9px] font-medium text-muted-foreground ring-2 ring-card">
                            +{roster.length - 4}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2 text-[9px]">
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <span className="size-1.5 rounded-full bg-ams" />
                          {Math.round(row.attendance)}%
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <span
                            className="size-1.5 rounded-full"
                            style={{ background: row.course.color }}
                          />
                          {letterGrade(row.average)}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </SectionCard>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Seat utilisation"
          description="Enrolled students against section capacity"
          accent="ems"
        >
          <HorizontalBars
            data={comparison
              .slice()
              .sort((a, b) => b.enrolled / b.capacity - a.enrolled / a.capacity)
              .map((row) => ({
                label: row.code,
                value: Number(((row.enrolled / row.capacity) * 100).toFixed(1)),
                second: undefined,
              }))}
            suffix="%"
            color={accentHex("ems")}
            height={330}
          />
          <div className="mt-1 flex items-center justify-between text-[9px] text-muted-foreground">
            <span>Dashed intervention line at 90% capacity is enforced by admissions.</span>
            <span className="font-medium text-foreground">
              {formatPercent(utilization, 0)} overall
            </span>
          </div>
        </SectionCard>

        <SectionCard
          title="Enrollment by department"
          description="Share of filled seats"
          accent="gms"
        >
          <DonutChart
            data={deptBreakdown}
            centerValue={String(totalEnrolled)}
            centerLabel="Seats"
            height={190}
          />
          <div className="mt-2 space-y-1 border-t border-border/60 pt-2">
            {deptBreakdown
              .slice()
              .sort((a, b) => b.value - a.value)
              .slice(0, 5)
              .map((entry) => (
                <div key={entry.name} className="flex items-center justify-between text-[10px]">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span
                      className="size-1.5 rounded-full"
                      style={{ background: entry.color }}
                    />
                    {entry.name}
                  </span>
                  <span className="font-semibold tabular-nums">{entry.value}</span>
                </div>
              ))}
          </div>
        </SectionCard>
      </div>

      <CourseDialog
        courseId={selected?.course.id ?? null}
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) closeCourse();
        }}
        onSelectStudent={(id) => router.push(`/students?student=${id}`)}
        onEditCourse={(id) => setCourseForm({ open: true, id })}
      />

      <CourseFormDialog
        key={`${courseForm.open}-${courseForm.id ?? "new"}`}
        open={courseForm.open}
        courseId={courseForm.id}
        onOpenChange={(open) => setCourseForm((prev) => ({ ...prev, open }))}
        onSaved={(course) => {
          setCourseForm({ open: false, id: null });
          setSelectedId(course.id);
        }}
      />
    </div>
  );
}

function CourseDialog({
  courseId,
  open,
  onOpenChange,
  onSelectStudent,
  onEditCourse,
}: {
  courseId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectStudent: (id: string) => void;
  onEditCourse: (id: string) => void;
}) {
  const { data, deleteCourse } = useData();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  React.useEffect(() => setConfirmDelete(false), [courseId, open]);
  const course = data.courses.find((entry) => entry.id === courseId) ?? null;

  const roster = React.useMemo(
    () => (course ? courseRoster(data, course.id) : []),
    [course, data],
  );
  const assessments = React.useMemo(
    () => (course ? data.assessments.filter((entry) => entry.courseId === course.id) : []),
    [course, data.assessments],
  );
  const attendance = React.useMemo(
    () => (course ? courseAttendanceRate(data, course.id) : 0),
    [course, data],
  );
  const average = React.useMemo(
    () => (course ? courseAssessmentAverage(assessments, data.grades, roster) : 0),
    [assessments, course, data.grades, roster],
  );

  if (!course) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Course not found</DialogTitle>
            <DialogDescription className="text-[11px]">
              This section is not part of the current demo catalog.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  const fill = course.capacity ? (roster.length / course.capacity) * 100 : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[760px]">
        <DialogHeader>
          <div className="flex items-start gap-2.5">
            <span
              className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-white"
              style={{ background: course.color }}
            >
              <BookOpen className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base">
                {course.code} · {course.title}
              </DialogTitle>
              <DialogDescription className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                <span>{course.instructor}</span>
                <span className="inline-flex items-center gap-1">
                  <Building2 className="size-3" /> {course.department}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3" /> {course.schedule}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" /> {course.room}
                </span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <GlassStat label="Enrolled" value={roster.length} accent="ems" />
          <GlassStat label="Capacity" value={course.capacity} accent="sms" />
          <GlassStat label="Attendance" value={formatPercent(attendance, 0)} accent="ams" />
          <GlassStat label="Average" value={letterGrade(average)} accent="gms" />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[10px]">
            <span className="text-muted-foreground">Seat utilisation</span>
            <span className="font-medium tabular-nums">
              {roster.length} / {course.capacity} · {Math.round(fill)}%
            </span>
          </div>
          <ProgressBar value={fill} accent={fill > 92 ? "danger" : fill > 75 ? "warning" : "ems"} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {assessments.map((assessment) => (
            <span
              key={assessment.id}
              className="rounded-full border border-border/70 bg-muted/30 px-2 py-0.5 text-[9px] text-muted-foreground"
            >
              {assessment.title} · {assessment.weight}%
            </span>
          ))}
        </div>

        <div className="overflow-hidden rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-7 text-[9px] uppercase tracking-wide">Student</TableHead>
                <TableHead className="h-7 text-center text-[9px] uppercase tracking-wide">Year</TableHead>
                <TableHead className="h-7 text-[9px] uppercase tracking-wide">Attendance</TableHead>
                <TableHead className="h-7 text-center text-[9px] uppercase tracking-wide">Weighted</TableHead>
                <TableHead className="h-7 text-center text-[9px] uppercase tracking-wide">Grade</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roster.map((student) => {
                const percentage = weightedPercentage(assessments, data.grades, student.id);
                const studentAttendance = student.attendanceRate;
                return (
                  <TableRow
                    key={student.id}
                    onClick={() => onSelectStudent(student.id)}
                    className="cursor-pointer text-[10px]"
                  >
                    <TableCell className="py-1.5">
                      <div className="flex items-center gap-2">
                        <Avatar name={student.name} tone={student.avatarTone} size="xs" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{student.name}</p>
                          <p className="text-[9px] text-muted-foreground">{student.id}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center tabular-nums">{student.year}</TableCell>
                    <TableCell>
                      <div className="flex w-24 items-center gap-1.5">
                        <ProgressBar
                          value={studentAttendance}
                          accent={studentAttendance < 80 ? "danger" : "ams"}
                          className="flex-1"
                        />
                        <span className="w-7 text-right text-[9px] tabular-nums">
                          {Math.round(studentAttendance)}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {percentage.toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-center font-semibold">
                      {letterGrade(percentage)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <DialogFooter className="gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onEditCourse(course.id)}
          >
            <Pencil className="size-3.5" /> Edit course
          </Button>
          {confirmDelete ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                deleteCourse(course.id);
                toast.success(`Course deleted · ${course.code}`, {
                  description: "Enrollments, assessments and attendance for this section were removed.",
                });
                onOpenChange(false);
              }}
            >
              <Trash2 className="size-3.5" /> Confirm delete
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-3.5" /> Delete
            </Button>
          )}
          <Button asChild size="sm" variant="outline">
            <Link href="/attendance">
              <Clock className="size-3.5" /> Attendance register
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/grading">
              <GraduationCap className="size-3.5" /> Open gradebook
              <ArrowUpRight className="size-3" />
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const COURSE_COLORS = [
  { name: "Blue", hex: "#2563eb" },
  { name: "Violet", hex: "#7c3aed" },
  { name: "Emerald", hex: "#059669" },
  { name: "Amber", hex: "#d97706" },
  { name: "Rose", hex: "#db2777" },
  { name: "Cyan", hex: "#0891b2" },
  { name: "Indigo", hex: "#4f46e5" },
  { name: "Orange", hex: "#ea580c" },
];

function CourseFormDialog({
  open,
  courseId,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  courseId: string | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (course: { id: string }) => void;
}) {
  const { data, createCourse, updateCourse } = useData();
  const existing = courseId ? data.courses.find((c) => c.id === courseId) ?? null : null;
  const enrolled = existing
    ? data.students.filter((s) => s.enrolledCourseIds.includes(existing.id)).length
    : 0;

  const [code, setCode] = React.useState(existing?.code ?? "");
  const [title, setTitle] = React.useState(existing?.title ?? "");
  const [instructor, setInstructor] = React.useState(existing?.instructor ?? "");
  const [department, setDepartment] = React.useState(existing?.department ?? "Computer Science");
  const [credits, setCredits] = React.useState(String(existing?.credits ?? 3));
  const [capacity, setCapacity] = React.useState(String(existing?.capacity ?? 40));
  const [schedule, setSchedule] = React.useState(existing?.schedule ?? "Mon · Wed · 10:00");
  const [room, setRoom] = React.useState(existing?.room ?? "Bldg A · 101");
  const [color, setColor] = React.useState(existing?.color ?? COURSE_COLORS[0].hex);
  const [error, setError] = React.useState("");

  const save = () => {
    const creditsNum = Number(credits);
    const capacityNum = Number(capacity);
    if (!code.trim() || !title.trim() || !instructor.trim() || !department.trim()) {
      setError("Course code, title, instructor and department are required.");
      return;
    }
    if (!Number.isInteger(creditsNum) || creditsNum < 1 || creditsNum > 6) {
      setError("Credits must be a whole number between 1 and 6.");
      return;
    }
    if (!Number.isInteger(capacityNum) || capacityNum < enrolled) {
      setError(`Capacity must be at least the ${enrolled} students currently enrolled.`);
      return;
    }
    const input = {
      code: code.trim().toUpperCase(),
      title: title.trim(),
      instructor: instructor.trim(),
      department: department.trim(),
      credits: creditsNum,
      capacity: capacityNum,
      schedule: schedule.trim() || "TBA",
      room: room.trim() || "TBA",
      color,
    };
    if (existing) {
      updateCourse(existing.id, input);
      toast.success(`Course updated · ${input.code}`);
      onSaved({ id: existing.id });
    } else {
      const created = createCourse(input);
      toast.success(`Course created · ${created.code}`, {
        description: "It is now available for enrollment, attendance and grading.",
      });
      onSaved({ id: created.id });
    }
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
          <DialogTitle className="text-sm">
            {existing ? `Edit ${existing.code}` : "New course"}
          </DialogTitle>
          <DialogDescription className="text-[11px]">
            {existing
              ? "Changes apply everywhere this section appears — roster, register, gradebook and capacity."
              : "Adds a section that enrollment, attendance and grading can immediately use."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2.5">
          {field("Course code", <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS-401" className="h-8 text-[11px]" />)}
          {field("Credits", <Input value={credits} inputMode="numeric" onChange={(e) => setCredits(e.target.value)} className="h-8 text-[11px]" />)}
          {field("Title", <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Operating Systems" className="col-span-2 h-8 text-[11px]" />)}
          {field("Instructor", <Input value={instructor} onChange={(e) => setInstructor(e.target.value)} placeholder="Dr. Jane Smith" className="h-8 text-[11px]" />)}
          {field("Department", <Input value={department} onChange={(e) => setDepartment(e.target.value)} className="h-8 text-[11px]" />)}
          {field("Schedule", <Input value={schedule} onChange={(e) => setSchedule(e.target.value)} className="h-8 text-[11px]" />)}
          {field("Room", <Input value={room} onChange={(e) => setRoom(e.target.value)} className="h-8 text-[11px]" />)}
          {field(`Capacity${existing ? ` · ${enrolled} enrolled` : ""}`, <Input value={capacity} inputMode="numeric" onChange={(e) => setCapacity(e.target.value)} className="h-8 text-[11px]" />)}
          {field("Accent color", (
            <Select value={color} onValueChange={setColor}>
              <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {COURSE_COLORS.map((c) => (
                  <SelectItem key={c.hex} value={c.hex} className="text-[11px]">{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
        </div>
        {error ? <p className="text-[11px] font-medium text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button size="sm" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button size="sm" onClick={save}>{existing ? "Save changes" : "Create course"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}