"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  Copy,
  Eye,
  LayoutTemplate,
  ListChecks,
  MessageSquareQuote,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Timer,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  EmptyState,
  GlassStat,
  KpiCard,
  PageHero,
  SectionCard,
  StatusPill,
} from "@/components/common";
import { AnimatedValue, CountUp, FadeIn, RevealText } from "@/components/animated";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { QuestionType, Survey, SurveyType } from "@/lib/types";

interface SurveyTemplate {
  id: string;
  name: string;
  description: string;
  type: SurveyType;
  audience: string;
  estMinutes: number;
  questions: { type: QuestionType; prompt: string; options?: string[]; required?: boolean; scaleMax?: number }[];
}

const typeLabels: Record<SurveyType, string> = {
  "course-evaluation": "Course evaluation",
  "instructor-feedback": "Instructor feedback",
  satisfaction: "Satisfaction",
  "early-alert": "Early alert",
};

const typeIcon: Record<SurveyType, typeof ClipboardList> = {
  "course-evaluation": ClipboardList,
  "instructor-feedback": MessageSquareQuote,
  satisfaction: Sparkles,
  "early-alert": ArrowUpRight,
};

const BUILTIN_TEMPLATES: SurveyTemplate[] = [
  {
    id: "tpl-course-evaluation",
    name: "End-of-term course evaluation",
    description: "The standard course close-out: quality, clarity, workload, resources and recommendation.",
    type: "course-evaluation",
    audience: "Enrolled students",
    estMinutes: 4,
    questions: [
      { type: "rating", prompt: "How would you rate the overall quality of this course?", required: true },
      { type: "rating", prompt: "The instructor explained concepts clearly.", required: true },
      { type: "single", prompt: "How challenging was the workload?", options: ["Too light", "Balanced", "Heavy", "Overwhelming"] },
      { type: "multi", prompt: "Which resources were most helpful?", options: ["Lecture notes", "Lab sessions", "Office hours", "Textbook", "Peer study groups"] },
      { type: "nps", prompt: "How likely are you to recommend this course to a peer?" },
      { type: "text", prompt: "What is one thing that would improve this course?" },
    ],
  },
  {
    id: "tpl-instructor-feedback",
    name: "Instructor feedback snapshot",
    description: "Teaching style, responsiveness and assessment clarity — timed for mid-term course correction.",
    type: "instructor-feedback",
    audience: "Enrolled students",
    estMinutes: 3,
    questions: [
      { type: "rating", prompt: "The instructor was approachable and responsive.", required: true },
      { type: "rating", prompt: "Assessment criteria were communicated clearly." },
      { type: "single", prompt: "Which feedback format helped you most?", options: ["Written comments", "Verbal feedback", "Rubrics", "Peer review"] },
      { type: "text", prompt: "Describe a moment where teaching made a difference for you." },
    ],
  },
  {
    id: "tpl-satisfaction-pulse",
    name: "Campus satisfaction pulse",
    description: "Institutional pulse on belonging, services and overall experience for planning cycles.",
    type: "satisfaction",
    audience: "All enrolled students",
    estMinutes: 4,
    questions: [
      { type: "rating", prompt: "Overall, how satisfied are you with your student experience?", required: true },
      { type: "scale", prompt: "I feel a sense of belonging on campus.", scaleMax: 5 },
      { type: "multi", prompt: "Which campus services do you use most?", options: ["Library", "Career centre", "Health & wellness", "Academic advising", "Sports facilities"] },
      { type: "nps", prompt: "How likely are you to recommend Nexus University to a friend?" },
      { type: "text", prompt: "What should the university prioritise next year?" },
    ],
  },
  {
    id: "tpl-early-alert",
    name: "Early-alert check-in",
    description: "Short wellbeing and support check for probation and low-attendance cohorts, with a route to advisors.",
    type: "early-alert",
    audience: "Students on academic watch",
    estMinutes: 2,
    questions: [
      { type: "rating", prompt: "How are you coping with your current course load?", required: true },
      { type: "single", prompt: "What is getting in the way of your studies most right now?", options: ["Workload", "Health", "Finances", "Transport", "Nothing — I am fine"] },
      { type: "multi", prompt: "Which support would help this term?", options: ["Tutoring", "Advisor meeting", "Study skills", "Financial counselling", "Wellbeing services"] },
      { type: "text", prompt: "Is there anything your teaching team should know?" },
    ],
  },
  {
    id: "tpl-nps-quick",
    name: "60-second recommendation pulse",
    description: "One-question NPS plus a single open comment. Use after events, onboarding and service moments.",
    type: "satisfaction",
    audience: "Recent participants",
    estMinutes: 1,
    questions: [
      { type: "nps", prompt: "How likely are you to recommend this experience to a friend?", required: true },
      { type: "text", prompt: "What is the main reason for your score?" },
    ],
  },
  {
    id: "tpl-workload-check",
    name: "Mid-term workload check",
    description: "Catch overload early: pacing, assessment bunching and support needs before finals week.",
    type: "course-evaluation",
    audience: "Enrolled students",
    estMinutes: 2,
    questions: [
      { type: "scale", prompt: "The current workload is manageable alongside my other courses.", scaleMax: 5, required: true },
      { type: "single", prompt: "Assessments this month feel…", options: ["Well spread out", "A little bunched", "Too bunched"] },
      { type: "text", prompt: "What would make the remaining weeks more manageable?" },
    ],
  },
];

function questionsPreview(questions: SurveyTemplate["questions"]) {
  return questions.slice(0, 2);
}

export default function SurveyTemplatesPage() {
  const router = useRouter();
  const { data, createSurvey } = useData();
  const [query, setQuery] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<"all" | SurveyType>("all");
  const [preview, setPreview] = React.useState<SurveyTemplate | null>(null);
  const [clonedCount, setClonedCount] = React.useState(0);

  const filters: { key: "all" | SurveyType; label: string }[] = [
    { key: "all", label: "All templates" },
    { key: "course-evaluation", label: "Course evaluation" },
    { key: "instructor-feedback", label: "Instructor feedback" },
    { key: "satisfaction", label: "Satisfaction" },
    { key: "early-alert", label: "Early alert" },
  ];

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return BUILTIN_TEMPLATES.filter((template) => {
      if (typeFilter !== "all" && template.type !== typeFilter) return false;
      if (needle && !`${template.name} ${template.description} ${typeLabels[template.type]}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [query, typeFilter]);

  const totalBankQuestions = BUILTIN_TEMPLATES.reduce((sum, t) => sum + t.questions.length, 0);
  const avgMinutes = BUILTIN_TEMPLATES.reduce((sum, t) => sum + t.estMinutes, 0) / BUILTIN_TEMPLATES.length;

  const useTemplate = (template: SurveyTemplate) => {
    const created: Survey = createSurvey({
      title: template.name,
      description: template.description,
      type: template.type,
      audience: template.audience,
      invited: 0,
      closesAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      questions: template.questions.map((q) => ({ ...q })),
    });
    setClonedCount((prev) => prev + 1);
    toast.success("Draft created from template", { description: created.title });
    router.push("/survey");
  };

  const cloneSurvey = (survey: Survey) => {
    const created: Survey = createSurvey({
      title: `${survey.title} (copy)`,
      description: survey.description,
      type: survey.type,
      audience: survey.audience,
      invited: survey.invited,
      closesAt: survey.closesAt,
      courseId: survey.courseId,
      questions: survey.questions.map((q) => ({
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        required: q.required,
        scaleMax: q.scaleMax,
      })),
    });
    setClonedCount((prev) => prev + 1);
    toast.success("Survey cloned as draft", { description: created.title });
    router.push("/survey");
  };

  return (
    <div className="space-y-4">
      <PageHero
        module="sms"
        eyebrow="Surveys · Template library"
        title="Start from a proven shape."
        description="Launch a vetted survey in one click. Every template becomes an editable draft in the survey library — questions, audiences and timing included."
        image={MODULES.survey.image}
        actions={
          <>
            <Button asChild size="sm">
              <Link href="/survey/builder">
                <Plus className="size-3.5" /> Blank survey
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/survey/responses">
                <ClipboardList className="size-3.5" /> Response inbox
              </Link>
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
          <GlassStat label="Templates" value={BUILTIN_TEMPLATES.length} accent="sms" />
          <GlassStat label="Question bank" value={totalBankQuestions} accent="success" />
          <GlassStat label="Avg. completion" value={`${avgMinutes.toFixed(1)} min`} accent="warning" />
          <GlassStat label="Drafts created" value={clonedCount} accent="ems" />
        </div>
      </PageHero>

      <FadeIn delay={40}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Ready templates"
            value={BUILTIN_TEMPLATES.length}
            hint={`${filters.length - 1} survey types covered`}
            icon={<LayoutTemplate className="size-3.5" />}
            accent="sms"
          />
          <KpiCard
            label="Questions in bank"
            value={totalBankQuestions}
            hint="Across all builtin templates"
            icon={<ListChecks className="size-3.5" />}
            accent="ams"
          />
          <KpiCard
            label="Drafts created here"
            value={clonedCount}
            hint="This session, from templates & clones"
            icon={<Rocket className="size-3.5" />}
            accent="success"
          />
          <KpiCard
            label="Reusable surveys"
            value={data.surveys.length}
            hint="Clone any library survey below"
            icon={<Copy className="size-3.5" />}
            accent="ems"
          />
        </div>
      </FadeIn>

      <FadeIn delay={80}>
        <SectionCard
          title="Template gallery"
          description="Preview the questions, then launch as an editable draft"
          accent="sms"
          action={
            <div className="relative w-full max-w-[220px]">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search templates…"
                className="pl-8 text-[11px]"
              />
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {filters.map((filter) => (
              <button
                key={filter.key}
                onClick={() => setTypeFilter(filter.key)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[10px] font-medium transition-colors",
                  typeFilter === filter.key
                    ? "bg-sms text-white shadow-sm"
                    : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                {filter.label}
              </button>
            ))}
            <span className="ml-auto self-center text-[10px] tabular-nums text-muted-foreground">
              <CountUp value={filtered.length} duration={700} /> shown
            </span>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<LayoutTemplate className="size-5" />}
              title="No templates match"
              description="Try a different search term or survey type."
              action={
                <Button variant="outline" size="sm" onClick={() => { setQuery(""); setTypeFilter("all"); }}>
                  Reset filters
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((template, index) => {
                const Icon = typeIcon[template.type];
                return (
                  <article
                    key={template.id}
                    className="animate-fade-up flex flex-col rounded-xl border border-border/70 bg-card p-4 transition-colors hover:border-sms/40"
                    style={{ animationDelay: `${Math.min(360, index * 55)}ms` }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-sms/10 text-sms">
                        <Icon className="size-4" />
                      </span>
                      <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
                        {typeLabels[template.type]}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold leading-snug">
                      <RevealText text={template.name} stagger={7} />
                    </h3>
                    <p className="animate-fade-up mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground" style={{ animationDelay: "120ms" }}>
                      {template.description}
                    </p>
                    <div className="mt-3 space-y-1.5">
                      {questionsPreview(template.questions).map((question) => (
                        <p key={question.prompt} className="flex items-start gap-1.5 text-[10px] text-muted-foreground">
                          <span className="mt-1.5 size-1 shrink-0 rounded-full bg-sms" />
                          <span className="line-clamp-1">{question.prompt}</span>
                        </p>
                      ))}
                      {template.questions.length > 2 ? (
                        <p className="text-[10px] tabular-nums text-muted-foreground">
                          +<AnimatedValue value={template.questions.length - 2} duration={800} /> more questions
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-3 flex items-center gap-3 border-t border-border/60 pt-2.5 text-[10px] tabular-nums text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <ListChecks className="size-3" /> <AnimatedValue value={template.questions.length} duration={900} /> questions
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Timer className="size-3" /> <AnimatedValue value={`${template.estMinutes} min`} duration={900} />
                      </span>
                      <span className="truncate">{template.audience}</span>
                    </div>
                    <div className="mt-3 flex gap-1.5 pt-1 mt-auto">
                      <Button size="sm" className="flex-1" onClick={() => useTemplate(template)}>
                        <Rocket className="size-3.5" /> Use template
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setPreview(template)}>
                        <Eye className="size-3.5" /> Preview
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </SectionCard>
      </FadeIn>

      <FadeIn delay={60}>
        <SectionCard
          title="Clone from your library"
          description="Any existing survey can become a template — clone it as a fresh draft"
          accent="ems"
          contentClassName="p-3"
          action={
            <Button asChild variant="outline" size="xs">
              <Link href="/survey"><BookOpen className="size-3" /> Open library</Link>
            </Button>
          }
        >
          <div className="space-y-2">
            {data.surveys.map((survey, index) => (
              <div
                key={survey.id}
                className="animate-fade-up flex flex-wrap items-center gap-3 rounded-xl border border-border/60 px-3 py-2.5 transition-colors hover:border-border hover:bg-muted/30"
                style={{ animationDelay: `${Math.min(300, index * 45)}ms` }}
              >
                <div className="min-w-0 flex-1 basis-56">
                  <p className="truncate text-[12px] font-medium">
                    <RevealText text={survey.title} stagger={4} />
                  </p>
                  <p className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
                    {typeLabels[survey.type]} · <AnimatedValue value={survey.questions.length} duration={800} /> questions · created {formatDate(survey.createdAt)}
                  </p>
                </div>
                <StatusPill status={survey.status} />
                <span className="text-[10px] tabular-nums text-muted-foreground">
                  <AnimatedValue value={survey.responses} duration={900} />/{survey.invited} responses
                </span>
                <Button variant="outline" size="sm" onClick={() => cloneSurvey(survey)}>
                  <ArrowLeftRight className="size-3.5" /> Clone as draft
                </Button>
              </div>
            ))}
          </div>
        </SectionCard>
      </FadeIn>

      <Dialog open={preview !== null} onOpenChange={(open) => { if (!open) setPreview(null); }}>
        <DialogContent className="max-h-[86vh] overflow-y-auto sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle className="text-sm">{preview?.name}</DialogTitle>
            <DialogDescription className="text-[11px]">{preview?.description}</DialogDescription>
          </DialogHeader>
          {preview ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5 text-[10px] tabular-nums text-muted-foreground">
                <span className="rounded-full bg-muted px-2 py-0.5">{typeLabels[preview.type]}</span>
                <span className="rounded-full bg-muted px-2 py-0.5">
                  <AnimatedValue value={preview.questions.length} duration={800} /> questions
                </span>
                <span className="rounded-full bg-muted px-2 py-0.5">
                  <AnimatedValue value={`${preview.estMinutes} min`} duration={800} />
                </span>
                <span className="rounded-full bg-muted px-2 py-0.5">{preview.audience}</span>
              </div>
              {preview.questions.map((question, index) => (
                <div key={question.prompt} className="animate-fade-up rounded-lg border border-border/60 p-2.5" style={{ animationDelay: `${index * 50}ms` }}>
                  <p className="text-[11px] font-medium">{question.prompt}</p>
                  <p className="mt-1 text-[9px] uppercase tracking-wide text-muted-foreground">
                    {question.type}
                    {question.required ? " · required" : ""}
                    {question.options ? ` · ${question.options.join(" / ")}` : ""}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
          <DialogFooter className="gap-2 sm:justify-end">
            <Button variant="outline" size="sm" onClick={() => setPreview(null)}>Close</Button>
            <Button size="sm" onClick={() => { if (preview) useTemplate(preview); }}>
              <Rocket className="size-3.5" /> Use this template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
