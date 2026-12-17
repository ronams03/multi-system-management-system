"use client";

import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  CalendarCheck2,
  ClipboardList,
  GraduationCap,
  Sparkles,
  Target,
  UserRoundPlus,
  Users,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES, HERO_IMAGES } from "@/lib/modules";
import {
  attendanceSummary,
  dailyAttendanceSeries,
  courseComparison,
  enrollmentFunnel,
  gradeDistribution,
  atRiskStudents,
  crossSystemCorrelation,
  surveyStats,
} from "@/lib/analytics";
import { formatDateTime, formatPercent } from "@/lib/format";
import { AnimatedValue, CountUp } from "@/components/animated";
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
import {
  CorrelationScatter,
  DonutChart,
  FunnelChart,
  TrendAreaChart,
} from "@/components/charts-lazy";

const moduleIcons = {
  attendance: CalendarCheck2,
  grading: GraduationCap,
  enrollment: UserRoundPlus,
  survey: ClipboardList,
} as const;

export default function OverviewPage() {
  const { data, sessionDate } = useData();

  const todayRecords = data.attendance.filter((r) => r.date === sessionDate);
  const today = attendanceSummary(todayRecords);
  const series = dailyAttendanceSeries(data, 14);
  const totalAttendance = attendanceSummary(data.attendance);
  const gradedStudents = data.students.filter((s) => s.gpa > 0);
  const avgGpa =
    gradedStudents.reduce((sum, s) => sum + s.gpa, 0) / (gradedStudents.length || 1);
  const activeStudents = data.students.filter((s) => s.status !== "graduated");
  const funnel = enrollmentFunnel(data);
  const enrolledCount = funnel[funnel.length - 1]?.count ?? 0;
  const pendingApplications = data.applications.filter((a) =>
    ["submitted", "documents", "review"].includes(a.stage),
  ).length;
  const activeSurveys = data.surveys.filter((s) => s.status === "active");
  const totalInvited = activeSurveys.reduce((sum, s) => sum + s.invited, 0);
  const totalResponses = activeSurveys.reduce((sum, s) => sum + s.responses, 0);
  const responseRate = totalInvited ? (totalResponses / totalInvited) * 100 : 0;
  const risk = atRiskStudents(data);
  const distribution = gradeDistribution(data);
  const comparison = courseComparison(data);
  const correlation = crossSystemCorrelation(data);
  const previous = series.slice(-6, -1);
  const prevAvg =
    previous.length > 0 ? previous.reduce((sum, s) => sum + s.rate, 0) / previous.length : today.rate;
  const attendanceDelta = today.rate - prevAvg;

  const systemCards = [
    {
      module: MODULES.attendance,
      metric: formatPercent(today.rate),
      caption: `${today.present + today.late} of ${today.total} checked in today`,
    },
    {
      module: MODULES.grading,
      metric: avgGpa.toFixed(2),
      caption: `${risk.length} students flagged at-risk`,
    },
    {
      module: MODULES.enrollment,
      metric: String(enrolledCount),
      caption: `${pendingApplications} applications in queue`,
    },
    {
      module: MODULES.survey,
      metric: String(activeSurveys.length),
      caption: `${Math.round(responseRate)}% response rate live`,
    },
  ];

  const surveyPulse = activeSurveys.slice(0, 3).map((survey) => {
    const stats = surveyStats(survey, data.responses);
    return { survey, stats };
  });

  return (
    <div className="space-y-4">
      <PageHero
        module="neutral"
        eyebrow="Unified academic operations"
        title="Four systems. One source of truth."
        description="Attendance, grading, enrollment and surveys operating on a shared data layer — with live rosters, automatic propagation and cross-system insight."
        image={HERO_IMAGES.overview}
        actions={
          <>
            <Button asChild size="sm">
              <Link href="/analytics">
                <Target className="size-3.5" /> Open analytics
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/students?risk=1">
                <AlertTriangle className="size-3.5" /> Review {risk.length} at-risk
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Active students" value={activeStudents.length} />
          <GlassStat label="Attendance" value={formatPercent(totalAttendance.rate)} accent="ams" />
          <GlassStat label="Average GPA" value={avgGpa.toFixed(2)} accent="gms" />
          <GlassStat label="Survey responses" value={totalResponses.toLocaleString()} accent="sms" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Attendance today"
          value={formatPercent(today.rate)}
          hint={`${today.present} present · ${today.late} late · ${today.absent} absent`}
          icon={<CalendarCheck2 className="size-3.5" />}
          accent="ams"
          delta={Number(attendanceDelta.toFixed(1))}
          spark={series.map((s) => s.rate)}
          href="/attendance"
        />
        <KpiCard
          label="Average GPA"
          value={avgGpa.toFixed(2)}
          hint={`${gradedStudents.length} students with active gradebooks`}
          icon={<GraduationCap className="size-3.5" />}
          accent="gms"
          spark={comparison.map((c) => c.average)}
          href="/grading"
        />
        <KpiCard
          label="Enrolled this term"
          value={enrolledCount}
          hint={`${data.applications.length} applications · ${pendingApplications} pending`}
          icon={<UserRoundPlus className="size-3.5" />}
          accent="ems"
          spark={funnel.map((f) => f.count)}
          href="/enrollment"
        />
        <KpiCard
          label="Survey response rate"
          value={`${Math.round(responseRate)}%`}
          hint={`${activeSurveys.length} active · ${totalResponses} responses`}
          icon={<ClipboardList className="size-3.5" />}
          accent="sms"
          spark={activeSurveys.map((s) => (s.invited ? (s.responses / s.invited) * 100 : 0))}
          href="/survey"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {systemCards.map(({ module, metric, caption }) => {
          const Icon = moduleIcons[module.key];
          return (
            <Link
              key={module.key}
              href={module.href}
              className="group relative isolate flex h-[168px] flex-col justify-end overflow-hidden rounded-2xl border border-border/70 p-4 text-white shadow-sm focus-ring"
            >
              <div
                className="hero-media absolute inset-0 -z-20 transition-transform duration-700 group-hover:scale-105"
                style={{ backgroundImage: `url(${module.image})` }}
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
              <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider backdrop-blur-md">
                  <Icon className="size-3" /> {module.code}
                </span>
                <span className="text-lg font-semibold tabular-nums drop-shadow">{metric}</span>
              </div>
              <p className="text-sm font-semibold">{module.name}</p>
              <p className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed text-white/75">
                {caption}
              </p>
              <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium text-white/90">
                Open system
                <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Attendance trend"
          description={`Daily presence rate across the last ${series.length} sessions · target 90%`}
          accent="ams"
          action={
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-ams/10 px-2 py-0.5 text-[10px] font-medium text-ams">
                Live
              </span>
              <Button asChild variant="ghost" size="xs">
                <Link href="/attendance">
                  Details <ArrowUpRight className="size-3" />
                </Link>
              </Button>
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
            height={228}
          />
          <div className="mt-2 grid grid-cols-3 gap-2 border-t border-border/60 pt-2 text-[10px]">
            <div>
              <p className="text-muted-foreground">Term average</p>
              <p className="text-sm font-semibold tabular-nums">{formatPercent(totalAttendance.rate)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Late arrivals</p>
              <p className="text-sm font-semibold tabular-nums">{totalAttendance.late}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Attendance ↔ GPA</p>
              <p className="text-sm font-semibold tabular-nums">r = {correlation.correlation.toFixed(2)}</p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="At-risk students"
          description="Combined attendance & performance signals"
          accent="warning"
          action={
            <Button asChild variant="ghost" size="xs">
              <Link href="/students?risk=1">
                View all <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          }
        >
          <div className="space-y-1">
            {risk.slice(0, 5).map((student) => (
              <div
                key={student.id}
                className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-muted/60"
              >
                <Avatar name={student.name} tone={student.avatarTone} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium">{student.name}</p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {student.program} · Y{student.year}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold tabular-nums">{student.gpa.toFixed(2)}</p>
                  <p className="text-[9px] tabular-nums text-muted-foreground">
                    {student.attendanceRate.toFixed(0)}% att.
                  </p>
                </div>
                <StatusPill
                  status={student.attendanceRate < 78 ? "low" : "medium"}
                  label={student.attendanceRate < 78 ? "Critical" : "Watch"}
                />
              </div>
            ))}
            {risk.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                No students currently flagged.
              </p>
            ) : null}
          </div>
          <div className="mt-2 rounded-lg border border-warning/25 bg-warning/8 p-2.5">
            <p className="flex items-center gap-1.5 text-[10px] font-medium text-warning">
              <Sparkles className="size-3" /> Suggested action
            </p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
              Launch the early-alert check-in for {risk.length} flagged students. Advisors are
              notified automatically.
            </p>
            <Button asChild size="xs" variant="outline" className="mt-2 h-6">
              <Link href="/survey">Send check-in</Link>
            </Button>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          title="Enrollment funnel"
          description="Application to registration · Fall 2026"
          accent="ems"
          action={
            <Button asChild variant="ghost" size="xs">
              <Link href="/enrollment">
                Manage <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          }
        >
          <FunnelChart data={funnel} />
          <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[10px]">
            <span className="text-muted-foreground">Acceptance rate</span>
            <span className="font-semibold tabular-nums">
              {Math.round(((funnel[3]?.count ?? 0) / (funnel[0]?.count || 1)) * 100)}%
            </span>
          </div>
        </SectionCard>

        <SectionCard
          title="Grade distribution"
          description="Weighted averages across all courses"
          accent="gms"
          action={
            <Button asChild variant="ghost" size="xs">
              <Link href="/grading">
                Gradebook <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          }
        >
          <DonutChart
            data={distribution.map((bucket) => ({
              name: bucket.grade,
              value: bucket.count,
              color: bucket.color,
            }))}
            centerValue={avgGpa.toFixed(2)}
            centerLabel="Avg GPA"
            height={150}
          />
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/60 pt-2 text-[10px]">
            <div>
              <p className="text-muted-foreground">Median course average</p>
              <p className="text-sm font-semibold tabular-nums">
                {(
                  comparison.reduce((sum, c) => sum + c.average, 0) / (comparison.length || 1)
                ).toFixed(1)}
                %
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">A / B share</p>
              <p className="text-sm font-semibold tabular-nums">
                {Math.round(
                  ((distribution[0].count + distribution[1].count) /
                    (data.students.length || 1)) *
                    100,
                )}
                %
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Survey pulse"
          description="Active collection windows"
          accent="sms"
          action={
            <Button asChild variant="ghost" size="xs">
              <Link href="/survey">
                All surveys <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          }
        >
          <div className="space-y-3">
            {surveyPulse.map(({ survey, stats }) => (
              <div key={survey.id}>
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-1 text-[11px] font-medium">{survey.title}</p>
                  <span className="shrink-0 text-[10px] font-semibold tabular-nums text-sms">
                    {Math.round(stats.completion)}%
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {survey.responses} / {survey.invited} responses · closes{" "}
                  {survey.closesAt.slice(5)}
                </p>
                <ProgressBar value={stats.completion} accent="sms" className="mt-1.5" />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-sms/8 px-2.5 py-2">
            <ClipboardList className="size-3.5 text-sms" />
            <p className="text-[10px] text-muted-foreground">
              <span className="font-semibold text-foreground">{totalResponses}</span> responses
              collected this cycle
            </p>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Live activity"
          description="Immutable audit trail across all four systems"
          action={
            <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <Activity className="size-3" /> Real time
            </span>
          }
        >
          <div className="divide-y divide-border/60">
            {data.auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="flex items-start gap-2.5 py-1.5 first:pt-0 last:pb-0">
                <span
                  className={cn(
                    "mt-1 size-1.5 shrink-0 rounded-full",
                    accentBar[
                      log.module === "attendance"
                        ? "ams"
                        : log.module === "grading"
                          ? "gms"
                          : log.module === "enrollment"
                            ? "ems"
                            : log.module === "survey"
                              ? "sms"
                              : "neutral"
                    ],
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px]">
                    <span className="font-medium">{log.actor}</span>{" "}
                    <span className="text-muted-foreground">{log.action.toLowerCase()}</span>
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">{log.target}</p>
                </div>
                <span className="shrink-0 text-[9px] tabular-nums text-muted-foreground">
                  {formatDateTime(log.at)}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Cross-system signal"
          description="Attendance vs. performance correlation"
          accent="neutral"
        >
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums">
              <CountUp value={correlation.correlation.toFixed(2)} duration={1400} />
            </span>
            <span className="text-[10px] text-muted-foreground tabular-nums">
              Pearson r · <AnimatedValue value={correlation.points.length} duration={1100} /> students
            </span>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
            A moderate positive relationship: students attending more sessions tend to score
            higher. Use it to trigger early intervention, not as a sole predictor.
          </p>
          <div className="-mx-2 mt-1">
            <CorrelationScatter points={correlation.points} height={170} color={accentHex("ams")} />
          </div>
          <div className="flex items-center gap-3 border-t border-border/60 pt-2 text-[10px]">
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-ams" /> Attendance
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-gms" /> Weighted grade
            </span>
            <span className="ml-auto inline-flex items-center gap-1 font-medium text-foreground">
              <BookOpenCheck className="size-3" /> 4 systems linked
            </span>
          </div>
        </SectionCard>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-muted/30 px-4 py-3">
        <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Users className="size-3.5" /> Enrollment records propagate to attendance rosters,
          gradebooks and survey audiences automatically.
        </p>
        <Button asChild variant="outline" size="xs">
          <Link href="/enrollment">
            See propagation <ArrowRight className="size-3" />
          </Link>
        </Button>
      </div>
    </div>
  );
}