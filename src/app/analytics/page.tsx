"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Database,
  Download,
  FileText,
  Layers,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Webhook,
} from "lucide-react";
import { useData } from "@/lib/store";
import { HERO_IMAGES } from "@/lib/modules";
import {
  attendanceSummary,
  courseComparison,
  crossSystemCorrelation,
  dailyAttendanceSeries,
  gradeDistribution,
  atRiskStudents,
  surveyStats,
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
  accentBar,
  accentHex,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CorrelationScatter, DonutChart, HorizontalBars, TrendAreaChart } from "@/components/charts-lazy";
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

interface SavedReport {
  title: string;
  detail: string;
  format: string;
  cadence: string;
  custom?: boolean;
}

const SCHEDULES_KEY = "nexus-report-schedules";

const savedReports: SavedReport[] = [
  { title: "Attendance × GPA correlation", detail: "Student-level scatter and coefficient", format: "PDF", cadence: "Weekly · Mon 08:00" },
  { title: "Enrollment funnel & capacity", detail: "Applications, conversions and seat utilisation", format: "XLSX", cadence: "Monthly · 1st" },
  { title: "Survey sentiment digest", detail: "Ratings, NPS and open-text themes", format: "PDF", cadence: "Per cycle" },
  { title: "At-risk intervention roster", detail: "Flagged students with advisor assignment", format: "CSV", cadence: "Daily · 07:00" },
  { title: "Department scorecard", detail: "Attendance, grades, enrollment and sentiment", format: "XLSX", cadence: "Monthly · 15th" },
  { title: "Grade distribution audit", detail: "Course-level distributions and outliers", format: "CSV", cadence: "Per term" },
];

export default function AnalyticsPage() {
  const { data } = useData();
  const [range, setRange] = React.useState("14");
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [schedule, setSchedule] = React.useState({
    name: "Cross-system performance digest",
    email: "elena.alvarez@nexus.edu",
    cadence: "weekly",
  });
  const [customReports, setCustomReports] = React.useState<SavedReport[]>([]);
  const schedulesLoaded = React.useRef(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(SCHEDULES_KEY);
      if (raw) setCustomReports(JSON.parse(raw) as SavedReport[]);
    } catch {
      /* storage unavailable */
    }
    schedulesLoaded.current = true;
  }, []);

  React.useEffect(() => {
    if (!schedulesLoaded.current) return;
    try {
      localStorage.setItem(SCHEDULES_KEY, JSON.stringify(customReports));
    } catch {
      /* storage unavailable */
    }
  }, [customReports]);

  const allReports: SavedReport[] = [...savedReports, ...customReports];

  const series = dailyAttendanceSeries(data, Number(range));
  const comparison = courseComparison(data);
  const distribution = gradeDistribution(data);
  const correlation = crossSystemCorrelation(data);
  const risk = atRiskStudents(data);
  const attendance = attendanceSummary(data.attendance);

  const runReport = (report: SavedReport) => {
    const rows = [
      ["Report", report.title],
      ["Generated", new Date().toISOString()],
      [],
      ["Course", "Department", "Instructor", "Enrolled", "Capacity", "Avg grade %", "Attendance %"],
      ...comparison.map((row) => [
        row.course.code,
        row.course.department,
        row.course.instructor,
        String(row.enrolled),
        String(row.capacity),
        row.average.toFixed(1),
        row.attendance.toFixed(1),
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${report.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`${report.title} generated`, {
      description: `${comparison.length} courses · CSV download`,
    });
  };

  const gradedStudents = data.students.filter((s) => s.gpa > 0);
  const avgGpa =
    gradedStudents.reduce((sum, student) => sum + student.gpa, 0) / (gradedStudents.length || 1);
  const avgGrade =
    comparison.reduce((sum, course) => sum + course.average, 0) / (comparison.length || 1);

  const weakest = [...comparison].sort((a, b) => a.attendance - b.attendance)[0];
  const strongest = [...comparison].sort((a, b) => b.average - a.average)[0];
  const riskPrograms = Object.entries(
    risk.reduce<Record<string, number>>((acc, student) => {
      acc[student.program] = (acc[student.program] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  const surveyRows = data.surveys
    .filter((survey) => survey.status !== "draft")
    .map((survey) => ({ survey, stats: surveyStats(survey, data.responses) }))
    .sort((a, b) => b.stats.responses - a.stats.responses);

  const exportCrossSystem = () => {
    const rows = [
      ["Student", "ID", "Program", "Year", "Attendance %", "GPA", "At risk"],
      ...data.students.map((student) => [
        student.name,
        student.id,
        student.program,
        String(student.year),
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
    anchor.download = "cross-system-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Cross-system report exported");
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="neutral"
        eyebrow="Unified analytics & reporting"
        title="See the whole picture."
        description="Cross-system reporting layers attendance, grades, enrollment and survey sentiment into one view — so patterns hidden in isolated systems become decisions."
        image={HERO_IMAGES.analytics}
        actions={
          <>
            <Button size="sm" onClick={exportCrossSystem}>
              <Download className="size-3.5" /> Export report
            </Button>
            <Button variant="outline" size="sm" onClick={() => setScheduleOpen(true)}>
              <CalendarClock className="size-3.5" /> Schedule delivery
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Correlation" value={correlation.correlation.toFixed(2)} accent="ams" />
          <GlassStat label="Avg GPA" value={avgGpa.toFixed(2)} accent="gms" />
          <GlassStat label="At risk" value={risk.length} accent="danger" />
          <GlassStat label="Data points" value={`${(data.attendance.length / 1000).toFixed(1)}k`} accent="ems" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Attendance ↔ performance"
          value={`r = ${correlation.correlation.toFixed(2)}`}
          hint="Pearson correlation across enrolled students"
          icon={<Target className="size-3.5" />}
          accent="ams"
          spark={series.map((item) => item.rate)}
        />
        <KpiCard
          label="Average weighted grade"
          value={formatPercent(avgGrade)}
          hint={`${comparison.length} courses · ${data.students.length} students`}
          icon={<TrendingUp className="size-3.5" />}
          accent="gms"
          spark={comparison.map((item) => item.average)}
        />
        <KpiCard
          label="Term attendance"
          value={formatPercent(attendance.rate)}
          hint={`${attendance.present} present · ${attendance.absent} absent`}
          icon={<BarChart3 className="size-3.5" />}
          accent="ams"
        />
        <KpiCard
          label="Students at risk"
          value={risk.length}
          hint="Attendance < 80% or GPA < 2.30"
          icon={<AlertTriangle className="size-3.5" />}
          accent="danger"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Attendance vs. academic performance"
          description={`${correlation.points.length} students · bubble size reflects GPA`}
          accent="ams"
        >
          <CorrelationScatter points={correlation.points} height={300} color={accentHex("ams")} />
          <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
            <span>Each point is a shared student record.</span>
            <span className="ml-auto inline-flex items-center gap-1 font-medium text-foreground">
              <Layers className="size-3" /> Joined across AMS + GMS
            </span>
          </div>
        </SectionCard>

        <SectionCard
          title="Automated insights"
          description="Generated from the shared data layer"
          accent="sms"
        >
          <div className="space-y-2">
            <div className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
              <p className="flex items-center gap-1.5 text-[10px] font-medium">
                <Sparkles className="size-3 text-sms" /> Relationship detected
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                Attendance explains a meaningful share of grade variance (r ={" "}
                {correlation.correlation.toFixed(2)}). Students below 85% attendance average{" "}
                {(
                  correlation.points
                    .filter((p) => p.attendance < 85)
                    .reduce((sum, p) => sum + p.grade, 0) /
                  Math.max(1, correlation.points.filter((p) => p.attendance < 85).length)
                ).toFixed(1)}
                % versus{" "}
                {(
                  correlation.points
                    .filter((p) => p.attendance >= 85)
                    .reduce((sum, p) => sum + p.grade, 0) /
                  Math.max(1, correlation.points.filter((p) => p.attendance >= 85).length)
                ).toFixed(1)}
                % for higher attendance.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
              <p className="flex items-center gap-1.5 text-[10px] font-medium">
                <AlertTriangle className="size-3 text-warning" /> Weakest attendance
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                {weakest?.code} is at {formatPercent(weakest?.attendance ?? 0)} attendance,{" "}
                {(weakest?.attendance ?? 0) < 85 ? "below" : "above"} the 85% intervention line, with
                a {formatPercent(weakest?.average ?? 0)} course average.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
              <p className="flex items-center gap-1.5 text-[10px] font-medium">
                <Target className="size-3 text-ems" /> Strongest cohort
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                {strongest?.code} leads with a {formatPercent(strongest?.average ?? 0)} average and{" "}
                {formatPercent(strongest?.attendance ?? 0)} attendance — a model for peer review.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
              <p className="flex items-center gap-1.5 text-[10px] font-medium">
                <UsersIcon /> Concentration
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                {riskPrograms[0]?.[0] ?? "No program"} accounts for {riskPrograms[0]?.[1] ?? 0} of{" "}
                {risk.length} at-risk students. Route advisors accordingly.
              </p>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Attendance trend"
          description="Daily presence across all courses"
          accent="ams"
          action={
            <div className="flex items-center gap-1 rounded-lg bg-muted p-0.5">
              {["7", "14", "30"].map((option) => (
                <button
                  key={option}
                  onClick={() => setRange(option)}
                  className={cn(
                    "rounded-md px-2 py-1 text-[10px] font-medium transition-colors",
                    range === option
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option}d
                </button>
              ))}
            </div>
          }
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

        <SectionCard title="System scorecard" description="One metric per module" accent="neutral">
          <div className="space-y-2">
            {[
              { label: "Attendance", value: formatPercent(attendance.rate), accent: "ams" as const, delta: "Present + late" },
              { label: "Grading", value: avgGpa.toFixed(2), accent: "gms" as const, delta: "Average GPA" },
              { label: "Enrollment", value: String(data.applications.filter((a) => a.stage === "enrolled").length), accent: "ems" as const, delta: "Enrolled" },
              { label: "Surveys", value: String(data.surveys.filter((s) => s.status === "active").length), accent: "sms" as const, delta: "Active" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2.5 rounded-lg border border-border/60 px-2.5 py-2">
                <span className={cn("size-2 rounded-full", accentBar[item.accent])} />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium">{item.label}</p>
                  <p className="text-[9px] text-muted-foreground">{item.delta}</p>
                </div>
                <span className="text-sm font-semibold tabular-nums">{item.value}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 rounded-lg bg-success/8 px-2.5 py-2">
              <CheckCircle2 className="size-3.5 text-success" />
              <p className="text-[10px] text-muted-foreground">
                All modules synced · last aggregate today
              </p>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Course performance matrix"
          description="Attendance and average grade by course"
          accent="ems"
        >
          <HorizontalBars
            data={comparison.map((item) => ({
              label: item.code,
              value: Number(item.attendance.toFixed(1)),
              second: Number(item.average.toFixed(1)),
            }))}
            suffix="%"
            color={accentHex("ems")}
            height={330}
          />
          <div className="mt-1 flex items-center gap-3 text-[9px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-ems" /> Attendance
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-gms" /> Average grade
            </span>
          </div>
        </SectionCard>

        <SectionCard title="Grade distribution" description="All weighted course averages" accent="gms">
          <DonutChart
            data={distribution.map((bucket) => ({
              name: bucket.grade,
              value: bucket.count,
              color: bucket.color,
            }))}
            centerValue={avgGpa.toFixed(2)}
            centerLabel="Avg GPA"
            height={170}
          />
          <div className="mt-2 space-y-1.5 border-t border-border/60 pt-2 text-[10px]">
            {distribution.map((bucket) => (
              <div key={bucket.grade} className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="size-1.5 rounded-full" style={{ background: bucket.color }} />
                  Grade {bucket.grade}
                </span>
                <span className="font-semibold tabular-nums">{bucket.count} students</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Survey performance"
        description="Response rates, ratings and promoter scores across cycles"
        accent="sms"
        action={
          <Button asChild variant="ghost" size="xs">
            <Link href="/survey">
              Manage surveys <ArrowUpRight className="size-3" />
            </Link>
          </Button>
        }
        contentClassName="p-0"
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-[10px] uppercase tracking-wide">Survey</TableHead>
              <TableHead className="text-[10px] uppercase tracking-wide">Type</TableHead>
              <TableHead className="text-center text-[10px] uppercase tracking-wide">Responses</TableHead>
              <TableHead className="text-center text-[10px] uppercase tracking-wide">Completion</TableHead>
              <TableHead className="text-center text-[10px] uppercase tracking-wide">Avg rating</TableHead>
              <TableHead className="text-center text-[10px] uppercase tracking-wide">NPS</TableHead>
              <TableHead className="text-[10px] uppercase tracking-wide">Closes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {surveyRows.map(({ survey, stats }) => (
              <TableRow key={survey.id} className="text-[11px]">
                <TableCell className="py-2">
                  <p className="max-w-[260px] truncate font-medium">{survey.title}</p>
                  <p className="text-[9px] text-muted-foreground">{survey.audience}</p>
                </TableCell>
                <TableCell className="text-[10px] text-muted-foreground">
                  {survey.type.replace(/-/g, " ")}
                </TableCell>
                <TableCell className="text-center tabular-nums">{survey.responses}</TableCell>
                <TableCell>
                  <div className="mx-auto flex w-24 items-center gap-1.5">
                    <ProgressBar value={stats.completion} accent="sms" className="flex-1" />
                    <span className="w-7 text-right text-[9px] tabular-nums">
                      {Math.round(stats.completion)}%
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-center tabular-nums">
                  {stats.avgRating.toFixed(2)}
                </TableCell>
                <TableCell className="text-center">
                  <span
                    className={cn(
                      "font-semibold tabular-nums",
                      stats.nps >= 30 ? "text-success" : stats.nps >= 0 ? "text-warning" : "text-destructive",
                    )}
                  >
                    {stats.nps}
                  </span>
                </TableCell>
                <TableCell className="text-[10px] text-muted-foreground">
                  {formatDate(survey.closesAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>

      <div id="reports" className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Scheduled reports"
          description="Automated distribution to stakeholders"
          accent="neutral"
          action={
            <Button size="xs" variant="outline" onClick={() => setScheduleOpen(true)}>
              <CalendarClock className="size-3" /> New schedule
            </Button>
          }
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {allReports.map((report) => (
              <div key={report.title} className="rounded-xl border border-border/60 p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium">{report.title}</p>
                    <p className="text-[9px] text-muted-foreground">{report.detail}</p>
                  </div>
                  <span className="rounded bg-muted px-1 py-0.5 text-[8px] font-semibold text-muted-foreground">
                    {report.format}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[9px] text-muted-foreground">{report.cadence}</span>
                  <span className="inline-flex items-center gap-1">
                    <Button
                      size="xs"
                      variant="ghost"
                      className="h-5 px-1.5 text-[9px]"
                      onClick={() => runReport(report)}
                    >
                      <FileText className="size-2.5" /> Run now
                    </Button>
                    {report.custom ? (
                      <button
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:text-destructive"
                        title="Remove schedule"
                        onClick={() => {
                          setCustomReports((prev) => prev.filter((r) => r.title !== report.title));
                          toast.success(`Schedule removed · ${report.title}`);
                        }}
                      >
                        <Trash2 className="size-3" />
                        <span className="sr-only">Remove schedule</span>
                      </button>
                    ) : null}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Integration health" description="API gateway & webhooks" accent="neutral">
          <div className="space-y-2">
            {[
              { label: "REST API gateway", detail: "p95 84ms · OAuth 2.0", status: "operational", Icon: Layers },
              { label: "Message bus", detail: "Sync lag 0.4s", status: "operational", Icon: RefreshCw },
              { label: "LMS webhook", detail: "Last event 2m ago", status: "operational", Icon: Webhook },
              { label: "Analytics warehouse", detail: "Nightly job 02:00", status: "scheduled", Icon: Database },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2.5 rounded-lg border border-border/60 px-2.5 py-2">
                <span className="flex size-6 items-center justify-center rounded-md bg-muted">
                  <item.Icon className="size-3 text-muted-foreground" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium">{item.label}</p>
                  <p className="text-[9px] text-muted-foreground">{item.detail}</p>
                </div>
                <StatusPill status="active" label={item.status} />
              </div>
            ))}
          </div>
          <div className="mt-2 rounded-lg border border-border/60 bg-muted/30 p-2.5">
            <p className="flex items-center gap-1.5 text-[10px] font-medium">
              <Send className="size-3 text-ems" /> Webhook subscribers
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              2 LMS integrations listen to <code className="text-[9px]">enrollment.created</code> and{" "}
              <code className="text-[9px]">grade.updated</code>.
            </p>
          </div>
        </SectionCard>
      </div>

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <CalendarClock className="size-4" /> Schedule a report
            </DialogTitle>
            <DialogDescription className="text-[11px]">
              Automated delivery to stakeholders across the institution.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="report-name" className="text-[11px]">Report name</Label>
              <Input
                id="report-name"
                value={schedule.name}
                onChange={(event) => setSchedule({ ...schedule, name: event.target.value })}
                className="h-8 text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="report-email" className="text-[11px]">Recipient</Label>
              <Input
                id="report-email"
                type="email"
                value={schedule.email}
                onChange={(event) => setSchedule({ ...schedule, email: event.target.value })}
                className="h-8 text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Cadence</Label>
              <Select
                value={schedule.cadence}
                onValueChange={(value) => setSchedule({ ...schedule, cadence: value })}
              >
                <SelectTrigger className="h-8 text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["daily", "weekly", "monthly", "per-cycle"].map((option) => (
                    <SelectItem key={option} value={option} className="text-[11px] capitalize">
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setScheduleOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (!schedule.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schedule.email.trim())) {
                  toast.error("Add a report name and a valid recipient email");
                  return;
                }
                setCustomReports((prev) => [
                  ...prev,
                  {
                    title: schedule.name.trim(),
                    detail: `Emailed to ${schedule.email.trim()}`,
                    format: "CSV",
                    cadence: `${schedule.cadence[0].toUpperCase()}${schedule.cadence.slice(1)}`,
                    custom: true,
                  },
                ]);
                toast.success("Report scheduled", {
                  description: `${schedule.name} · ${schedule.cadence} to ${schedule.email}`,
                });
                setScheduleOpen(false);
              }}
            >
              Schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UsersIcon() {
  return <Layers className="size-3 text-ams" />;
}