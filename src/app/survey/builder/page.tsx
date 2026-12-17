"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  ClipboardList,
  GripVertical,
  MessageSquareQuote,
  Plus,
  Rocket,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  GlassStat,
  PageHero,
  SectionCard,
  StatusPill,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { QuestionType, SurveyType } from "@/lib/types";

const questionTypeLabels: Record<QuestionType, string> = {
  rating: "5-star rating",
  nps: "NPS (0–10)",
  single: "Single choice",
  multi: "Multiple choice",
  text: "Open text",
  scale: "Scale (1–5)",
};

const surveyTypes: Array<{ value: SurveyType; label: string }> = [
  { value: "course-evaluation", label: "Course evaluation" },
  { value: "instructor-feedback", label: "Instructor feedback" },
  { value: "satisfaction", label: "Satisfaction" },
  { value: "early-alert", label: "Early alert" },
];

interface DraftQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string;
  required: boolean;
}

function newQuestion(type: QuestionType = "rating"): DraftQuestion {
  return {
    id: `q-${Math.random().toString(36).slice(2, 7)}`,
    type,
    prompt: "",
    options: "",
    required: true,
  };
}

export default function SurveyBuilderPage() {
  const { data, createSurvey, updateSurveyStatus, deleteSurvey } = useData();
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [type, setType] = React.useState<SurveyType>("satisfaction");
  const [audience, setAudience] = React.useState("All enrolled students");
  const [invited, setInvited] = React.useState("120");
  const [closesAt, setClosesAt] = React.useState("2026-12-31");
  const [courseId, setCourseId] = React.useState("all");
  const [questions, setQuestions] = React.useState<DraftQuestion[]>([
    { ...newQuestion("rating"), prompt: "How satisfied are you overall?" },
    { ...newQuestion("text"), prompt: "What should we improve?", required: false },
  ]);

  const recent = data.surveys.slice(0, 4);
  const drafts = data.surveys.filter((survey) => survey.status === "draft").length;
  const active = data.surveys.filter((survey) => survey.status === "active").length;
  const totalQuestions = questions.length;

  const updateQuestion = (id: string, patch: Partial<DraftQuestion>) => {
    setQuestions((prev) =>
      prev.map((question) => (question.id === id ? { ...question, ...patch } : question)),
    );
  };

  const build = (launch: boolean) => {
    if (!title.trim()) {
      toast.error("Add a survey title");
      return;
    }
    const cleaned = questions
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
    if (cleaned.length === 0) {
      toast.error("Add at least one question");
      return;
    }
    const survey = createSurvey({
      title: title.trim(),
      description: description.trim() || "No description provided.",
      type,
      audience,
      invited: Math.max(1, Number(invited) || 1),
      closesAt,
      courseId: courseId === "all" ? undefined : courseId,
      questions: cleaned,
    });
    if (launch) updateSurveyStatus(survey.id, "active");
    toast.success(launch ? "Survey launched" : "Survey saved as draft", {
      description: `${survey.title} · ${cleaned.length} questions`,
    });
    setTitle("");
    setDescription("");
    setQuestions([
      { ...newQuestion("rating"), prompt: "How satisfied are you overall?" },
      { ...newQuestion("text"), prompt: "What should we improve?", required: false },
    ]);
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="sms"
        eyebrow="Surveys · builder"
        title="Ask better questions."
        description="Compose a survey with mixed question types, set the audience and collection window, then save a draft or launch it immediately."
        image={MODULES.survey.image}
        actions={
          <>
            <Button size="sm" onClick={() => build(true)}>
              <Rocket className="size-3.5" /> Launch survey
            </Button>
            <Button variant="outline" size="sm" onClick={() => build(false)}>
              <Save className="size-3.5" /> Save draft
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/survey">
                Survey library <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid w-full max-w-[330px] grid-cols-2 gap-2">
          <GlassStat label="Questions" value={totalQuestions} accent="sms" />
          <GlassStat label="Active" value={active} accent="success" />
          <GlassStat label="Drafts" value={drafts} accent="warning" />
          <GlassStat label="Audience" value={audience.split(" ")[0]} accent="gms" />
        </div>
      </PageHero>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <SectionCard title="Survey details" description="The basics respondents will see" accent="sms">
            <div className="grid gap-2.5">
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Title</Label>
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Mid-term course experience"
                  className="h-8 text-[11px]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Description</Label>
                <Textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Explain why this survey matters and how long it takes."
                  className="min-h-[70px] text-[11px]"
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Type</Label>
                  <Select value={type} onValueChange={(value) => setType(value as SurveyType)}>
                    <SelectTrigger className="h-8 rounded-lg text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {surveyTypes.map((option) => (
                        <SelectItem key={option.value} value={option.value} className="text-[11px]">
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Course</Label>
                  <Select value={courseId} onValueChange={setCourseId}>
                    <SelectTrigger className="h-8 rounded-lg text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all" className="text-[11px]">All courses</SelectItem>
                      {data.courses.map((course) => (
                        <SelectItem key={course.id} value={course.id} className="text-[11px]">
                          {course.code} · {course.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Audience</Label>
                  <Input
                    value={audience}
                    onChange={(event) => setAudience(event.target.value)}
                    className="h-8 text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Invited</Label>
                  <Input
                    type="number"
                    min={1}
                    value={invited}
                    onChange={(event) => setInvited(event.target.value)}
                    className="h-8 text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Closes on</Label>
                  <Input
                    type="date"
                    value={closesAt}
                    onChange={(event) => setClosesAt(event.target.value)}
                    className="h-8 text-[11px]"
                  />
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Questions"
            description={`${questions.length} questions · drag-free ordering`}
            accent="sms"
            action={
              <Button size="xs" onClick={() => setQuestions((prev) => [...prev, newQuestion()])}>
                <Plus className="size-3" /> Add question
              </Button>
            }
          >
            <div className="space-y-2.5">
              {questions.map((question, index) => (
                <div key={question.id} className="rounded-xl border border-border/70 bg-muted/15 p-3">
                  <div className="flex items-start gap-2">
                    <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-sms/10 text-[10px] font-semibold text-sms">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={question.type}
                          onValueChange={(value) =>
                            updateQuestion(question.id, { type: value as QuestionType })
                          }
                        >
                          <SelectTrigger className="h-7 w-[132px] rounded-lg text-[10px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(questionTypeLabels) as QuestionType[]).map((key) => (
                              <SelectItem key={key} value={key} className="text-[11px]">
                                {questionTypeLabels[key]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <label className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
                          <Checkbox
                            checked={question.required}
                            onCheckedChange={(value) =>
                              updateQuestion(question.id, { required: value === true })
                            }
                          />
                          Required
                        </label>
                        <button
                          onClick={() =>
                            setQuestions((prev) => prev.filter((item) => item.id !== question.id))
                          }
                          className="ml-auto flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Remove question"
                          disabled={questions.length === 1}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      <Input
                        value={question.prompt}
                        onChange={(event) => updateQuestion(question.id, { prompt: event.target.value })}
                        placeholder="Question prompt"
                        className="h-8 text-[11px]"
                      />
                      {question.type === "single" || question.type === "multi" ? (
                        <Input
                          value={question.options}
                          onChange={(event) => updateQuestion(question.id, { options: event.target.value })}
                          placeholder="Options, separated by commas"
                          className="h-8 text-[11px]"
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full"
              onClick={() => setQuestions((prev) => [...prev, newQuestion()])}
            >
              <Plus className="size-3.5" /> Add another question
            </Button>
          </SectionCard>
        </div>

        <div className="space-y-3">
          <SectionCard title="Live preview" description="Roughly how respondents see it" accent="sms">
            <div className="rounded-xl border border-border/70 bg-card p-3">
              <div className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-sms" />
                <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {surveyTypes.find((option) => option.value === type)?.label}
                </span>
              </div>
              <p className="mt-1 text-[12px] font-semibold">
                {title || "Untitled survey"}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[10px] text-muted-foreground">
                {description || "Your description appears here."}
              </p>
              <div className="mt-2 space-y-1.5 border-t border-border/60 pt-2">
                {questions.slice(0, 3).map((question, index) => (
                  <div key={question.id} className="flex items-start gap-1.5 text-[10px]">
                    <span className="text-muted-foreground">{index + 1}.</span>
                    <span className={cn("truncate", !question.prompt && "text-muted-foreground/60")}>
                      {question.prompt || "Untitled question"}
                    </span>
                  </div>
                ))}
                {questions.length > 3 ? (
                  <p className="text-[9px] text-muted-foreground">+{questions.length - 3} more</p>
                ) : null}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2 text-[9px] text-muted-foreground">
                <span>{invited} invited</span>
                <span>Closes {formatDate(closesAt)}</span>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Launch checklist" description="Before you send" accent="success">
            <div className="space-y-1.5 text-[10px]">
              {[
                { label: "Title added", done: Boolean(title.trim()) },
                { label: "At least one question", done: questions.some((question) => question.prompt.trim()) },
                { label: "Audience set", done: Boolean(audience.trim()) },
                { label: "Close date set", done: Boolean(closesAt) },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between rounded-lg bg-muted/20 px-2 py-1.5">
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className={cn("font-semibold", item.done ? "text-success" : "text-warning")}>
                    {item.done ? "Ready" : "Missing"}
                  </span>
                </div>
              ))}
            </div>
            <Button size="sm" className="mt-3 w-full" onClick={() => build(true)}>
              <Sparkles className="size-3.5" /> Launch now
            </Button>
          </SectionCard>

          <SectionCard title="Recent surveys" description="Your latest collections" accent="sms">
            <div className="space-y-2">
              {recent.map((survey) => (
                <div key={survey.id} className="flex items-start gap-2">
                  <MessageSquareQuote className="mt-0.5 size-3.5 text-sms" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium">{survey.title}</p>
                    <p className="text-[9px] text-muted-foreground">
                      {survey.responses}/{survey.invited} responses
                    </p>
                  </div>
                  <StatusPill status={survey.status} />
                  {confirmDeleteId === survey.id ? (
                    <Button
                      size="xs"
                      variant="destructive"
                      className="h-6 shrink-0 px-2 text-[9px]"
                      onClick={() => {
                        deleteSurvey(survey.id);
                        setConfirmDeleteId(null);
                        toast.success(`Survey deleted · ${survey.title}`);
                      }}
                    >
                      Delete?
                    </Button>
                  ) : (
                    <button
                      className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:text-destructive"
                      title={`Delete ${survey.title}`}
                      onClick={() => setConfirmDeleteId(survey.id)}
                    >
                      <Trash2 className="size-3.5" />
                      <span className="sr-only">Delete survey</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
            <Button asChild variant="outline" size="sm" className="mt-3 w-full">
              <Link href="/survey">
                <ClipboardList className="size-3.5" /> All surveys
              </Link>
            </Button>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}