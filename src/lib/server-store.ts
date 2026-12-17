import type {
  Application,
  ApplicationStage,
  Assessment,
  AttendanceMethod,
  AttendanceStatus,
  Grade,
  PlatformData,
  QuestionType,
  Student,
  Survey,
  SurveyResponse,
} from "./types";
import { INITIAL_DATA } from "./seed";
import { computeStudentGpa, studentAttendanceRate } from "./analytics";

let cache: PlatformData | null = null;

export function serverData(): PlatformData {
  if (!cache) cache = JSON.parse(JSON.stringify(INITIAL_DATA)) as PlatformData;
  return cache;
}

export function resetServerData() {
  cache = JSON.parse(JSON.stringify(INITIAL_DATA)) as PlatformData;
  return cache;
}

export function latestSessionDate(data: PlatformData) {
  const dates = data.attendance.map((record) => record.date).sort();
  return dates[dates.length - 1] ?? "2026-12-17";
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function recomputeStudent(data: PlatformData, studentId: string) {
  const student = data.students.find((entry) => entry.id === studentId);
  if (!student) return;
  student.gpa = computeStudentGpa(data, studentId);
  student.attendanceRate = studentAttendanceRate(data, studentId);
  student.atRisk = student.gpa < 2.3 || student.attendanceRate < 80;
  if (student.gpa > 0) {
    student.status = student.gpa < 2.0 ? "probation" : "active";
  }
}

function audit(data: PlatformData, actor: string, action: string, target: string, module: string) {
  data.auditLogs.unshift({
    id: uid("LOG"),
    actor,
    action,
    target,
    module: module as PlatformData["auditLogs"][number]["module"],
    at: new Date().toISOString(),
  });
  data.auditLogs = data.auditLogs.slice(0, 120);
}

export function markAttendance(
  data: PlatformData,
  input: {
    courseId: string;
    studentId: string;
    status: AttendanceStatus;
    method?: AttendanceMethod;
    date?: string;
    actor?: string;
  },
) {
  const date = input.date ?? latestSessionDate(data);
  let record = data.attendance.find(
    (entry) =>
      entry.courseId === input.courseId &&
      entry.studentId === input.studentId &&
      entry.date === date,
  );
  const created = !record;
  if (record) {
    record.status = input.status;
    if (input.method) record.method = input.method;
  } else {
    record = {
      id: uid("ATT"),
      courseId: input.courseId,
      studentId: input.studentId,
      date,
      status: input.status,
      method: input.method ?? "manual",
    };
    data.attendance.push(record);
  }
  recomputeStudent(data, input.studentId);
  const student = data.students.find((entry) => entry.id === input.studentId);
  const course = data.courses.find((entry) => entry.id === input.courseId);
  audit(
    data,
    input.actor ?? "API",
    `${created ? "Created" : "Updated"} attendance · ${input.status}`,
    `${course?.code ?? input.courseId} · ${student?.name ?? input.studentId} · ${date}`,
    "attendance",
  );
  return {
    record,
    created,
    student: student
      ? { id: student.id, name: student.name, attendanceRate: student.attendanceRate }
      : null,
  };
}

export function bulkMark(
  data: PlatformData,
  input: {
    courseId: string;
    status: AttendanceStatus;
    method?: AttendanceMethod;
    date?: string;
    studentIds?: string[];
    actor?: string;
  },
) {
  const date = input.date ?? latestSessionDate(data);
  const roster = data.students.filter(
    (student) =>
      student.enrolledCourseIds.includes(input.courseId) &&
      (!input.studentIds || input.studentIds.includes(student.id)),
  );
  for (const student of roster) {
    const existing = data.attendance.find(
      (entry) =>
        entry.courseId === input.courseId &&
        entry.studentId === student.id &&
        entry.date === date,
    );
    if (existing) {
      existing.status = input.status;
      existing.method = input.method ?? existing.method;
    } else {
      data.attendance.push({
        id: uid("ATT"),
        courseId: input.courseId,
        studentId: student.id,
        date,
        status: input.status,
        method: input.method ?? "manual",
      });
    }
    recomputeStudent(data, student.id);
  }
  const course = data.courses.find((entry) => entry.id === input.courseId);
  audit(
    data,
    input.actor ?? "API",
    `Bulk marked ${roster.length} students ${input.status}`,
    `${course?.code ?? input.courseId} · ${date}`,
    "attendance",
  );
  return { date, updated: roster.length, studentIds: roster.map((student) => student.id) };
}

export function submitGrade(
  data: PlatformData,
  input: { assessmentId: string; studentId: string; score: number; actor?: string },
) {
  const assessment = data.assessments.find((entry) => entry.id === input.assessmentId);
  if (!assessment) return null;
  const student = data.students.find((entry) => entry.id === input.studentId);
  if (!student) return null;
  const score = Math.max(0, Math.min(assessment.maxScore, Math.round(input.score)));
  let grade = data.grades.find(
    (entry) =>
      entry.assessmentId === input.assessmentId && entry.studentId === input.studentId,
  );
  const created = !grade;
  if (grade) {
    grade.score = score;
  } else {
    grade = {
      id: uid("GRD"),
      assessmentId: input.assessmentId,
      studentId: input.studentId,
      score,
    };
    data.grades.push(grade);
  }
  recomputeStudent(data, student.id);
  audit(
    data,
    input.actor ?? "API",
    `Recorded grade · ${score}/${assessment.maxScore}`,
    `${assessment.title} · ${student.name}`,
    "grading",
  );
  return {
    grade,
    created,
    assessment: { id: assessment.id, title: assessment.title, maxScore: assessment.maxScore },
    student: {
      id: student.id,
      name: student.name,
      gpa: student.gpa,
      status: student.status,
    },
  };
}

export function createApplication(
  data: PlatformData,
  input: { name: string; email: string; program: string; actor?: string },
): Application {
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
  data.applications.unshift(application);
  audit(
    data,
    input.actor ?? "API",
    "New application received",
    `${application.id} · ${application.name}`,
    "enrollment",
  );
  return application;
}

export function advanceApplication(
  data: PlatformData,
  id: string,
  stage: ApplicationStage,
  actor = "API",
) {
  const application = data.applications.find((entry) => entry.id === id);
  if (!application) return null;
  application.stage = stage;
  if (["review", "accepted", "enrolled", "waitlisted"].includes(stage)) {
    application.documentsVerified = true;
  }
  audit(
    data,
    actor,
    `Application moved to ${stage}`,
    `${application.id} · ${application.name}`,
    "enrollment",
  );
  return application;
}

export function createSurvey(
  data: PlatformData,
  input: {
    title: string;
    description: string;
    type: Survey["type"];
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
    actor?: string;
  },
): Survey {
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
    questions: input.questions.map((question, index) => ({
      id: `${uid("Q")}-${index}`,
      type: question.type,
      prompt: question.prompt,
      options: question.options,
      required: question.required,
      scaleMax: question.scaleMax,
    })),
  };
  data.surveys.unshift(survey);
  audit(data, input.actor ?? "API", "Survey created", survey.title, "survey");
  return survey;
}

export function submitSurveyResponse(
  data: PlatformData,
  input: {
    surveyId: string;
    segment: string;
    answers: SurveyResponse["answers"];
    actor?: string;
  },
) {
  const survey = data.surveys.find((entry) => entry.id === input.surveyId);
  if (!survey) return null;
  const response: SurveyResponse = {
    id: uid("RESP"),
    surveyId: input.surveyId,
    submittedAt: new Date().toISOString(),
    segment: input.segment,
    answers: input.answers,
  };
  data.responses.push(response);
  survey.responses += 1;
  audit(
    data,
    input.actor ?? "API",
    "Survey response collected",
    `${survey.title} · ${input.segment}`,
    "survey",
  );
  return { response, survey: { id: survey.id, responses: survey.responses, title: survey.title } };
}

export function studentDetail(data: PlatformData, studentId: string) {
  const student = data.students.find((entry) => entry.id === studentId);
  if (!student) return null;
  return {
    student,
    courses: student.enrolledCourseIds
      .map((courseId) => data.courses.find((course) => course.id === courseId))
      .filter((course): course is NonNullable<typeof course> => Boolean(course)),
    attendanceRecords: data.attendance.filter((entry) => entry.studentId === studentId).length,
    grades: data.grades.filter((entry) => entry.studentId === studentId).length,
  };
}

export function courseExists(data: PlatformData, courseId: string) {
  return data.courses.some((course) => course.id === courseId);
}

export function studentExists(data: PlatformData, studentId: string) {
  return data.students.some((student) => student.id === studentId);
}

export function assessmentExists(data: PlatformData, assessmentId: string) {
  return data.assessments.some((assessment) => assessment.id === assessmentId);
}

export function gradeRecord(
  data: PlatformData,
  assessmentId: string,
  studentId: string,
): Grade | undefined {
  return data.grades.find(
    (entry) => entry.assessmentId === assessmentId && entry.studentId === studentId,
  );
}

export function assessmentRoster(data: PlatformData, assessment: Assessment): Student[] {
  return data.students.filter((student) =>
    student.enrolledCourseIds.includes(assessment.courseId),
  );
}