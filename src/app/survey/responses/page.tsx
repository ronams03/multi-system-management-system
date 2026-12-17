"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  CheckCheck,
  ClipboardList,
  Download,
  Eye,
  Inbox,
  MessagesSquare,
  RotateCcw,
  Search,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";
import { useData } from "@/lib/store";
import { MODULES } from "@/lib/modules";
import { surveyStats } from "@/lib/analytics";
import { formatDate, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  EmptyState,
  GlassStat,
  KpiCard,
  PageHero,
  ProgressBar,
  SectionCard,
  StatusPill,
} from "@/components/common";
import { AnimatedValue, CountUp, FadeIn, RevealText } from "@/components/animated";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SurveyResponse } from "@/lib/types";

type Sentiment = "positive" | "mixed" | "negative" | "unrated";
type SortKey = "newest" | "oldest" | "highest" | "lowest";

const PAGE_SIZE = 15;

function responseRating(response: SurveyResponse, surveyId: string, surveys: { id: string; questions: { id: string; type: string }[] }[]) {
  const survey = surveys.find((s) => s.id === surveyId);
  if (!survey) return null;
  const values = survey.questions
    .filter((q) => q.type === "rating" || q.type === "scale")
    .map((q) => response.answers[q.id])
    .filter((v): v is number => typeof v === "number");
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function sentimentOf(rating: number | null): Sentiment {
  if (rating === null) return "unrated";
  if (rating >= 4) return "positive";
  if (rating >= 2.5) return "mixed";
  return "negative";
}

const sentimentTone: Record<Sentiment, string> = {
  positive: "bg-success/12 text-success ring-success/20",
  mixed: "bg-warning/14 text-warning ring-warning/25",
  negative: "bg-destructive/12 text-destructive ring-destructive/20",
  unrated: "bg-muted text-muted-foreground ring-border",
};

function Stars({ value, className }: { value: number; className?: string }) {
  const filled = Math.round(value);
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value.toFixed(1)} of 5`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          className={cn(
            "size-3",
            index < filled ? "fill-warning text-warning" : "text-muted-foreground/40",
          )}
        />
      ))}
    </span>
  );
}

export default function SurveyResponsesPage() {
  const { data, markResponseReviewed } = useData();
  const [query, setQuery] = React.useState("");
  const [surveyFilter, setSurveyFilter] = React.useState("all");
  const [segmentFilter, setSegmentFilter] = React.useState("all");
  const [sentimentFilter, setSentimentFilter] = React.useState<"all" | Sentiment>("all");
  const [sort, setSort] = React.useState<SortKey>("newest");
  const [limit, setLimit] = React.useState(PAGE_SIZE);
  const [selected, setSelected] = React.useState<SurveyResponse | null>(null);
  const reviewedCount = data.responses.filter((r) => r.reviewed).length;

  const surveyById = React.useMemo(
    () => new Map(data.surveys.map((survey) => [survey.id, survey])),
    [data.surveys],
  );
  const segments = React.useMemo(
    () => [...new Set(data.responses.map((r) => r.segment))].sort(),
    [data.responses],
  );

  const enriched = React.useMemo(
    () =>
      data.responses.map((response) => {
        const rating = responseRating(response, response.surveyId, data.surveys);
        return { response, rating, sentiment: sentimentOf(rating) };
      }),
    [data.responses, data.surveys],
  );

  const stats = React.useMemo(() => {
    const rated = enriched.filter((row) => row.rating !== null);
    const avgRating = rated.length
      ? rated.reduce((sum, row) => sum + (row.rating ?? 0), 0) / rated.length
      : 0;
    const latestDate = enriched
      .map((row) => row.response.submittedAt)
      .sort()
      .at(-1);
    const latestCount = latestDate
      ? enriched.filter((row) => row.response.submittedAt === latestDate).length
      : 0;
    const invited = data.surveys.reduce((sum, survey) => sum + survey.invited, 0);
    const promoters = enriched.filter((row) => {
      const survey = surveyById.get(row.response.surveyId);
      const nps = survey?.questions.find((q) => q.type === "nps");
      const value = nps ? row.response.answers[nps.id] : null;
      return typeof value === "number" && value >= 9;
    }).length;
    return { avgRating, latestDate, latestCount, invited, promoters };
  }, [enriched, data.surveys, surveyById]);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = enriched.filter(({ response, sentiment }) => {
      if (surveyFilter !== "all" && response.surveyId !== surveyFilter) return false;
      if (segmentFilter !== "all" && response.segment !== segmentFilter) return false;
      if (sentimentFilter !== "all" && sentiment !== sentimentFilter) return false;
      if (needle) {
        const survey = surveyById.get(response.surveyId);
        const haystack = `${response.id} ${response.segment} ${survey?.title ?? ""}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
    const byDate = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
      a.response.submittedAt.localeCompare(b.response.submittedAt);
    switch (sort) {
      case "oldest":
        return rows.sort(byDate);
      case "highest":
        return rows.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
      case "lowest":
        return rows.sort((a, b) => (a.rating ?? 99) - (b.rating ?? 99));
      default:
        return rows.sort((a, b) => byDate(b, a));
    }
  }, [enriched, query, surveyFilter, segmentFilter, sentimentFilter, sort, surveyById]);

  const visible = filtered.slice(0, limit);
  const resetFilters = () => {
    setQuery("");
    setSurveyFilter("all");
    setSegmentFilter("all");
    setSentimentFilter("all");
    setSort("newest");
    setLimit(PAGE_SIZE);
  };

  const toggleReviewed = (id: string) => {
    const response = data.responses.find((r) => r.id === id);
    markResponseReviewed(id, !(response?.reviewed ?? false));
  };

  const exportCsv = () => {
    const header = ["Response ID", "Survey", "Segment", "Submitted", "Avg rating", "Sentiment", "Answers"];
    const lines = filtered.map(({ response, rating, sentiment }) => {
      const survey = surveyById.get(response.surveyId);
      const answers = (survey?.questions ?? [])
        .map((q) => `${q.prompt}: ${Array.isArray(response.answers[q.id]) ? (response.answers[q.id] as string[]).join(" | ") : response.answers[q.id] ?? "—"}`)
        .join("; ");
      const cells = [
        response.id,
        survey?.title ?? response.surveyId,
        response.segment,
        response.submittedAt,
        rating === null ? "" : rating.toFixed(1),
        sentiment,
        answers,
      ];
      return cells.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",");
    });
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "survey-responses.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Responses exported", { description: `${filtered.length} responses · CSV` });
  };

  const selectedSurvey = selected ? surveyById.get(selected.surveyId) : undefined;
  const selectedRating = selected ? responseRating(selected, selected.surveyId, data.surveys) : null;
  const textFeed = React.useMemo(
    () =>
      data.surveys
        .flatMap((survey) => surveyStats(survey, data.responses).textResponses.slice(0, 2))
        .slice(0, 5),
    [data.surveys, data.responses],
  );

  return (
    <div className="space-y-4">
      <PageHero
        module="sms"
        eyebrow="Surveys · Response inbox"
        title="Every voice, in one inbox."
        description="Browse, triage and export every submitted response across course evaluations, instructor feedback and institutional pulses — with sentiment at a glance."
        image={MODULES.survey.image}
        actions={
          <>
            <Button size="sm" onClick={exportCsv}>
              <Download className="size-3.5" /> Export responses
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/survey/builder">
                <ClipboardList className="size-3.5" /> New survey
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
          <GlassStat label="Total responses" value={data.responses.length} accent="sms" />
          <GlassStat label="Surveys covered" value={data.surveys.length} accent="success" />
          <GlassStat label="Average rating" value={stats.avgRating ? `${stats.avgRating.toFixed(1)} / 5` : "—"} accent="warning" />
          <GlassStat label="Promoters" value={stats.promoters} accent="ems" />
        </div>
      </PageHero>

      <FadeIn delay={40}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Responses in inbox"
            value={data.responses.length}
            hint={`${reviewedCount} marked reviewed`}
            icon={<Inbox className="size-3.5" />}
            accent="sms"
          />
          <KpiCard
            label="Latest day volume"
            value={stats.latestCount}
            hint={stats.latestDate ? `Submitted ${formatDate(stats.latestDate)}` : "No submissions yet"}
            icon={<MessagesSquare className="size-3.5" />}
            accent="ams"
          />
          <KpiCard
            label="Average rating"
            value={stats.avgRating ? `${stats.avgRating.toFixed(2)} / 5` : "—"}
            hint="Across rating & scale questions"
            icon={<Star className="size-3.5" />}
            accent="warning"
          />
          <KpiCard
            label="Overall response rate"
            value={formatPercent(stats.invited ? (data.responses.length / stats.invited) * 100 : 0, 0)}
            hint={`${data.responses.length} of ${stats.invited} invitations`}
            icon={<Users className="size-3.5" />}
            accent="ems"
          />
        </div>
      </FadeIn>

      <FadeIn delay={80}>
        <SectionCard title="Triage filters" description="Narrow the inbox by survey, segment or sentiment" accent="sms">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setLimit(PAGE_SIZE);
                }}
                placeholder="Search response, segment or survey…"
                className="pl-8 text-[11px]"
              />
            </div>
            <Select
              value={surveyFilter}
              onValueChange={(value) => {
                setSurveyFilter(value);
                setLimit(PAGE_SIZE);
              }}
            >
              <SelectTrigger className="text-[11px]"><SelectValue placeholder="All surveys" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[11px]">All surveys</SelectItem>
                {data.surveys.map((survey) => (
                  <SelectItem key={survey.id} value={survey.id} className="text-[11px]">{survey.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={segmentFilter}
              onValueChange={(value) => {
                setSegmentFilter(value);
                setLimit(PAGE_SIZE);
              }}
            >
              <SelectTrigger className="text-[11px]"><SelectValue placeholder="All segments" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[11px]">All segments</SelectItem>
                {segments.map((segment) => (
                  <SelectItem key={segment} value={segment} className="text-[11px]">{segment}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sentimentFilter}
              onValueChange={(value) => {
                setSentimentFilter(value as "all" | Sentiment);
                setLimit(PAGE_SIZE);
              }}
            >
              <SelectTrigger className="text-[11px]"><SelectValue placeholder="Any sentiment" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[11px]">Any sentiment</SelectItem>
                <SelectItem value="positive" className="text-[11px]">Positive · 4.0+</SelectItem>
                <SelectItem value="mixed" className="text-[11px]">Mixed · 2.5–3.9</SelectItem>
                <SelectItem value="negative" className="text-[11px]">Needs attention · &lt;2.5</SelectItem>
                <SelectItem value="unrated" className="text-[11px]">No rating</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-1.5">
              <Select value={sort} onValueChange={(value) => setSort(value as SortKey)}>
                <SelectTrigger className="w-[130px] text-[11px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest" className="text-[11px]">Newest first</SelectItem>
                  <SelectItem value="oldest" className="text-[11px]">Oldest first</SelectItem>
                  <SelectItem value="highest" className="text-[11px]">Highest rated</SelectItem>
                  <SelectItem value="lowest" className="text-[11px]">Lowest rated</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="icon-sm" onClick={resetFilters} title="Reset filters" aria-label="Reset filters">
                <RotateCcw className="size-3.5" />
              </Button>
            </div>
          </div>
        </SectionCard>
      </FadeIn>

      <div className="grid gap-3 lg:grid-cols-3">
        <FadeIn className="lg:col-span-2" delay={40}>
          <SectionCard
            title="Response inbox"
            description={`${filtered.length} responses match the current filters`}
            accent="sms"
            contentClassName="p-3"
            className="h-full"
            action={
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                <CountUp value={reviewedCount} duration={700} /> reviewed
              </span>
            }
          >
            {visible.length === 0 ? (
              <EmptyState
                icon={<Inbox className="size-5" />}
                title="No responses match"
                description="Try clearing the search or choosing a different survey, segment or sentiment."
                action={<Button variant="outline" size="sm" onClick={resetFilters}>Reset filters</Button>}
              />
            ) : (
              <div className="space-y-2">
                {visible.map(({ response, rating, sentiment }, index) => {
                  const survey = surveyById.get(response.surveyId);
                  const isReviewed = Boolean(response.reviewed);
                  return (
                    <div
                      key={response.id}
                      className="animate-fade-up flex flex-wrap items-center gap-3 rounded-xl border border-border/60 px-3 py-2.5 transition-colors hover:border-sms/40 hover:bg-sms/5"
                      style={{ animationDelay: `${Math.min(360, index * 35)}ms` }}
                    >
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="truncate text-[12px] font-medium">
                          <RevealText text={survey?.title ?? response.surveyId} stagger={4} />
                        </p>
                        <p className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
                          {response.id} · {response.segment} · {formatDate(response.submittedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {rating !== null ? (
                          <>
                            <Stars value={rating} />
                            <span className="text-[11px] font-semibold tabular-nums">
                              <AnimatedValue value={rating.toFixed(1)} duration={900} />
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">No rating</span>
                        )}
                        <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ring-1 ring-inset", sentimentTone[sentiment])}>
                          {sentiment}
                        </span>
                        {isReviewed ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-medium text-success">
                            <CheckCheck className="size-3" /> Reviewed
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon-sm" onClick={() => setSelected(response)} title="View response" aria-label="View response">
                          <Eye className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            toggleReviewed(response.id);
                            toast.success(isReviewed ? "Review undone" : "Marked reviewed", { description: response.id });
                          }}
                          title={isReviewed ? "Undo review" : "Mark reviewed"}
                          aria-label={isReviewed ? "Undo review" : "Mark reviewed"}
                        >
                          <CheckCheck className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {filtered.length > limit ? (
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setLimit((prev) => prev + PAGE_SIZE)}>
                    Show more responses · <AnimatedValue value={filtered.length - limit} duration={700} /> remaining
                  </Button>
                ) : null}
              </div>
            )}
          </SectionCard>
        </FadeIn>

        <div className="space-y-3">
          <FadeIn delay={80}>
            <SectionCard title="Completion by survey" description="Responses against invitations" accent="sms">
              <div className="space-y-2.5">
                {data.surveys.map((survey) => {
                  const statsForSurvey = surveyStats(survey, data.responses);
                  return (
                    <button
                      key={survey.id}
                      onClick={() => {
                        setSurveyFilter(survey.id);
                        setLimit(PAGE_SIZE);
                      }}
                      className="block w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="min-w-0 truncate font-medium">{survey.title}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          <AnimatedValue value={survey.responses} duration={900} />/{survey.invited} · <AnimatedValue value={`${statsForSurvey.completion.toFixed(0)}%`} duration={900} />
                        </span>
                      </div>
                      <ProgressBar value={statsForSurvey.completion} accent="sms" className="mt-1" />
                    </button>
                  );
                })}
              </div>
            </SectionCard>
          </FadeIn>

          <FadeIn delay={120}>
            <SectionCard title="Latest open comments" description="Text answers needing a human read" accent="warning">
              <div className="space-y-2">
                {textFeed.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">No open comments yet.</p>
                ) : (
                  textFeed.map((item, index) => (
                    <div key={index} className="animate-fade-up rounded-lg border border-border/60 bg-muted/20 p-2.5" style={{ animationDelay: `${index * 60}ms` }}>
                      <p className="text-[11px] leading-relaxed">“{item.text}”</p>
                      <p className="mt-1 truncate text-[9px] uppercase tracking-wide text-muted-foreground">{item.question}</p>
                    </div>
                  ))
                )}
              </div>
              <Button asChild variant="outline" size="sm" className="mt-3 w-full">
                <Link href="/survey">
                  <TrendingUp className="size-3.5" /> Open survey analytics
                </Link>
              </Button>
            </SectionCard>
          </FadeIn>
        </div>
      </div>

      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-h-[86vh] overflow-y-auto sm:max-w-[620px]">
          <DialogHeader>
            <DialogTitle className="text-sm">{selectedSurvey?.title ?? "Response"}</DialogTitle>
            <DialogDescription className="text-[11px] tabular-nums">
              {selected?.id} · {selected?.segment} · {selected ? formatDate(selected.submittedAt) : ""}
            </DialogDescription>
          </DialogHeader>
          {selected && selectedSurvey ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={selectedSurvey.status} />
                {selectedRating !== null ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tabular-nums">
                    <Stars value={selectedRating} /> <AnimatedValue value={selectedRating.toFixed(1)} duration={900} /> / 5 average
                  </span>
                ) : null}
                <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ring-1 ring-inset", sentimentTone[sentimentOf(selectedRating)])}>
                  {sentimentOf(selectedRating)}
                </span>
              </div>
              <div className="space-y-2">
                {selectedSurvey.questions.map((question, index) => {
                  const answer = selected.answers[question.id];
                  return (
                    <div key={question.id} className="animate-fade-up rounded-lg border border-border/60 p-2.5" style={{ animationDelay: `${index * 45}ms` }}>
                      <p className="text-[11px] font-medium">{question.prompt}</p>
                      <div className="mt-1.5 text-[11px] text-muted-foreground">
                        {question.type === "rating" || question.type === "scale" ? (
                          <span className="inline-flex items-center gap-2 tabular-nums">
                            <Stars value={typeof answer === "number" ? answer : 0} />
                            <AnimatedValue value={typeof answer === "number" ? `${answer} / ${question.scaleMax ?? 5}` : "—"} duration={900} />
                          </span>
                        ) : question.type === "nps" ? (
                          <span className="tabular-nums">
                            <AnimatedValue value={typeof answer === "number" ? `${answer} / 10` : "—"} duration={900} />
                          </span>
                        ) : question.type === "multi" ? (
                          <span className="flex flex-wrap gap-1">
                            {(Array.isArray(answer) ? answer : []).map((option) => (
                              <span key={option} className="rounded-full bg-sms/10 px-2 py-0.5 text-[10px] font-medium text-sms">{option}</span>
                            ))}
                            {Array.isArray(answer) && answer.length === 0 ? "—" : null}
                          </span>
                        ) : question.type === "single" ? (
                          <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground">{String(answer ?? "—")}</span>
                        ) : (
                          <p className="leading-relaxed">“{String(answer ?? "—")}”</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
          <DialogFooter className="gap-2 sm:justify-between">
            <Button variant="outline" size="sm" onClick={() => selected && toggleReviewed(selected.id)}>
              <CheckCheck className="size-3.5" />
              {selected?.reviewed ? "Undo reviewed" : "Mark reviewed"}
            </Button>
            <Button size="sm" onClick={() => setSelected(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
