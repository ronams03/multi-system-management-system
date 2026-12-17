export interface SystemNavItem {
  label: string;
  href: string;
  icon: string;
  exact?: boolean;
  hint?: string;
}

export interface ModuleMeta {
  key: "attendance" | "grading" | "enrollment" | "survey";
  name: string;
  fullName: string;
  code: string;
  accent: "ams" | "gms" | "ems" | "sms";
  href: string;
  image: string;
  blurb: string;
  nav: SystemNavItem[];
  quickAction: { label: string; href: string; icon: string };
}

// Hero images are self-hosted (public/images) so every page loads them from
// the same origin with zero external latency. They sit under a 92%-opacity
// gradient, so modest dimensions are indistinguishable on screen.
const unsplash = (id: string) => `/images/${id}.jpg`;

export const MODULES: Record<ModuleMeta["key"], ModuleMeta> = {
  attendance: {
    key: "attendance",
    name: "Attendance",
    fullName: "Attendance Management System",
    code: "AMS",
    accent: "ams",
    href: "/attendance",
    image: unsplash("photo-1580582932707-520aed937b7b"),
    blurb: "QR, biometric and manual presence tracking with live absence alerts.",
    nav: [
      { label: "Live register", href: "/attendance", icon: "attendance", exact: true, hint: "Mark today" },
      { label: "Roster & alerts", href: "/attendance/roster", icon: "students", hint: "Risk signals" },
      { label: "Session log", href: "/attendance/sessions", icon: "sessions", hint: "History" },
      { label: "Reports", href: "/attendance/reports", icon: "reports", hint: "Exports" },
    ],
    quickAction: { label: "Take attendance", href: "/attendance", icon: "scan" },
  },
  grading: {
    key: "grading",
    name: "Grading",
    fullName: "Grading Management System",
    code: "GMS",
    accent: "gms",
    href: "/grading",
    image: unsplash("photo-1434030216411-0b793f4b4173"),
    blurb: "Weighted gradebooks, rubric evaluation and transcript generation.",
    nav: [
      { label: "Gradebook", href: "/grading", icon: "grading", exact: true, hint: "Enter scores" },
      { label: "Assessments", href: "/grading/assessments", icon: "assessments", hint: "Weighting" },
      { label: "Transcripts", href: "/grading/transcripts", icon: "transcripts", hint: "Issue records" },
      { label: "Performance", href: "/grading/reports", icon: "analytics", hint: "Cohort view" },
    ],
    quickAction: { label: "New assessment", href: "/grading/assessments", icon: "plus" },
  },
  enrollment: {
    key: "enrollment",
    name: "Enrollment",
    fullName: "Enrollment Management System",
    code: "EMS",
    accent: "ems",
    href: "/enrollment",
    image: unsplash("photo-1523240795612-9a054b0db644"),
    blurb: "Applications, document checks, waitlists and capacity planning.",
    nav: [
      { label: "Pipeline", href: "/enrollment", icon: "enrollment", exact: true, hint: "Live intake" },
      { label: "Applications", href: "/enrollment/applications", icon: "students", hint: "Decisions" },
      { label: "Capacity", href: "/enrollment/capacity", icon: "capacity", hint: "Seats & waitlists" },
      { label: "Intake reports", href: "/enrollment/reports", icon: "reports", hint: "Demand" },
    ],
    quickAction: { label: "Review applications", href: "/enrollment/applications", icon: "check" },
  },
  survey: {
    key: "survey",
    name: "Surveys",
    fullName: "Survey Management System",
    code: "SMS",
    accent: "sms",
    href: "/survey",
    image: unsplash("photo-1517245386807-bb43f82c33c4"),
    blurb: "Course evaluations, sentiment analysis and conditional questionnaires.",
    nav: [
      { label: "Survey library", href: "/survey", icon: "survey", exact: true, hint: "All surveys" },
      { label: "Builder", href: "/survey/builder", icon: "builder", hint: "New survey" },
      { label: "Responses", href: "/survey/responses", icon: "responses", hint: "Inbox" },
      { label: "Templates", href: "/survey/templates", icon: "templates", hint: "Reuse" },
    ],
    quickAction: { label: "Create survey", href: "/survey/builder", icon: "plus" },
  },
};

export const HERO_IMAGES = {
  overview: unsplash("photo-1541339907198-e08756dedf3f"),
  analytics: unsplash("photo-1551288049-bebda4e38f71"),
  students: unsplash("photo-1522202176988-66273c2fd55f"),
  courses: unsplash("photo-1498243691581-b145c3f54a5a"),
  settings: unsplash("photo-1519389950473-47ba0277781c"),
};

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  accent?: "ams" | "gms" | "ems" | "sms";
}

export const NAV_SECTIONS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", href: "/", icon: "layout" },
      { label: "Analytics", href: "/analytics", icon: "analytics" },
    ],
  },
  {
    label: "Systems",
    items: [
      { label: "Attendance", href: "/attendance", icon: "attendance", accent: "ams" },
      { label: "Grading", href: "/grading", icon: "grading", accent: "gms" },
      { label: "Enrollment", href: "/enrollment", icon: "enrollment", accent: "ems" },
      { label: "Surveys", href: "/survey", icon: "survey", accent: "sms" },
    ],
  },
  {
    label: "Records",
    items: [
      { label: "Students", href: "/students", icon: "students" },
      { label: "Courses", href: "/courses", icon: "courses" },
      { label: "Reports", href: "/analytics#reports", icon: "reports" },
    ],
  },
];

export function moduleForPath(pathname: string): ModuleMeta | null {
  const match = Object.values(MODULES).find(
    (module) => pathname === module.href || pathname.startsWith(`${module.href}/`),
  );
  return match ?? null;
}