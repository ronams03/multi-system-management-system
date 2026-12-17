"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Download,
  FileCheck2,
  Filter,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Avatar,
  EmptyState,
  GlassStat,
  KpiCard,
  PageHero,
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

function shortProgram(program: string) {
  return program.replace("B.Sc. ", "").replace("B.A. ", "").replace("B.Eng. ", "").replace("BBA ", "").replace("B.Arch ", "");
}

export default function EnrollmentApplicationsPage() {
  const { data, advanceApplication, registerApplication, updateApplication, deleteApplication } = useData();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [editName, setEditName] = React.useState("");
  const [editEmail, setEditEmail] = React.useState("");
  const [editScore, setEditScore] = React.useState("");
  const [editDocs, setEditDocs] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [newOpen, setNewOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    email: "",
    program: "B.Sc. Computer Science",
  });

  const programs = React.useMemo(
    () => [...new Set(data.students.map((student) => student.program))].sort(),
    [data.students],
  );

  const filtered = data.applications.filter((application) => {
    const matchesQuery =
      application.name.toLowerCase().includes(query.toLowerCase()) ||
      application.email.toLowerCase().includes(query.toLowerCase()) ||
      application.id.toLowerCase().includes(query.toLowerCase());
    const matchesStage = stageFilter === "all" || application.stage === stageFilter;
    return matchesQuery && matchesStage;
  });

  const selected = data.applications.find((application) => application.id === selectedId);

  React.useEffect(() => {
    setConfirmDelete(false);
    setEditName(selected?.name ?? "");
    setEditEmail(selected?.email ?? "");
    setEditScore(selected?.score != null ? String(selected.score) : "");
    setEditDocs(selected?.documentsVerified ?? false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);
  const pending = data.applications.filter((application) =>
    ["submitted", "documents", "review"].includes(application.stage),
  ).length;
  const accepted = data.applications.filter((application) =>
    ["accepted", "enrolled"].includes(application.stage),
  ).length;
  const enrolled = data.applications.filter((application) => application.stage === "enrolled").length;
  const waitlisted = data.applications.filter((application) => application.stage === "waitlisted").length;

  const setStage = (id: string, stage: ApplicationStage) => {
    advanceApplication(id, stage);
    toast.success(`Application moved to ${stage}`, {
      description: data.applications.find((application) => application.id === id)?.name,
    });
  };

  const submit = () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required");
      return;
    }
    const application = registerApplication({
      name: form.name.trim(),
      email: form.email.trim(),
      program: form.program,
    });
    toast.success("Application created", { description: `${application.id} · ${application.name}` });
    setNewOpen(false);
    setForm({ name: "", email: "", program: "B.Sc. Computer Science" });
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="ems"
        eyebrow="Enrollment · applications"
        title="Every applicant, one decision trail."
        description="Search, filter and move applications through document checks, review, offers, waitlists and enrollment. Decisions propagate to the shared roster."
        image={MODULES.enrollment.image}
        actions={
          <>
            <Button size="sm" onClick={() => setNewOpen(true)}>
              <UserPlus className="size-3.5" /> New application
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                toast.success("Applications exported", { description: `${filtered.length} rows · CSV` })
              }
            >
              <Download className="size-3.5" /> Export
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
          <GlassStat label="Applications" value={data.applications.length} accent="ems" />
          <GlassStat label="Pending" value={pending} accent="warning" />
          <GlassStat label="Accepted" value={accepted} accent="success" />
          <GlassStat label="Waitlisted" value={waitlisted} accent="danger" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total applications"
          value={data.applications.length}
          hint={`${filtered.length} shown in current view`}
          icon={<Users className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="Awaiting decision"
          value={pending}
          hint="Submitted, documents or review"
          icon={<Filter className="size-3.5" />}
          accent="warning"
        />
        <KpiCard
          label="Accepted"
          value={accepted}
          hint={`${enrolled} already enrolled`}
          icon={<BadgeCheck className="size-3.5" />}
          accent="success"
        />
        <KpiCard
          label="Waitlist"
          value={waitlisted}
          hint="Capacity-constrained programs"
          icon={<Users className="size-3.5" />}
          accent="danger"
        />
      </div>

      <SectionCard
        title="Applications"
        description="Click a row to inspect and advance the decision"
        accent="ems"
        contentClassName="p-0"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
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
        <div className="max-h-[540px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow className="hover:bg-transparent">
                <TableHead className="sticky left-0 z-20 min-w-[210px] bg-card text-[10px] uppercase tracking-wide">
                  Applicant
                </TableHead>
                <TableHead className="min-w-[140px] text-[10px] uppercase tracking-wide">Program</TableHead>
                <TableHead className="hidden text-[10px] uppercase tracking-wide sm:table-cell">Submitted</TableHead>
                <TableHead className="text-center text-[10px] uppercase tracking-wide">Score</TableHead>
                <TableHead className="min-w-[128px] text-[10px] uppercase tracking-wide">Stage</TableHead>
                <TableHead className="hidden text-[10px] uppercase tracking-wide md:table-cell">Docs</TableHead>
                <TableHead className="text-right text-[10px] uppercase tracking-wide">Tuition</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((application) => (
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
                  <TableCell className="hidden text-[10px] tabular-nums text-muted-foreground sm:table-cell">
                    {formatDate(application.submittedAt)}
                  </TableCell>
                  <TableCell className="text-center text-[11px] font-semibold tabular-nums">
                    {application.score || "—"}
                  </TableCell>
                  <TableCell onClick={(event) => event.stopPropagation()}>
                    <Select
                      value={application.stage}
                      onValueChange={(value) => setStage(application.id, value as ApplicationStage)}
                    >
                      <SelectTrigger className="h-6 w-[112px] rounded-md border-none bg-transparent px-1 text-[10px] shadow-none focus:ring-0">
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
                  <TableCell className="hidden md:table-cell">
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 text-[9px]",
                        application.documentsVerified ? "text-success" : "text-warning",
                      )}
                    >
                      {application.documentsVerified ? <FileCheck2 className="size-3" /> : <X className="size-3" />}
                      {application.documentsVerified ? "Verified" : "Pending"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-[10px] tabular-nums text-muted-foreground">
                    {formatCurrency(application.tuitionAssessed)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState title="No applications match" description="Clear the filters or search another name." />
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-between border-t border-border/70 px-4 py-2.5 text-[10px] text-muted-foreground">
          <span>Showing {filtered.length} of {data.applications.length} applications</span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="size-3 text-success" /> Auto-propagation enabled
          </span>
        </div>
      </SectionCard>

      <Dialog open={Boolean(selected)} onOpenChange={(value) => !value && setSelectedId(null)}>
        <DialogContent className="sm:max-w-md">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-sm">
                  <Avatar name={selected.name} tone={selected.name.length % 6} size="sm" />
                  {selected.name}
                </DialogTitle>
                <DialogDescription className="text-[11px]">
                  {selected.id} · {selected.program}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Score", value: selected.score ? `${selected.score}` : "—" },
                    { label: "Submitted", value: formatDate(selected.submittedAt) },
                    { label: "Documents", value: selected.documentsVerified ? "Verified" : "Pending" },
                    { label: "Tuition", value: formatCurrency(selected.tuitionAssessed) },
                  ].map((row) => (
                    <div key={row.label} className="rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2">
                      <p className="text-[9px] uppercase tracking-wide text-muted-foreground">{row.label}</p>
                      <p className="text-[11px] font-semibold">{row.value}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Current stage</p>
                  <StatusPill status={selected.stage} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="xs" variant="outline" onClick={() => setStage(selected.id, "documents")}>
                    Verify docs
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => setStage(selected.id, "review")}>
                    Send to review
                  </Button>
                  <Button size="xs" onClick={() => setStage(selected.id, "accepted")}>
                    Accept
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => setStage(selected.id, "waitlisted")}>
                    Waitlist
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => setStage(selected.id, "enrolled")}>
                    Enroll
                  </Button>
                  <Button size="xs" variant="ghost" onClick={() => setStage(selected.id, "rejected")}>
                    Reject
                  </Button>
                </div>
                <div className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Applicant details</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Full name" className="h-8 text-[11px]" />
                    <Input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" className="h-8 text-[11px]" />
                    <Input value={editScore} inputMode="numeric" onChange={(e) => setEditScore(e.target.value)} placeholder="Score (0–100)" className="h-8 text-[11px]" />
                    <Button size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => setEditDocs((v) => !v)}>
                      <FileCheck2 className="size-3.5" /> Docs: {editDocs ? "Verified" : "Pending"}
                    </Button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="xs"
                      onClick={() => {
                        if (!editName.trim() || !editEmail.trim()) {
                          toast.error("Name and email are required");
                          return;
                        }
                        const score = editScore.trim() === "" ? null : Number(editScore);
                        updateApplication(selected.id, {
                          name: editName.trim(),
                          email: editEmail.trim(),
                          score: score != null && Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : undefined,
                          documentsVerified: editDocs,
                        });
                        toast.success("Application updated", { description: editName.trim() });
                      }}
                    >
                      Save edits
                    </Button>
                    <span className="flex-1" />
                    {confirmDelete ? (
                      <Button
                        size="xs"
                        variant="destructive"
                        onClick={() => {
                          deleteApplication(selected.id);
                          toast.success(`Application deleted · ${selected.name}`);
                          setSelectedId(null);
                        }}
                      >
                        <Trash2 className="size-3" /> Confirm delete
                      </Button>
                    ) : (
                      <Button size="xs" variant="ghost" onClick={() => setConfirmDelete(true)}>
                        <Trash2 className="size-3" /> Delete
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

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
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Full name</Label>
              <Input
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="e.g. Maya Chen"
                className="h-8 text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                placeholder="maya@example.com"
                className="h-8 text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Program</Label>
              <Select
                value={form.program}
                onValueChange={(value) => setForm((prev) => ({ ...prev, program: value }))}
              >
                <SelectTrigger className="h-8 rounded-lg text-[11px]">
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
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={submit}>
              Create application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}