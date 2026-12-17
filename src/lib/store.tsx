"use client";

import * as React from "react";
import type {
  Application,
  ApplicationStage,
  Assessment,
  AssessmentType,
  AttendanceMethod,
  Course,
  AttendanceStatus,
  NotificationItem,
  PlatformData,
  QuestionType,
  Student,
  Survey,
  SurveyStatus,
  SurveyType,
  TermInfo,
} from "./types";
import { INITIAL_DATA } from "./seed";
import { computeStudentGpa, studentAttendanceRate } from "./analytics";

const STORAGE_KEY = "nexus-edu-platform";
const STORAGE_VERSION = 4;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export function latestSessionDate(data: PlatformData) {
  const dates = data.attendance.map((r) => r.date).sort();
  return dates[dates.length - 1] ?? "2026-12-17";
}

function recomputeStudent(data: PlatformData, studentId: string) {
  const student = data.students.find((s) => s.id === studentId);
  if (!student) return;
  student.gpa = computeStudentGpa(data, studentId);
  student.attendanceRate = studentAttendanceRate(data, studentId);
  const hasGrades = data.grades.some((g) => g.studentId === studentId);
  if (hasGrades) {
    student.atRisk = student.gpa < 2.3 || student.attendanceRate < 80;
    student.status = student.gpa < 2.0 ? "probation" : "active";
  }
}

function pushAudit(
  data: PlatformData,
  action: string,
  target: string,
  module: PlatformData["auditLogs"][number]["module"],
  actor = "You",
) {
  const at = new Date().toISOString();
  data.auditLogs.unshift({
    id: uid("LOG"),
    actor,
    action,
    module,
    target,
    at,
  });
  data.auditLogs = data.auditLogs.slice(0, 120);
  const notification: NotificationItem = {
    id: uid("N"),
    title: action,
    detail: target,
    kind: module === "attendance" || module === "grading" ? "info" : "success",
    module: module === "system" ? "overview" : module,
    at,
    read: false,
  };
  data.notifications = [notification, ...data.notifications].slice(0, 30);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function nextStudentId(data: PlatformData) {
  let max = 1000;
  for (const student of data.students) {
    const match = /STU-(\d+)/.exec(student.id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `STU-${max + 1}`;
}

function departmentForProgram(program: string) {
  const cleaned = program.replace(/^(B\.?(Sc|Eng|A|Com)?\.?|M\.?(Sc|A)?\.?|BBA|MBA|PhD)\s+/i, "").trim();
  return cleaned.length > 1 ? cleaned : "General Studies";
}

export interface MarkAttendanceInput {
  courseId: string;
  studentId: string;
  status: AttendanceStatus;
  method?: AttendanceMethod;
  date?: string;
}

export interface BulkMarkInput {
  courseId: string;
  date?: string;
  status: AttendanceStatus;
  method?: AttendanceMethod;
  studentIds?: string[];
}

export interface RegisterApplicationInput {
  name: string;
  email: string;
  program: string;
}

export interface CreateSurveyInput {
  title: string;
  description: string;
  type: SurveyType;
  audience: string;
  invited: number;
  closesAt: string;
  courseId?: string;
  questions: Array<{
    type: QuestionType;
    prompt: string;
    options?: string[];
    required?: boolean;
    scaleMax?: number;
  }>;
}

export interface CreateAssessmentInput {
  courseId: string;
  title: string;
  type: AssessmentType;
  weight: number;
  maxScore: number;
  dueDate: string;
}

interface DataContextValue {
  data: PlatformData;
  hydrated: boolean;
  sessionDate: string;
  resetData: () => void;
  markAttendance: (input: MarkAttendanceInput) => void;
  bulkMark: (input: BulkMarkInput) => void;
  submitGrade: (input: { assessmentId: string; studentId: string; score: number }) => void;
  createAssessment: (input: CreateAssessmentInput) => Assessment;
  advanceApplication: (id: string, stage: ApplicationStage) => void;
  registerApplication: (input: RegisterApplicationInput) => Application;
  updateSurveyStatus: (id: string, status: SurveyStatus) => void;
  createSurvey: (input: CreateSurveyInput) => Survey;
  submitSurveyResponse: (
    input: { surveyId: string; segment: string; answers: Record<string, string | number | string[]> },
  ) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateStudent: (id: string, patch: Partial<Student>) => void;
  updateTerm: (patch: Partial<TermInfo>) => void;
  createCourse: (input: Omit<Course, "id">) => Course;
  updateCourse: (id: string, patch: Partial<Course>) => void;
  deleteCourse: (id: string) => void;
  createStudent: (input: {
    name: string;
    email: string;
    program: string;
    department: string;
    year: number;
    enrolledCourseIds?: string[];
  }) => Student;
  deleteStudent: (id: string) => void;
  updateAssessment: (id: string, patch: Partial<Assessment>) => void;
  deleteAssessment: (id: string) => void;
  updateApplication: (id: string, patch: Partial<Application>) => void;
  deleteApplication: (id: string) => void;
  deleteSurvey: (id: string) => void;
  markResponseReviewed: (id: string, reviewed: boolean) => void;
  issueTranscript: (studentId: string) => boolean;
  addNotification: (input: {
    title: string;
    detail: string;
    kind: NotificationItem["kind"];
    module: NotificationItem["module"];
  }) => void;
}

const DataContext = React.createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = React.useState<PlatformData>(() => clone(INITIAL_DATA));
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { version: number; data: PlatformData };
        if (parsed.version === STORAGE_VERSION && parsed.data?.students?.length) {
          setData(parsed.data);
        }
      }
    } catch {
      // ignore corrupt storage
    } finally {
      setHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, data }));
    } catch {
      // storage quota exceeded — non-fatal for the demo
    }
  }, [data, hydrated]);

  const mutate = React.useCallback((recipe: (draft: PlatformData) => void) => {
    setData((prev) => {
      const next = clone(prev);
      recipe(next);
      return next;
    });
  }, []);

  const markAttendance = React.useCallback(
    (input: MarkAttendanceInput) => {
      mutate((draft) => {
        const date = input.date ?? latestSessionDate(draft);
        const existing = draft.attendance.find(
          (r) =>
            r.courseId === input.courseId &&
            r.studentId === input.studentId &&
            r.date === date,
        );
        if (existing) {
          existing.status = input.status;
          if (input.method) existing.method = input.method;
        } else {
          draft.attendance.push({
            id: uid("ATT"),
            courseId: input.courseId,
            studentId: input.studentId,
            date,
            status: input.status,
            method: input.method ?? "manual",
          });
        }
        recomputeStudent(draft, input.studentId);
        const student = draft.students.find((s) => s.id === input.studentId);
        const course = draft.courses.find((c) => c.id === input.courseId);
        pushAudit(
          draft,
          `Marked ${input.status} · ${student?.name ?? input.studentId}`,
          `${course?.code ?? input.courseId} · ${date}`,
          "attendance",
          "Faculty",
        );
      });
    },
    [mutate],
  );

  const bulkMark = React.useCallback(
    (input: BulkMarkInput) => {
      mutate((draft) => {
        const date = input.date ?? latestSessionDate(draft);
        const roster = draft.students.filter(
          (s) =>
            s.enrolledCourseIds.includes(input.courseId) &&
            (!input.studentIds || input.studentIds.includes(s.id)),
        );
        for (const student of roster) {
          const existing = draft.attendance.find(
            (r) =>
              r.courseId === input.courseId &&
              r.studentId === student.id &&
              r.date === date,
          );
          if (existing) {
            existing.status = input.status;
            existing.method = input.method ?? existing.method;
          } else {
            draft.attendance.push({
              id: uid("ATT"),
              courseId: input.courseId,
              studentId: student.id,
              date,
              status: input.status,
              method: input.method ?? "manual",
            });
          }
          recomputeStudent(draft, student.id);
        }
        const course = draft.courses.find((c) => c.id === input.courseId);
        pushAudit(
          draft,
          `Bulk-marked ${roster.length} students ${input.status}`,
          `${course?.code ?? input.courseId} · ${date}`,
          "attendance",
          "Faculty",
        );
      });
    },
    [mutate],
  );

  const submitGrade = React.useCallback(
    (input: { assessmentId: string; studentId: string; score: number }) => {
      mutate((draft) => {
        const assessment = draft.assessments.find((a) => a.id === input.assessmentId);
        if (!assessment) return;
        const score = Math.max(0, Math.min(assessment.maxScore, Math.round(input.score)));
        const existing = draft.grades.find(
          (g) => g.assessmentId === input.assessmentId && g.studentId === input.studentId,
        );
        if (existing) existing.score = score;
        else {
          draft.grades.push({
            id: uid("GRD"),
            assessmentId: input.assessmentId,
            studentId: input.studentId,
            score,
          });
        }
        recomputeStudent(draft, input.studentId);
        const student = draft.students.find((s) => s.id === input.studentId);
        pushAudit(
          draft,
          `Recorded grade · ${score}/${assessment.maxScore}`,
          `${assessment.title} · ${student?.name ?? input.studentId}`,
          "grading",
          "Faculty",
        );
      });
    },
    [mutate],
  );

  const createAssessment = React.useCallback(
    (input: CreateAssessmentInput) => {
      const assessment: Assessment = {
        id: uid("ASM"),
        courseId: input.courseId,
        title: input.title,
        type: input.type,
        weight: input.weight,
        maxScore: input.maxScore,
        dueDate: input.dueDate,
      };
      mutate((draft) => {
        draft.assessments.push(assessment);
        const course = draft.courses.find((c) => c.id === input.courseId);
        pushAudit(
          draft,
          `Created assessment · ${input.title}`,
          `${course?.code ?? input.courseId} · ${input.weight}% weight`,
          "grading",
          "Faculty",
        );
      });
      return assessment;
    },
    [mutate],
  );

  const advanceApplication = React.useCallback(
    (id: string, stage: ApplicationStage) => {
      mutate((draft) => {
        const application = draft.applications.find((a) => a.id === id);
        if (!application) return;
        application.stage = stage;
        if (["review", "accepted", "enrolled", "waitlisted"].includes(stage)) {
          application.documentsVerified = true;
        }
        // Enrollment propagates: create (or link) the student record so the
        // new student immediately appears in Students, Attendance and Grading.
        let createdNote = "";
        if (stage === "enrolled") {
          let student = draft.students.find(
            (s) => s.email.toLowerCase() === application.email.toLowerCase(),
          );
          if (!student) {
            student = {
              id: nextStudentId(draft),
              name: application.name,
              email: application.email,
              program: application.program,
              department: departmentForProgram(application.program),
              year: 1,
              status: "active",
              gpa: 0,
              attendanceRate: 100,
              atRisk: false,
              enrolledCourseIds: [],
              appliedAt: application.submittedAt,
              enrolledAt: todayStr(),
              location: "Main campus",
              avatarTone: draft.students.length % 8,
            };
            draft.students.unshift(student);
            createdNote = `Student record ${student.id} created`;
          }
          application.studentId = student.id;
        }
        pushAudit(
          draft,
          stage === "enrolled" && createdNote ? `Enrolled · ${createdNote}` : `Application moved to ${stage}`,
          `${application.id} · ${application.name}`,
          "enrollment",
          "Admissions",
        );
      });
    },
    [mutate],
  );

  const registerApplication = React.useCallback(
    (input: RegisterApplicationInput) => {
      const application: Application = {
        id: uid("APP"),
        studentId: uid("APP"),
        name: input.name,
        email: input.email,
        program: input.program,
        stage: "submitted",
        submittedAt: new Date().toISOString().slice(0, 10),
        score: 0,
        documentsVerified: false,
        tuitionAssessed: 5200,
      };
      mutate((draft) => {
        draft.applications.unshift(application);
        pushAudit(
          draft,
          "New application received",
          `${application.id} · ${application.name}`,
          "enrollment",
          "Admissions",
        );
      });
      return application;
    },
    [mutate],
  );

  const updateSurveyStatus = React.useCallback(
    (id: string, status: SurveyStatus) => {
      mutate((draft) => {
        const survey = draft.surveys.find((s) => s.id === id);
        if (!survey) return;
        survey.status = status;
        pushAudit(
          draft,
          `Survey ${status === "active" ? "launched" : status}`,
          survey.title,
          "survey",
          "Survey Admin",
        );
      });
    },
    [mutate],
  );

  const createSurvey = React.useCallback(
    (input: CreateSurveyInput) => {
      const survey: Survey = {
        id: uid("SURV"),
        title: input.title,
        description: input.description,
        type: input.type,
        status: "draft",
        audience: input.audience,
        invited: input.invited,
        responses: 0,
        createdAt: new Date().toISOString().slice(0, 10),
        closesAt: input.closesAt,
        courseId: input.courseId,
        questions: input.questions.map((q, index) => ({
          id: `${uid("Q")}-${index}`,
          type: q.type,
          prompt: q.prompt,
          options: q.options,
          required: q.required,
          scaleMax: q.scaleMax,
        })),
      };
      mutate((draft) => {
        draft.surveys.unshift(survey);
        pushAudit(draft, "Survey created", survey.title, "survey", "Survey Admin");
      });
      return survey;
    },
    [mutate],
  );

  const submitSurveyResponse = React.useCallback(
    (input: {
      surveyId: string;
      segment: string;
      answers: Record<string, string | number | string[]>;
    }) => {
      mutate((draft) => {
        const survey = draft.surveys.find((s) => s.id === input.surveyId);
        if (!survey) return;
        draft.responses.push({
          id: uid("RESP"),
          surveyId: input.surveyId,
          submittedAt: new Date().toISOString(),
          segment: input.segment,
          answers: input.answers,
        });
        survey.responses += 1;
        pushAudit(
          draft,
          "Survey response collected",
          `${survey.title} · ${input.segment}`,
          "survey",
          "Respondent",
        );
      });
    },
    [mutate],
  );

  const markNotificationRead = React.useCallback(
    (id: string) => {
      mutate((draft) => {
        const notification = draft.notifications.find((n) => n.id === id);
        if (notification) notification.read = true;
      });
    },
    [mutate],
  );

  const markAllNotificationsRead = React.useCallback(() => {
    mutate((draft) => {
      for (const notification of draft.notifications) notification.read = true;
    });
  }, [mutate]);

  const updateStudent = React.useCallback(
    (id: string, patch: Partial<Student>) => {
      mutate((draft) => {
        const student = draft.students.find((s) => s.id === id);
        if (!student) return;
        Object.assign(student, patch);
        pushAudit(draft, "Student record updated", student.name, "enrollment", "Registrar");
      });
    },
    [mutate],
  );

  const updateTerm = React.useCallback(
    (patch: Partial<TermInfo>) => {
      mutate((draft) => {
        draft.term = { ...draft.term, ...patch };
        pushAudit(draft, "Academic term updated", draft.term.name, "system", "Registrar");
      });
    },
    [mutate],
  );

  const createCourse = React.useCallback(
    (input: Omit<Course, "id">) => {
      const course: Course = { ...input, id: uid("CRS") };
      mutate((draft) => {
        draft.courses.push(course);
        pushAudit(draft, `Course created · ${course.code}`, course.title, "system", "Registrar");
      });
      return course;
    },
    [mutate],
  );

  const updateCourse = React.useCallback(
    (id: string, patch: Partial<Course>) => {
      mutate((draft) => {
        const course = draft.courses.find((c) => c.id === id);
        if (!course) return;
        Object.assign(course, patch);
        pushAudit(draft, `Course updated · ${course.code}`, course.title, "system", "Registrar");
      });
    },
    [mutate],
  );

  const deleteCourse = React.useCallback(
    (id: string) => {
      mutate((draft) => {
        const course = draft.courses.find((c) => c.id === id);
        if (!course) return;
        const affected = draft.students.filter((s) => s.enrolledCourseIds.includes(id)).map((s) => s.id);
        draft.courses = draft.courses.filter((c) => c.id !== id);
        for (const student of draft.students) {
          student.enrolledCourseIds = student.enrolledCourseIds.filter((cid) => cid !== id);
        }
        const removedAssessments = new Set(
          draft.assessments.filter((a) => a.courseId === id).map((a) => a.id),
        );
        draft.assessments = draft.assessments.filter((a) => a.courseId !== id);
        draft.grades = draft.grades.filter((g) => !removedAssessments.has(g.assessmentId));
        draft.attendance = draft.attendance.filter((r) => r.courseId !== id);
        for (const survey of draft.surveys) {
          if (survey.courseId === id) survey.courseId = undefined;
        }
        for (const studentId of affected) recomputeStudent(draft, studentId);
        pushAudit(draft, `Course deleted · ${course.code}`, course.title, "system", "Registrar");
      });
    },
    [mutate],
  );

  const createStudent = React.useCallback(
    (input: {
      name: string;
      email: string;
      program: string;
      department: string;
      year: number;
      enrolledCourseIds?: string[];
    }) => {
      const student: Student = {
        id: nextStudentId(data),
        name: input.name,
        email: input.email,
        program: input.program,
        department: input.department,
        year: input.year,
        status: "active",
        gpa: 0,
        attendanceRate: 100,
        atRisk: false,
        enrolledCourseIds: input.enrolledCourseIds ?? [],
        appliedAt: todayStr(),
        enrolledAt: todayStr(),
        location: "Main campus",
        avatarTone: data.students.length % 8,
      };
      mutate((draft) => {
        draft.students.unshift(student);
        pushAudit(draft, "Student created", `${student.id} · ${student.name}`, "enrollment", "Registrar");
      });
      return student;
    },
    [data, mutate],
  );

  const deleteStudent = React.useCallback(
    (id: string) => {
      mutate((draft) => {
        const student = draft.students.find((s) => s.id === id);
        if (!student) return;
        draft.students = draft.students.filter((s) => s.id !== id);
        draft.attendance = draft.attendance.filter((r) => r.studentId !== id);
        draft.grades = draft.grades.filter((g) => g.studentId !== id);
        pushAudit(draft, "Student withdrawn", `${student.id} · ${student.name}`, "enrollment", "Registrar");
      });
    },
    [mutate],
  );

  const updateAssessment = React.useCallback(
    (id: string, patch: Partial<Assessment>) => {
      mutate((draft) => {
        const assessment = draft.assessments.find((a) => a.id === id);
        if (!assessment) return;
        Object.assign(assessment, patch);
        const affected = new Set(
          draft.grades.filter((g) => g.assessmentId === id).map((g) => g.studentId),
        );
        for (const studentId of affected) recomputeStudent(draft, studentId);
        pushAudit(draft, `Assessment updated · ${assessment.title}`, assessment.title, "grading", "Faculty");
      });
    },
    [mutate],
  );

  const deleteAssessment = React.useCallback(
    (id: string) => {
      mutate((draft) => {
        const assessment = draft.assessments.find((a) => a.id === id);
        if (!assessment) return;
        const affected = new Set(
          draft.grades.filter((g) => g.assessmentId === id).map((g) => g.studentId),
        );
        draft.assessments = draft.assessments.filter((a) => a.id !== id);
        draft.grades = draft.grades.filter((g) => g.assessmentId !== id);
        for (const studentId of affected) recomputeStudent(draft, studentId);
        pushAudit(draft, `Assessment deleted · ${assessment.title}`, assessment.title, "grading", "Faculty");
      });
    },
    [mutate],
  );

  const updateApplication = React.useCallback(
    (id: string, patch: Partial<Application>) => {
      mutate((draft) => {
        const application = draft.applications.find((a) => a.id === id);
        if (!application) return;
        Object.assign(application, patch);
        pushAudit(draft, "Application updated", `${application.id} · ${application.name}`, "enrollment", "Admissions");
      });
    },
    [mutate],
  );

  const deleteApplication = React.useCallback(
    (id: string) => {
      mutate((draft) => {
        const application = draft.applications.find((a) => a.id === id);
        if (!application) return;
        draft.applications = draft.applications.filter((a) => a.id !== id);
        pushAudit(draft, "Application withdrawn", `${application.id} · ${application.name}`, "enrollment", "Admissions");
      });
    },
    [mutate],
  );

  const deleteSurvey = React.useCallback(
    (id: string) => {
      mutate((draft) => {
        const survey = draft.surveys.find((s) => s.id === id);
        if (!survey) return;
        draft.surveys = draft.surveys.filter((s) => s.id !== id);
        draft.responses = draft.responses.filter((r) => r.surveyId !== id);
        pushAudit(draft, "Survey deleted", survey.title, "survey", "Survey Admin");
      });
    },
    [mutate],
  );

  const markResponseReviewed = React.useCallback(
    (id: string, reviewed: boolean) => {
      mutate((draft) => {
        const response = draft.responses.find((r) => r.id === id);
        if (response) response.reviewed = reviewed;
      });
    },
    [mutate],
  );

  const issueTranscript = React.useCallback(
    (studentId: string) => {
      const already = (data.issuedTranscripts ?? []).includes(studentId);
      if (already) return false;
      mutate((draft) => {
        draft.issuedTranscripts = draft.issuedTranscripts ?? [];
        if (!draft.issuedTranscripts.includes(studentId)) draft.issuedTranscripts.push(studentId);
        const student = draft.students.find((s) => s.id === studentId);
        pushAudit(
          draft,
          "Transcript issued",
          `${studentId} · ${student?.name ?? ""} · GPA ${(student?.gpa ?? 0).toFixed(2)}`,
          "grading",
          "Registrar",
        );
      });
      return true;
    },
    [data, mutate],
  );

  const addNotification = React.useCallback(
    (input: {
      title: string;
      detail: string;
      kind: NotificationItem["kind"];
      module: NotificationItem["module"];
    }) => {
      mutate((draft) => {
        draft.notifications = [
          { id: uid("N"), ...input, at: new Date().toISOString(), read: false },
          ...draft.notifications,
        ].slice(0, 30);
      });
    },
    [mutate],
  );

  const resetData = React.useCallback(() => {
    setData(clone(INITIAL_DATA));
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // noop
    }
  }, []);

  const sessionDate = React.useMemo(() => latestSessionDate(data), [data]);

  const value = React.useMemo<DataContextValue>(
    () => ({
      data,
      hydrated,
      sessionDate,
      resetData,
      markAttendance,
      bulkMark,
      submitGrade,
      createAssessment,
      advanceApplication,
      registerApplication,
      updateSurveyStatus,
      createSurvey,
      submitSurveyResponse,
      markNotificationRead,
      markAllNotificationsRead,
      updateStudent,
      updateTerm,
      createCourse,
      updateCourse,
      deleteCourse,
      createStudent,
      deleteStudent,
      updateAssessment,
      deleteAssessment,
      updateApplication,
      deleteApplication,
      deleteSurvey,
      markResponseReviewed,
      issueTranscript,
      addNotification,
    }),
    [
      data,
      hydrated,
      sessionDate,
      resetData,
      markAttendance,
      bulkMark,
      submitGrade,
      createAssessment,
      advanceApplication,
      registerApplication,
      updateSurveyStatus,
      createSurvey,
      submitSurveyResponse,
      markNotificationRead,
      markAllNotificationsRead,
      updateStudent,
      updateTerm,
      createCourse,
      updateCourse,
      deleteCourse,
      createStudent,
      deleteStudent,
      updateAssessment,
      deleteAssessment,
      updateApplication,
      deleteApplication,
      deleteSurvey,
      markResponseReviewed,
      issueTranscript,
      addNotification,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = React.useContext(DataContext);
  if (!context) throw new Error("useData must be used within DataProvider");
  return context;
}