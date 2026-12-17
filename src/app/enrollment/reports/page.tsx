"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  BadgeCheck,
  Download,
  GraduationCap,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { enrollmentFunnel, stageCounts } from "@/lib/analytics";
import { formatPercent } from "@/lib/format";
import {
  GlassStat,
  KpiCard,
  PageHero,
  SectionCard,
  accentHex,
} from "@/components/common";
import { DonutChart, FunnelChart, HorizontalBars } from "@/components/charts-lazy";
import { Button } from "@/components/ui/button";

const stageColors: Record<string, string> = {
  submitted: "#64748b",
  documents: "#3b82f6",
  review: "#8b5cf6",
  accepted: "#10b981",
  waitlisted: "#f59e0b",
  enrolled: "#059669",
  rejected: "#ef4444",
};

function shortProgram(program: string) {
  return program
    .replace("B.Sc. ", "")
    .replace("B.A. ", "")
    .replace("B.Eng. ", "")
    .replace("BBA ", "")
    .replace("B.Arch ", "");
}

export default function EnrollmentReportsPage() {
  const { data } = useData();
  const funnel = enrollmentFunnel(data);
  const counts = stageCounts(data.applications);
  const total = data.applications.length;
  const accepted = (counts.accepted ?? 0) + (counts.enrolled ?? 0);
  const enrolled = counts.enrolled ?? 0;
  const waitlisted = counts.waitlisted ?? 0;
  const rejected = counts.rejected ?? 0;
  const acceptanceRate = total ? (accepted / total) * 100 : 0;
  const yieldRate = accepted ? (enrolled / accepted) * 100 : 0;
  const averageScore =
    data.applications.reduce((sum, application) => sum + application.score, 0) / (total || 1);

  const byProgram = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const application of data.applications) {
      map.set(application.program, (map.get(application.program) ?? 0) + 1);
    }
    return [...map.entries()]
      .map(([label, value]) => ({ label: shortProgram(label), value }))
      .sort((a, b) => b.value - a.value);
  }, [data.applications]);

  const donutData = Object.entries(counts).map(([stage, value]) => ({
    name: stage,
    value,
    color: stageColors[stage] ?? "#64748b",
  }));

  const downloadCsv = (filename: string, rows: string[][]) => {
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportIntake = () => {
    downloadCsv("intake-report.csv", [
      ["ID", "Name", "Email", "Program", "Stage", "Score", "Documents", "Tuition", "Submitted"],
      ...data.applications.map((a) => [
        a.id,
        a.name,
        a.email,
        a.program,
        a.stage,
        String(a.score ?? ""),
        a.documentsVerified ? "verified" : "pending",
        String(a.tuitionAssessed),
        a.submittedAt,
      ]),
    ]);
    toast.success("Intake report exported", { description: `${total} applications · CSV` });
  };

  const exportBoardPack = () => {
    downloadCsv("admissions-board-pack.csv", [
      ["Admissions board pack"],
      ["Generated", new Date().toISOString()],
      [],
      ["Total applications", String(total)],
      ["Accepted (incl. enrolled)", String(accepted)],
      ["Enrolled", String(enrolled)],
      ["Waitlisted", String(waitlisted)],
      ["Rejected", String(rejected)],
      ["Acceptance rate %", acceptanceRate.toFixed(1)],
      ["Yield %", yieldRate.toFixed(1)],
      ["Average score", averageScore.toFixed(1)],
      [],
      ["Stage", "Count"],
      ...Object.entries(counts).map(([stage, value]) => [stage, String(value)]),
      [],
      ["Program", "Applications"],
      ...byProgram.map((row) => [row.label, String(row.value)]),
    ]);
    toast.success("Admissions board pack exported", { description: "Funnel, stages and program demand · CSV" });
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="ems"
        eyebrow="Enrollment · intake reporting"
        title="Measure the intake engine."
        description="Funnel conversion, stage distribution and demand by program. Share a clean snapshot with admissions and academic planning."
        image={MODULES.enrollment.image}
        actions={
          <>
            <Button size="sm" onClick={exportIntake}>
              <Download className="size-3.5" /> Export report
            </Button>
            <Button variant="outline" size="sm" onClick={exportBoardPack}>
              <Target className="size-3.5" /> Board pack
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/enrollment">
                Pipeline <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Applications" value={total} accent="ems" />
          <GlassStat label="Acceptance" value={formatPercent(acceptanceRate, 0)} accent="success" />
          <GlassStat label="Yield" value={formatPercent(yieldRate, 0)} accent="ams" />
          <GlassStat label="Waitlisted" value={waitlisted} accent="warning" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Acceptance rate"
          value={formatPercent(acceptanceRate, 0)}
          hint={`${accepted} accepted of ${total} applicants`}
          icon={<BadgeCheck className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="Yield rate"
          value={formatPercent(yieldRate, 0)}
          hint={`${enrolled} enrolled of ${accepted} accepted`}
          icon={<TrendingUp className="size-3.5" />}
          accent="success"
        />
        <KpiCard
          label="Average score"
          value={averageScore.toFixed(1)}
          hint="Application evaluation score"
          icon={<Target className="size-3.5" />}
          accent="ams"
          spark={data.applications.map((application) => application.score)}
        />
        <KpiCard
          label="Rejected"
          value={rejected}
          hint={`${waitlisted} on waitlists`}
          icon={<Users className="size-3.5" />}
          accent="danger"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Admissions funnel"
          description="Cumulative progression from application to enrollment"
          accent="ems"
        >
          <FunnelChart data={funnel} />
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/60 pt-2 text-[10px]">
            <div>
              <p className="text-muted-foreground">Application → accept</p>
              <p className="text-sm font-semibold tabular-nums">{formatPercent(acceptanceRate, 0)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Accept → enroll</p>
              <p className="text-sm font-semibold tabular-nums">{formatPercent(yieldRate, 0)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">End-to-end</p>
              <p className="text-sm font-semibold tabular-nums">
                {formatPercent(total ? (enrolled / total) * 100 : 0, 0)}
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Stage mix" description="Current pipeline distribution" accent="ems">
          <DonutChart data={donutData} centerValue={String(total)} centerLabel="Applicants" height={160} />
          <div className="mt-2 space-y-1.5 border-t border-border/60 pt-2">
            {donutData.map((stage) => (
              <div key={stage.name} className="flex items-center justify-between text-[10px]">
                <span className="inline-flex items-center gap-1.5 capitalize text-muted-foreground">
                  <span className="size-1.5 rounded-full" style={{ background: stage.color }} />
                  {stage.name}
                </span>
                <span className="font-semibold tabular-nums">{stage.value}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Demand by program"
          description="Applications received per degree program"
          accent="ems"
        >
          <HorizontalBars
            data={byProgram}
            suffix=""
            color={accentHex("ems")}
            height={Math.max(220, byProgram.length * 32)}
          />
        </SectionCard>

        <SectionCard title="Intake signals" description="What the numbers suggest" accent="success">
          <div className="space-y-2.5 text-[10px] leading-relaxed text-muted-foreground">
            <p className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
              <span className="font-semibold text-foreground">Demand leaders.</span>{" "}
              {byProgram.slice(0, 3).map((program) => program.label).join(", ")} account for{" "}
              {byProgram.slice(0, 3).reduce((sum, program) => sum + program.value, 0)} of{" "}
              {total} applications.
            </p>
            <p className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
              <span className="font-semibold text-foreground">Yield.</span> {enrolled} of{" "}
              {accepted} accepted applicants have enrolled — a {formatPercent(yieldRate, 0)} yield.
            </p>
            <p className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
              <span className="font-semibold text-foreground">Waitlist.</span> {waitlisted}{" "}
              candidates are waiting. Review capacity before the next intake window.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="mt-3 w-full">
            <Link href="/enrollment/capacity">
              <GraduationCap className="size-3.5" /> Plan capacity
            </Link>
          </Button>
        </SectionCard>
      </div>
    </div>
  );
}