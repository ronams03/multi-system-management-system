"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", handler);
    return () => query.removeEventListener("change", handler);
  }, []);
  return reduced;
}

/* ------------------------------------------------------------------ */
/* Letters — slow staggered fade-in, transform/opacity only (smooth)   */
/* ------------------------------------------------------------------ */

interface RevealTextProps {
  text: string;
  className?: string;
  /** ms between letters — automatically tightened on long strings so the
   *  whole word finishes in ~700ms instead of crawling forever. */
  stagger?: number;
  delay?: number;
  as?: React.ElementType;
}

export function RevealText({
  text,
  className,
  stagger = 16,
  delay = 0,
  as: Tag = "span",
}: RevealTextProps) {
  const words = React.useMemo(() => text.split(" ").filter(Boolean), [text]);
  const totalChars = React.useMemo(
    () => words.reduce((sum, word) => sum + Array.from(word).length, 0),
    [words],
  );
  // Cap the total stagger — long headings still feel staggered, not slow.
  const step = totalChars > 1 ? Math.min(stagger, Math.max(4, Math.floor(640 / totalChars))) : stagger;
  let cursor = 0;

  return (
    <Tag className={cn("reveal-text", className)} aria-label={text}>
      {words.map((word, wordIndex) => {
        const chars = Array.from(word);
        const start = cursor;
        cursor += chars.length + (wordIndex < words.length - 1 ? 1 : 0);
        return (
          <span key={`${wordIndex}-${word}`} className="inline-block whitespace-nowrap" aria-hidden>
            {chars.map((char, charIndex) => (
              <span
                key={`${charIndex}-${char}`}
                className="reveal-char"
                style={{ animationDelay: `${delay + (start + charIndex) * step}ms` }}
              >
                {char}
              </span>
            ))}
            {wordIndex < words.length - 1 ? (
              <span
                className="reveal-char"
                style={{ animationDelay: `${delay + (start + chars.length) * step}ms` }}
              >
                {"\u00A0"}
              </span>
            ) : null}
          </span>
        );
      })}
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/* Numbers — slow count-up that tweens from the *current* displayed   */
/* value (no jumps when data changes), expo-out easing, rAF only.     */
/* ------------------------------------------------------------------ */

interface ParsedNumber {
  prefix: string;
  suffix: string;
  target: number;
  decimals: number;
  grouping: boolean;
}

function parseNumber(value: number | string): ParsedNumber | null {
  const raw = typeof value === "number" ? String(value) : value.trim();
  const match = raw.match(/^([^\d-]*)(-?[\d,]*\d(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const [, prefix, numeric, suffix] = match;
  if (!numeric || numeric === "-") return null;
  const decimals = numeric.includes(".") ? numeric.split(".")[1].length : 0;
  return {
    prefix,
    suffix,
    target: Number(numeric.replace(/,/g, "")),
    decimals,
    grouping: numeric.includes(","),
  };
}

function formatNumber(value: number, parsed: ParsedNumber) {
  const formatted = value.toLocaleString("en-US", {
    minimumFractionDigits: parsed.decimals,
    maximumFractionDigits: parsed.decimals,
    useGrouping: parsed.grouping,
  });
  return `${parsed.prefix}${formatted}${parsed.suffix}`;
}

export function CountUp({
  value,
  className,
  duration = 1500,
}: {
  value: number | string;
  className?: string;
  duration?: number;
}) {
  const parsed = React.useMemo(() => parseNumber(value), [value]);
  const reduced = usePrefersReducedMotion();
  const target = parsed?.target ?? 0;
  // Start at 0 so the count plays on mount; on later value changes the
  // effect tweens from displayRef (the current on-screen number).
  const [display, setDisplay] = React.useState(0);
  const displayRef = React.useRef(0);
  const frameRef = React.useRef(0);
  const lastFormattedRef = React.useRef<string>("");
  const lastPaintRef = React.useRef(0);

  React.useEffect(() => {
    if (!parsed) return;
    const from = displayRef.current;
    cancelAnimationFrame(frameRef.current);
    if (reduced || from === target) {
      displayRef.current = target;
      setDisplay(target);
      return;
    }
    // Slower count for big jumps, but never drag past ~1.2s.
    const span = Math.abs(target - from);
    const ms = Math.min(1200, Math.max(500, duration * (0.55 + Math.min(1, span / 120) * 0.45)));
    const started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / ms);
      const eased = 1 - Math.pow(2, -10 * progress); // easeOutExpo — fast start, soft landing
      const next = from + (target - from) * (progress >= 1 ? 1 : eased);
      displayRef.current = next;
      // Only re-render when the *formatted* text changes, and at most ~30fps
      // — dozens of counters stay cheap and the DOM stops churning.
      const formatted = formatNumber(next, parsed);
      if (
        (formatted !== lastFormattedRef.current && now - lastPaintRef.current >= 33) ||
        progress >= 1
      ) {
        lastFormattedRef.current = formatted;
        lastPaintRef.current = now;
        setDisplay(next);
      }
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduced, parsed?.prefix, parsed?.suffix, parsed?.decimals]);

  if (!parsed) {
    return <span className={cn("animate-fade-up", className)}>{value}</span>;
  }

  return (
    <span className={cn("tabular-nums", className)}>{formatNumber(display, parsed)}</span>
  );
}

/** Alias with a clearer name at call sites. */
export const AnimatedNumber = CountUp;

/* ------------------------------------------------------------------ */
/* Any value: numbers count up, numeric strings count up, everything */
/* else fades up letter-by-letter group (word level, still smooth).   */
/* ------------------------------------------------------------------ */

export function AnimatedValue({
  value,
  className,
  duration,
}: {
  value: React.ReactNode;
  className?: string;
  duration?: number;
}) {
  if (typeof value === "number") {
    return <CountUp value={value} className={className} duration={duration} />;
  }
  if (typeof value === "string") {
    return <CountUp value={value} className={className} duration={duration} />;
  }
  return <span className={cn("animate-fade-up", className)}>{value}</span>;
}

/* ------------------------------------------------------------------ */
/* FadeIn — one-shot scroll/entrance reveal. Uses opacity + translate */
/* only, IntersectionObserver once, so it never replays on re-render. */
/* ------------------------------------------------------------------ */

interface FadeInProps {
  children: React.ReactNode;
  className?: string;
  /** stagger offset in ms, capped at 300 */
  delay?: number;
  as?: React.ElementType;
}

export function FadeIn({ children, className, delay = 0, as: Tag = "div" }: FadeInProps) {
  const ref = React.useRef<HTMLElement | null>(null);
  const reduced = usePrefersReducedMotion();
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    if (reduced) {
      setVisible(true);
      return;
    }
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced]);

  return (
    <Tag
      ref={ref}
      className={cn("fade-item", visible && "is-visible", className)}
      style={{ transitionDelay: `${Math.min(300, Math.max(0, delay))}ms` }}
    >
      {children}
    </Tag>
  );
}
