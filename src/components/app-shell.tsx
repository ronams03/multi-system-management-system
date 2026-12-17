"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  ChartNoAxesCombined,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  ClipboardPlus,
  FileBarChart2,
  FileText,
  GraduationCap,
  Info,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  ListChecks,
  LogOut,
  MessagesSquare,
  Moon,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  Sparkles,
  Sun,
  UserRoundPlus,
  Users,
  Wifi,
  Command as CommandIcon,
} from "lucide-react";
import { NAV_SECTIONS, MODULES, moduleForPath } from "@/lib/modules";
import type { ModuleMeta, NavItem } from "@/lib/modules";
import { useData } from "@/lib/store";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { Avatar, StatusPill, accentBar } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CountUp, RevealText } from "@/components/animated";

const iconMap = {
  layout: LayoutDashboard,
  analytics: ChartNoAxesCombined,
  attendance: CalendarCheck2,
  grading: GraduationCap,
  enrollment: UserRoundPlus,
  survey: ClipboardList,
  students: Users,
  courses: BookOpen,
  reports: FileBarChart2,
  sessions: CalendarDays,
  assessments: ListChecks,
  transcripts: FileText,
  capacity: Layers,
  builder: ClipboardPlus,
  responses: MessagesSquare,
  templates: LayoutTemplate,
  scan: ScanLine,
  plus: Plus,
  check: CheckCircle2,
  settings: Settings,
} as const;

type NavIcon = keyof typeof iconMap;

const accentTextMap: Record<string, string> = {
  ams: "text-ams",
  gms: "text-gms",
  ems: "text-ems",
  sms: "text-sms",
};

const accentChipMap: Record<string, string> = {
  ams: "bg-ams/10 text-ams",
  gms: "bg-gms/10 text-gms",
  ems: "bg-ems/10 text-ems",
  sms: "bg-sms/10 text-sms",
};

const accentBgMap: Record<string, string> = {
  ams: "bg-ams",
  gms: "bg-gms",
  ems: "bg-ems",
  sms: "bg-sms",
};

function isActive(pathname: string, href: string, exact?: boolean) {
  if (href.includes("#")) return false;
  if (exact || href === "/") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function pageLabel(pathname: string) {
  const module = moduleForPath(pathname);
  if (module) {
    const sub = module.nav.find((item) => item.href === pathname);
    return sub?.label ?? module.name;
  }
  if (pathname === "/") return "Overview";
  if (pathname.startsWith("/analytics")) return "Analytics";
  if (pathname.startsWith("/students")) return "Students";
  if (pathname.startsWith("/courses")) return "Courses";
  if (pathname.startsWith("/settings")) return "Settings";
  return "Workspace";
}

type HamburgerState = "menu" | "close" | "rail";

/**
 * Animated hamburger — the single sidebar control in the header.
 * Desktop: toggles expanded sidebar <-> icon rail ("rail" state).
 * Mobile: toggles the drawer ("close" X state while open).
 * Lines morph with transform/opacity only, so it stays buttery smooth.
 */
function HamburgerButton({
  state,
  label,
  expanded,
  onClick,
}: {
  state: HamburgerState;
  label: string;
  expanded: boolean;
  onClick: () => void;
}) {
  const line =
    "absolute h-[1.8px] rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-expanded={expanded}
      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-ring"
    >
      <span className="relative block h-3.5 w-4" aria-hidden>
        <span
          className={line}
          style={{
            top: state === "menu" ? 1 : state === "rail" ? 1 : 6,
            width: state === "rail" ? "10px" : "16px",
            transform: state === "close" ? "rotate(45deg)" : undefined,
          }}
        />
        <span
          className={line}
          style={{
            top: 6,
            width: "16px",
            opacity: state === "close" ? 0 : 1,
            transform: state === "close" ? "scaleX(0.4)" : undefined,
          }}
        />
        <span
          className={line}
          style={{
            top: state === "menu" ? 11 : state === "rail" ? 11 : 6,
            right: state === "rail" ? 0 : undefined,
            width: state === "rail" ? "10px" : "16px",
            transform: state === "close" ? "rotate(-45deg)" : undefined,
          }}
        />
      </span>
    </button>
  );
}

function SidebarLink({
  item,
  pathname,
  collapsed,
  accent,
  onNavigate,
}: {
  item: NavItem | ModuleMeta["nav"][number];
  pathname: string;
  collapsed: boolean;
  accent?: "ams" | "gms" | "ems" | "sms";
  onNavigate?: () => void;
}) {
  const Icon = iconMap[item.icon as NavIcon] ?? LayoutDashboard;
  const active = isActive(pathname, item.href, "exact" in item ? item.exact : undefined);
  const tone = accent ?? ("accent" in item ? item.accent : undefined);

  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "group relative flex items-center rounded-lg text-[12px] font-medium transition-colors focus-ring",
        collapsed ? "justify-center px-0 py-2" : "gap-2.5 px-2 py-1.5",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
      )}
    >
      {active ? (
        <span
          className={cn(
            "absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full",
            tone ? accentBar[tone] : "bg-foreground",
          )}
        />
      ) : null}
      <Icon
        className={cn(
          "size-4 shrink-0",
          active && tone ? accentTextMap[tone] : "",
          !active && "opacity-80 group-hover:opacity-100",
        )}
        strokeWidth={1.9}
      />
      {!collapsed ? (
        <>
          <span className="min-w-0 flex-1 truncate">
            <RevealText text={item.label} stagger={7} />
          </span>
          {active ? <ChevronRight className="size-3 shrink-0 text-muted-foreground/60" /> : null}
        </>
      ) : null}
    </Link>
  );

  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}

function SidebarBody({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const { data } = useData();
  const module = moduleForPath(pathname);
  const { currentWeek, totalWeeks } = data.term;
  const unread = data.notifications.filter((n) => !n.read).length;
  const QuickIcon = module
    ? (iconMap[module.quickAction.icon as NavIcon] ?? Sparkles)
    : Sparkles;

  const moduleCounts: Record<ModuleMeta["key"], number> = {
    attendance: data.attendance.length,
    grading: data.assessments.length,
    enrollment: data.applications.length,
    survey: data.responses.length,
  };

  const workspaceItems: NavItem[] = [
    { label: "Overview", href: "/", icon: "layout" },
    { label: "Analytics", href: "/analytics", icon: "analytics" },
    { label: "Students", href: "/students", icon: "students" },
    { label: "Courses", href: "/courses", icon: "courses" },
    { label: "Settings", href: "/settings", icon: "settings" },
  ];

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-14 items-center border-b border-sidebar-border/70",
          collapsed ? "justify-center px-2" : "gap-2.5 px-4",
        )}
      >
        <span
          key={module?.key ?? "workspace"}
          className={cn(
            "animate-fade-in relative flex size-8 shrink-0 items-center justify-center rounded-xl text-white shadow-sm",
            module ? accentBgMap[module.accent] : "bg-primary text-primary-foreground",
          )}
        >
          <GraduationCap className="size-[18px]" strokeWidth={2.2} />
        </span>
        {!collapsed ? (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold tracking-tight">
              <RevealText
                key={module?.key ?? "workspace"}
                text={module ? module.name : "Nexus EDU"}
                stagger={16}
              />
            </p>
            <p className="truncate text-[10px] text-muted-foreground">
              <RevealText
                key={`${module?.key ?? "workspace"}-sub`}
                text={module ? module.fullName : "Academic operations"}
                stagger={5}
                delay={70}
              />
            </p>
          </div>
        ) : null}
        {!collapsed && !module ? (
          <span className="ml-auto rounded-full border border-border px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
            v4.2
          </span>
        ) : null}
      </div>

      <ScrollArea className="flex-1">
        <div className={cn("py-3", collapsed ? "px-2" : "px-3")}>
          {module && !collapsed ? (
            <div className="mb-2 rounded-xl border border-border/70 bg-muted/30 p-2.5">
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "text-[9px] font-bold uppercase tracking-[0.16em]",
                    accentTextMap[module.accent],
                  )}
                >
                  <RevealText key={module.key} text={module.code} stagger={24} />
                </span>
                <span className="rounded-full bg-background px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground ring-1 ring-border">
                  {module.name}
                </span>
              </div>
              <p
                key={module.key}
                className="animate-fade-up mt-1 line-clamp-2 text-[10px] leading-relaxed text-muted-foreground"
                style={{ animationDelay: "120ms" }}
              >
                {module.blurb}
              </p>
            </div>
          ) : null}

          {module ? (
            <Button
              key={module.key}
              asChild
              size={collapsed ? "icon-sm" : "sm"}
              className={cn("animate-fade-up mb-3 w-full", collapsed && "mx-auto")}
              title={collapsed ? module.quickAction.label : undefined}
              onClick={onNavigate}
            >
              <Link href={module.quickAction.href}>
                <QuickIcon className="size-3.5" />
                {!collapsed ? <span>{module.quickAction.label}</span> : null}
              </Link>
            </Button>
          ) : null}

          <nav className={cn("space-y-4", collapsed && "space-y-2")}>
            {module ? (
              <div>
                {!collapsed ? (
                  <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
                    <RevealText key={module.key} text={`Manage · ${module.code}`} stagger={6} />
                  </p>
                ) : (
                  <div className="mx-auto mb-1 h-px w-6 bg-sidebar-border" />
                )}
                <div className="space-y-0.5">
                  {module.nav.map((item) => (
                    <SidebarLink
                      key={item.href}
                      item={item}
                      pathname={pathname}
                      collapsed={collapsed}
                      accent={module.accent}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              </div>
            ) : (
              NAV_SECTIONS.map((section) => (
                <div key={section.label}>
                  <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
                    <RevealText text={section.label} stagger={6} />
                  </p>
                  <div className="space-y-0.5">
                    {section.items.map((item) => (
                      <SidebarLink
                        key={item.href}
                        item={item}
                        pathname={pathname}
                        collapsed={collapsed}
                        onNavigate={onNavigate}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}

            <div>
              {!collapsed ? (
                <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
                  <RevealText text="Workspace" stagger={7} />
                </p>
              ) : (
                <div className="mx-auto mb-1 h-px w-6 bg-sidebar-border" />
              )}
              <div className="space-y-0.5">
                {workspaceItems.map((item) => (
                  <SidebarLink
                    key={item.href}
                    item={item}
                    pathname={pathname}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </div>

            {module ? (
              <Link
                href="/"
                onClick={onNavigate}
                title={collapsed ? "All systems" : undefined}
                className={cn(
                  "flex items-center rounded-lg border border-dashed border-border/70 text-[11px] font-medium text-muted-foreground transition-colors hover:border-border hover:bg-sidebar-accent/50 hover:text-foreground focus-ring",
                  collapsed ? "justify-center py-2" : "gap-2 px-2 py-1.5",
                )}
              >
                <ArrowLeft className="size-3.5" />
                {!collapsed ? <span>All systems</span> : null}
              </Link>
            ) : null}

            {/* Switch between the four systems without leaving the shell */}
            <div>
              {!collapsed ? (
                <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
                  <RevealText text="Switch system" stagger={6} />
                </p>
              ) : (
                <div className="mx-auto mb-1 h-px w-6 bg-sidebar-border" />
              )}
              {collapsed ? (
                <div className="flex flex-col items-center gap-1">
                  {Object.values(MODULES).map((entry) => {
                    const EntryIcon = iconMap[entry.key as NavIcon] ?? LayoutDashboard;
                    const isCurrent = module?.key === entry.key;
                    const btn = (
                      <Link
                        href={entry.href}
                        onClick={onNavigate}
                        aria-label={entry.fullName}
                        aria-current={isCurrent ? "page" : undefined}
                        className={cn(
                          "flex size-9 items-center justify-center rounded-lg transition-colors focus-ring",
                          isCurrent
                            ? cn(accentChipMap[entry.accent], "ring-1 ring-inset ring-current/20")
                            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                        )}
                      >
                        <EntryIcon className="size-4" strokeWidth={1.9} />
                      </Link>
                    );
                    return (
                      <Tooltip key={entry.key}>
                        <TooltipTrigger asChild>{btn}</TooltipTrigger>
                        <TooltipContent side="right" sideOffset={8}>
                          {entry.fullName} · <CountUp value={moduleCounts[entry.key]} duration={800} />
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-0.5">
                  {Object.values(MODULES)
                    .filter((entry) => entry.key !== module?.key)
                    .map((entry, index) => (
                      <Link
                        key={entry.key}
                        href={entry.href}
                        onClick={onNavigate}
                        className="animate-fade-up group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground focus-ring"
                        style={{ animationDelay: `${index * 45}ms` }}
                      >
                        <span className={cn("size-2 shrink-0 rounded-full", accentBar[entry.accent])} />
                        <span className="min-w-0 flex-1 truncate">
                          <RevealText text={entry.name} stagger={7} />
                        </span>
                        <span className="text-[10px] font-medium text-muted-foreground/80 tabular-nums">
                          <CountUp value={moduleCounts[entry.key]} duration={1100} />
                        </span>
                        <ChevronRight className="size-3 text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                    ))}
                </div>
              )}
            </div>
          </nav>
        </div>
      </ScrollArea>

      <div className={cn("border-t border-sidebar-border/70", collapsed ? "p-2" : "p-3")}>
        {!collapsed ? (
          <div className="mb-2 rounded-lg border border-border/60 bg-muted/25 px-2.5 py-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {data.term.name}
              </span>
              <span className="rounded-full bg-background px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground ring-1 ring-border tabular-nums">
                Week <CountUp value={currentWeek} duration={900} />
              </span>
            </div>
            <Progress value={(currentWeek / totalWeeks) * 100} className="mt-1.5 h-1" />
            <p className="mt-1.5 text-[10px] text-muted-foreground tabular-nums">
              Ends {formatDate(data.term.end)} · <CountUp value={data.students.length} duration={1100} /> students
            </p>
          </div>
        ) : null}
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg border border-border/60 bg-card py-2",
            collapsed ? "justify-center px-0" : "px-2.5",
          )}
          title={collapsed ? "All systems operational" : undefined}
        >
          <span className="relative flex size-2 items-center justify-center">
            <span className="live-dot absolute inline-flex size-2 rounded-full bg-success" />
          </span>
          {!collapsed ? (
            <>
              <div className="flex-1">
                <p className="text-[11px] font-medium">All systems operational</p>
                <p className="text-[9px] text-muted-foreground tabular-nums">
                  <CountUp value={unread} duration={800} /> unread · <CountUp value="99.98%" duration={1300} /> uptime
                </p>
              </div>
              <Wifi className="size-3.5 text-success" />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function UserMenu() {
  const router = useRouter();
  const { resetData } = useData();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2 rounded-xl px-1 py-1 text-left transition-colors hover:bg-accent focus-ring"
          title="Account"
        >
          <Avatar name="Elena Alvarez" tone={1} size="md" />
          <span className="hidden min-w-0 leading-tight lg:block">
            <span className="block truncate text-[11px] font-semibold">Dr. Elena Alvarez</span>
            <span className="block truncate text-[10px] text-muted-foreground">
              Faculty · Administrator
            </span>
          </span>
          <ChevronRight className="hidden size-3.5 rotate-90 text-muted-foreground lg:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-[11px]">
          elena.alvarez@nexus.edu
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => router.push("/settings")}>
          <Settings className="size-3.5" /> Settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            resetData();
            toast.success("Demo data restored to its original state");
          }}
        >
          <RotateCcw className="size-3.5" /> Reset demo data
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => toast.info("Demo session — authentication is mocked")}>
          <LogOut className="size-3.5" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationsMenu() {
  const router = useRouter();
  const { data, markNotificationRead, markAllNotificationsRead } = useData();
  const unread = data.notifications.filter((n) => !n.read).length;
  const kindIcon = {
    alert: AlertTriangle,
    warning: AlertCircle,
    success: CheckCircle2,
    info: Info,
  } as const;
  const kindTone = {
    alert: "bg-destructive/12 text-destructive",
    warning: "bg-warning/15 text-warning",
    success: "bg-success/12 text-success",
    info: "bg-info/12 text-info",
  } as const;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative rounded-full">
          <AlertCircle className="size-4" />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-sms px-0.5 text-[9px] font-bold tabular-nums text-white ring-2 ring-background">
              <CountUp value={unread} duration={700} />
            </span>
          ) : null}
          <span className="sr-only">Notifications</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[340px] p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <div>
            <p className="text-xs font-semibold">Notifications</p>
            <p className="text-[10px] text-muted-foreground tabular-nums">
              <CountUp value={unread} duration={800} /> unread across systems
            </p>
          </div>
          <button
            className="text-[10px] font-medium text-ams hover:underline"
            onClick={() => markAllNotificationsRead()}
          >
            Mark all read
          </button>
        </div>
        <ScrollArea className="max-h-[320px]">
          <div className="p-1">
            {data.notifications.map((notification) => {
              const Icon = kindIcon[notification.kind];
              return (
                <button
                  key={notification.id}
                  onClick={() => {
                    markNotificationRead(notification.id);
                    const module = MODULES[notification.module as keyof typeof MODULES];
                    if (module) router.push(module.href);
                    else if (notification.module === "analytics") router.push("/analytics");
                  }}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent",
                    !notification.read && "bg-muted/40",
                  )}
                >
                  <span className={cn("mt-0.5 flex size-6 items-center justify-center rounded-md", kindTone[notification.kind])}>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[11px] font-medium">{notification.title}</span>
                      {!notification.read ? <span className="size-1.5 shrink-0 rounded-full bg-ams" /> : null}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[10px] leading-relaxed text-muted-foreground">
                      {notification.detail}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="rounded-full"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label="Toggle theme"
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}

function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
}) {
  const router = useRouter();
  const { data } = useData();
  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Search Nexus EDU">
      <CommandInput placeholder="Search pages, students, courses…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Navigate">
          {NAV_SECTIONS.flatMap((section) => section.items).map((item) => (
            <CommandItem key={item.href} value={`${item.label} ${item.href}`} onSelect={() => go(item.href)}>
              {item.label}
              <span className="ml-auto text-[10px] text-muted-foreground">{item.href}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Systems">
          {Object.values(MODULES).flatMap((module) =>
            module.nav.map((item) => (
              <CommandItem
                key={item.href}
                value={`${module.name} ${module.code} ${item.label}`}
                onSelect={() => go(item.href)}
              >
                <span className={cn("mr-1 size-1.5 rounded-full", accentBar[module.accent])} />
                {module.name} · {item.label}
                <span className="ml-auto text-[10px] text-muted-foreground">{module.code}</span>
              </CommandItem>
            )),
          )}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Courses">
          {data.courses.slice(0, 6).map((course) => (
            <CommandItem
              key={course.id}
              value={`${course.code} ${course.title} ${course.instructor}`}
              onSelect={() => go(`/courses?course=${course.id}`)}
            >
              <span className="font-medium">{course.code}</span>
              <span className="ml-1 text-muted-foreground">{course.title}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Students">
          {data.students.slice(0, 5).map((student) => (
            <CommandItem
              key={student.id}
              value={`${student.name} ${student.id} ${student.program}`}
              onSelect={() => go(`/students?student=${student.id}`)}
            >
              {student.name}
              <span className="ml-auto text-[10px] text-muted-foreground">{student.id}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const [isDesktop, setIsDesktop] = React.useState(false);

  React.useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("nexus-sidebar") === "collapsed");
    } catch {
      // ignore
    }
  }, []);

  React.useEffect(() => {
    try {
      window.localStorage.setItem("nexus-sidebar", collapsed ? "collapsed" : "expanded");
    } catch {
      // ignore
    }
  }, [collapsed]);

  React.useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
        event.preventDefault();
        if (isDesktop) setCollapsed((prev) => !prev);
        else setMobileOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isDesktop]);

  const module = moduleForPath(pathname);
  const label = pageLabel(pathname);
  const QuickIcon = module
    ? (iconMap[module.quickAction.icon as NavIcon] ?? Sparkles)
    : Sparkles;

  return (
    <div className="min-h-screen bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden overflow-hidden border-r border-sidebar-border/70 bg-sidebar transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:block",
          collapsed ? "w-[76px]" : "w-[252px]",
        )}
      >
        <SidebarBody collapsed={collapsed} />
      </aside>

      <div
        className={cn(
          "transition-[padding] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          collapsed ? "lg:pl-[76px]" : "lg:pl-[252px]",
        )}
      >
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/70 bg-background/85 px-3 backdrop-blur-md sm:px-4">
          {/* One hamburger for every breakpoint: collapses to an icon rail
              on desktop, opens the drawer on mobile. Profile lives only in
              the header (UserMenu) — never in the sidebar. */}
          <HamburgerButton
            state={isDesktop ? (collapsed ? "rail" : "menu") : mobileOpen ? "close" : "menu"}
            expanded={isDesktop ? !collapsed : mobileOpen}
            label={
              isDesktop
                ? collapsed
                  ? "Expand sidebar · ⌘B"
                  : "Collapse sidebar to icon menu · ⌘B"
                : mobileOpen
                  ? "Close menu"
                  : "Open menu"
            }
            onClick={() =>
              isDesktop ? setCollapsed((prev) => !prev) : setMobileOpen((prev) => !prev)
            }
          />
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" className="w-[272px] p-0">
              <SheetHeader className="sr-only">
                <SheetTitle>Navigation</SheetTitle>
              </SheetHeader>
              <SidebarBody onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            onClick={() => setPaletteOpen(true)}
            aria-label="Search"
          >
            <Search className="size-4" />
          </Button>

          <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
            <Link href="/" className="text-muted-foreground transition-colors hover:text-foreground">
              Workspace
            </Link>
            <ChevronRight className="size-3 text-muted-foreground/50" />
            {module ? (
              <>
                <span
                  className={cn(
                    "max-w-[100px] truncate transition-colors hover:opacity-80",
                    accentTextMap[module.accent],
                  )}
                >
                  <RevealText key={module.key} text={module.name} stagger={12} />
                </span>
                <ChevronRight className="size-3 text-muted-foreground/50" />
              </>
            ) : null}
            <span className="truncate font-medium">
              <RevealText key={`${pathname}-${label}`} text={label} stagger={12} />
            </span>
            {module ? (
              <span
                className={cn(
                  "ml-1 hidden rounded-full px-1.5 py-0.5 text-[9px] font-semibold sm:inline",
                  accentChipMap[module.accent],
                )}
              >
                {module.code}
              </span>
            ) : null}
          </div>

          <div className="ml-auto flex items-center gap-1">
            {module ? (
              <Button
                key={module.href}
                asChild
                variant="outline"
                size="xs"
                className="animate-fade-up hidden md:inline-flex"
              >
                <Link href={module.quickAction.href}>
                  <QuickIcon className="size-3" /> {module.quickAction.label}
                </Link>
              </Button>
            ) : null}
            <button
              onClick={() => setPaletteOpen(true)}
              className="hidden h-8 items-center gap-2 rounded-lg border border-border/80 bg-muted/40 px-2.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted sm:flex"
            >
              <Search className="size-3.5" />
              <span className="hidden xl:inline">Search anything</span>
              <kbd className="ml-3 flex items-center gap-0.5 rounded border border-border bg-background px-1 py-0.5 text-[9px] font-medium">
                <CommandIcon className="size-2.5" /> K
              </kbd>
            </button>
            <StatusPill status="active" label="Live" className="hidden md:inline-flex" />
            <NotificationsMenu />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-4 lg:px-6 lg:py-5">
          <div key={pathname} className="animate-rise">
            {children}
          </div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}