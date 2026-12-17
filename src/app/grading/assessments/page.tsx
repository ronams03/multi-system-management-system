"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ListChecks,
  Pencil,
  Plus,
  Scale,
  Trash2,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { courseAssessmentAverage, courseRoster } from "@/lib/analytics";
import { formatDate, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  GlassStat,
  KpiCard,
  PageHero,
  ProgressBar,
  SectionCard,
  StatusPill,
} from "@/components/common";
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
import type { AssessmentType } from "@/lib/types";

const assessmentTypes: AssessmentType[] = [
  "quiz",
  "assignment",
  "midterm",
  "final",
  "project",
  "participation",
];

export default function GradingAssessmentsPage() {
  const { data, createAssessment, updateAssessment, deleteAssessment } = useData();
  const [courseId, setCourseId] = React.useState(data.courses[0]?.id ?? "");
  const [open, setOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({
    title: "",
    type: "quiz" as AssessmentType,
    weight: "10",
    maxScore: "100",
    dueDate: "2026-12-20",
  });

  const course = data.courses.find((option) => option.id === courseId) ?? data.courses[0];
  const roster = courseRoster(data, course.id);
  const assessments = data.assessments.filter((assessment) => assessment.courseId === course.id);
  const totalWeight = assessments.reduce((sum, assessment) => sum + assessment.weight, 0);
  const courseAverage = courseAssessmentAverage(assessments, data.grades, roster);
  const expected = roster.length * assessments.length;
  const graded = data.grades.filter((grade) =>
    assessments.some((assessment) => assessment.id === grade.assessmentId),
  ).length;
  const completion = expected ? Math.round((graded / expected) * 100) : 0;

  const rows = assessments.map((assessment) => {
    const grades = data.grades.filter((grade) => grade.assessmentId === assessment.id);
    const average = grades.length
      ? grades.reduce((sum, grade) => sum + (grade.score / assessment.maxScore) * 100, 0) /
        grades.length
      : 0;
    return {
      assessment,
      gradedCount: grades.length,
      average,
      complete: roster.length > 0 && grades.length >= roster.length,
    };
  });

  const blankForm = { title: "", type: "quiz" as AssessmentType, weight: "10", maxScore: "100", dueDate: "2026-12-20" };

  const openCreate = () => {
    setEditingId(null);
    setForm(blankForm);
    setOpen(true);
  };

  const startEdit = (assessment: (typeof assessments)[number]) => {
    setEditingId(assessment.id);
    setForm({
      title: assessment.title,
      type: assessment.type,
      weight: String(assessment.weight),
      maxScore: String(assessment.maxScore),
      dueDate: assessment.dueDate,
    });
    setOpen(true);
  };

  const editingAssessment = editingId ? assessments.find((a) => a.id === editingId) ?? null : null;
  const weightBase = totalWeight - (editingAssessment?.weight ?? 0);

  const submit = () => {
    const weight = Number(form.weight);
    const maxScore = Number(form.maxScore);
    if (!form.title.trim() || !Number.isFinite(weight) || weight <= 0 || !Number.isFinite(maxScore)) {
      toast.error("Add a title, weight and maximum score");
      return;
    }
    if (editingId) {
      updateAssessment(editingId, {
        title: form.title.trim(),
        type: form.type,
        weight,
        maxScore: Math.max(1, Math.round(maxScore)),
        dueDate: form.dueDate,
      });
      toast.success("Assessment updated", {
        description: `${form.title} · ${weight}% · ${course.code} — grades reweighted everywhere`,
      });
    } else {
      createAssessment({
        courseId: course.id,
        title: form.title.trim(),
        type: form.type,
        weight,
        maxScore: Math.max(1, Math.round(maxScore)),
        dueDate: form.dueDate,
      });
      toast.success("Assessment created", {
        description: `${form.title} · ${weight}% · ${course.code}`,
      });
    }
    setOpen(false);
    setEditingId(null);
    setForm(blankForm);
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="gms"
        eyebrow="Grading · assessment management"
        title="Build a gradebook that adds up."
        description="Define weighted assessments per course, watch the weighting balance and see how much of the gradebook has been scored."
        image={MODULES.grading.image}
        actions={
          <>
            <Button size="sm" onClick={openCreate}>
              <Plus className="size-3.5" /> New assessment
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                toast.success("Assessment plan exported", { description: `${assessments.length} items · CSV` })
              }
            >
              <Download className="size-3.5" /> Export plan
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
          <GlassStat label="Assessments" value={assessments.length} accent="gms" />
          <GlassStat label="Weighting" value={`${totalWeight}%`} accent={totalWeight === 100 ? "success" : "warning"} />
          <GlassStat label="Scored" value={`${completion}%`} accent="ams" />
          <GlassStat label="Roster" value={roster.length} accent="ems" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Assessments"
          value={assessments.length}
          hint={`${course.code} · ${course.credits} credits`}
          icon={<ListChecks className="size-3.5" />}
          accent="gms"
        />
        <KpiCard
          label="Total weighting"
          value={`${totalWeight}%`}
          hint={totalWeight === 100 ? "Weights balance to 100%" : `${100 - totalWeight}% unallocated`}
          icon={<Scale className="size-3.5" />}
          accent={totalWeight === 100 ? "success" : "warning"}
        />
        <KpiCard
          label="Gradebook completion"
          value={formatPercent(completion)}
          hint={`${graded} of ${expected} scores entered`}
          icon={<ClipboardCheck className="size-3.5" />}
          accent="ams"
        />
        <KpiCard
          label="Course average"
          value={formatPercent(courseAverage)}
          hint={`${roster.length} enrolled students`}
          icon={<CheckCircle2 className="size-3.5" />}
          accent="ems"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Assessment plan"
          description={`${course.title} · weights define the final grade`}
          accent="gms"
          contentClassName="p-0"
          action={
            <Button size="xs" onClick={openCreate}>
              <Plus className="size-3" /> Add
            </Button>
          }
        >
          <div className="max-h-[440px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="min-w-[200px] text-[10px] uppercase tracking-wide">Assessment</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Type</TableHead>
                  <TableHead className="text-center text-[10px] uppercase tracking-wide">Weight</TableHead>
                  <TableHead className="text-center text-[10px] uppercase tracking-wide">Max</TableHead>
                  <TableHead className="hidden text-center text-[10px] uppercase tracking-wide sm:table-cell">
                    Scored
                  </TableHead>
                  <TableHead className="hidden text-center text-[10px] uppercase tracking-wide sm:table-cell">
                    Avg
                  </TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Due</TableHead>
                  <TableHead className="text-right text-[10px] uppercase tracking-wide">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ assessment, gradedCount, average, complete }) => (
                  <TableRow key={assessment.id} className="text-[11px]">
                    <TableCell className="py-2 font-medium">{assessment.title}</TableCell>
                    <TableCell>
                      <span className="capitalize text-[10px] text-muted-foreground">{assessment.type}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="rounded-full bg-gms/10 px-1.5 py-0.5 text-[10px] font-semibold text-gms">
                        {assessment.weight}%
                      </span>
                    </TableCell>
                    <TableCell className="text-center text-[10px] tabular-nums text-muted-foreground">
                      {assessment.maxScore}
                    </TableCell>
                    <TableCell className="hidden text-center text-[10px] tabular-nums sm:table-cell">
                      {gradedCount}/{roster.length}
                    </TableCell>
                    <TableCell className="hidden text-center text-[10px] font-semibold tabular-nums sm:table-cell">
                      {average ? `${average.toFixed(0)}%` : "—"}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                        <CalendarClock className="size-3" />
                        {formatDate(assessment.dueDate)}
                      </span>
                      {complete ? <span className="sr-only">complete</span> : null}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="xs"
                          variant="ghost"
                          className="h-6 px-1.5"
                          onClick={() => startEdit(assessment)}
                          title={`Edit ${assessment.title}`}
                        >
                          <Pencil className="size-3" />
                          <span className="sr-only">Edit</span>
                        </Button>
                        {confirmDeleteId === assessment.id ? (
                          <Button
                            size="xs"
                            variant="destructive"
                            className="h-6 px-2 text-[9px]"
                            onClick={() => {
                              deleteAssessment(assessment.id);
                              setConfirmDeleteId(null);
                              toast.success(`Assessment deleted · ${assessment.title}`, {
                                description: "Its recorded grades were removed and GPAs recomputed.",
                              });
                            }}
                          >
                            Confirm
                          </Button>
                        ) : (
                          <Button
                            size="xs"
                            variant="ghost"
                            className="h-6 px-1.5"
                            onClick={() => setConfirmDeleteId(assessment.id)}
                            title={`Delete ${assessment.title}`}
                          >
                            <Trash2 className="size-3" />
                            <span className="sr-only">Delete</span>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {rows.length === 0 ? (
              <div className="px-4 py-10 text-center text-[11px] text-muted-foreground">
                No assessments yet. Add the first one.
              </div>
            ) : null}
          </div>
        </SectionCard>

        <div className="space-y-3">
          <SectionCard title="Course" description="Assessment scope" accent="gms">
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
                { label: "Credits", value: `${course.credits}` },
                { label: "Roster", value: `${roster.length} students` },
                { label: "Department", value: course.department },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="text-right font-medium">{row.value}</span>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Weighting" description="How the 100% is allocated" accent="gms">
            <div className="space-y-2">
              {rows.map(({ assessment }) => (
                <div key={assessment.id}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="truncate">{assessment.title}</span>
                    <span className="tabular-nums text-muted-foreground">{assessment.weight}%</span>
                  </div>
                  <ProgressBar value={assessment.weight} accent="gms" className="mt-1" />
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[10px]">
              <span className="text-muted-foreground">Total</span>
              <span
                className={cn(
                  "font-semibold tabular-nums",
                  totalWeight === 100 ? "text-success" : "text-warning",
                )}
              >
                {totalWeight}%
              </span>
            </div>
            <StatusPill
              status={totalWeight === 100 ? "active" : "medium"}
              label={totalWeight === 100 ? "Balanced" : "Needs review"}
              className="mt-2"
            />
          </SectionCard>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Plus className="size-4 text-gms" /> {editingId ? "Edit assessment" : "New assessment"}
            </DialogTitle>
            <DialogDescription className="text-[11px]">
              {editingId
                ? `Updates the column in ${course.code}. Weighted grades recalculate everywhere.`
                : `Adds a weighted column to ${course.code}. Existing scores are untouched.`}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2.5">
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Title</Label>
              <Input
                value={form.title}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                placeholder="e.g. Week 6 quiz"
                className="h-8 text-[11px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(value) => setForm((prev) => ({ ...prev, type: value as AssessmentType }))}
                >
                  <SelectTrigger className="h-8 rounded-lg text-[11px]">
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
                <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Weight %</Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={form.weight}
                  onChange={(event) => setForm((prev) => ({ ...prev, weight: event.target.value }))}
                  className="h-8 text-[11px]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Max score</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.maxScore}
                  onChange={(event) => setForm((prev) => ({ ...prev, maxScore: event.target.value }))}
                  className="h-8 text-[11px]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Due date</Label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(event) => setForm((prev) => ({ ...prev, dueDate: event.target.value }))}
                  className="h-8 text-[11px]"
                />
              </div>
            </div>
            {Number(form.weight) + weightBase > 100 ? (
              <p className="rounded-lg bg-warning/10 px-2.5 py-2 text-[10px] text-warning">
                This would push total weighting to {Number(form.weight) + weightBase}%. Adjust
                another assessment to stay at 100%.
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={submit}>
              {editingId ? "Save changes" : "Create assessment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}