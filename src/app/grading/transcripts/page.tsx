"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Award,
  Download,
  FileCheck2,
  GraduationCap,
  Printer,
  Search,
  Sparkles,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import {
  computeStudentGpa,
  letterGrade,
  percentageToGpa,
  studentAttendanceRate,
  weightedPercentage,
} from "@/lib/analytics";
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

function gradeTone(percentage: number) {
  if (percentage >= 90) return "text-success";
  if (percentage >= 80) return "text-ams";
  if (percentage >= 70) return "text-warning";
  return "text-destructive";
}

export default function GradingTranscriptsPage() {
  const { data, issueTranscript: issueTranscriptRecord } = useData();
  const [query, setQuery] = React.useState("");
  const [selectedId, setSelectedId] = React.useState(data.students[0]?.id ?? "");
  const [term, setTerm] = React.useState("current");

  const student = data.students.find((entry) => entry.id === selectedId) ?? data.students[0];

  const filtered = data.students.filter(
    (entry) =>
      entry.name.toLowerCase().includes(query.toLowerCase()) ||
      entry.id.toLowerCase().includes(query.toLowerCase()),
  );

  const rows = React.useMemo(() => {
    return student.enrolledCourseIds
      .map((courseId) => {
        const course = data.courses.find((option) => option.id === courseId);
        if (!course) return null;
        const assessments = data.assessments.filter((item) => item.courseId === courseId);
        const percentage = weightedPercentage(assessments, data.grades, student.id);
        return {
          course,
          percentage,
          letter: letterGrade(percentage),
          points: percentageToGpa(percentage),
          credits: course.credits,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);
  }, [data.assessments, data.courses, data.grades, student]);

  const gpa = computeStudentGpa(data, student.id);
  const attendance = studentAttendanceRate(data, student.id);
  const credits = rows.reduce((sum, row) => sum + row.credits, 0);
  const honours = gpa >= 3.5;
  const gradedStudents = data.students.filter((entry) => entry.gpa > 0);
  const cohortGpa =
    gradedStudents.reduce((sum, entry) => sum + entry.gpa, 0) / (gradedStudents.length || 1);
  const honourCount = data.students.filter((entry) => entry.gpa >= 3.5).length;

  const issued = (data.issuedTranscripts ?? []).includes(student.id);

  const handleIssueTranscript = () => {
    const already = issueTranscriptRecord(student.id);
    if (already) {
      toast.info("Transcript already issued", {
        description: `${student.name} · GPA ${gpa.toFixed(2)} · ${credits} credits`,
      });
    } else {
      toast.success("Transcript issued", {
        description: `${student.name} · GPA ${gpa.toFixed(2)} · ${credits} credits — saved to the student record`,
      });
    }
  };

  const printTranscript = (studentId?: string) => {
    if (studentId && studentId !== student.id) setSelectedId(studentId);
    window.setTimeout(() => window.print(), studentId ? 400 : 0);
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="gms"
        eyebrow="Grading · records"
        title="Every student, on the record."
        description="Generate a per-student transcript with weighted course grades, credit totals and standing. Only the current term is shown in this demo dataset."
        image={MODULES.grading.image}
        actions={
          <>
            <Button size="sm" variant={issued ? "secondary" : "default"} onClick={handleIssueTranscript}>
              <FileCheck2 className="size-3.5" /> {issued ? "Transcript issued" : "Issue transcript"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => printTranscript()}>
              <Printer className="size-3.5" /> Print / PDF
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/grading/assessments">
                Assessments <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Selected GPA" value={gpa.toFixed(2)} accent="gms" />
          <GlassStat label="Credits" value={credits} accent="ems" />
          <GlassStat label="Attendance" value={formatPercent(attendance)} accent="ams" />
          <GlassStat label="Honours" value={honours ? "Yes" : "No"} accent={honours ? "success" : "warning"} />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Cohort GPA"
          value={cohortGpa.toFixed(2)}
          hint={`${gradedStudents.length} graded students`}
          icon={<GraduationCap className="size-3.5" />}
          accent="gms"
        />
        <KpiCard
          label="Honours"
          value={honourCount}
          hint="GPA at or above 3.50"
          icon={<Award className="size-3.5" />}
          accent="success"
        />
        <KpiCard
          label="Selected credits"
          value={credits}
          hint={`${rows.length} enrolled courses`}
          icon={<FileCheck2 className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="Transcript standing"
          value={honours ? "Honours" : gpa >= 2 ? "Good" : "Review"}
          hint={`GPA ${gpa.toFixed(2)} · ${student.program}`}
          icon={<Sparkles className="size-3.5" />}
          accent={honours ? "success" : gpa >= 2 ? "ams" : "warning"}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          title="Students"
          description={`${filtered.length} records · select to preview`}
          accent="gms"
          contentClassName="p-0"
          action={
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                className="h-7 w-[120px] rounded-lg pl-7 text-[11px]"
              />
            </div>
          }
        >
          <div className="max-h-[560px] overflow-auto p-1">
            {filtered.map((entry) => (
              <button
                key={entry.id}
                onClick={() => setSelectedId(entry.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent",
                  entry.id === student.id && "bg-gms/8",
                )}
              >
                <Avatar name={entry.name} tone={entry.avatarTone} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-medium">{entry.name}</span>
                  <span className="block truncate text-[9px] text-muted-foreground">
                    {entry.id} · {entry.program}
                  </span>
                </span>
                <span className="text-[10px] font-semibold tabular-nums">{entry.gpa.toFixed(2)}</span>
              </button>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-2"
          title="Transcript preview"
          description={`${student.name} · ${student.id}`}
          accent="gms"
          contentClassName="p-0"
          action={
            <div className="flex items-center gap-2">
              <Select value={term} onValueChange={setTerm}>
                <SelectTrigger className="h-7 w-[120px] rounded-lg text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current" className="text-[11px]">Current term</SelectItem>
                  <SelectItem value="cumulative" className="text-[11px]">Cumulative</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="ghost" size="xs" onClick={() => printTranscript(student.id)}>
                <Download className="size-3" /> PDF
              </Button>
            </div>
          }
        >
          <div className="border-b border-border/60 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <Avatar name={student.name} tone={student.avatarTone} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{student.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {student.program} · Year {student.year} · {student.department}
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold tabular-nums">{gpa.toFixed(2)}</p>
                <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Term GPA</p>
              </div>
              <StatusPill
                status={honours ? "high" : gpa >= 2 ? "active" : "low"}
                label={honours ? "Honours" : gpa >= 2 ? "Good standing" : "Review"}
              />
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="min-w-[190px] text-[10px] uppercase tracking-wide">Course</TableHead>
                <TableHead className="text-center text-[10px] uppercase tracking-wide">Credits</TableHead>
                <TableHead className="min-w-[120px] text-[10px] uppercase tracking-wide">Weighted</TableHead>
                <TableHead className="text-center text-[10px] uppercase tracking-wide">Grade</TableHead>
                <TableHead className="text-center text-[10px] uppercase tracking-wide">Points</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.course.id} className="text-[11px]">
                  <TableCell className="py-2">
                    <span className="block font-medium">{row.course.code}</span>
                    <span className="block text-[9px] text-muted-foreground">{row.course.title}</span>
                  </TableCell>
                  <TableCell className="text-center tabular-nums">{row.credits}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <ProgressBar
                        value={row.percentage}
                        accent={row.percentage >= 80 ? "success" : row.percentage >= 70 ? "warning" : "danger"}
                        className="w-14"
                      />
                      <span className={cn("text-[10px] font-semibold tabular-nums", gradeTone(row.percentage))}>
                        {row.percentage.toFixed(1)}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className={cn("text-center font-semibold", gradeTone(row.percentage))}>
                    {row.letter}
                  </TableCell>
                  <TableCell className="text-center text-[10px] tabular-nums text-muted-foreground">
                    {row.points.toFixed(1)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-2.5 text-[10px]">
            <span className="text-muted-foreground">
              {rows.length} courses · {credits} credits · attendance {formatPercent(attendance)}
            </span>
            <span className="inline-flex items-center gap-1 font-medium">
              <Award className="size-3 text-gms" /> {honours ? "Dean's list eligible" : "Good standing"}
            </span>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}