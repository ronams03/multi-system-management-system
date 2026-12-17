export type ModuleKey =
  | "overview"
  | "attendance"
  | "grading"
  | "enrollment"
  | "survey"
  | "analytics";

export type AttendanceStatus = "present" | "late" | "absent" | "excused";
export type AttendanceMethod = "qr" | "biometric" | "manual";

export type StudentStatus = "active" | "probation" | "applicant" | "graduated";

export interface Student {
  id: string;
  name: string;
  email: string;
  program: string;
  department: string;
  year: number;
  status: StudentStatus;
  gpa: number;
  attendanceRate: number;
  atRisk: boolean;
  enrolledCourseIds: string[];
  appliedAt: string;
  enrolledAt: string;
  location: string;
  avatarTone: number;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  instructor: string;
  department: string;
  credits: number;
  capacity: number;
  schedule: string;
  room: string;
  color: string;
}

export interface AttendanceRecord {
  id: string;
  courseId: string;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  method: AttendanceMethod;
}

export type AssessmentType =
  | "quiz"
  | "assignment"
  | "midterm"
  | "final"
  | "project"
  | "participation";

export interface Assessment {
  id: string;
  courseId: string;
  title: string;
  type: AssessmentType;
  weight: number;
  maxScore: number;
  dueDate: string;
}

export interface Grade {
  id: string;
  assessmentId: string;
  studentId: string;
  score: number;
}

export type ApplicationStage =
  | "submitted"
  | "documents"
  | "review"
  | "accepted"
  | "waitlisted"
  | "enrolled"
  | "rejected";

export interface Application {
  id: string;
  studentId: string;
  name: string;
  email: string;
  program: string;
  stage: ApplicationStage;
  submittedAt: string;
  score: number;
  documentsVerified: boolean;
  tuitionAssessed: number;
  notes?: string;
}

export type SurveyType =
  | "course-evaluation"
  | "instructor-feedback"
  | "satisfaction"
  | "early-alert";

export type SurveyStatus = "draft" | "active" | "closed";

export type QuestionType = "rating" | "nps" | "single" | "multi" | "text" | "scale";

export interface SurveyQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  required?: boolean;
  scaleMax?: number;
}

export interface Survey {
  id: string;
  title: string;
  description: string;
  type: SurveyType;
  status: SurveyStatus;
  courseId?: string;
  audience: string;
  questions: SurveyQuestion[];
  invited: number;
  responses: number;
  createdAt: string;
  closesAt: string;
}

export interface SurveyResponse {
  id: string;
  surveyId: string;
  submittedAt: string;
  segment: string;
  answers: Record<string, string | number | string[]>;
  reviewed?: boolean;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  module: ModuleKey | "system";
  target: string;
  at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  kind: "alert" | "info" | "success" | "warning";
  module: ModuleKey;
  at: string;
  read: boolean;
}

export interface TermInfo {
  name: string;
  start: string;
  end: string;
  currentWeek: number;
  totalWeeks: number;
}

export interface PlatformData {
  students: Student[];
  courses: Course[];
  attendance: AttendanceRecord[];
  assessments: Assessment[];
  grades: Grade[];
  applications: Application[];
  surveys: Survey[];
  responses: SurveyResponse[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  term: TermInfo;
  seededAt: string;
  /** Student IDs with an officially issued transcript (added after seed v4). */
  issuedTranscripts?: string[];
}