"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  BellRing,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Code2,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  LockKeyhole,
  Mail,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
  Webhook,
  X,
} from "lucide-react";
import { useData } from "@/lib/store";
import { HERO_IMAGES } from "@/lib/modules";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Avatar,
  GlassStat,
  PageHero,
  ProgressBar,
  SectionCard,
  StatusPill,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const API_ENDPOINTS = [
  { method: "POST", path: "/api/attendance/mark", scope: "attendance:write", description: "Mark one student" },
  { method: "POST", path: "/api/attendance/bulk", scope: "attendance:write", description: "Bulk mark a roster" },
  { method: "POST", path: "/api/grades/submit", scope: "grades:write", description: "Submit an assessment score" },
  { method: "GET", path: "/api/grades/aggregate", scope: "grades:read", description: "Weighted grade aggregates" },
  { method: "POST", path: "/api/enrollment/register", scope: "enrollment:write", description: "Register an application" },
  { method: "GET", path: "/api/enrollment/status", scope: "enrollment:read", description: "Application stage trail" },
  { method: "POST", path: "/api/survey/create", scope: "survey:write", description: "Create a survey" },
  { method: "POST", path: "/api/survey/response", scope: "survey:respond", description: "Submit a response" },
] as const;

const ROLES = [
  { role: "Administrator", token: "nexus-demo-token", access: [true, true, true, true, true] },
  { role: "Faculty", token: "faculty-token", access: [true, true, false, true, false] },
  { role: "Registrar", token: "registrar-token", access: [false, false, true, false, true] },
  { role: "Analyst", token: "analyst-token", access: [false, true, true, false, true] },
] as const;

const SCOPES = ["Attendance", "Grades", "Enrollment", "Surveys", "Analytics"] as const;

const MODULE_LABEL: Record<string, string> = {
  attendance: "AMS",
  grading: "GMS",
  enrollment: "EMS",
  survey: "SMS",
  analytics: "Analytics",
  overview: "Overview",
  system: "System",
};

export default function SettingsPage() {
  const { data, resetData, updateTerm } = useData();
  const { theme, setTheme } = useTheme();

  const [identity, setIdentity] = React.useState({
    name: "Elena Alvarez",
    email: "elena.alvarez@nexus.edu",
    role: "Platform administrator",
    department: "Academic Operations",
  });
  const [termDraft, setTermDraft] = React.useState(data.term);
  const [showTokens, setShowTokens] = React.useState(false);
  const [baseUrl, setBaseUrl] = React.useState("https://your-preview-host");
  const [prefs, setPrefs] = React.useState({
    absence: true,
    gradeFlags: true,
    surveyReminders: false,
    weekly: true,
    product: false,
  });

  React.useEffect(() => {
    setTermDraft(data.term);
  }, [data.term]);

  React.useEffect(() => {
    setBaseUrl(window.location.origin);
  }, []);

  const settingsLoaded = React.useRef(false);
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem("nexus-settings-prefs");
      if (raw) {
        const saved = JSON.parse(raw) as { identity?: typeof identity; prefs?: typeof prefs };
        if (saved.identity) setIdentity((prev) => ({ ...prev, ...saved.identity }));
        if (saved.prefs) setPrefs((prev) => ({ ...prev, ...saved.prefs }));
      }
    } catch {
      /* storage unavailable */
    }
    settingsLoaded.current = true;
  }, []);

  React.useEffect(() => {
    if (!settingsLoaded.current) return;
    try {
      localStorage.setItem("nexus-settings-prefs", JSON.stringify({ identity, prefs }));
    } catch {
      /* storage unavailable */
    }
  }, [identity, prefs]);

  const storageKb = React.useMemo(
    () => Math.round((JSON.stringify(data).length / 1024) * 10) / 10,
    [data],
  );

  const copy = (value: string, label: string) => {
    const clipboard = navigator.clipboard;
    if (!clipboard) {
      toast.error("Clipboard access is unavailable");
      return;
    }
    clipboard
      .writeText(value)
      .then(() => toast.success(`${label} copied`, { description: value }))
      .catch(() => toast.error("Clipboard access is unavailable"));
  };

  const exportSnapshot = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `nexus-edu-snapshot-${data.seededAt.slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Platform snapshot exported", { description: `${storageKb} KB of JSON` });
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="neutral"
        eyebrow="Workspace settings"
        title="Operate the platform your way."
        description="Manage the academic term, access scopes, notification routing, API credentials and the demo dataset backing all four systems."
        image={HERO_IMAGES.settings}
        actions={
          <>
            <Button size="sm" onClick={exportSnapshot}>
              <Download className="size-3.5" /> Export snapshot
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href="/api" target="_blank" rel="noreferrer">
                <Code2 className="size-3.5" /> API reference
              </a>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[320px] grid-cols-2 gap-2">
          <GlassStat label="Term" value={data.term.currentWeek + "/" + data.term.totalWeeks} accent="ams" />
          <GlassStat label="Records" value={formatNumber(data.students.length)} accent="ems" />
          <GlassStat label="API keys" value={4} accent="gms" />
          <GlassStat label="Storage" value={`${storageKb} KB`} accent="sms" />
        </div>
      </PageHero>

      <Tabs defaultValue="profile" className="gap-3">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-0.5 rounded-xl bg-muted p-1">
          {[
            { value: "profile", label: "Profile", icon: UserRound },
            { value: "term", label: "Academic term", icon: RefreshCw },
            { value: "access", label: "Access & roles", icon: ShieldCheck },
            { value: "notifications", label: "Notifications", icon: BellRing },
            { value: "api", label: "API & webhooks", icon: KeyRound },
            { value: "data", label: "Data", icon: Database },
          ].map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] data-[state=active]:shadow-sm"
            >
              <tab.icon className="size-3" /> {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="profile" className="mt-0 space-y-3">
          <div className="grid gap-3 lg:grid-cols-3">
            <SectionCard
              className="lg:col-span-2"
              title="Profile"
              description="Displayed on audit entries and outbound reports"
              accent="ams"
            >
              <div className="flex items-center gap-3">
                <Avatar name={identity.name} size="lg" />
                <div>
                  <p className="text-sm font-semibold">{identity.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {identity.role} · Nexus University
                  </p>
                  <StatusPill status="active" label="verified account" className="mt-1" />
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="profile-name" className="text-[10px]">Full name</Label>
                  <Input
                    id="profile-name"
                    value={identity.name}
                    onChange={(event) => setIdentity({ ...identity, name: event.target.value })}
                    className="h-8 text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="profile-email" className="text-[10px]">Email</Label>
                  <Input
                    id="profile-email"
                    type="email"
                    value={identity.email}
                    onChange={(event) => setIdentity({ ...identity, email: event.target.value })}
                    className="h-8 text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="profile-role" className="text-[10px]">Role</Label>
                  <Input
                    id="profile-role"
                    value={identity.role}
                    onChange={(event) => setIdentity({ ...identity, role: event.target.value })}
                    className="h-8 text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="profile-department" className="text-[10px]">Department</Label>
                  <Input
                    id="profile-department"
                    value={identity.department}
                    onChange={(event) => setIdentity({ ...identity, department: event.target.value })}
                    className="h-8 text-[11px]"
                  />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1 text-[9px] text-muted-foreground">
                  <Mail className="size-3" /> Changes apply to this demo session only.
                </p>
                <Button
                  size="sm"
                  onClick={() =>
                    toast.success("Profile updated", {
                      description: `${identity.name} · ${identity.role}`,
                    })
                  }
                >
                  <Save className="size-3.5" /> Save profile
                </Button>
              </div>
            </SectionCard>

            <div className="space-y-3">
              <SectionCard title="Appearance" description="Theme for this browser" accent="gms">
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { value: "light", label: "Light", icon: Sun },
                    { value: "dark", label: "Dark", icon: Moon },
                    { value: "system", label: "System", icon: Laptop },
                  ].map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setTheme(option.value)}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[10px] transition-colors",
                        theme === option.value
                          ? "border-primary/40 bg-primary/8 text-foreground"
                          : "border-border/70 text-muted-foreground hover:bg-muted/50",
                      )}
                    >
                      <option.icon className="size-3.5" />
                      {option.label}
                      {theme === option.value ? (
                        <Check className="size-2.5 text-primary" />
                      ) : (
                        <span className="h-2.5" />
                      )}
                    </button>
                  ))}
                </div>
              </SectionCard>

              <SectionCard title="Institution" description="Shared across modules" accent="ems">
                <div className="space-y-1.5 text-[10px]">
                  {[
                    ["Institution", "Nexus University"],
                    ["Registrar", "Office of the Registrar"],
                    ["Timezone", "UTC · demo pinned"],
                    ["Currency", "USD"],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium">{value}</span>
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="term" className="mt-0 space-y-3">
          <div className="grid gap-3 lg:grid-cols-3">
            <SectionCard
              className="lg:col-span-2"
              title="Academic term"
              description="Drives week numbering across every module"
              accent="ams"
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="term-name" className="text-[10px]">Term name</Label>
                  <Input
                    id="term-name"
                    value={termDraft.name}
                    onChange={(event) =>
                      setTermDraft({ ...termDraft, name: event.target.value })
                    }
                    className="h-8 text-[11px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="term-start" className="text-[10px]">Start</Label>
                    <Input
                      id="term-start"
                      type="date"
                      value={termDraft.start}
                      onChange={(event) =>
                        setTermDraft({ ...termDraft, start: event.target.value })
                      }
                      className="h-8 text-[11px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="term-end" className="text-[10px]">End</Label>
                    <Input
                      id="term-end"
                      type="date"
                      value={termDraft.end}
                      onChange={(event) =>
                        setTermDraft({ ...termDraft, end: event.target.value })
                      }
                      className="h-8 text-[11px]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="term-week" className="text-[10px]">
                    Current week · {termDraft.currentWeek}
                  </Label>
                  <Input
                    id="term-week"
                    type="number"
                    min={1}
                    max={termDraft.totalWeeks}
                    value={termDraft.currentWeek}
                    onChange={(event) =>
                      setTermDraft({
                        ...termDraft,
                        currentWeek: Math.min(
                          termDraft.totalWeeks,
                          Math.max(1, Number(event.target.value) || 1),
                        ),
                      })
                    }
                    className="h-8 text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="term-total" className="text-[10px]">Total weeks</Label>
                  <Input
                    id="term-total"
                    type="number"
                    min={4}
                    max={30}
                    value={termDraft.totalWeeks}
                    onChange={(event) =>
                      setTermDraft({
                        ...termDraft,
                        totalWeeks: Math.max(4, Number(event.target.value) || 4),
                      })
                    }
                    className="h-8 text-[11px]"
                  />
                </div>
              </div>
              <div className="mt-3 rounded-lg border border-border/60 bg-muted/20 p-2.5">
                <div className="mb-1 flex items-center justify-between text-[10px]">
                  <span className="text-muted-foreground">Term progress</span>
                  <span className="font-medium tabular-nums">
                    Week {termDraft.currentWeek} of {termDraft.totalWeeks}
                  </span>
                </div>
                <ProgressBar
                  value={(termDraft.currentWeek / termDraft.totalWeeks) * 100}
                  accent="ams"
                />
                <p className="mt-1.5 text-[9px] text-muted-foreground">
                  {formatDate(termDraft.start)} → {formatDate(termDraft.end)} ·{" "}
                  {Math.max(0, termDraft.totalWeeks - termDraft.currentWeek)} weeks remaining
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTermDraft(data.term)}
                >
                  Discard changes
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    updateTerm(termDraft);
                    toast.success("Academic term updated", {
                      description: `${termDraft.name} · week ${termDraft.currentWeek}`,
                    });
                  }}
                >
                  <Save className="size-3.5" /> Save term
                </Button>
              </div>
            </SectionCard>

            <SectionCard title="Calendar markers" description="Key dates this term" accent="sms">
              <div className="space-y-2">
                {[
                  { label: "Term start", date: data.term.start },
                  { label: "Midterm window", date: "2026-10-26" },
                  { label: "Survey cycle", date: data.surveys[0]?.closesAt ?? "2026-12-18" },
                  { label: "Final exams", date: "2026-12-14" },
                  { label: "Term end", date: data.term.end },
                ].map((marker) => (
                  <div
                    key={marker.label}
                    className="flex items-center justify-between rounded-lg border border-border/60 px-2.5 py-1.5 text-[10px]"
                  >
                    <span className="text-muted-foreground">{marker.label}</span>
                    <span className="font-medium tabular-nums">{formatDate(marker.date)}</span>
                  </div>
                ))}
                <div className="rounded-lg bg-success/8 p-2 text-[9px] text-muted-foreground">
                  Dates cascade to attendance sessions, grade due dates and survey close windows.
                </div>
              </div>
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="access" className="mt-0 space-y-3">
          <SectionCard
            title="Role-based access"
            description="Simulated OAuth 2.0 scopes enforced by the API gateway"
            accent="gms"
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[9px] uppercase tracking-wide">Role</TableHead>
                    <TableHead className="text-[9px] uppercase tracking-wide">Bearer token</TableHead>
                    {SCOPES.map((scope) => (
                      <TableHead
                        key={scope}
                        className="text-center text-[9px] uppercase tracking-wide"
                      >
                        {scope}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ROLES.map((role) => (
                    <TableRow key={role.role} className="text-[10px]">
                      <TableCell className="py-2 font-medium">{role.role}</TableCell>
                      <TableCell>
                        <code className="rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">
                          {showTokens ? role.token : `${role.token.slice(0, 4)}••••••`}
                        </code>
                      </TableCell>
                      {role.access.map((allowed, index) => (
                        <TableCell key={SCOPES[index]} className="text-center">
                          {allowed ? (
                            <Check className="mx-auto size-3 text-success" />
                          ) : (
                            <X className="mx-auto size-3 text-muted-foreground/50" />
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1 text-[9px] text-muted-foreground">
                <LockKeyhole className="size-3" /> Tokens are demo credentials, not secrets.
              </p>
              <Button size="xs" variant="outline" onClick={() => setShowTokens((value) => !value)}>
                {showTokens ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                {showTokens ? "Hide tokens" : "Reveal tokens"}
              </Button>
            </div>
          </SectionCard>

          <div className="grid gap-3 lg:grid-cols-2">
            <SectionCard title="Guardrails" description="Applied to every write endpoint" accent="danger">
              <div className="space-y-1.5">
                {[
                  "Every mutation writes an immutable audit entry.",
                  "Scores are clamped to the assessment maximum.",
                  "Duplicate applications are rejected on email match.",
                  "Survey responses enforce required questions.",
                  "Bulk attendance is limited to the course roster.",
                ].map((rule) => (
                  <div key={rule} className="flex items-start gap-1.5 text-[10px]">
                    <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-success" />
                    <span className="text-muted-foreground">{rule}</span>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Session" description="Current browser session" accent="ams">
              <div className="space-y-1.5 text-[10px]">
                {[
                  ["Signed in as", identity.name],
                  ["Role", "Administrator"],
                  ["Scopes", "Full access (*)"],
                  ["Session", "Demo · localStorage persisted"],
                  ["Seeded", formatDate(data.seededAt)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 rounded-lg border border-warning/25 bg-warning/8 p-2 text-[9px] text-muted-foreground">
                This workspace uses a simulated identity provider. Swap in SSO before production.
              </div>
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="notifications" className="mt-0 space-y-3">
          <div className="grid gap-3 lg:grid-cols-3">
            <SectionCard
              className="lg:col-span-2"
              title="Notification routing"
              description="Controls in-app alerts and email digests"
              accent="sms"
            >
              <div className="space-y-1">
                {[
                  { key: "absence" as const, label: "Absence alerts", detail: "Notify advisors when a student misses two sessions in a row.", icon: BellRing },
                  { key: "gradeFlags" as const, label: "Grade risk flags", detail: "Alert when a weighted average drops below 60%.", icon: ShieldCheck },
                  { key: "surveyReminders" as const, label: "Survey reminders", detail: "Nudge non-respondents 48 hours before a survey closes.", icon: Mail },
                  { key: "weekly" as const, label: "Weekly digest", detail: "Monday morning summary across all four modules.", icon: Database },
                  { key: "product" as const, label: "Product updates", detail: "Release notes and new module announcements.", icon: CheckCircle2 },
                ].map((pref) => (
                  <div
                    key={pref.key}
                    className="flex items-start gap-2.5 rounded-lg border border-border/60 px-2.5 py-2"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted">
                      <pref.icon className="size-3 text-muted-foreground" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-medium">{pref.label}</p>
                      <p className="text-[9px] text-muted-foreground">{pref.detail}</p>
                    </div>
                    <Switch
                      size="sm"
                      checked={prefs[pref.key]}
                      onCheckedChange={(checked) => {
                        setPrefs((current) => ({ ...current, [pref.key]: checked }));
                        toast.success(`${pref.label} ${checked ? "enabled" : "disabled"}`);
                      }}
                    />
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Alert channels" description="Where notifications land" accent="ems">
              <div className="space-y-1.5">
                {[
                  { label: "In-app", value: `${data.notifications.filter((n) => !n.read).length} unread`, active: true },
                  { label: "Email", value: identity.email, active: true },
                  { label: "SMS", value: "+1 ••• ••• 4412", active: false },
                  { label: "Webhook", value: "2 subscribers", active: true },
                ].map((channel) => (
                  <div
                    key={channel.label}
                    className="flex items-center justify-between rounded-lg border border-border/60 px-2.5 py-1.5 text-[10px]"
                  >
                    <div>
                      <p className="font-medium">{channel.label}</p>
                      <p className="text-[9px] text-muted-foreground">{channel.value}</p>
                    </div>
                    <StatusPill
                      status={channel.active ? "active" : "closed"}
                      label={channel.active ? "on" : "off"}
                    />
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="api" className="mt-0 space-y-3">
          <SectionCard
            title="Unified REST API — Elysia"
            description="One Elysia gateway on Bun, eight endpoints, shared data layer"
            accent="ams"
            action={
              <Button asChild size="xs" variant="ghost">
                <a href="/api" target="_blank" rel="noreferrer">
                  <Code2 className="size-3" /> JSON index
                </a>
              </Button>
            }
            contentClassName="p-0"
          >
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[9px] uppercase tracking-wide">Method</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-wide">Endpoint</TableHead>
                  <TableHead className="hidden text-[9px] uppercase tracking-wide md:table-cell">
                    Scope
                  </TableHead>
                  <TableHead className="text-[9px] uppercase tracking-wide">Purpose</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {API_ENDPOINTS.map((endpoint) => (
                  <TableRow key={endpoint.path} className="text-[10px]">
                    <TableCell className="py-1.5">
                      <span
                        className={cn(
                          "rounded px-1 py-0.5 text-[8px] font-semibold",
                          endpoint.method === "GET"
                            ? "bg-info/12 text-info"
                            : "bg-success/12 text-success",
                        )}
                      >
                        {endpoint.method}
                      </span>
                    </TableCell>
                    <TableCell>
                      <code className="text-[10px] font-medium">{endpoint.path}</code>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <code className="text-[9px] text-muted-foreground">{endpoint.scope}</code>
                    </TableCell>
                    <TableCell className="text-[9px] text-muted-foreground">
                      {endpoint.description}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-6"
                        onClick={() => copy(`${baseUrl}${endpoint.path}`, endpoint.path)}
                        aria-label={`Copy ${endpoint.path}`}
                      >
                        <ClipboardCopy className="size-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>

          <div className="grid gap-3 lg:grid-cols-2">
            <SectionCard title="Authentication" description="Bearer tokens by role" accent="gms">
              <div className="space-y-1.5">
                {ROLES.map((role) => (
                  <div
                    key={role.role}
                    className="flex items-center gap-2 rounded-lg border border-border/60 px-2.5 py-1.5"
                  >
                    <KeyRound className="size-3 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-medium">{role.role}</p>
                      <code className="text-[9px] text-muted-foreground">
                        {showTokens ? role.token : `${role.token.slice(0, 4)}••••••`}
                      </code>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-6"
                      onClick={() => copy(role.token, role.role)}
                      aria-label={`Copy ${role.role} token`}
                    >
                      <ClipboardCopy className="size-3" />
                    </Button>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[9px] text-muted-foreground">
                Send <code className="rounded bg-muted px-1">Authorization: Bearer &lt;token&gt;</code>{" "}
                with every request. Missing or unknown tokens return 401; insufficient scope returns
                403.
              </p>
            </SectionCard>

            <SectionCard title="Quick start" description="Mark attendance with curl" accent="ems">
              <pre className="overflow-x-auto rounded-xl bg-muted/60 p-2.5 text-[9px] leading-relaxed text-muted-foreground">
{`curl -X POST ${baseUrl}/api/attendance/mark \\
  -H "Authorization: Bearer nexus-demo-token" \\
  -H "Content-Type: application/json" \\
  -d '{
    "courseId": "cs-201",
    "studentId": "STU-1001",
    "status": "present",
    "method": "qr"
  }'`}
              </pre>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[9px] text-muted-foreground">
                  Mutations persist in the server process and appear in the audit trail.
                </p>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    copy(
                      `curl -X POST ${baseUrl}/api/attendance/mark -H "Authorization: Bearer nexus-demo-token" -H "Content-Type: application/json" -d '{"courseId":"cs-201","studentId":"STU-1001","status":"present","method":"qr"}'`,
                      "curl command",
                    )
                  }
                >
                  <ClipboardCopy className="size-3" /> Copy
                </Button>
              </div>
            </SectionCard>
          </div>

          <SectionCard title="Webhooks" description="Outbound event subscribers" accent="sms">
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { event: "enrollment.created", target: "LMS · roster sync", active: true },
                { event: "grade.updated", target: "SIS · transcript service", active: true },
                { event: "attendance.marked", target: "Advisor digest", active: true },
                { event: "survey.response", target: "Analytics warehouse", active: false },
              ].map((hook) => (
                <div
                  key={hook.event}
                  className="flex items-center gap-2 rounded-lg border border-border/60 px-2.5 py-2"
                >
                  <Webhook className="size-3.5 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <code className="text-[10px] font-medium">{hook.event}</code>
                    <p className="text-[9px] text-muted-foreground">{hook.target}</p>
                  </div>
                  <StatusPill
                    status={hook.active ? "active" : "closed"}
                    label={hook.active ? "live" : "paused"}
                  />
                </div>
              ))}
            </div>
          </SectionCard>
        </TabsContent>

        <TabsContent value="data" className="mt-0 space-y-3">
          <div className="grid gap-3 lg:grid-cols-3">
            <SectionCard
              className="lg:col-span-2"
              title="Demo dataset"
              description="Seeded deterministically — no external database required"
              accent="ems"
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "Students", value: data.students.length },
                  { label: "Courses", value: data.courses.length },
                  { label: "Attendance", value: data.attendance.length },
                  { label: "Grades", value: data.grades.length },
                  { label: "Applications", value: data.applications.length },
                  { label: "Surveys", value: data.surveys.length },
                  { label: "Responses", value: data.responses.length },
                  { label: "Audit entries", value: data.auditLogs.length },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-border/60 px-2 py-1.5"
                  >
                    <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
                      {stat.label}
                    </p>
                    <p className="text-sm font-semibold tabular-nums">
                      {formatNumber(stat.value)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={exportSnapshot}>
                  <Download className="size-3.5" /> Export JSON
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="outline" className="text-destructive">
                      <RotateCcw className="size-3.5" /> Reset demo data
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle className="flex items-center gap-2 text-sm">
                        <Trash2 className="size-4 text-destructive" /> Reset the demo dataset?
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-[11px]">
                        This clears localStorage and restores the seeded students, courses,
                        attendance, grades, applications and surveys. Any changes you made in this
                        session will be lost.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => {
                          resetData();
                          toast.success("Demo dataset restored", {
                            description: "All four systems re-seeded to a consistent state.",
                          });
                        }}
                      >
                        Reset everything
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              <p className="mt-2 text-[9px] text-muted-foreground">
                Seeded {formatDateTime(data.seededAt)} · {storageKb} KB persisted locally · version 4
              </p>
            </SectionCard>

            <SectionCard title="Audit trail" description="Immutable activity log" accent="danger">
              <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-0.5">
                {data.auditLogs.slice(0, 10).map((log) => (
                  <div key={log.id} className="rounded-lg border border-border/60 px-2 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-muted px-1 py-0.5 text-[8px] font-semibold uppercase text-muted-foreground">
                        {MODULE_LABEL[log.module] ?? log.module}
                      </span>
                      <span className="ml-auto text-[8px] text-muted-foreground">
                        {formatDateTime(log.at)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] font-medium">{log.action}</p>
                    <p className="truncate text-[9px] text-muted-foreground">
                      {log.target} · {log.actor}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}