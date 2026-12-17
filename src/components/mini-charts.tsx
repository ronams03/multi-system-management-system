"use client";

// Pure-CSS charts (no Recharts) — safe to import eagerly.

export function FunnelChart({
  data,
}: {
  data: Array<{ label: string; count: number; color: string }>;
}) {
  const max = data[0]?.count || 1;
  return (
    <div className="space-y-2.5">
      {data.map((stage, index) => {
        const pct = (stage.count / max) * 100;
        const conversion =
          index === 0 ? 100 : Math.round((stage.count / (data[index - 1]?.count || 1)) * 100);
        return (
          <div key={stage.label} className="group">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-medium">{stage.label}</span>
              <span className="tabular-nums text-muted-foreground">
                {stage.count.toLocaleString()} · {conversion}%
              </span>
            </div>
            <div className="h-6 w-full overflow-hidden rounded-md bg-muted/60">
              <div
                className="flex h-full items-center justify-end rounded-md pr-1.5 text-[10px] font-semibold text-white transition-[width] duration-500"
                style={{ width: `${Math.max(pct, 6)}%`, background: stage.color }}
              >
                {pct > 18 ? stage.count.toLocaleString() : ""}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function MiniBars({
  data,
  color = "#3b82f6",
}: {
  data: Array<{ label: string; value: number }>;
  color?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex h-16 items-end gap-1">
      {data.map((item) => (
        <div key={item.label} className="group flex flex-1 flex-col items-center gap-1">
          <div
            className="w-full rounded-sm transition-[height,opacity] group-hover:opacity-80"
            style={{
              height: `${Math.max(6, (item.value / max) * 100)}%`,
              background: color,
              opacity: 0.35 + (item.value / max) * 0.65,
            }}
            title={`${item.label}: ${item.value}`}
          />
        </div>
      ))}
    </div>
  );
}
