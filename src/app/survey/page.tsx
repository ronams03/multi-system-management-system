"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  MessageSquareQuote,
  Plus,
  Send,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { surveyQuestionBreakdown, surveyStats } from "@/lib/analytics";
import { formatDate, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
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
import { Textarea } from "@/components/ui/textarea";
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
import type { QuestionType, SurveyStatus, SurveyType } from "@/lib/types";

const typeLabels: Record<SurveyType, string> = {
  "course-evaluation": "Course evaluation",
  "instructor-feedback": "Instructor feedback",
  satisfaction: "Satisfaction",
  "early-alert": "Early alert",
};

const questionTypeLabels: Record<QuestionType, string> = {
  rating: "5-star rating",
  nps: "NPS (0–10)",
  single: "Single choice",
  multi: "Multiple choice",
  text: "Open text",
  scale: "Scale (1–5)",
};

const statusFilters: Array<{ key: string; label: string }> = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "draft", label: "Drafts" },
  { key: "closed", label: "Closed" },
];

interface BuilderQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string;
  required: boolean;
}

interface BuilderState {
  title: string;
  description: string;
  type: SurveyType;
  audience: string;
  invited: string;
  closesAt: string;
  questions: BuilderQuestion[];
}

function defaultBuilder(): BuilderState {
  return {
    title: "",
    description: "",
    type: "satisfaction",
    audience: "All enrolled students",
    invited: "120",
    closesAt: "2026-12-31",
    questions: [
      {
        id: `q-${Math.random().toString(36).slice(2, 6)}`,
        type: "rating",
        prompt: "How satisfied are you overall?",
        options: "",
        required: true,
      },
      {
        id: `q-${Math.random().toString(36).slice(2, 6)}`,
        type: "text",
        prompt: "What should we improve?",
        options: "",
        required: false,
      },
    ],
  };
}

export default function SurveyPage() {
  const { data, createSurvey, updateSurveyStatus, submitSurveyResponse, deleteSurvey } = useData();
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [selectedId, setSelectedId] = React.useState(
    data.surveys.find((s) => s.status === "active")?.id ?? data.surveys[0]?.id ?? "",
  );
  const [createOpen, setCreateOpen] = React.useState(false);
  const [builder, setBuilder] = React.useState<BuilderState>(defaultBuilder);
  const [responseOpen, setResponseOpen] = React.useState(false);
  const [answers, setAnswers] = React.useState<Record<string, string | number | string[]>>({});
  const [segment, setSegment] = React.useState("Year 2");

  const selected = data.surveys.find((s) => s.id === selectedId) ?? data.surveys[0];
  const filteredSurveys = data.surveys.filter(
    (survey) => statusFilter === "all" || survey.status === statusFilter,
  );

  const activeSurveys = data.surveys.filter((s) => s.status === "active");
  const totalResponses = data.surveys.reduce((sum, s) => sum + s.responses, 0);
  const totalInvited = activeSurveys.reduce((sum, s) => sum + s.invited, 0);
  const totalActiveResponses = activeSurveys.reduce((sum, s) => sum + s.responses, 0);
  const overallResponse = totalInvited ? (totalActiveResponses / totalInvited) * 100 : 0;
  const averageRating =
    activeSurveys.length === 0
      ? 0
      : activeSurveys.reduce(
          (sum, survey) => sum + surveyStats(survey, data.responses).avgRating,
          0,
        ) / activeSurveys.length;
  const campusSurvey = data.surveys.find((s) => s.id === "surv-3") ?? activeSurveys[0];
  const campusStats = campusSurvey ? surveyStats(campusSurvey, data.responses) : null;

  const selectedStats = selected ? surveyStats(selected, data.responses) : null;
  const breakdowns = selected
    ? selected.questions.map((question) => ({
        question,
        breakdown: surveyQuestionBreakdown(selected, data.responses, question),
      }))
    : [];
  const textQuestion = selected?.questions.find((q) => q.type === "text");
  const comments = selected && textQuestion
    ? data.responses
        .filter((r) => r.surveyId === selected.id)
        .map((r) => r.answers[textQuestion.id])
        .filter((value): value is string => typeof value === "string")
    : [];

  const cycleData = data.surveys
    .filter((survey) => survey.status !== "draft")
    .map((survey) => ({
      label: survey.title.split(" ")[0],
      average: Number(surveyStats(survey, data.responses).avgRating.toFixed(1)),
    }));

  const segmentOptionsFor = (type: SurveyType | undefined) =>
    type === "satisfaction"
      ? ["Year 1", "Year 2", "Year 3", "Year 4", "Graduate"]
      : type === "early-alert"
        ? ["Probation", "Low attendance", "Academic warning"]
        : ["Year 1", "Year 2", "Year 3", "Year 4"];

  const segmentOptions = segmentOptionsFor(selected?.type);

  const openCreate = (preset?: SurveyType) => {
    const next = defaultBuilder();
    if (preset) {
      next.type = preset;
      if (preset === "course-evaluation") {
        next.title = "Course Evaluation · Fall 2026";
        next.description = "End-of-term evaluation of instruction, workload and learning outcomes.";
        next.audience = "Enrolled students";
        next.questions = [
          { id: "p1", type: "rating", prompt: "How would you rate the overall quality of this course?", options: "", required: true },
          { id: "p2", type: "rating", prompt: "The instructor explained concepts clearly.", options: "", required: true },
          { id: "p3", type: "text", prompt: "What would improve this course?", options: "", required: false },
        ];
      }
      if (preset === "instructor-feedback") {
        next.title = "Instructor Feedback";
        next.description = "Focused feedback on teaching style, responsiveness and assessment clarity.";
        next.audience = "Enrolled students";
        next.questions = [
          { id: "p1", type: "rating", prompt: "The instructor was approachable and responsive.", options: "", required: true },
          { id: "p2", type: "single", prompt: "Which feedback format helped you most?", options: "Written comments, Verbal feedback, Rubrics, Peer review", required: false },
          { id: "p3", type: "text", prompt: "Describe a moment where teaching made a difference.", options: "", required: false },
        ];
      }
      if (preset === "early-alert") {
        next.title = "Early-Alert Check-in";
        next.description = "Support check-in for students flagged by attendance and grade signals.";
        next.audience = "Flagged students";
        next.questions = [
          { id: "p1", type: "rating", prompt: "How supported do you feel this term?", options: "", required: true },
          { id: "p2", type: "single", prompt: "What is your biggest barrier right now?", options: "Time management, Financial stress, Course difficulty, Personal wellbeing", required: false },
          { id: "p3", type: "text", prompt: "What support would help you most?", options: "", required: false },
        ];
      }
      if (preset === "satisfaction") {
        next.title = "Satisfaction Pulse";
        next.description = "Short institutional pulse on services, belonging and overall experience.";
        next.audience = "All enrolled students";
        next.questions = [
          { id: "p1", type: "rating", prompt: "How satisfied are you overall?", options: "", required: true },
          { id: "p2", type: "scale", prompt: "I feel a sense of belonging on campus.", options: "", required: false },
          { id: "p3", type: "nps", prompt: "How likely are you to recommend us to a friend?", options: "", required: false },
          { id: "p4", type: "text", prompt: "What should we prioritise next year?", options: "", required: false },
        ];
      }
    }
    setBuilder(next);
    setCreateOpen(true);
  };

  const updateQuestion = (id: string, patch: Partial<BuilderQuestion>) => {
    setBuilder((prev) => ({
      ...prev,
      questions: prev.questions.map((question) =>
        question.id === id ? { ...question, ...patch } : question,
      ),
    }));
  };

  const addQuestion = () => {
    setBuilder((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          id: `q-${Math.random().toString(36).slice(2, 6)}`,
          type: "text",
          prompt: "",
          options: "",
          required: false,
        },
      ],
    }));
  };

  const removeQuestion = (id: string) => {
    setBuilder((prev) => ({
      ...prev,
      questions: prev.questions.filter((question) => question.id !== id),
    }));
  };

  const saveSurvey = () => {
    if (!builder.title.trim()) {
      toast.error("Give your survey a title");
      return;
    }
    const questions = builder.questions
      .filter((question) => question.prompt.trim())
      .map((question) => ({
        type: question.type,
        prompt: question.prompt.trim(),
        required: question.required,
        scaleMax: question.type === "scale" ? 5 : undefined,
        options:
          question.type === "single" || question.type === "multi"
            ? question.options
                .split(",")
                .map((option) => option.trim())
                .filter(Boolean)
            : undefined,
      }));
    if (questions.length === 0) {
      toast.error("Add at least one question");
      return;
    }
    const survey = createSurvey({
      title: builder.title.trim(),
      description: builder.description.trim() || "No description provided.",
      type: builder.type,
      audience: builder.audience,
      invited: Math.max(1, Number(builder.invited) || 1),
      closesAt: builder.closesAt,
      questions,
    });
    setSelectedId(survey.id);
    setStatusFilter("all");
    setCreateOpen(false);
    toast.success("Survey created as draft", { description: survey.title });
  };

  const openResponseFor = (id: string) => {
    const target = data.surveys.find((survey) => survey.id === id);
    if (!target) return;
    setSelectedId(id);
    setAnswers({});
    setSegment(segmentOptionsFor(target.type)[0] ?? "Year 1");
    setResponseOpen(true);
  };

  const openResponse = () => {
    if (!selected) return;
    openResponseFor(selected.id);
  };

  const setAnswer = (questionId: string, value: string | number | string[]) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const toggleMulti = (questionId: string, option: string) => {
    const current = Array.isArray(answers[questionId])
      ? (answers[questionId] as string[])
      : [];
    const next = current.includes(option)
      ? current.filter((entry) => entry !== option)
      : [...current, option];
    setAnswer(questionId, next);
  };

  const submitResponse = () => {
    if (!selected) return;
    const missing = selected.questions.find((question) => {
      if (!question.required) return false;
      const value = answers[question.id];
      if (value === undefined) return true;
      if (typeof value === "string" && value.trim() === "") return true;
      if (Array.isArray(value) && value.length === 0) return true;
      return false;
    });
    if (missing) {
      toast.error("Answer all required questions", { description: missing.prompt });
      return;
    }
    submitSurveyResponse({ surveyId: selected.id, segment, answers });
    toast.success("Response recorded", {
      description: `${selected.title} · ${segment}`,
    });
    setResponseOpen(false);
  };

  const setStatus = (status: SurveyStatus) => {
    if (!selected) return;
    updateSurveyStatus(selected.id, status);
    toast.success(
      status === "active"
        ? "Survey launched — invitations dispatched"
        : status === "closed"
          ? "Survey closed"
          : "Survey reverted to draft",
      { description: selected.title },
    );
  };

  const exportResults = () => {
    if (!selected) return;
    const rows = [
      ["Survey", selected.title],
      ["Responses", String(selectedStats?.responses ?? 0)],
      ["Completion", `${selectedStats?.completion ?? 0}%`],
      ["Average rating", String(selectedStats?.avgRating ?? 0)],
      ["NPS", String(selectedStats?.nps ?? 0)],
      [],
      ["Question", "Type", "Answer", "Count"],
      ...breakdowns.flatMap(({ question, breakdown }) => {
        if (breakdown.kind === "text") {
          return breakdown.data.map((text) => [question.prompt, question.type, text, "1"]);
        }
        return breakdown.data.map((item) => [
          question.prompt,
          question.type,
          item.label,
          String(item.value),
        ]);
      }),
    ] as string[][];
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `survey-results-${selected.id}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Survey results exported");
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="sms"
        eyebrow="Survey Management System · SMS"
        title="Ask better. Decide with evidence."
        description="Course evaluations, instructor feedback and institutional pulse surveys with conditional logic, anonymised responses and cross-tabulation."
        image={MODULES.survey.image}
        actions={
          <>
            <Button size="sm" onClick={() => openCreate()}>
              <Plus className="size-3.5" /> Create survey
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={openResponse}
              disabled={!selected || selected.status !== "active"}
            >
              <Send className="size-3.5" /> Take a survey
            </Button>
            <Button variant="ghost" size="sm" onClick={exportResults}>
              <Download className="size-3.5" /> Export results
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Active surveys" value={activeSurveys.length} accent="sms" />
          <GlassStat label="Responses" value={totalResponses.toLocaleString()} accent="success" />
          <GlassStat label="Avg rating" value={averageRating.toFixed(1)} accent="sms" />
          <GlassStat label="NPS" value={campusStats?.nps ?? 0} accent="ems" />
        </div>
      </PageHero>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active surveys"
          value={activeSurveys.length}
          hint={`${data.surveys.length} surveys in the library`}
          icon={<ClipboardList className="size-3.5" />}
          accent="sms"
          spark={activeSurveys.map((survey) => survey.responses)}
        />
        <KpiCard
          label="Response rate"
          value={formatPercent(overallResponse)}
          hint={`${totalActiveResponses} of ${totalInvited} invitations`}
          icon={<Users className="size-3.5" />}
          accent="ems"
        />
        <KpiCard
          label="Average rating"
          value={`${averageRating.toFixed(2)} / 5`}
          hint="Weighted across active survey statements"
          icon={<Star className="size-3.5" />}
          accent="warning"
        />
        <KpiCard
          label="Net promoter score"
          value={campusStats?.nps ?? 0}
          hint="Institutional pulse survey"
          icon={<TrendingUp className="size-3.5" />}
          accent="sms"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Survey library"
          description="Create, launch and analyse collection windows"
          accent="sms"
          contentClassName="p-3"
          action={
            <div className="flex items-center gap-1 rounded-lg bg-muted p-0.5">
              {statusFilters.map((filter) => (
                <button
                  key={filter.key}
                  onClick={() => setStatusFilter(filter.key)}
                  className={cn(
                    "rounded-md px-2 py-1 text-[10px] font-medium transition-colors",
                    statusFilter === filter.key
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          }
        >
          <div className="space-y-2">
            {filteredSurveys.map((survey) => {
              const stats = surveyStats(survey, data.responses);
              const isSelected = survey.id === selected?.id;
              return (
                <div
                  key={survey.id}
                  onClick={() => setSelectedId(survey.id)}
                  className={cn(
                    "cursor-pointer rounded-xl border p-3 transition-colors",
                    isSelected
                      ? "border-sms/50 bg-sms/5"
                      : "border-border/60 hover:border-border hover:bg-muted/30",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusPill status={survey.status} />
                        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
                          {typeLabels[survey.type]}
                        </span>
                        <span className="text-[9px] text-muted-foreground">
                          {survey.questions.length} questions
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[12px] font-semibold">{survey.title}</p>
                      <p className="line-clamp-1 text-[10px] text-muted-foreground">
                        {survey.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1" onClick={(event) => event.stopPropagation()}>
                      {survey.status === "draft" ? (
                        <Button size="xs" onClick={() => { setSelectedId(survey.id); updateSurveyStatus(survey.id, "active"); toast.success("Survey launched"); }}>
                          Launch
                        </Button>
                      ) : null}
                      {survey.status === "active" ? (
                        <Button size="xs" variant="outline" onClick={() => openResponseFor(survey.id)}>
                          Respond
                        </Button>
                      ) : null}
                      {survey.status === "closed" ? (
                        <Button size="xs" variant="outline" onClick={() => { setSelectedId(survey.id); updateSurveyStatus(survey.id, "active"); toast.success("Survey reopened"); }}>
                          Reopen
                        </Button>
                      ) : null}
                      {confirmDeleteId === survey.id ? (
                        <Button
                          size="xs"
                          variant="destructive"
                          onClick={() => {
                            deleteSurvey(survey.id);
                            setConfirmDeleteId(null);
                            toast.success(`Survey deleted · ${survey.title}`, {
                              description: "Its questions and responses were removed.",
                            });
                          }}
                        >
                          Delete?
                        </Button>
                      ) : (
                        <Button
                          size="xs"
                          variant="ghost"
                          className="px-1.5"
                          title={`Delete ${survey.title}`}
                          onClick={() => setConfirmDeleteId(survey.id)}
                        >
                          <Trash2 className="size-3" />
                          <span className="sr-only">Delete survey</span>
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1">
                      <div className="mb-1 flex items-center justify-between text-[9px] text-muted-foreground">
                        <span>
                          {survey.responses} / {survey.invited} responses · {survey.audience}
                        </span>
                        <span className="font-semibold tabular-nums">{Math.round(stats.completion)}%</span>
                      </div>
                      <ProgressBar value={stats.completion} accent="sms" />
                    </div>
                    <span className="w-16 text-right text-[9px] text-muted-foreground">
                      closes {formatDate(survey.closesAt)}
                    </span>
                  </div>
                </div>
              );
            })}
            {filteredSurveys.length === 0 ? (
              <div className="rounded-xl border border-dashed p-8 text-center text-[11px] text-muted-foreground">
                No surveys in this view.
              </div>
            ) : null}
          </div>
        </SectionCard>

        <div className="space-y-3">
          <SectionCard
            title="Response rate"
            description={selected?.title ?? "Select a survey"}
            accent="sms"
          >
            <DonutChart
              data={[
                { name: "Responded", value: selectedStats?.responses ?? 0, color: accentHex("sms") },
                {
                  name: "Remaining",
                  value: Math.max(0, (selected?.invited ?? 0) - (selectedStats?.responses ?? 0)),
                  color: "#e2e8f0",
                },
              ]}
              centerValue={`${Math.round(selectedStats?.completion ?? 0)}%`}
              centerLabel="Complete"
              height={150}
            />
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border/60 pt-2">
              <div>
                <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Avg rating</p>
                <p className="text-sm font-semibold tabular-nums">
                  {(selectedStats?.avgRating ?? 0).toFixed(2)} / 5
                </p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wide text-muted-foreground">NPS</p>
                <p className="text-sm font-semibold tabular-nums text-sms">{selectedStats?.nps ?? 0}</p>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Respondent segments" description="Cross-tabulated audience" accent="sms">
            <div className="space-y-2.5">
              {(selectedStats?.segments ?? []).map((segmentItem) => (
                <div key={segmentItem.segment}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-muted-foreground">{segmentItem.segment}</span>
                    <span className="font-semibold tabular-nums">{segmentItem.count}</span>
                  </div>
                  <ProgressBar
                    value={
                      ((segmentItem.count / (selectedStats?.responses || 1)) * 100) || 0
                    }
                    accent="sms"
                    className="mt-1"
                  />
                </div>
              ))}
              {(selectedStats?.segments.length ?? 0) === 0 ? (
                <p className="py-4 text-center text-[10px] text-muted-foreground">
                  No responses collected yet.
                </p>
              ) : null}
            </div>
          </SectionCard>
        </div>
      </div>

      {selected && selectedStats ? (
        <>
          <div className="grid gap-3 lg:grid-cols-3">
            <SectionCard
              className="lg:col-span-2"
              title={selected.title}
              description={`${typeLabels[selected.type]} · ${selected.audience} · closes ${formatDate(selected.closesAt)}`}
              accent="sms"
              action={
                <div className="flex items-center gap-1.5">
                  {selected.status === "draft" ? (
                    <Button size="xs" onClick={() => setStatus("active")}>
                      Launch
                    </Button>
                  ) : null}
                  {selected.status === "active" ? (
                    <>
                      <Button size="xs" onClick={openResponse}>
                        <Send className="size-3" /> Respond
                      </Button>
                      <Button size="xs" variant="outline" onClick={() => setStatus("closed")}>
                        Close
                      </Button>
                    </>
                  ) : null}
                  {selected.status === "closed" ? (
                    <Button size="xs" variant="outline" onClick={() => setStatus("active")}>
                      Reopen
                    </Button>
                  ) : null}
                  {confirmDeleteId === selected.id ? (
                    <Button
                      size="xs"
                      variant="destructive"
                      onClick={() => {
                        deleteSurvey(selected.id);
                        setConfirmDeleteId(null);
                        toast.success(`Survey deleted · ${selected.title}`);
                      }}
                    >
                      <Trash2 className="size-3" /> Confirm delete
                    </Button>
                  ) : (
                    <Button size="xs" variant="ghost" title="Delete survey" onClick={() => setConfirmDeleteId(selected.id)}>
                      <Trash2 className="size-3" />
                    </Button>
                  )}
                  <Button size="xs" variant="ghost" onClick={exportResults}>
                    <Download className="size-3" />
                  </Button>
                </div>
              }
            >
              <div className="grid gap-2 sm:grid-cols-2">
                {breakdowns
                  .filter(({ breakdown }) => breakdown.kind !== "text")
                  .map(({ question, breakdown }) => (
                    <div key={question.id} className="rounded-xl border border-border/60 p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10px] font-medium leading-snug">{question.prompt}</p>
                        <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[8px] text-muted-foreground">
                          {questionTypeLabels[question.type]}
                        </span>
                      </div>
                      <HorizontalBars
                        data={breakdown.kind !== "text" ? breakdown.data : []}
                        suffix=""
                        color={accentHex("sms")}
                        height={Math.max(96, (breakdown.kind !== "text" ? breakdown.data.length : 3) * 24)}
                      />
                    </div>
                  ))}
              </div>
            </SectionCard>

            <SectionCard
              title="Open-ended feedback"
              description={textQuestion?.prompt ?? "No open-text question"}
              accent="sms"
            >
              <div className="space-y-2">
                {comments.slice(0, 4).map((comment, index) => (
                  <div key={index} className="rounded-lg border border-border/60 bg-muted/20 p-2">
                    <MessageSquareQuote className="size-3 text-sms/70" />
                    <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
                      “{comment}”
                    </p>
                  </div>
                ))}
                {comments.length === 0 ? (
                  <p className="py-6 text-center text-[10px] text-muted-foreground">
                    No comments collected yet.
                  </p>
                ) : null}
              </div>
              <p className="mt-2 text-[9px] text-muted-foreground">
                Answers are anonymised. Themes are tagged automatically for reporting.
              </p>
            </SectionCard>
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <SectionCard
              className="lg:col-span-2"
              title="Average rating by survey"
              description="Longitudinal comparison across completed cycles"
              accent="sms"
            >
              <GroupedBarChart
                data={cycleData}
                keys={[{ key: "average", label: "Average rating (/5)", color: accentHex("sms") }]}
                suffix=""
                height={220}
              />
            </SectionCard>

            <SectionCard title="Survey templates" description="Start from a proven structure" accent="sms">
              <div className="space-y-2">
                {[
                  { label: "Course evaluation", type: "course-evaluation" as SurveyType, detail: "3 questions · rating + open text" },
                  { label: "Instructor feedback", type: "instructor-feedback" as SurveyType, detail: "3 questions · rating + choice" },
                  { label: "Satisfaction pulse", type: "satisfaction" as SurveyType, detail: "4 questions · NPS + scale" },
                  { label: "Early-alert check-in", type: "early-alert" as SurveyType, detail: "3 questions · support triage" },
                ].map((template) => (
                  <button
                    key={template.type}
                    onClick={() => openCreate(template.type)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 px-2.5 py-2 text-left transition-colors hover:border-sms/40 hover:bg-sms/5"
                  >
                    <div>
                      <p className="text-[11px] font-medium">{template.label}</p>
                      <p className="text-[9px] text-muted-foreground">{template.detail}</p>
                    </div>
                    <Plus className="size-3.5 text-sms" />
                  </button>
                ))}
              </div>
              <Button asChild variant="outline" size="xs" className="mt-2 w-full">
                <Link href="/analytics">
                  Survey analytics report <ArrowUpRight className="size-3" />
                </Link>
              </Button>
            </SectionCard>
          </div>
        </>
      ) : null}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <ClipboardList className="size-4 text-sms" /> Build a survey
            </DialogTitle>
            <DialogDescription className="text-[11px]">
              Questions support ratings, NPS, choices, scales and open text.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="survey-title" className="text-[11px]">Title</Label>
              <Input
                id="survey-title"
                value={builder.title}
                onChange={(event) => setBuilder({ ...builder, title: event.target.value })}
                placeholder="e.g. Spring orientation feedback"
                className="h-8 text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="survey-desc" className="text-[11px]">Description</Label>
              <Textarea
                id="survey-desc"
                value={builder.description}
                onChange={(event) => setBuilder({ ...builder, description: event.target.value })}
                placeholder="What is this survey for?"
                className="min-h-14 text-[11px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px]">Type</Label>
                <Select
                  value={builder.type}
                  onValueChange={(value) => setBuilder({ ...builder, type: value as SurveyType })}
                >
                  <SelectTrigger className="h-8 text-[11px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(typeLabels) as SurveyType[]).map((type) => (
                      <SelectItem key={type} value={type} className="text-[11px]">
                        {typeLabels[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="invited" className="text-[11px]">Invited</Label>
                <Input
                  id="invited"
                  type="number"
                  value={builder.invited}
                  onChange={(event) => setBuilder({ ...builder, invited: event.target.value })}
                  className="h-8 text-[11px]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="audience" className="text-[11px]">Audience</Label>
                <Input
                  id="audience"
                  value={builder.audience}
                  onChange={(event) => setBuilder({ ...builder, audience: event.target.value })}
                  className="h-8 text-[11px]"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="closes" className="text-[11px]">Closes</Label>
                <Input
                  id="closes"
                  type="date"
                  value={builder.closesAt}
                  onChange={(event) => setBuilder({ ...builder, closesAt: event.target.value })}
                  className="h-8 text-[11px]"
                />
              </div>
            </div>

            <div className="mt-1">
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[11px] font-semibold">Questions</p>
                <Button size="xs" variant="outline" onClick={addQuestion}>
                  <Plus className="size-3" /> Add
                </Button>
              </div>
              <div className="space-y-2">
                {builder.questions.map((question, index) => (
                  <div key={question.id} className="rounded-lg border border-border/60 p-2.5">
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <span className="flex size-4 items-center justify-center rounded-full bg-muted text-[9px] font-semibold">
                        {index + 1}
                      </span>
                      <Select
                        value={question.type}
                        onValueChange={(value) =>
                          updateQuestion(question.id, { type: value as QuestionType })
                        }
                      >
                        <SelectTrigger className="h-6 w-[126px] rounded-md text-[10px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(questionTypeLabels) as QuestionType[]).map((type) => (
                            <SelectItem key={type} value={type} className="text-[10px]">
                              {questionTypeLabels[type]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <label className="ml-auto flex items-center gap-1 text-[9px] text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={question.required}
                          onChange={(event) =>
                            updateQuestion(question.id, { required: event.target.checked })
                          }
                          className="size-3 accent-[var(--sms)]"
                        />
                        Required
                      </label>
                      <button
                        onClick={() => removeQuestion(question.id)}
                        className="text-muted-foreground transition-colors hover:text-destructive"
                        aria-label="Remove question"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                    <Input
                      value={question.prompt}
                      onChange={(event) =>
                        updateQuestion(question.id, { prompt: event.target.value })
                      }
                      placeholder="Question prompt"
                      className="h-7 text-[11px]"
                    />
                    {question.type === "single" || question.type === "multi" ? (
                      <Input
                        value={question.options}
                        onChange={(event) =>
                          updateQuestion(question.id, { options: event.target.value })
                        }
                        placeholder="Options, comma separated"
                        className="mt-1.5 h-7 text-[10px]"
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={saveSurvey}>
              Create survey
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={responseOpen} onOpenChange={setResponseOpen}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-sm">
                  <Send className="size-4 text-sms" /> {selected.title}
                </DialogTitle>
                <DialogDescription className="text-[11px]">
                  Anonymised response · {selected.questions.length} questions
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Label className="text-[10px]">Respondent segment</Label>
                  <Select value={segment} onValueChange={setSegment}>
                    <SelectTrigger className="h-7 w-[150px] text-[10px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {segmentOptions.map((option) => (
                        <SelectItem key={option} value={option} className="text-[10px]">
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selected.questions.map((question) => (
                  <div key={question.id} className="rounded-xl border border-border/60 p-3">
                    <p className="text-[11px] font-medium">
                      {question.prompt}
                      {question.required ? <span className="ml-0.5 text-destructive">*</span> : null}
                    </p>

                    {question.type === "rating" ? (
                      <div className="mt-2 flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            key={value}
                            onClick={() => setAnswer(question.id, value)}
                            aria-label={`${value} stars`}
                            className="text-muted-foreground transition-colors hover:text-sms"
                          >
                            <Star
                              className={cn(
                                "size-5",
                                Number(answers[question.id]) >= value
                                  ? "fill-sms text-sms"
                                  : "fill-transparent",
                              )}
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-[10px] text-muted-foreground">
                          {answers[question.id] ? `${answers[question.id]} / 5` : "Select"}
                        </span>
                      </div>
                    ) : null}

                    {question.type === "scale" ? (
                      <div className="mt-2 flex items-center gap-1.5">
                        {Array.from({ length: question.scaleMax ?? 5 }, (_, i) => i + 1).map((value) => (
                          <button
                            key={value}
                            onClick={() => setAnswer(question.id, value)}
                            className={cn(
                              "size-7 rounded-md border text-[10px] font-medium transition-colors",
                              answers[question.id] === value
                                ? "border-sms bg-sms text-white"
                                : "border-border text-muted-foreground hover:bg-muted",
                            )}
                          >
                            {value}
                          </button>
                        ))}
                        <span className="ml-auto text-[9px] text-muted-foreground">Low → High</span>
                      </div>
                    ) : null}

                    {question.type === "nps" ? (
                      <div className="mt-2">
                        <div className="flex flex-wrap gap-1">
                          {Array.from({ length: 11 }, (_, i) => i).map((value) => (
                            <button
                              key={value}
                              onClick={() => setAnswer(question.id, value)}
                              className={cn(
                                "size-7 rounded-md border text-[10px] font-medium transition-colors",
                                answers[question.id] === value
                                  ? "border-sms bg-sms text-white"
                                  : "border-border text-muted-foreground hover:bg-muted",
                              )}
                            >
                              {value}
                            </button>
                          ))}
                        </div>
                        <p className="mt-1 flex justify-between text-[8px] text-muted-foreground">
                          <span>Not likely</span>
                          <span>Extremely likely</span>
                        </p>
                      </div>
                    ) : null}

                    {question.type === "single" ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(question.options ?? []).map((option) => (
                          <button
                            key={option}
                            onClick={() => setAnswer(question.id, option)}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-[10px] transition-colors",
                              answers[question.id] === option
                                ? "border-sms bg-sms/10 text-sms"
                                : "border-border text-muted-foreground hover:bg-muted",
                            )}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {question.type === "multi" ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(question.options ?? []).map((option) => {
                          const list = Array.isArray(answers[question.id])
                            ? (answers[question.id] as string[])
                            : [];
                          const active = list.includes(option);
                          return (
                            <button
                              key={option}
                              onClick={() => toggleMulti(question.id, option)}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] transition-colors",
                                active
                                  ? "border-sms bg-sms/10 text-sms"
                                  : "border-border text-muted-foreground hover:bg-muted",
                              )}
                            >
                              {active ? <CheckCircle2 className="size-2.5" /> : <X className="size-2.5 opacity-40" />}
                              {option}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    {question.type === "text" ? (
                      <Textarea
                        value={typeof answers[question.id] === "string" ? (answers[question.id] as string) : ""}
                        onChange={(event) => setAnswer(question.id, event.target.value)}
                        placeholder="Share your feedback…"
                        className="mt-2 min-h-16 text-[11px]"
                      />
                    ) : null}
                  </div>
                ))}

                <p className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
                  <Sparkles className="size-3 text-sms" /> Responses are anonymised and aggregated.
                  Individual identities are never shown in reports.
                </p>
              </div>

              <DialogFooter>
                <Button variant="outline" size="sm" onClick={() => setResponseOpen(false)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={submitResponse}>
                  <Send className="size-3.5" /> Submit response
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}