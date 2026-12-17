"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { AnimatedValue, CountUp, RevealText } from "@/components/animated";

export type Accent = "ams" | "gms" | "ems" | "sms" | "neutral" | "success" | "warning" | "danger";

const accentText: Record<Accent, string> = {
  ams: "text-ams",
  gms: "text-gms",
  ems: "text-ems",
  sms: "text-sms",
  neutral: "text-foreground",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
};

const accentSoft: Record<Accent, string> = {
  ams: "bg-ams/10 text-ams",
  gms: "bg-gms/10 text-gms",
  ems: "bg-ems/10 text-ems",
  sms: "bg-sms/10 text-sms",
  neutral: "bg-muted text-foreground",
  success: "bg-success/12 text-success",
  warning: "bg-warning/14 text-warning",
  danger: "bg-destructive/12 text-destructive",
};

const accentBar: Record<Accent, string> = {
  ams: "bg-ams",
  gms: "bg-gms",
  ems: "bg-ems",
  sms: "bg-sms",
  neutral: "bg-foreground",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
};

export function accentHex(accent: Accent) {
  switch (accent) {
    case "ams":
      return "#3b82f6";
    case "gms":
      return "#8b5cf6";
    case "ems":
      return "#10b981";
    case "sms":
      return "#f59e0b";
    case "success":
      return "#22c55e";
    case "warning":
      return "#eab308";
    case "danger":
      return "#ef4444";
    default:
      return "#64748b";
  }
}

export function Avatar({
  name,
  tone = 0,
  size = "md",
  className,
}: {
  name: string;
  tone?: number;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const tones = [
    "bg-sky-500/12 text-sky-600 dark:text-sky-300",
    "bg-violet-500/12 text-violet-600 dark:text-violet-300",
    "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
    "bg-amber-500/14 text-amber-600 dark:text-amber-300",
    "bg-rose-500/12 text-rose-600 dark:text-rose-300",
    "bg-cyan-500/12 text-cyan-600 dark:text-cyan-300",
  ];
  const sizes = {
    xs: "size-6 text-[10px]",
    sm: "size-7 text-[10px]",
    md: "size-8 text-xs",
    lg: "size-10 text-sm",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-inset ring-black/5 dark:ring-white/10",
        tones[tone % tones.length],
        sizes[size],
        className,
      )}
    >
      <span key={name} className="animate-fade-in">{initials(name)}</span>
    </span>
  );
}

const toneClasses: Record<string, string> = {
  present: "bg-success/12 text-success ring-success/20",
  late: "bg-warning/14 text-warning ring-warning/25",
  absent: "bg-destructive/12 text-destructive ring-destructive/20",
  excused: "bg-muted text-muted-foreground ring-border",
  active: "bg-success/12 text-success ring-success/20",
  probation: "bg-warning/14 text-warning ring-warning/25",
  applicant: "bg-info/12 text-info ring-info/20",
  graduated: "bg-muted text-muted-foreground ring-border",
  draft: "bg-muted text-muted-foreground ring-border",
  closed: "bg-muted text-muted-foreground ring-border",
  submitted: "bg-muted text-muted-foreground ring-border",
  documents: "bg-info/12 text-info ring-info/20",
  review: "bg-gms/12 text-gms ring-gms/20",
  accepted: "bg-ems/12 text-ems ring-ems/20",
  waitlisted: "bg-warning/14 text-warning ring-warning/25",
  enrolled: "bg-success/12 text-success ring-success/20",
  rejected: "bg-destructive/12 text-destructive ring-destructive/20",
  high: "bg-success/12 text-success ring-success/20",
  medium: "bg-warning/14 text-warning ring-warning/25",
  low: "bg-destructive/12 text-destructive ring-destructive/20",
};

export function StatusPill({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const style = toneClasses[status.toLowerCase()] ?? "bg-muted text-muted-foreground ring-border";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ring-1 ring-inset",
        style,
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      <span key={label ?? status} className="animate-fade-in">
        {label ?? status.replace(/-/g, " ")}
      </span>
    </span>
  );
}

export function DeltaPill({
  value,
  suffix = "%",
  invert = false,
  className,
}: {
  value: number;
  suffix?: string;
  invert?: boolean;
  className?: string;
}) {
  const good = invert ? value < 0 : value > 0;
  const neutral = value === 0;
  const Icon = neutral ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
        neutral
          ? "bg-muted text-muted-foreground"
          : good
            ? "bg-success/12 text-success"
            : "bg-destructive/12 text-destructive",
        className,
      )}
    >
      <Icon className="size-3" strokeWidth={2.4} />
      <CountUp value={Math.abs(value).toFixed(1)} duration={900} />
      {suffix}
    </span>
  );
}

export function Sparkline({
  data,
  accent = "ams",
  className,
  height = 34,
}: {
  data: number[];
  accent?: Accent;
  className?: string;
  height?: number;
}) {
  if (data.length < 2) return null;
  const width = 120;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const points = data
    .map((value, index) => {
      const x = (index / (data.length - 1)) * width;
      const y = height - 3 - ((value - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("h-8 w-full", className)}
      aria-hidden
    >
      <polyline
        points={points}
        fill="none"
        stroke={accentHex(accent)}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.9"
      />
    </svg>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  accent = "neutral",
  delta,
  deltaSuffix,
  deltaInvert,
  spark,
  href,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  accent?: Accent;
  delta?: number;
  deltaSuffix?: string;
  deltaInvert?: boolean;
  spark?: number[];
  href?: string;
  className?: string;
}) {
  const content = (
    <div
      className={cn(
        "surface group relative overflow-hidden p-4 transition-colors hover:border-border",
        className,
      )}
    >
      <div className={cn("absolute inset-x-0 top-0 h-0.5 opacity-70", accentBar[accent])} />
      <div className="flex items-start justify-between gap-2">
        <p className="label-caps">
          <RevealText text={label} stagger={6} />
        </p>
        {icon ? (
          <span className={cn("flex size-7 items-center justify-center rounded-lg", accentSoft[accent])}>
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <span className="text-3xl font-semibold tracking-tight tabular-nums">
          <AnimatedValue value={value} />
        </span>
        {typeof delta === "number" ? (
          <DeltaPill value={delta} suffix={deltaSuffix} invert={deltaInvert} />
        ) : null}
      </div>
      <div className="mt-1 flex items-center justify-between gap-3">
        {hint ? (
          <p className="text-[11px] text-muted-foreground">
            <AnimatedValue value={hint} duration={1100} />
          </p>
        ) : (
          <span />
        )}
      </div>
      {spark && spark.length > 1 ? (
        <div className="mt-2 opacity-80">
          <Sparkline data={spark} accent={accent} />
        </div>
      ) : null}
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="block focus-ring rounded-2xl">
        {content}
      </Link>
    );
  }
  return content;
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
  accent,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  accent?: Accent;
}) {
  return (
    <section className={cn("surface flex flex-col overflow-hidden", className)}>
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 px-4 py-3">
        <div className="flex items-start gap-2.5">
          {accent ? (
            <span className={cn("mt-1 size-2 rounded-full", accentBar[accent])} />
          ) : null}
          <div>
            <h2 className="text-sm font-semibold leading-tight">
              {typeof title === "string" ? <RevealText text={title} stagger={11} /> : title}
            </h2>
            {description ? (
              <p className="animate-fade-up mt-0.5 text-[11px] text-muted-foreground" style={{ animationDelay: "90ms" }}>
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {action}
      </header>
      <div className={cn("flex-1 p-4", contentClassName)}>{children}</div>
    </section>
  );
}

export function PageHero({
  module,
  eyebrow,
  title,
  description,
  image,
  actions,
  children,
  className,
}: {
  module: Accent;
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  image: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const glow: Record<string, string> = {
    ams: "rgba(59,130,246,0.22)",
    gms: "rgba(139,92,246,0.22)",
    ems: "rgba(16,185,129,0.22)",
    sms: "rgba(245,158,11,0.22)",
    neutral: "rgba(100,116,139,0.18)",
    success: "rgba(34,197,94,0.22)",
    warning: "rgba(234,179,8,0.22)",
    danger: "rgba(239,68,68,0.22)",
  };
  return (
    <section
      className={cn(
        "relative isolate overflow-hidden rounded-2xl border border-border/80 bg-card",
        className,
      )}
    >
      <div
        className="hero-media absolute inset-0 -z-20 opacity-90"
        style={{ backgroundImage: `url(${image})` }}
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-card via-card/92 to-card/35" />
      <div
        className="absolute inset-0 -z-10"
        style={{
          background: `radial-gradient(120% 140% at 0% 0%, ${glow[module]} 0%, transparent 55%)`,
        }}
      />
      <div className="relative flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          {eyebrow ? (
            <div className="mb-1.5 flex items-center gap-2">
              <span className={cn("size-1.5 rounded-full", accentBar[module])} />
              <span className="label-caps">
                <RevealText text={eyebrow} stagger={8} />
              </span>
            </div>
          ) : null}
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            {typeof title === "string" ? <RevealText text={title} stagger={20} delay={40} /> : title}
          </h1>
          {description ? (
            <p
              className="animate-fade-up mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground"
              style={{ animationDelay: "260ms" }}
            >
              {description}
            </p>
          ) : null}
          {actions ? <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
        {children ? <div className="shrink-0">{children}</div> : null}
      </div>
    </section>
  );
}

export function GlassStat({
  label,
  value,
  accent = "neutral",
}: {
  label: string;
  value: React.ReactNode;
  accent?: Accent;
}) {
  return (
    <div className="rounded-xl border border-white/25 bg-white/80 px-3 py-2 shadow-sm dark:border-white/10 dark:bg-white/10">
      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
        <RevealText text={label} stagger={5} />
      </p>
      <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", accentText[accent])}>
        <AnimatedValue value={value} />
      </p>
    </div>
  );
}

export function ProgressBar({
  value,
  accent = "ams",
  className,
}: {
  value: number;
  accent?: Accent;
  className?: string;
}) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className={cn("h-full rounded-full transition-[width] duration-700 ease-out", accentBar[accent])}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/80 px-6 py-10 text-center">
      {icon ? <div className="text-muted-foreground">{icon}</div> : null}
      <p className="text-sm font-medium">
        <RevealText text={title} stagger={10} />
      </p>
      {description ? <p className="max-w-sm text-[11px] text-muted-foreground">{description}</p> : null}
      {action}
    </div>
  );
}

export { accentText, accentSoft, accentBar };