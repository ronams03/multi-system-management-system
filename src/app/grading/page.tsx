"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Calculator,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import {
  atRiskStudents,
  courseAssessmentAverage,
  courseComparison,
  courseRoster,
  gradeDistribution,
  letterGrade,
  weightedPercentage,
} from "@/lib/analytics";
import { formatDate, formatPercent } from "@/lib/format";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DonutChart, GroupedBarChart, HorizontalBars } from "@/components/charts-lazy";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AssessmentType } from "@/lib/types";

function scoreTone(pct: number) {
  if (pct >= 90) return "text-success";
  if (pct >= 80) return "text-ams";
  if (pct >= 70) return "text-warning";
  return "text-destructive";
}

const assessmentTypes: AssessmentType[] = [
  "quiz",
  "assignment",
  "midterm",
  "final",
  "project",
  "participation",
];

export default function GradingPage() {
  const { data, submitGrade, createAssessment, issueTranscript } = useData();
  const [courseId, setCourseId] = React.useState(data.courses[0]?.id ?? "");
  const [query, setQuery] = React.useState("");
  const [edit, setEdit] = React.useState<{ studentId: string; assessmentId: string } | null>(null);
  const [scoreInput, setScoreInput] = React.useState("");
  const [newOpen, setNewOpen] = React.useState(false);
  const [transcriptOpen, setTranscriptOpen] = React.useState(false);
  const [transcriptStudentId, setTranscriptStudentId] = React.useState("");

  const [form, setForm] = React.useState<{
    title: string;
    type: AssessmentType;
    weight: string;
    maxScore: string;
    dueDate: string;
  }>({ title: "", type: "quiz", weight: "10", maxScore: "100", dueDate: "2026-12-20" });

  const course = data.courses.find((c) => c.id === courseId) ?? data.courses[0];
  const assessments = data.assessments.filter((a) => a.courseId === course.id);
  const roster = courseRoster(data, course.id);
  const courseGrades = data.grades.filter((g) =>
    assessments.some((a) => a.id === g.assessmentId),
  );
  const courseAverage = courseAssessmentAverage(assessments, data.grades, roster);
  const distribution = gradeDistribution(data, course.id);
  const comparison = courseComparison(data);
  const risk = atRiskStudents(data);

  const percentages = roster
    .map((student) => weightedPercentage(assessments, data.grades, student.id))
    .sort((a, b) => a - b);
  const median =
    percentages.length === 0
      ? 0
      : percentages.length % 2 === 1
        ? percentages[(percentages.length - 1) / 2]
        : (percentages[percentages.length / 2 - 1] + percentages[percentages.length / 2]) / 2;

  const expected = roster.length * assessments.length;
  const completion = expected === 0 ? 0 : Math.round((courseGrades.length / expected) * 100);

  const filteredRoster = roster
    .filter(
      (student) =>
        student.name.toLowerCase().includes(query.toLowerCase()) ||
        student.id.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) => {
      const pa = weightedPercentage(assessments, data.grades, a.id);
      const pb = weightedPercentage(assessments, data.grades, b.id);
      return pb - pa;
    });

  const assessmentAverages = assessments.map((assessment) => {
    const grades = data.grades.filter((g) => g.assessmentId === assessment.id);
    const average =
      grades.length === 0
        ? 0
        : (grades.reduce((sum, g) => sum + (g.score / assessment.maxScore) * 100, 0) /
            grades.length);
    return {
      label: assessment.title.replace(" Exam", "").replace(" 0", " "),
      average: Number(average.toFixed(1)),
      weight: assessment.weight,
    };
  });

  const selectedAssessment = edit
    ? data.assessments.find((a) => a.id === edit.assessmentId)
    : undefined;
  const selectedStudent = edit
    ? data.students.find((s) => s.id === edit.studentId)
    : undefined;

  const openEditor = (studentId: string, assessmentId: string) => {
    const record = data.grades.find(
      (g) => g.studentId === studentId && g.assessmentId === assessmentId,
    );
    setScoreInput(record ? String(record.score) : "");
    setEdit({ studentId, assessmentId });
  };

  const saveGrade = () => {
    if (!edit || !selectedAssessment) return;
    const value = Number(scoreInput);
    if (Number.isNaN(value) || value < 0 || value > selectedAssessment.maxScore) {
      toast.error(`Enter a score between 0 and ${selectedAssessment.maxScore}`);
      return;
    }
    submitGrade({
      assessmentId: edit.assessmentId,
      studentId: edit.studentId,
      score: value,
    });
    toast.success("Grade saved", {
      description: `${selectedStudent?.name} · ${selectedAssessment.title} · ${value}/${selectedAssessment.maxScore}`,
    });
    setEdit(null);
  };

  const saveAssessment = () => {
    const weight = Number(form.weight);
    const maxScore = Number(form.maxScore);
    if (!form.title.trim()) {
      toast.error("Give the assessment a title");
      return;
    }
    if (Number.isNaN(weight) || weight <= 0 || weight > 100) {
      toast.error("Weight must be between 1 and 100");
      return;
    }
    if (Number.isNaN(maxScore) || maxScore <= 0) {
      toast.error("Max score must be greater than zero");
      return;
    }
    createAssessment({
      courseId: course.id,
      title: form.title.trim(),
      type: form.type,
      weight,
      maxScore,
      dueDate: form.dueDate,
    });
    toast.success("Assessment created", {
      description: `${form.title} · ${weight}% of the final grade`,
    });
    setForm({ title: "", type: "quiz", weight: "10", maxScore: "100", dueDate: "2026-12-20" });
    setNewOpen(false);
  };

  const openTranscript = () => {
    setTranscriptStudentId(roster[0]?.id ?? data.students[0]?.id ?? "");
    setTranscriptOpen(true);
  };

  const transcriptStudent = data.students.find((s) => s.id === transcriptStudentId);

  const transcriptRows = transcriptStudent
    ? transcriptStudent.enrolledCourseIds
        .map((id) => {
          const enrolledCourse = data.courses.find((c) => c.id === id);
          if (!enrolledCourse) return null;
          const courseAssessments = data.assessments.filter((a) => a.courseId === id);
          const pct = weightedPercentage(courseAssessments, data.grades, transcriptStudent.id);
          return {
            course: enrolledCourse,
            pct,
            letter: letterGrade(pct),
          };
        })
        .filter(Boolean) as Array<{ course: (typeof data.courses)[number]; pct: number; letter: string }>
    : [];

  const exportGradebook = () => {
    const header = [
      "Student",
      "ID",
      ...assessments.map((a) => `${a.title} (/${a.maxScore}, ${a.weight}%)`),
      "Weighted %",
      "Letter",
    ];
    const rows = roster.map((student) => {
      const pct = weightedPercentage(assessments, data.grades, student.id);
      return [
        student.name,
        student.id,
        ...assessments.map((a) => {
          const grade = data.grades.find(
            (g) => g.studentId === student.id && g.assessmentId === a.id,
          );
          return grade ? String(grade.score) : "";
        }),
        pct.toFixed(1),
        letterGrade(pct),
      ];
    });
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${course.code}-gradebook.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Gradebook exported");
  };

  const totalWeight = assessments.reduce((sum, a) => sum + a.weight, 0);

  return (
    <div className="space-y-4">
      <PageHero
        module="gms"
        eyebrow="Grading Management System · GMS"
        title="Grades that add up."
        description="Weighted gradebooks, rubric-friendly scoring and transcript generation. Every mark rolls up into GPA, analytics and early-alert signals in real time."
        image={MODULES.grading.image}
        actions={
          <>
            <Button size="sm" onClick={() => setNewOpen(true)}>
              <Plus className="size-3.5" /> New assessment
            </Button>
            <Button variant="outline" size="sm" onClick={openTranscript}>
              <FileText className="size-3.5" /> Generate transcript
            </Button>
            <Button variant="ghost" size="sm" onClick={exportGradebook}>
              <Download className="size-3.5" /> Export
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Course average" value={`${courseAverage.toFixed(1)}%`} accent="gms" />
          <GlassStat label="Median" value={`${median.toFixed(1)}%`} accent="ams" />
          <GlassStat label="Assessments" value={assessments.length} accent="neutral" />
          <GlassStat label="At risk" value={risk.length} accent="danger" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={`${course.code} average`}
          value={formatPercent(courseAverage)}
          hint={`${roster.length} students · ${assessments.length} assessments`}
          icon={<GraduationCap className="size-3.5" />}
          accent="gms"
          spark={assessmentAverages.map((a) => a.average)}
        />
        <KpiCard
          label="Median score"
          value={formatPercent(median)}
          hint="Middle of the weighted distribution"
          icon={<Calculator className="size-3.5" />}
          accent="ams"
        />
        <KpiCard
          label="Grade completion"
          value={`${completion}%`}
          hint={`${courseGrades.length} of ${expected} score records`}
          icon={<ClipboardCheck className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="At-risk cohort"
          value={risk.length}
          hint="Declining grades or attendance"
          icon={<AlertTriangle className="size-3.5" />}
          accent="danger"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Gradebook"
          description={`${course.code} · ${course.title}`}
          accent="gms"
          contentClassName="p-0"
          action={
            <div className="flex items-center gap-2">
              <div className="relative hidden sm:block">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search students"
                  className="h-7 w-[148px] rounded-lg pl-7 text-[11px]"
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
            </div>
          }
        >
          <div className="max-h-[430px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="sticky left-0 z-20 min-w-[190px] bg-card text-[10px] uppercase tracking-wide">
                    Student
                  </TableHead>
                  {assessments.map((assessment) => (
                    <TableHead key={assessment.id} className="min-w-[88px] text-center text-[10px]">
                      <span className="block font-semibold normal-case text-foreground">
                        {assessment.title.replace(" Exam", "")}
                      </span>
                      <span className="block text-[9px] font-normal text-muted-foreground">
                        {assessment.weight}% · /{assessment.maxScore}
                      </span>
                    </TableHead>
                  ))}
                  <TableHead className="min-w-[92px] text-right text-[10px] uppercase tracking-wide">
                    Weighted
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRoster.map((student) => {
                  const pct = weightedPercentage(assessments, data.grades, student.id);
                  return (
                    <TableRow key={student.id} className="text-[11px]">
                      <TableCell className="sticky left-0 z-10 bg-card py-1.5">
                        <div className="flex items-center gap-2">
                          <Avatar name={student.name} tone={student.avatarTone} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{student.name}</p>
                            <p className="text-[9px] text-muted-foreground">{student.id}</p>
                          </div>
                        </div>
                      </TableCell>
                      {assessments.map((assessment) => {
                        const grade = data.grades.find(
                          (g) => g.studentId === student.id && g.assessmentId === assessment.id,
                        );
                        const cellPct = grade ? (grade.score / assessment.maxScore) * 100 : 0;
                        return (
                          <TableCell key={assessment.id} className="p-1 text-center">
                            <button
                              onClick={() => openEditor(student.id, assessment.id)}
                              className="group flex w-full flex-col items-center rounded-md px-1 py-1 transition-colors hover:bg-muted"
                            >
                              <span className={cn("text-[11px] font-semibold tabular-nums", scoreTone(cellPct))}>
                                {grade ? grade.score : "—"}
                              </span>
                              <span className="mt-0.5 h-0.5 w-6 overflow-hidden rounded-full bg-muted">
                                <span
                                  className={cn(
                                    "block h-full rounded-full",
                                    cellPct >= 90
                                      ? "bg-success"
                                      : cellPct >= 80
                                        ? "bg-ams"
                                        : cellPct >= 70
                                          ? "bg-warning"
                                          : "bg-destructive",
                                  )}
                                  style={{ width: `${cellPct}%` }}
                                />
                              </span>
                            </button>
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right">
                        <div className="flex flex-col items-end">
                          <span className={cn("text-[11px] font-semibold tabular-nums", scoreTone(pct))}>
                            {pct.toFixed(1)}%
                          </span>
                          <span className="text-[9px] font-medium text-muted-foreground">
                            {letterGrade(pct)}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-2.5">
            <p className="text-[10px] text-muted-foreground">
              Click any score to edit · {roster.length} students · {totalWeight}% weight allocated
            </p>
            <div className="flex gap-2">
              <Button size="xs" variant="outline" onClick={exportGradebook}>
                <Download className="size-3" /> Export
              </Button>
              <Button size="xs" variant="outline" onClick={openTranscript}>
                <FileText className="size-3" /> Transcript
              </Button>
            </div>
          </div>
        </SectionCard>

        <div className="space-y-3">
          <SectionCard
            title="Grade distribution"
            description={`${course.code} · weighted averages`}
            accent="gms"
          >
            <DonutChart
              data={distribution.map((bucket) => ({
                name: bucket.grade,
                value: bucket.count,
                color: bucket.color,
              }))}
              centerValue={courseAverage.toFixed(1)}
              centerLabel="Average"
              height={150}
            />
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/60 pt-2 text-[10px]">
              <div>
                <p className="text-muted-foreground">Highest</p>
                <p className="text-sm font-semibold tabular-nums">
                  {percentages.length ? percentages[percentages.length - 1].toFixed(1) : "0.0"}%
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Lowest</p>
                <p className="text-sm font-semibold tabular-nums">
                  {percentages.length ? percentages[0].toFixed(1) : "0.0"}%
                </p>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Grading scheme" description="Weights sum to the final grade" accent="gms">
            <div className="space-y-2.5">
              {assessments.map((assessment) => (
                <div key={assessment.id}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="capitalize">{assessment.title}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {assessment.weight}% · {assessment.type}
                    </span>
                  </div>
                  <ProgressBar value={assessment.weight} accent="gms" className="mt-1 h-1" />
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-muted/50 px-2.5 py-2 text-[10px]">
              <span className="text-muted-foreground">Total weight</span>
              <span className={cn("font-semibold tabular-nums", totalWeight === 100 ? "text-success" : "text-warning")}>
                {totalWeight}%
              </span>
            </div>
            <Button size="xs" variant="outline" className="mt-2 w-full" onClick={() => setNewOpen(true)}>
              <Plus className="size-3" /> Add assessment
            </Button>
          </SectionCard>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Assessment performance"
          description="Average score per assessment · weighted contribution"
          accent="gms"
          action={
            <span className="text-[10px] text-muted-foreground">
              Course average {courseAverage.toFixed(1)}%
            </span>
          }
        >
          <GroupedBarChart
            data={assessmentAverages}
            keys={[{ key: "average", label: "Average score", color: accentHex("gms") }]}
            suffix="%"
            height={220}
          />
        </SectionCard>

        <SectionCard
          title="Early-warning flags"
          description="Students crossing intervention thresholds"
          accent="warning"
          action={
            <Button asChild variant="ghost" size="xs">
              <Link href="/students?risk=1">
                All <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          }
        >
          <div className="space-y-1">
            {risk.slice(0, 5).map((student) => (
              <div key={student.id} className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-muted/60">
                <Avatar name={student.name} tone={student.avatarTone} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium">{student.name}</p>
                  <p className="truncate text-[10px] text-muted-foreground">{student.program}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold tabular-nums text-destructive">
                    {student.gpa.toFixed(2)}
                  </p>
                  <p className="text-[9px] text-muted-foreground">GPA</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 rounded-lg border border-warning/25 bg-warning/8 p-2.5">
            <p className="flex items-center gap-1.5 text-[10px] font-medium text-warning">
              <Sparkles className="size-3" /> Automated referral
            </p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
              Declining grades trigger a check-in survey and notify assigned advisors.
            </p>
            <Button asChild size="xs" variant="outline" className="mt-2 h-6">
              <Link href="/survey">Open early-alert survey</Link>
            </Button>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Course comparison"
          description="Average grade vs. attendance across departments"
          accent="gms"
          action={
            <div className="flex items-center gap-3 text-[9px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-ams" /> Attendance
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-gms" /> Average grade
              </span>
            </div>
          }
        >
          <HorizontalBars
            data={comparison.map((item) => ({
              label: item.code,
              value: Number(item.attendance.toFixed(1)),
              second: Number(item.average.toFixed(1)),
            }))}
            suffix="%"
            color={accentHex("ams")}
            height={330}
          />
        </SectionCard>

        <SectionCard title="Cohort performance" description="GPA bands and honours" accent="gms">
          <div className="space-y-3">
            {[
              { label: "Dean's list (3.7+)", value: roster.filter((s) => s.gpa >= 3.7).length, accent: "ems" as const },
              { label: "Good standing (2.0–3.69)", value: roster.filter((s) => s.gpa >= 2 && s.gpa < 3.7).length, accent: "ams" as const },
              { label: "Probation (<2.0)", value: roster.filter((s) => s.gpa < 2).length, accent: "danger" as const },
            ].map((band) => (
              <div key={band.label}>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-muted-foreground">{band.label}</span>
                  <span className="font-semibold tabular-nums">{band.value}</span>
                </div>
                <ProgressBar
                  value={(band.value / (roster.length || 1)) * 100}
                  accent={band.accent}
                  className="mt-1"
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-gms/8 px-2.5 py-2">
            <Award className="size-3.5 text-gms" />
            <p className="text-[10px] text-muted-foreground">
              <span className="font-semibold text-foreground">
                {roster.filter((s) => s.gpa >= 3.7).length}
              </span>{" "}
              students qualify for honours this term
            </p>
          </div>
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-border/60 p-2.5">
            <Target className="size-3.5 text-gms" />
            <p className="text-[10px] text-muted-foreground">
              Course target: <span className="font-medium text-foreground">85% average</span> ·
              currently {courseAverage.toFixed(1)}%
            </p>
          </div>
        </SectionCard>
      </div>

      <Dialog open={Boolean(edit)} onOpenChange={(open) => !open && setEdit(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Pencil className="size-4 text-gms" /> Edit grade
            </DialogTitle>
            <DialogDescription className="text-[11px]">
              {selectedStudent?.name} · {selectedAssessment?.title} ·{" "}
              {selectedAssessment?.weight}% weight
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="score" className="text-[11px]">
              Score out of {selectedAssessment?.maxScore}
            </Label>
            <Input
              id="score"
              type="number"
              min={0}
              max={selectedAssessment?.maxScore}
              value={scoreInput}
              onChange={(event) => setScoreInput(event.target.value)}
              className="h-9"
              autoFocus
            />
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Quick set</span>
              <div className="flex gap-1">
                {[0.5, 0.7, 0.8, 0.9, 1].map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() =>
                      setScoreInput(
                        String(Math.round((selectedAssessment?.maxScore ?? 100) * ratio)),
                      )
                    }
                    className="rounded-md border border-border px-1.5 py-0.5 text-[10px] hover:bg-muted"
                  >
                    {Math.round(ratio * 100)}%
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={saveGrade}>
              Save grade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Plus className="size-4 text-gms" /> New assessment
            </DialogTitle>
            <DialogDescription className="text-[11px]">
              Add an assessment to {course.code} · {course.title}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="title" className="text-[11px]">Title</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="e.g. Quiz 02"
                className="h-8 text-[11px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px]">Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(value) =>
                    setForm({ ...form, type: value as AssessmentType })
                  }
                >
                  <SelectTrigger className="h-8 text-[11px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {assessmentTypes.map((type) => (
                      <SelectItem key={type} value={type} className="text-[11px] capitalize">
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="max" className="text-[11px]">Max score</Label>
                <Input
                  id="max"
                  type="number"
                  value={form.maxScore}
                  onChange={(event) => setForm({ ...form, maxScore: event.target.value })}
                  className="h-8 text-[11px]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="weight" className="text-[11px]">Weight (%)</Label>
                <Input
                  id="weight"
                  type="number"
                  value={form.weight}
                  onChange={(event) => setForm({ ...form, weight: event.target.value })}
                  className="h-8 text-[11px]"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="due" className="text-[11px]">Due date</Label>
                <Input
                  id="due"
                  type="date"
                  value={form.dueDate}
                  onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
                  className="h-8 text-[11px]"
                />
              </div>
            </div>
            <p className="rounded-lg bg-muted/50 px-2.5 py-1.5 text-[10px] text-muted-foreground">
              Headroom: {100 - totalWeight}% still unallocated after adding this assessment.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={saveAssessment}>
              Create assessment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={transcriptOpen} onOpenChange={setTranscriptOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <FileText className="size-4 text-gms" /> Official transcript
            </DialogTitle>
            <DialogDescription className="text-[11px]">
              Generated from the shared student record · Fall Term 2026
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Select value={transcriptStudentId} onValueChange={setTranscriptStudentId}>
              <SelectTrigger className="h-8 text-[11px]">
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {data.students.map((student) => (
                  <SelectItem key={student.id} value={student.id} className="text-[11px]">
                    {student.name} · {student.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {transcriptStudent ? (
              <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                <div className="flex items-start justify-between border-b border-border/60 pb-2">
                  <div>
                    <p className="text-xs font-semibold">{transcriptStudent.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {transcriptStudent.id} · {transcriptStudent.program}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold tabular-nums text-gms">
                      {transcriptStudent.gpa.toFixed(2)}
                    </p>
                    <p className="text-[9px] uppercase tracking-wide text-muted-foreground">GPA</p>
                  </div>
                </div>
                <div className="mt-2 space-y-1">
                  {transcriptRows.map((row) => (
                    <div key={row.course.id} className="flex items-center gap-2 text-[10px]">
                      <span className="w-14 font-medium">{row.course.code}</span>
                      <span className="min-w-0 flex-1 truncate text-muted-foreground">
                        {row.course.title}
                      </span>
                      <span className="w-8 text-right tabular-nums">{row.course.credits} cr</span>
                      <span className="w-10 text-right tabular-nums">{row.pct.toFixed(1)}%</span>
                      <span
                        className={cn(
                          "w-6 text-right font-semibold",
                          row.pct >= 80 ? "text-success" : row.pct >= 70 ? "text-warning" : "text-destructive",
                        )}
                      >
                        {row.letter}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2 text-[10px]">
                  <span className="text-muted-foreground">
                    {transcriptRows.reduce((sum, row) => sum + row.course.credits, 0)} credits ·{" "}
                    {transcriptRows.length} courses
                  </span>
                  <StatusPill
                    status={transcriptStudent.gpa >= 2 ? "active" : "probation"}
                    label={transcriptStudent.gpa >= 2 ? "Good standing" : "Probation"}
                  />
                </div>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setTranscriptOpen(false)}>
              Close
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (transcriptStudent) issueTranscript(transcriptStudent.id);
                setTranscriptOpen(false);
                toast.success("Transcript issued", {
                  description: `${transcriptStudent?.name ?? "Student"} · official copy — choose “Save as PDF” in the print dialog`,
                });
                window.setTimeout(() => window.print(), 450);
              }}
            >
              <Download className="size-3.5" /> Download PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}