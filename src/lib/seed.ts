import type {
  Application,
  ApplicationStage,
  Assessment,
  AttendanceRecord,
  AttendanceStatus,
  AuditLog,
  Course,
  Grade,
  NotificationItem,
  PlatformData,
  Student,
  Survey,
  SurveyResponse,
} from "./types";
import { computeStudentGpa, studentAttendanceRate } from "./analytics";

export const DEMO_NOW = new Date("2026-12-17T09:00:00.000Z");

function mulberry32(seed: number) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(0x5eed1234);

function pick<T>(items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function randInt(min: number, max: number) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isoDate(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate(),
  ).padStart(2, "0")}`;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function lastWeekdays(count: number, end: Date) {
  const days: Date[] = [];
  const cursor = new Date(end);
  while (days.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) days.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return days.reverse();
}

function slug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .trim()
    .replace(/\s+/g, ".");
}

const FIRST_NAMES = [
  "Amara", "Noah", "Priya", "Mateo", "Sofia", "Liam", "Fatima", "Ethan", "Zara", "Lucas",
  "Aisha", "Oliver", "Maya", "Diego", "Chloe", "Omar", "Isabella", "Elijah", "Nyra", "Jonah",
  "Leila", "Caleb", "Anika", "Tomas", "Grace", "Yusuf", "Elena", "Hugo", "Mira", "Kai",
  "Nadia", "Oscar", "Imani", "Felix", "Sana", "Julian", "Ruth", "Adrian", "Keira", "Samir",
  "Lina", "Marco", "Audrey", "Theo", "Hana", "Ravi", "Clara", "Idris", "Nora", "Emeka",
  "Selin", "Arthur", "Dahlia", "Kofi", "Ingrid", "Rohan", "Camille", "Bastian", "Alina", "Tariq",
];

const LAST_NAMES = [
  "Okafor", "Bennett", "Sharma", "Rivera", "Marino", "Whitfield", "Hassan", "Cole", "Ahmed", "Silva",
  "Mensah", "Foster", "Kapoor", "Alvarez", "Novak", "Rahman", "Rossi", "Park", "Diallo", "Weber",
  "Haddad", "Nguyen", "Patel", "Costa", "Osei", "Ibrahim", "Petrov", "Moreau", "Lindqvist", "Tanaka",
  "Khan", "Bergström", "Owusu", "Vargas", "Bianchi", "Adeyemi", "Farouk", "Delgado", "Kovacs", "Mbeki",
];

const PROGRAMS = [
  { program: "B.Sc. Computer Science", department: "Computer Science" },
  { program: "BBA Business Administration", department: "Business" },
  { program: "B.Eng. Mechanical Engineering", department: "Engineering" },
  { program: "B.A. Psychology", department: "Psychology" },
  { program: "B.Sc. Data Science", department: "Data Science" },
  { program: "B.Arch Architecture", department: "Architecture" },
  { program: "B.Sc. Nursing", department: "Nursing" },
  { program: "B.A. Economics", department: "Economics" },
];

const LOCATIONS = [
  "Lagos, NG", "Austin, US", "Bengaluru, IN", "Bogotá, CO", "Milan, IT", "Manchester, UK",
  "Cairo, EG", "Chicago, US", "Dubai, AE", "São Paulo, BR", "Accra, GH", "Toronto, CA",
  "Delhi, IN", "Mexico City, MX", "Vienna, AT", "Tunis, TN", "Oslo, NO", "Seoul, KR",
];

const COURSE_SEED: Array<Omit<Course, "id">> = [
  { code: "CS-201", title: "Data Structures & Algorithms", instructor: "Dr. Elena Alvarez", department: "Computer Science", credits: 4, capacity: 42, schedule: "Mon · Wed · Fri · 09:00", room: "Bldg B · 204", color: "#2563eb" },
  { code: "CS-305", title: "Machine Learning Foundations", instructor: "Dr. Priya Sharma", department: "Computer Science", credits: 4, capacity: 36, schedule: "Tue · Thu · 11:00", room: "Bldg B · 311", color: "#7c3aed" },
  { code: "CS-101", title: "Introduction to Programming", instructor: "Prof. Marcus Cole", department: "Computer Science", credits: 3, capacity: 55, schedule: "Mon · Wed · 14:00", room: "Bldg A · 101", color: "#0ea5e9" },
  { code: "BUS-210", title: "Principles of Marketing", instructor: "Dr. Amara Mensah", department: "Business", credits: 3, capacity: 48, schedule: "Tue · Thu · 09:30", room: "Bldg C · 118", color: "#059669" },
  { code: "BUS-330", title: "Corporate Finance", instructor: "Prof. Daniel Foster", department: "Business", credits: 4, capacity: 40, schedule: "Mon · Wed · 10:30", room: "Bldg C · 220", color: "#0891b2" },
  { code: "MEC-240", title: "Thermodynamics", instructor: "Dr. Sofia Marino", department: "Engineering", credits: 4, capacity: 38, schedule: "Tue · Fri · 08:30", room: "Eng Lab · 6", color: "#ea580c" },
  { code: "PSY-150", title: "Introduction to Psychology", instructor: "Dr. Nadia Haddad", department: "Psychology", credits: 3, capacity: 60, schedule: "Mon · Wed · 13:00", room: "Bldg D · 004", color: "#db2777" },
  { code: "PSY-320", title: "Cognitive Neuroscience", instructor: "Prof. Leo Petrov", department: "Psychology", credits: 4, capacity: 30, schedule: "Thu · 15:00", room: "Bldg D · 210", color: "#c026d3" },
  { code: "DAT-210", title: "Applied Statistics", instructor: "Dr. Aisha Rahman", department: "Data Science", credits: 3, capacity: 44, schedule: "Tue · Thu · 10:00", room: "Bldg B · 105", color: "#4f46e5" },
  { code: "ARC-110", title: "Architectural Design Studio", instructor: "Prof. Ines Rossi", department: "Architecture", credits: 5, capacity: 24, schedule: "Mon · Thu · 09:00", room: "Studio 3", color: "#65a30d" },
  { code: "NUR-200", title: "Health Assessment", instructor: "Dr. Grace Owusu", department: "Nursing", credits: 4, capacity: 32, schedule: "Wed · Fri · 08:00", room: "Sim Lab · 2", color: "#0284c7" },
  { code: "ECO-201", title: "Microeconomics", instructor: "Dr. Hugo Lindqvist", department: "Economics", credits: 3, capacity: 50, schedule: "Mon · Wed · 11:30", room: "Bldg C · 105", color: "#d97706" },
];

const ASSESSMENT_TEMPLATE = [
  { title: "Quiz 01", type: "quiz" as const, weight: 10, maxScore: 20 },
  { title: "Assignment 01", type: "assignment" as const, weight: 20, maxScore: 50 },
  { title: "Midterm Exam", type: "midterm" as const, weight: 30, maxScore: 100 },
  { title: "Final Exam", type: "final" as const, weight: 40, maxScore: 100 },
];

function buildCourses(): Course[] {
  return COURSE_SEED.map((course) => ({
    ...course,
    id: course.code.toLowerCase(),
  }));
}

function buildStudents(): Student[] {
  const students: Student[] = [];
  for (let i = 0; i < 60; i++) {
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 7 + 3) % LAST_NAMES.length];
    const name = `${first} ${last}`;
    const program = PROGRAMS[i % PROGRAMS.length];
    students.push({
      id: `STU-${1001 + i}`,
      name,
      email: `${slug(name)}@nexus.edu`,
      program: program.program,
      department: program.department,
      year: (i % 4) + 1,
      status: "active",
      gpa: 0,
      attendanceRate: 0,
      atRisk: false,
      enrolledCourseIds: [],
      appliedAt: isoDate(addDays(DEMO_NOW, -(120 + (i % 60)))),
      enrolledAt: isoDate(addDays(DEMO_NOW, -(95 + (i % 40)))),
      location: LOCATIONS[i % LOCATIONS.length],
      avatarTone: i % 6,
    });
  }
  return students;
}

function enrollStudents(students: Student[], courses: Course[]) {
  const enrolledByCourse = new Map<string, number>();
  for (const student of students) {
    const target = randInt(4, 5);
    const pool = shuffle(courses.map((c) => c.id));
    for (const courseId of pool) {
      if (student.enrolledCourseIds.length >= target) break;
      const count = enrolledByCourse.get(courseId) ?? 0;
      const course = courses.find((c) => c.id === courseId)!;
      if (count >= course.capacity) continue;
      student.enrolledCourseIds.push(courseId);
      enrolledByCourse.set(courseId, count + 1);
    }
  }
}

export function buildSeedData(): PlatformData {
  const courses = buildCourses();
  const students = buildStudents();
  enrollStudents(students, courses);

  const assessments: Assessment[] = [];
  for (const course of courses) {
    ASSESSMENT_TEMPLATE.forEach((template, index) => {
      assessments.push({
        id: `${course.id}-a${index + 1}`,
        courseId: course.id,
        title: template.title,
        type: template.type,
        weight: template.weight,
        maxScore: template.maxScore,
        dueDate: isoDate(addDays(DEMO_NOW, -30 + index * 12)),
      });
    });
  }

  const grades: Grade[] = [];
  const abilities = new Map<string, number>();
  for (const student of students) {
    const lowPerformer = rng() < 0.16;
    abilities.set(
      student.id,
      lowPerformer ? 0.42 + rng() * 0.2 : 0.63 + rng() * 0.32,
    );
  }
  for (const assessment of assessments) {
    const roster = students.filter((s) => s.enrolledCourseIds.includes(assessment.courseId));
    for (const student of roster) {
      const ability = abilities.get(student.id) ?? 0.7;
      const ratio = Math.min(1, Math.max(0.32, ability + (rng() - 0.5) * 0.24));
      grades.push({
        id: `${assessment.id}-${student.id}`,
        assessmentId: assessment.id,
        studentId: student.id,
        score: Math.round(ratio * assessment.maxScore),
      });
    }
  }

  const sessions = lastWeekdays(12, DEMO_NOW);
  const attendance: AttendanceRecord[] = [];
  const attendancePropensity = new Map<string, number>();
  for (const student of students) {
    const low = rng() < 0.16;
    attendancePropensity.set(student.id, low ? 0.68 + rng() * 0.14 : 0.89 + rng() * 0.1);
  }
  for (const date of sessions) {
    for (const course of courses) {
      const roster = students.filter((s) => s.enrolledCourseIds.includes(course.id));
      for (const student of roster) {
        const propensity = attendancePropensity.get(student.id) ?? 0.9;
        let status: AttendanceStatus = "present";
        if (rng() >= propensity) {
          const roll = rng();
          status = roll < 0.55 ? "late" : roll < 0.88 ? "absent" : "excused";
        }
        const methodRoll = rng();
        attendance.push({
          id: `ATT-${isoDate(date)}-${course.id}-${student.id}`,
          courseId: course.id,
          studentId: student.id,
          date: isoDate(date),
          status,
          method: methodRoll < 0.58 ? "qr" : methodRoll < 0.86 ? "biometric" : "manual",
        });
      }
    }
  }

  const term = {
    name: "Fall Term 2026",
    start: "2026-09-01",
    end: "2026-12-20",
    currentWeek: 15,
    totalWeeks: 16,
  };

  const data: PlatformData = {
    students,
    courses,
    attendance,
    assessments,
    grades,
    applications: [],
    surveys: [],
    responses: [],
    auditLogs: [],
    notifications: [],
    term,
    seededAt: DEMO_NOW.toISOString(),
  };

  for (const student of students) {
    student.gpa = computeStudentGpa(data, student.id);
    student.attendanceRate = studentAttendanceRate(data, student.id);
    student.atRisk = student.gpa < 2.3 || student.attendanceRate < 80;
    student.status = student.gpa < 2.0 ? "probation" : "active";
  }

  data.applications = buildApplications();
  const surveys = buildSurveys();
  data.surveys = surveys;
  data.responses = buildResponses(surveys);
  for (const survey of surveys) {
    survey.responses = data.responses.filter((r) => r.surveyId === survey.id).length;
  }
  data.auditLogs = buildAuditLogs();
  data.notifications = buildNotifications(data);

  return data;
}

const APPLICATION_NAMES = [
  "Ravi Patel", "Camille Moreau", "Ethan Cole", "Zara Ahmed", "Lucas Silva", "Fatima Rahman",
  "Oscar Bergström", "Maya Kapoor", "Idris Diallo", "Clara Novak", "Samir Haddad", "Isabella Rossi",
  "Kofi Mensah", "Elena Petrov", "Noah Whitfield", "Sana Khan", "Diego Vargas", "Leila Farouk",
  "Julian Weber", "Nora Osei", "Hugo Costa", "Aisha Ibrahim", "Marco Bianchi", "Keira Tanaka",
  "Emeka Okafor", "Ingrid Lindqvist", "Theo Delgado", "Mira Kovacs", "Tariq Mbeki", "Audrey Foster",
  "Kai Nguyen", "Dahlia Park", "Bastian Marino", "Ruth Adeyemi", "Adrian Vasquez", "Alina Petrescu",
  "Rohan Sharma", "Chloe Bennett", "Felix Anders", "Imani Brown", "Yusuf Demir", "Elena Rossi",
  "Omar Farouk", "Grace Kim", "Noah Fischer", "Priya Nair",
];

const STAGE_PLAN: ApplicationStage[] = [
  ...Array(3).fill("submitted"),
  ...Array(5).fill("documents"),
  ...Array(6).fill("review"),
  ...Array(7).fill("accepted"),
  ...Array(5).fill("waitlisted"),
  ...Array(13).fill("enrolled"),
  ...Array(7).fill("rejected"),
];

function buildApplications(): Application[] {
  const stages = shuffle(STAGE_PLAN).slice(0, APPLICATION_NAMES.length);
  return stages.map((stage, index) => {
    const name = APPLICATION_NAMES[index % APPLICATION_NAMES.length];
    const program = PROGRAMS[(index * 3) % PROGRAMS.length];
    const stageOrder = ["submitted", "documents", "review", "accepted", "waitlisted", "enrolled", "rejected"];
    const stageIndex = stageOrder.indexOf(stage);
    return {
      id: `APP-${2401 + index}`,
      studentId: `APP-${2401 + index}`,
      name,
      email: `${slug(name)}@mail.com`,
      program: program.program,
      stage,
      submittedAt: isoDate(addDays(DEMO_NOW, -randInt(2, 58))),
      score: randInt(52, 99),
      documentsVerified: stageIndex >= 2,
      tuitionAssessed: 4200 + (index % 8) * 350,
      notes:
        stage === "waitlisted"
          ? "High demand — held for capacity review"
          : stage === "rejected"
            ? "Prerequisite requirement not met"
            : undefined,
    };
  });
}



function buildSurveys(): Survey[] {
  return [
    {
      id: "surv-1",
      title: "CS-201 Course Evaluation · Fall 2026",
      description:
        "End-of-term evaluation of Data Structures & Algorithms covering instruction, workload and learning outcomes.",
      type: "course-evaluation",
      status: "active",
      courseId: "cs-201",
      audience: "Enrolled students",
      invited: 24,
      responses: 0,
      createdAt: isoDate(addDays(DEMO_NOW, -6)),
      closesAt: isoDate(addDays(DEMO_NOW, 4)),
      questions: [
        { id: "surv-1-q1", type: "rating", prompt: "How would you rate the overall quality of this course?", required: true },
        { id: "surv-1-q2", type: "rating", prompt: "The instructor explained concepts clearly.", required: true },
        { id: "surv-1-q3", type: "single", prompt: "How challenging was the workload?", options: ["Too light", "Balanced", "Heavy", "Overwhelming"] },
        { id: "surv-1-q4", type: "multi", prompt: "Which resources were most helpful?", options: ["Lecture notes", "Lab sessions", "Office hours", "Textbook", "Peer study groups"] },
        { id: "surv-1-q5", type: "nps", prompt: "How likely are you to recommend this course to a peer?" },
        { id: "surv-1-q6", type: "text", prompt: "What is one thing that would improve this course?" },
      ],
    },
    {
      id: "surv-2",
      title: "Instructor Feedback · Dr. Alvarez",
      description:
        "Targeted feedback on teaching style, responsiveness and assessment clarity for continuous improvement.",
      type: "instructor-feedback",
      status: "active",
      courseId: "cs-201",
      audience: "Enrolled students",
      invited: 24,
      responses: 0,
      createdAt: isoDate(addDays(DEMO_NOW, -9)),
      closesAt: isoDate(addDays(DEMO_NOW, 2)),
      questions: [
        { id: "surv-2-q1", type: "rating", prompt: "The instructor was approachable and responsive.", required: true },
        { id: "surv-2-q2", type: "rating", prompt: "Assessment criteria were communicated clearly." },
        { id: "surv-2-q3", type: "single", prompt: "Which feedback format helped you most?", options: ["Written comments", "Verbal feedback", "Rubrics", "Peer review"] },
        { id: "surv-2-q4", type: "text", prompt: "Describe a moment where teaching made a difference for you." },
      ],
    },
    {
      id: "surv-3",
      title: "Campus Climate & Satisfaction 2026",
      description:
        "Annual institutional pulse survey on belonging, services and overall student experience.",
      type: "satisfaction",
      status: "active",
      audience: "All enrolled students",
      invited: 240,
      responses: 0,
      createdAt: isoDate(addDays(DEMO_NOW, -14)),
      closesAt: isoDate(addDays(DEMO_NOW, 9)),
      questions: [
        { id: "surv-3-q1", type: "rating", prompt: "Overall, how satisfied are you with your student experience?", required: true },
        { id: "surv-3-q2", type: "scale", prompt: "I feel a sense of belonging on campus.", scaleMax: 5 },
        { id: "surv-3-q3", type: "multi", prompt: "Which campus services do you use most?", options: ["Library", "Career centre", "Health & wellness", "Academic advising", "Sports facilities"] },
        { id: "surv-3-q4", type: "nps", prompt: "How likely are you to recommend Nexus University to a friend?" },
        { id: "surv-3-q5", type: "text", prompt: "What should the university prioritise next year?" },
      ],
    },
    {
      id: "surv-4",
      title: "Early-Alert Check-in · Probation Cohort",
      description:
        "Support check-in for students flagged by combined attendance and grade signals. Responses route to advisors.",
      type: "early-alert",
      status: "active",
      audience: "Flagged students",
      invited: 32,
      responses: 0,
      createdAt: isoDate(addDays(DEMO_NOW, -3)),
      closesAt: isoDate(addDays(DEMO_NOW, 6)),
      questions: [
        { id: "surv-4-q1", type: "rating", prompt: "How supported do you feel this term?", required: true },
        { id: "surv-4-q2", type: "single", prompt: "What is your biggest barrier right now?", options: ["Time management", "Financial stress", "Course difficulty", "Personal wellbeing", "Transport"] },
        { id: "surv-4-q3", type: "text", prompt: "What support would help you most over the next month?" },
      ],
    },
    {
      id: "surv-5",
      title: "Library Services Satisfaction",
      description:
        "Closed-cycle review of library spaces, digital resources and support hours.",
      type: "satisfaction",
      status: "closed",
      audience: "All enrolled students",
      invited: 180,
      responses: 0,
      createdAt: isoDate(addDays(DEMO_NOW, -48)),
      closesAt: isoDate(addDays(DEMO_NOW, -12)),
      questions: [
        { id: "surv-5-q1", type: "rating", prompt: "How satisfied are you with library services?", required: true },
        { id: "surv-5-q2", type: "multi", prompt: "Which resources did you use?", options: ["Study spaces", "E-journals", "Research support", "Print collection", "Workshops"] },
        { id: "surv-5-q3", type: "text", prompt: "Any suggestions for the library team?" },
      ],
    },
    {
      id: "surv-6",
      title: "First-Year Experience",
      description:
        "Draft survey exploring orientation, mentorship and early academic confidence for the incoming cohort.",
      type: "satisfaction",
      status: "draft",
      audience: "First-year students",
      invited: 140,
      responses: 0,
      createdAt: isoDate(addDays(DEMO_NOW, -1)),
      closesAt: isoDate(addDays(DEMO_NOW, 21)),
      questions: [
        { id: "surv-6-q1", type: "rating", prompt: "How prepared did orientation make you feel?", required: true },
        { id: "surv-6-q2", type: "single", prompt: "Have you connected with a mentor?", options: ["Yes, regularly", "Once or twice", "Not yet"] },
        { id: "surv-6-q3", type: "text", prompt: "What would have helped you settle in faster?" },
      ],
    },
  ];
}

const COMMENTS = [
  "More worked examples during lectures would really help.",
  "The lab sessions were the highlight — keep them weekly.",
  "Faster feedback on assignments would be valuable.",
  "Office hours are excellent; I never felt rushed.",
  "The workload spikes right before exams. Spread it out.",
  "Clear rubrics made grading feel fair and predictable.",
  "More real-world case studies, please.",
  "The pace was good, but recordings would help revision.",
  "I appreciated the peer study groups and would join again.",
  "Tutorials should be smaller so questions get answered.",
  "Strong teaching — explanations are patient and clear.",
  "Better lab equipment would improve the practical sessions.",
  "Career services should be promoted earlier in the term.",
  "More affordable meal options on campus.",
  "The library needs more quiet study seats during exams.",
  "Advisors are helpful but hard to book at short notice.",
  "Mental health support hours should extend into evenings.",
  "Transport between campuses is the main challenge.",
  "More scholarship transparency would reduce stress.",
  "I would like more one-on-one time with my advisor.",
];

function buildResponses(surveys: Survey[]): SurveyResponse[] {
  const counts: Record<string, number> = {
    "surv-1": 19,
    "surv-2": 16,
    "surv-3": 148,
    "surv-4": 24,
    "surv-5": 97,
  };
  const segmentPools: Record<string, string[]> = {
    "surv-1": ["Year 1", "Year 2", "Year 3", "Year 4"],
    "surv-2": ["Year 1", "Year 2", "Year 3", "Year 4"],
    "surv-3": ["Year 1", "Year 2", "Year 3", "Year 4", "Graduate"],
    "surv-4": ["Probation", "Low attendance", "Academic warning"],
    "surv-5": ["Undergraduate", "Graduate", "Faculty"],
  };
  const responses: SurveyResponse[] = [];
  for (const survey of surveys) {
    const count = counts[survey.id] ?? 0;
    if (count === 0) continue;
    const pool = segmentPools[survey.id] ?? ["Undergraduate"];
    for (let i = 0; i < count; i++) {
      const answers: Record<string, string | number | string[]> = {};
      for (const question of survey.questions) {
        answers[question.id] = answerFor(question);
      }
      responses.push({
        id: `${survey.id}-r${i + 1}`,
        surveyId: survey.id,
        submittedAt: isoDate(addDays(DEMO_NOW, -randInt(0, 10))),
        segment: pool[(i * 3) % pool.length],
        answers,
      });
    }
  }
  return responses;
}

function answerFor(question: Survey["questions"][number]): string | number | string[] {
  switch (question.type) {
    case "rating":
      return pick([5, 5, 5, 4, 4, 4, 4, 3, 3, 2]);
    case "scale":
      return pick([5, 5, 4, 4, 4, 3, 3, 2, 5]);
    case "nps":
      return pick([10, 10, 9, 9, 8, 8, 8, 7, 7, 6, 5, 10, 9]);
    case "single":
      return question.options ? pick(question.options) : "N/A";
    case "multi": {
      const options = shuffle(question.options ?? []);
      return options.slice(0, randInt(1, Math.min(3, options.length)));
    }
    case "text":
      return pick(COMMENTS);
    default:
      return "";
  }
}

function buildAuditLogs(): AuditLog[] {
  const entries: Array<[string, string, AuditLog["module"], string]> = [
    ["Dr. Elena Alvarez", "Recorded attendance for CS-201", "attendance", "24 students · Present"],
    ["Registrar Office", "Approved application", "enrollment", "APP-2416 · Maya Kapoor"],
    ["Prof. Daniel Foster", "Published midterm grades", "grading", "BUS-330 · 38 records"],
    ["Dr. Priya Sharma", "Created survey", "survey", "Early-Alert Check-in"],
    ["System", "Nightly analytics aggregation completed", "analytics", "Warehouse sync · 4 systems"],
    ["Dr. Nadia Haddad", "Updated attendance policy flag", "attendance", "PSY-150 · Late threshold"],
    ["Registrar Office", "Moved candidate to waitlist", "enrollment", "APP-2431 · Omar Farouk"],
    ["Dr. Elena Alvarez", "Submitted grade change", "grading", "STU-1042 · Midterm Exam"],
    ["System", "Enrollment roster propagated", "enrollment", "CS-201 → attendance + gradebook"],
    ["Dr. Aisha Rahman", "Closed survey cycle", "survey", "Library Services Satisfaction"],
    ["Prof. Ines Rossi", "Bulk-marked attendance", "attendance", "ARC-110 · Studio session"],
    ["System", "Flagged 6 at-risk students", "analytics", "Combined signal · GPA + attendance"],
    ["Dr. Sofia Marino", "Imported biometric check-ins", "attendance", "MEC-240 · 31 records"],
    ["Admissions", "Verified applicant documents", "enrollment", "APP-2407 · Clara Novak"],
    ["Dr. Grace Owusu", "Opened new assessment", "grading", "NUR-200 · Clinical Skills"],
    ["System", "Survey invitations dispatched", "survey", "Campus Climate · 240 recipients"],
    ["Dr. Hugo Lindqvist", "Adjusted grade weights", "grading", "ECO-201 · Final Exam 40%"],
    ["Registrar Office", "Enrolled accepted student", "enrollment", "APP-2422 · Aisha Ibrahim"],
    ["Prof. Marcus Cole", "Marked late arrivals", "attendance", "CS-101 · 5 records"],
    ["System", "Webhook delivered", "system", "LMS · grade.updated"],
    ["Dr. Amara Mensah", "Added survey question", "survey", "Instructor Feedback · Open text"],
    ["Dean's Office", "Exported cross-system report", "analytics", "Attendance × GPA · Fall 2026"],
    ["System", "Audit log archived", "system", "12,480 entries"],
    ["Dr. Elena Alvarez", "Marked attendance via QR", "attendance", "CS-201 · 22 present"],
  ];
  return entries.map(([actor, action, module, target], index) => ({
    id: `LOG-${9000 + index}`,
    actor,
    action,
    module,
    target,
    at: new Date(DEMO_NOW.getTime() - index * 37 * 60 * 1000).toISOString(),
  }));
}

function buildNotifications(data: PlatformData): NotificationItem[] {
  const atRisk = data.students.filter((s) => s.atRisk).length;
  const pending = data.applications.filter((a) => ["submitted", "documents", "review"].includes(a.stage)).length;
  return [
    {
      id: "n1",
      title: `${atRisk} students flagged at-risk`,
      detail: "Combined attendance and grade signals crossed the intervention threshold.",
      kind: "alert",
      module: "analytics",
      at: new Date(DEMO_NOW.getTime() - 18 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: "n2",
      title: "CS-201 attendance below target",
      detail: "Today's session closed at 86% — 4 absences recorded.",
      kind: "warning",
      module: "attendance",
      at: new Date(DEMO_NOW.getTime() - 55 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: "n3",
      title: `${pending} applications need review`,
      detail: "Admissions queue has grown since the early-decision window opened.",
      kind: "info",
      module: "enrollment",
      at: new Date(DEMO_NOW.getTime() - 2 * 60 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: "n4",
      title: "Midterm grades published",
      detail: "BUS-330 gradebook was released to 38 students.",
      kind: "success",
      module: "grading",
      at: new Date(DEMO_NOW.getTime() - 5 * 60 * 60 * 1000).toISOString(),
      read: true,
    },
    {
      id: "n5",
      title: "Surveys closing this week",
      detail: "Instructor Feedback closes in 2 days; CS-201 Course Evaluation in 4 days.",
      kind: "warning",
      module: "survey",
      at: new Date(DEMO_NOW.getTime() - 8 * 60 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: "n6",
      title: "Enrollment capacity reached",
      detail: "ARC-110 is at 96% capacity. Waitlist has 5 candidates.",
      kind: "warning",
      module: "enrollment",
      at: new Date(DEMO_NOW.getTime() - 26 * 60 * 60 * 1000).toISOString(),
      read: true,
    },
  ];
}

export const INITIAL_DATA = buildSeedData();