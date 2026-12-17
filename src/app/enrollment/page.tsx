"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  CheckCircle2,
  Download,
  FileCheck2,
  GraduationCap,
  Layers,
  ListChecks,
  Mail,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import {
  courseRoster,
  enrollmentFunnel,
  stageCounts,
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
import { DonutChart, FunnelChart, HorizontalBars } from "@/components/charts-lazy";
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
import type { ApplicationStage } from "@/lib/types";

const stages: ApplicationStage[] = [
  "submitted",
  "documents",
  "review",
  "accepted",
  "waitlisted",
  "enrolled",
  "rejected",
];

const stageColors: Record<ApplicationStage, string> = {
  submitted: "#94a3b8",
  documents: "#3b82f6",
  review: "#8b5cf6",
  accepted: "#22c55e",
  waitlisted: "#eab308",
  enrolled: "#059669",
  rejected: "#ef4444",
};

const programs = [
  "B.Sc. Computer Science",
  "BBA Business Administration",
  "B.Eng. Mechanical Engineering",
  "B.A. Psychology",
  "B.Sc. Data Science",
  "B.Arch Architecture",
  "B.Sc. Nursing",
  "B.A. Economics",
];

function shortProgram(program: string) {
  return program
    .replace("B.Sc. ", "")
    .replace("BBA ", "")
    .replace("B.Eng. ", "")
    .replace("B.A. ", "")
    .replace("B.Arch ", "");
}

const track: ApplicationStage[] = ["submitted", "documents", "review", "accepted", "enrolled"];

export default function EnrollmentPage() {
  const { data, advanceApplication, registerApplication } = useData();
  const [query, setQuery] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState("all");
  const [newOpen, setNewOpen] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ name: "", email: "", program: programs[0] });

  const funnel = enrollmentFunnel(data);
  const counts = stageCounts(data.applications);
  const accepted = (counts.accepted ?? 0) + (counts.enrolled ?? 0);
  const total = data.applications.length;
  const acceptanceRate = total ? (accepted / total) * 100 : 0;
  const enrolled = counts.enrolled ?? 0;
  const waitlisted = counts.waitlisted ?? 0;

  const totalCapacity = data.courses.reduce((sum, course) => sum + course.capacity, 0);
  const totalSeats = data.courses.reduce(
    (sum, course) => sum + courseRoster(data, course.id).length,
    0,
  );
  const utilization = totalCapacity ? (totalSeats / totalCapacity) * 100 : 0;

  const filteredApplications = data.applications
    .filter((application) => {
      const matchesQuery =
        application.name.toLowerCase().includes(query.toLowerCase()) ||
        application.id.toLowerCase().includes(query.toLowerCase()) ||
        application.email.toLowerCase().includes(query.toLowerCase());
      const matchesStage = stageFilter === "all" || application.stage === stageFilter;
      return matchesQuery && matchesStage;
    })
    .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));

  const byProgram = Object.entries(
    data.applications.reduce<Record<string, number>>((acc, application) => {
      acc[application.program] = (acc[application.program] ?? 0) + 1;
      return acc;
    }, {}),
  )
    .map(([program, count]) => ({ label: shortProgram(program), value: count }))
    .sort((a, b) => b.value - a.value);

  const capacityItems = data.courses
    .map((course) => {
      const enrolledCount = courseRoster(data, course.id).length;
      return {
        course,
        enrolled: enrolledCount,
        percent: (enrolledCount / course.capacity) * 100,
      };
    })
    .sort((a, b) => b.percent - a.percent);

  const selectedApplication = data.applications.find((a) => a.id === selectedId);

  const stageDonut = stages
    .map((stage) => ({
      name: stage,
      value: counts[stage] ?? 0,
      color: stageColors[stage],
    }))
    .filter((item) => item.value > 0);

  const submitApplication = () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      toast.error("Enter a valid email address");
      return;
    }
    const application = registerApplication({
      name: form.name.trim(),
      email: form.email.trim(),
      program: form.program,
    });
    toast.success("Application received", {
      description: `${application.name} · ${application.id} · ${shortProgram(application.program)}`,
    });
    setForm({ name: "", email: "", program: programs[0] });
    setNewOpen(false);
    setSelectedId(application.id);
  };

  const setStage = (id: string, stage: ApplicationStage) => {
    advanceApplication(id, stage);
    const label =
      stage === "enrolled"
        ? "Student enrolled — roster propagated to attendance, grading and surveys"
        : `Application moved to ${stage}`;
    toast.success(label);
  };

  const exportApplications = () => {
    const rows = [
      ["ID", "Name", "Email", "Program", "Stage", "Score", "Docs", "Tuition", "Submitted"],
      ...data.applications.map((application) => [
        application.id,
        application.name,
        application.email,
        application.program,
        application.stage,
        String(application.score),
        application.documentsVerified ? "verified" : "pending",
        String(application.tuitionAssessed),
        application.submittedAt,
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "enrollment-applications.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Applications exported");
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="ems"
        eyebrow="Enrollment Management System · EMS"
        title="From application to first day."
        description="A single intake pipeline for applications, document verification, waitlists and registration. Approved students propagate instantly to rosters, gradebooks and survey audiences."
        image={MODULES.enrollment.image}
        actions={
          <>
            <Button size="sm" onClick={() => setNewOpen(true)}>
              <UserPlus className="size-3.5" /> New application
            </Button>
            <Button variant="outline" size="sm" onClick={exportApplications}>
              <Download className="size-3.5" /> Export pipeline
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/courses">
                Course capacity <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Applications" value={total} accent="ems" />
          <GlassStat label="Accepted" value={accepted} accent="success" />
          <GlassStat label="Enrolled" value={enrolled} accent="ems" />
          <GlassStat label="Waitlisted" value={waitlisted} accent="warning" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Applications this term"
          value={total}
          hint={`${filteredApplications.length} shown in current view`}
          icon={<Users className="size-3.5" />}
          accent="ems"
          spark={funnel.map((stage) => stage.count)}
        />
        <KpiCard
          label="Acceptance rate"
          value={formatPercent(acceptanceRate)}
          hint={`${accepted} accepted of ${total} applicants`}
          icon={<BadgeCheck className="size-3.5" />}
          accent="success"
        />
        <KpiCard
          label="Enrolled students"
          value={enrolled}
          hint={`${waitlisted} candidates on waitlists`}
          icon={<GraduationCap className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="Capacity utilization"
          value={formatPercent(utilization)}
          hint={`${totalSeats} of ${totalCapacity} course seats filled`}
          icon={<Layers className="size-3.5" />}
          accent="warning"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Applications pipeline"
          description="All applicants · click a row to inspect the decision trail"
          accent="ems"
          contentClassName="p-0"
          action={
            <div className="flex items-center gap-2">
              <div className="relative hidden sm:block">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search applicants"
                  className="h-7 w-[150px] rounded-lg pl-7 text-[11px]"
                />
              </div>
              <Select value={stageFilter} onValueChange={setStageFilter}>
                <SelectTrigger className="h-7 w-[112px] rounded-lg text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-[11px]">All stages</SelectItem>
                  {stages.map((stage) => (
                    <SelectItem key={stage} value={stage} className="text-[11px] capitalize">
                      {stage}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        >
          <div className="max-h-[440px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="sticky left-0 z-20 min-w-[200px] bg-card text-[10px] uppercase tracking-wide">
                    Applicant
                  </TableHead>
                  <TableHead className="min-w-[130px] text-[10px] uppercase tracking-wide">Program</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Submitted</TableHead>
                  <TableHead className="text-center text-[10px] uppercase tracking-wide">Score</TableHead>
                  <TableHead className="min-w-[112px] text-[10px] uppercase tracking-wide">Stage</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-wide">Docs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredApplications.map((application) => (
                  <TableRow
                    key={application.id}
                    className="cursor-pointer text-[11px]"
                    onClick={() => setSelectedId(application.id)}
                  >
                    <TableCell className="sticky left-0 z-10 bg-card py-1.5">
                      <div className="flex items-center gap-2">
                        <Avatar name={application.name} tone={application.name.length % 6} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{application.name}</p>
                          <p className="truncate text-[9px] text-muted-foreground">{application.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[10px] text-muted-foreground">
                      {shortProgram(application.program)}
                    </TableCell>
                    <TableCell className="text-[10px] tabular-nums text-muted-foreground">
                      {formatDate(application.submittedAt)}
                    </TableCell>
                    <TableCell className="text-center">
                      <span
                        className={cn(
                          "text-[11px] font-semibold tabular-nums",
                          application.score >= 85
                            ? "text-success"
                            : application.score >= 70
                              ? "text-foreground"
                              : "text-warning",
                        )}
                      >
                        {application.score || "—"}
                      </span>
                    </TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <Select
                        value={application.stage}
                        onValueChange={(value) => setStage(application.id, value as ApplicationStage)}
                      >
                        <SelectTrigger className="h-6 w-[106px] rounded-md border-none bg-transparent px-1 text-[10px] shadow-none focus:ring-0">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {stages.map((stage) => (
                            <SelectItem key={stage} value={stage} className="text-[11px] capitalize">
                              {stage}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 text-[9px]",
                          application.documentsVerified ? "text-success" : "text-warning",
                        )}
                      >
                        {application.documentsVerified ? (
                          <FileCheck2 className="size-3" />
                        ) : (
                          <X className="size-3" />
                        )}
                        {application.documentsVerified ? "Verified" : "Pending"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between border-t border-border/70 px-4 py-2.5 text-[10px] text-muted-foreground">
            <span>
              Showing {filteredApplications.length} of {data.applications.length} applications
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="size-3 text-success" /> Auto-propagation enabled
            </span>
          </div>
        </SectionCard>

        <div className="space-y-3">
          <SectionCard title="Admissions funnel" description="Cumulative progression" accent="ems">
            <FunnelChart data={funnel} />
          </SectionCard>
          <SectionCard title="Stage breakdown" description="Current pipeline distribution" accent="ems">
            <DonutChart data={stageDonut} centerValue={String(total)} centerLabel="Applicants" height={140} />
          </SectionCard>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Applications by program"
          description="Demand across the eight degree programs"
          accent="ems"
        >
          <HorizontalBars data={byProgram} suffix="" color={accentHex("ems")} height={250} />
        </SectionCard>

        <SectionCard
          title="Capacity watch"
          description="Courses closest to capacity"
          accent="warning"
          action={
            <Button asChild variant="ghost" size="xs">
              <Link href="/courses">
                All courses <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          }
        >
          <div className="space-y-2.5">
            {capacityItems.slice(0, 6).map(({ course, enrolled: count, percent }) => (
              <div key={course.id}>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-medium">{course.code}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {count}/{course.capacity} · {Math.round(percent)}%
                  </span>
                </div>
                <ProgressBar
                  value={percent}
                  accent={percent >= 95 ? "danger" : percent >= 80 ? "warning" : "ems"}
                  className="mt-1"
                />
              </div>
            ))}
          </div>
          <p className="mt-3 rounded-lg bg-warning/8 px-2.5 py-2 text-[10px] text-muted-foreground">
            {capacityItems.filter((c) => c.percent >= 95).length} courses are at or above 95%
            capacity. Consider opening additional sections.
          </p>
        </SectionCard>
      </div>

      <SectionCard
        title="Capacity utilization"
        description="Seats filled per course · live from the shared roster"
        accent="ems"
        action={
          <span className="text-[10px] text-muted-foreground">
            {totalSeats} / {totalCapacity} seats · {Math.round(utilization)}% utilized
          </span>
        }
      >
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {capacityItems.map(({ course, enrolled: count, percent }) => (
            <div
              key={course.id}
              className="rounded-xl border border-border/60 bg-muted/20 p-3 transition-colors hover:border-border"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold">{course.code}</p>
                  <p className="line-clamp-1 text-[10px] text-muted-foreground">{course.title}</p>
                </div>
                <StatusPill
                  status={percent >= 95 ? "high" : percent >= 80 ? "medium" : "active"}
                  label={percent >= 95 ? "Waitlist" : percent >= 80 ? "Filling" : "Open"}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px]">
                <span className="text-muted-foreground">{course.instructor}</span>
                <span className="font-semibold tabular-nums">
                  {count}/{course.capacity}
                </span>
              </div>
              <ProgressBar
                value={percent}
                accent={percent >= 95 ? "danger" : percent >= 80 ? "warning" : "ems"}
                className="mt-1.5"
              />
            </div>
          ))}
        </div>
      </SectionCard>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <UserPlus className="size-4 text-ems" /> New application
            </DialogTitle>
            <DialogDescription className="text-[11px]">
              Create an intake record. Documents and tuition are assessed automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="applicant-name" className="text-[11px]">Full name</Label>
              <Input
                id="applicant-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="e.g. Maya Kapoor"
                className="h-8 text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="applicant-email" className="text-[11px]">Email</Label>
              <Input
                id="applicant-email"
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                placeholder="maya.kapoor@mail.com"
                className="h-8 text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Program</Label>
              <Select
                value={form.program}
                onValueChange={(value) => setForm({ ...form, program: value })}
              >
                <SelectTrigger className="h-8 text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {programs.map((program) => (
                    <SelectItem key={program} value={program} className="text-[11px]">
                      {program}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="rounded-lg bg-muted/50 px-2.5 py-1.5 text-[10px] text-muted-foreground">
              On acceptance, the student record is created once and shared with attendance,
              grading and surveys.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={submitApplication}>
              Create application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedApplication)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="sm:max-w-lg">
          {selectedApplication ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-sm">
                  <ListChecks className="size-4 text-ems" /> {selectedApplication.name}
                </DialogTitle>
                <DialogDescription className="text-[11px]">
                  {selectedApplication.id} · {selectedApplication.program} · submitted{" "}
                  {formatDate(selectedApplication.submittedAt)}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-border/60 bg-muted/30 p-2 text-center">
                  <p className="text-lg font-semibold tabular-nums">{selectedApplication.score || "—"}</p>
                  <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Score</p>
                </div>
                <div className="rounded-lg border border-border/60 bg-muted/30 p-2 text-center">
                  <p className="text-lg font-semibold tabular-nums">
                    ${selectedApplication.tuitionAssessed.toLocaleString()}
                  </p>
                  <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Tuition</p>
                </div>
                <div className="rounded-lg border border-border/60 bg-muted/30 p-2 text-center">
                  <p className="flex items-center justify-center gap-1 text-sm font-semibold">
                    {selectedApplication.documentsVerified ? (
                      <>
                        <FileCheck2 className="size-3.5 text-success" /> Verified
                      </>
                    ) : (
                      <>
                        <X className="size-3.5 text-warning" /> Pending
                      </>
                    )}
                  </p>
                  <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Documents</p>
                </div>
              </div>

              <div className="rounded-xl border border-border/60 p-3">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Decision trail
                </p>
                <div className="space-y-0">
                  {track.map((stage, index) => {
                    const currentIndex = track.indexOf(selectedApplication.stage);
                    const reached = currentIndex >= index && selectedApplication.stage !== "rejected";
                    const isCurrent = selectedApplication.stage === stage;
                    const blocked =
                      selectedApplication.stage === "rejected" ||
                      selectedApplication.stage === "waitlisted";
                    return (
                      <div key={stage} className="flex gap-2.5">
                        <div className="flex flex-col items-center">
                          <span
                            className={cn(
                              "flex size-4 items-center justify-center rounded-full border text-[8px]",
                              reached && !blocked
                                ? "border-ems bg-ems text-white"
                                : isCurrent
                                  ? "border-ems text-ems"
                                  : "border-border text-muted-foreground",
                            )}
                          >
                            {reached && !blocked ? <CheckCircle2 className="size-2.5" /> : index + 1}
                          </span>
                          {index < track.length - 1 ? (
                            <span
                              className={cn(
                                "my-0.5 h-4 w-px",
                                reached && !blocked ? "bg-ems/50" : "bg-border",
                              )}
                            />
                          ) : null}
                        </div>
                        <div className="pb-1">
                          <p
                            className={cn(
                              "text-[11px] capitalize",
                              isCurrent ? "font-semibold text-ems" : "text-muted-foreground",
                            )}
                          >
                            {stage}
                          </p>
                          <p className="text-[9px] text-muted-foreground">
                            {stage === "submitted"
                              ? "Intake form received"
                              : stage === "documents"
                                ? "Transcripts and identity verified"
                                : stage === "review"
                                  ? "Admissions committee review"
                                  : stage === "accepted"
                                    ? "Offer issued to applicant"
                                    : "Seat confirmed and roster propagated"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  {["waitlisted", "rejected"].includes(selectedApplication.stage) ? (
                    <div className="mt-1 flex items-center gap-2 rounded-lg bg-muted/50 px-2 py-1.5">
                      <StatusPill status={selectedApplication.stage} />
                      <span className="text-[10px] text-muted-foreground">
                        {selectedApplication.notes ?? "Held for review"}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              {selectedApplication.stage === "enrolled" ? (
                <div className="flex items-start gap-2 rounded-lg border border-success/25 bg-success/8 p-2.5">
                  <CheckCircle2 className="mt-0.5 size-3.5 text-success" />
                  <p className="text-[10px] leading-relaxed text-muted-foreground">
                    Enrolled. Class rosters, the gradebook and eligible survey audiences have been
                    updated automatically.
                  </p>
                </div>
              ) : null}

              <DialogFooter className="flex-wrap gap-1.5">
                {selectedApplication.stage !== "enrolled" ? (
                  <>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setStage(selectedApplication.id, "waitlisted")}
                    >
                      Waitlist
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      className="text-destructive"
                      onClick={() => setStage(selectedApplication.id, "rejected")}
                    >
                      <Ban className="size-3" /> Reject
                    </Button>
                    <Button
                      size="xs"
                      onClick={() => setStage(selectedApplication.id, "enrolled")}
                    >
                      <CheckCircle2 className="size-3" /> Enroll student
                    </Button>
                  </>
                ) : (
                  <Button size="xs" variant="outline" onClick={() => setSelectedId(null)}>
                    Close
                  </Button>
                )}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}