/**
 * Nexus EDU unified API — Elysia on Bun.
 *
 * Replaces the Next.js route handlers in src/app/api/** (removed) with a
 * single typed Elysia app. Same paths, same JSON envelopes, same demo-token
 * scopes — backed by the shared business logic in src/lib/server-store.ts.
 *
 * Run it:  bun run api          (watch mode, http://127.0.0.1:3001)
 * The Next.js frontend proxies /api/* here via rewrites in next.config.ts.
 */
import { Elysia, t } from "elysia";
import {
  courseAssessmentAverage,
  courseAttendanceRate,
  courseById,
  courseComparison,
  courseRoster,
  enrollmentFunnel,
  gradeDistribution,
  stageCounts,
  weightedPercentage,
} from "../src/lib/analytics";
import {
  assessmentExists,
  bulkMark,
  courseExists,
  createApplication,
  createSurvey,
  markAttendance,
  serverData,
  studentExists,
  submitGrade,
  submitSurveyResponse,
} from "../src/lib/server-store";
import { CORS_HEADERS, apiErrorBody, apiOkBody, authorize } from "./http";

const ENDPOINTS = [
  { method: "POST", path: "/api/attendance/mark", scope: "attendance:write", description: "Mark a single student present, late, absent or excused." },
  { method: "POST", path: "/api/attendance/bulk", scope: "attendance:write", description: "Bulk mark a course roster for a session date." },
  { method: "POST", path: "/api/grades/submit", scope: "grades:write", description: "Submit or update a score for an assessment." },
  { method: "GET", path: "/api/grades/aggregate?courseId=|studentId=", scope: "grades:read", description: "Weighted grade aggregation for a course, student or the platform." },
  { method: "POST", path: "/api/enrollment/register", scope: "enrollment:write", description: "Register a new application at the submitted stage." },
  { method: "GET", path: "/api/enrollment/status?id=|email=", scope: "enrollment:read", description: "Application stage trail, funnel and stage counts." },
  { method: "POST", path: "/api/survey/create", scope: "survey:write", description: "Create a survey with typed, optionally required questions." },
  { method: "POST", path: "/api/survey/response", scope: "survey:respond", description: "Submit a response with conditional required-question checks." },
];

const STAGE_ORDER = [
  "submitted",
  "documents",
  "review",
  "accepted",
  "waitlisted",
  "enrolled",
  "rejected",
] as const;

const dateString = t.String({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" });
const attendanceStatus = t.Union([
  t.Literal("present"),
  t.Literal("late"),
  t.Literal("absent"),
  t.Literal("excused"),
]);
const attendanceMethod = t.Union([
  t.Literal("qr"),
  t.Literal("biometric"),
  t.Literal("manual"),
]);

const markSchema = t.Object({
  courseId: t.String({ minLength: 1 }),
  studentId: t.String({ minLength: 1 }),
  status: attendanceStatus,
  method: t.Optional(attendanceMethod),
  date: t.Optional(dateString),
});

const bulkSchema = t.Object({
  courseId: t.String({ minLength: 1 }),
  status: attendanceStatus,
  method: t.Optional(attendanceMethod),
  date: t.Optional(dateString),
  studentIds: t.Optional(t.Array(t.String(), { minItems: 1 })),
});

const submitGradeSchema = t.Object({
  assessmentId: t.String({ minLength: 1 }),
  studentId: t.String({ minLength: 1 }),
  score: t.Number({ minimum: 0 }),
});

const registerSchema = t.Object({
  name: t.String({ minLength: 2, maxLength: 80 }),
  email: t.String({ pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$" }),
  program: t.String({ minLength: 2, maxLength: 80 }),
});

const questionSchema = t.Object({
  type: t.Union([
    t.Literal("rating"),
    t.Literal("nps"),
    t.Literal("single"),
    t.Literal("multi"),
    t.Literal("text"),
    t.Literal("scale"),
  ]),
  prompt: t.String({ minLength: 3, maxLength: 240 }),
  options: t.Optional(t.Array(t.String({ minLength: 1 }), { minItems: 2 })),
  required: t.Optional(t.Boolean()),
  scaleMax: t.Optional(t.Integer({ minimum: 2, maximum: 10 })),
});

const createSurveySchema = t.Object({
  title: t.String({ minLength: 3, maxLength: 140 }),
  description: t.Optional(t.String({ maxLength: 600 })),
  type: t.Union([
    t.Literal("course-evaluation"),
    t.Literal("instructor-feedback"),
    t.Literal("satisfaction"),
    t.Literal("early-alert"),
  ]),
  audience: t.String({ minLength: 2, maxLength: 120 }),
  invited: t.Integer({ minimum: 0, maximum: 100000 }),
  closesAt: dateString,
  courseId: t.Optional(t.String()),
  questions: t.Array(questionSchema, { minItems: 1, maxItems: 40 }),
});

const submitResponseSchema = t.Object({
  surveyId: t.String({ minLength: 1 }),
  segment: t.Optional(t.String({ minLength: 1, maxLength: 60 })),
  answers: t.Record(
    t.String(),
    t.Union([t.String(), t.Number(), t.Array(t.String())]),
  ),
});

export const app = new Elysia({ prefix: "/api", name: "nexus-edu-api" })
  .onAfterResponse(({ set }) => {
    Object.assign(set.headers, CORS_HEADERS);
  })
  .onError(({ code, error, set }) => {
    if (code === "VALIDATION") {
      set.status = 400;
      const all = (error as { all?: unknown }).all;
      return apiErrorBody(
        "validation_error",
        "Request body is invalid.",
        Array.isArray(all) ? all : undefined,
      );
    }
    if (code === "PARSE") {
      set.status = 400;
      return apiErrorBody("invalid_json", "Request body must be valid JSON.");
    }
    if (code === "NOT_FOUND") {
      set.status = 404;
      return apiErrorBody("not_found", "Route not found.");
    }
    set.status = 500;
    return apiErrorBody("internal_error", "Unexpected server error.");
  })
  .options("*", () => new Response(null, { status: 204, headers: CORS_HEADERS }))

  .get("/", () =>
    apiOkBody({
      name: "Nexus EDU Unified API",
      version: "4.2",
      runtime: "Elysia on Bun",
      auth: "Bearer token. Demo tokens: nexus-demo-token, faculty-token, registrar-token, analyst-token.",
      endpoints: ENDPOINTS,
    }),
  )
  .get("/health", () => apiOkBody({ status: "ok", runtime: "elysia" }))

  /* ------------------------------ Attendance ------------------------------ */
  .post(
    "/attendance/mark",
    ({ body, headers, set }) => {
      const auth = authorize(headers, "attendance:write");
      if ("error" in auth) {
        set.status = auth.status;
        return auth.error;
      }
      const data = serverData();
      if (!courseExists(data, body.courseId)) {
        set.status = 404;
        return apiErrorBody("not_found", `Course ${body.courseId} does not exist.`);
      }
      if (!studentExists(data, body.studentId)) {
        set.status = 404;
        return apiErrorBody("not_found", `Student ${body.studentId} does not exist.`);
      }
      const student = data.students.find((entry) => entry.id === body.studentId);
      if (!student?.enrolledCourseIds.includes(body.courseId)) {
        set.status = 422;
        return apiErrorBody(
          "not_enrolled",
          `Student ${body.studentId} is not enrolled in ${body.courseId}.`,
        );
      }
      const result = markAttendance(data, { ...body, actor: "Faculty API" });
      set.status = result.created ? 201 : 200;
      return apiOkBody(result);
    },
    { body: markSchema },
  )
  .post(
    "/attendance/bulk",
    ({ body, headers, set }) => {
      const auth = authorize(headers, "attendance:write");
      if ("error" in auth) {
        set.status = auth.status;
        return auth.error;
      }
      const data = serverData();
      if (!courseExists(data, body.courseId)) {
        set.status = 404;
        return apiErrorBody("not_found", `Course ${body.courseId} does not exist.`);
      }
      return apiOkBody(bulkMark(data, { ...body, actor: "Faculty API" }));
    },
    { body: bulkSchema },
  )

  /* -------------------------------- Grades -------------------------------- */
  .post(
    "/grades/submit",
    ({ body, headers, set }) => {
      const auth = authorize(headers, "grades:write");
      if ("error" in auth) {
        set.status = auth.status;
        return auth.error;
      }
      const data = serverData();
      if (!assessmentExists(data, body.assessmentId)) {
        set.status = 404;
        return apiErrorBody("not_found", `Assessment ${body.assessmentId} does not exist.`);
      }
      if (!studentExists(data, body.studentId)) {
        set.status = 404;
        return apiErrorBody("not_found", `Student ${body.studentId} does not exist.`);
      }
      const assessment = data.assessments.find((entry) => entry.id === body.assessmentId);
      if (assessment && body.score > assessment.maxScore) {
        set.status = 422;
        return apiErrorBody(
          "score_out_of_range",
          `Score exceeds the maximum of ${assessment.maxScore} for ${assessment.title}.`,
        );
      }
      const result = submitGrade(data, { ...body, actor: "Faculty API" });
      if (!result) {
        set.status = 404;
        return apiErrorBody("not_found", "Assessment or student record missing.");
      }
      set.status = result.created ? 201 : 200;
      return apiOkBody(result);
    },
    { body: submitGradeSchema },
  )
  .get(
    "/grades/aggregate",
    ({ query, headers, set }) => {
      const auth = authorize(headers, "grades:read");
      if ("error" in auth) {
        set.status = auth.status;
        return auth.error;
      }
      const { courseId, studentId } = query;
      const data = serverData();

      if (courseId) {
        const course = courseById(data, courseId);
        if (!course) {
          set.status = 404;
          return apiErrorBody("not_found", `Course ${courseId} does not exist.`);
        }
        const roster = courseRoster(data, courseId);
        const assessments = data.assessments.filter((entry) => entry.courseId === courseId);
        return apiOkBody({
          scope: "course",
          course: { id: course.id, code: course.code, title: course.title, credits: course.credits },
          rosterSize: roster.length,
          courseAverage: courseAssessmentAverage(assessments, data.grades, roster),
          attendanceRate: courseAttendanceRate(data, courseId),
          distribution: gradeDistribution(data, courseId).map((bucket) => ({
            grade: bucket.grade,
            students: bucket.count,
          })),
          assessments: assessments.map((assessment) => {
            const scores = data.grades.filter((grade) => grade.assessmentId === assessment.id);
            const average =
              scores.length === 0
                ? 0
                : Math.round((scores.reduce((sum, grade) => sum + grade.score, 0) / scores.length) * 10) / 10;
            return {
              id: assessment.id,
              title: assessment.title,
              type: assessment.type,
              weight: assessment.weight,
              maxScore: assessment.maxScore,
              average,
            };
          }),
          students: roster.map((student) => ({
            id: student.id,
            name: student.name,
            percentage: weightedPercentage(assessments, data.grades, student.id),
            gpa: student.gpa,
          })),
        });
      }

      if (studentId) {
        const student = data.students.find((entry) => entry.id === studentId);
        if (!student) {
          set.status = 404;
          return apiErrorBody("not_found", `Student ${studentId} does not exist.`);
        }
        const courses = student.enrolledCourseIds
          .map((id) => courseById(data, id))
          .filter((course): course is NonNullable<typeof course> => Boolean(course))
          .map((course) => {
            const assessments = data.assessments.filter((entry) => entry.courseId === course.id);
            return {
              courseId: course.id,
              code: course.code,
              title: course.title,
              credits: course.credits,
              percentage: weightedPercentage(assessments, data.grades, student.id),
            };
          });
        return apiOkBody({ scope: "student", student, courses });
      }

      const comparison = courseComparison(data);
      const graded = data.students.filter((student) => student.gpa > 0);
      const averageGpa =
        graded.length === 0
          ? 0
          : Math.round((graded.reduce((sum, student) => sum + student.gpa, 0) / graded.length) * 100) / 100;
      return apiOkBody({
        scope: "platform",
        students: data.students.length,
        averageGpa,
        averageCourseGrade:
          comparison.length === 0
            ? 0
            : Math.round((comparison.reduce((sum, course) => sum + course.average, 0) / comparison.length) * 10) / 10,
        distribution: gradeDistribution(data).map((bucket) => ({
          grade: bucket.grade,
          students: bucket.count,
        })),
        courses: comparison.map((course) => ({
          id: course.course.id,
          code: course.code,
          enrolled: course.enrolled,
          average: course.average,
          attendance: course.attendance,
        })),
      });
    },
    {
      query: t.Object({
        courseId: t.Optional(t.String()),
        studentId: t.Optional(t.String()),
      }),
    },
  )

  /* ------------------------------ Enrollment ------------------------------ */
  .post(
    "/enrollment/register",
    ({ body, headers, set }) => {
      const auth = authorize(headers, "enrollment:write");
      if ("error" in auth) {
        set.status = auth.status;
        return auth.error;
      }
      const data = serverData();
      const duplicate = data.applications.find(
        (application) => application.email.toLowerCase() === body.email.toLowerCase(),
      );
      if (duplicate) {
        set.status = 409;
        return apiErrorBody(
          "duplicate_application",
          `An application from ${body.email} already exists.`,
          { applicationId: duplicate.id, stage: duplicate.stage },
        );
      }
      set.status = 201;
      return apiOkBody(createApplication(data, { ...body, actor: "Registrar API" }));
    },
    { body: registerSchema },
  )
  .get(
    "/enrollment/status",
    ({ query, headers, set }) => {
      const auth = authorize(headers, "enrollment:read");
      if ("error" in auth) {
        set.status = auth.status;
        return auth.error;
      }
      const { id, email } = query;
      const data = serverData();

      if (id || email) {
        const application = id
          ? data.applications.find((entry) => entry.id === id)
          : data.applications.find(
              (entry) => entry.email.toLowerCase() === (email ?? "").toLowerCase(),
            );
        if (!application) {
          set.status = 404;
          return apiErrorBody("not_found", "No application matches the supplied identifier.");
        }
        const reached = STAGE_ORDER.indexOf(application.stage);
        return apiOkBody({
          application,
          progress: STAGE_ORDER.map((stage, index) => ({
            stage,
            reached: index <= reached || application.stage === "rejected",
            current: stage === application.stage,
          })),
          nextAction:
            application.stage === "submitted"
              ? "Upload and verify supporting documents"
              : application.stage === "documents"
                ? "Route to admissions review"
                : application.stage === "review"
                  ? "Record an admissions decision"
                  : application.stage === "accepted"
                    ? "Assess tuition and confirm seat"
                    : application.stage === "waitlisted"
                      ? "Monitor capacity for an opening"
                      : application.stage === "enrolled"
                        ? "Propagate roster to attendance, grading and surveys"
                        : "Notify applicant of the decision",
        });
      }

      const counts = stageCounts(data.applications);
      return apiOkBody({
        total: data.applications.length,
        counts,
        funnel: enrollmentFunnel(data),
        applications: data.applications.map((application) => ({
          id: application.id,
          name: application.name,
          email: application.email,
          program: application.program,
          stage: application.stage,
          score: application.score,
          submittedAt: application.submittedAt,
        })),
      });
    },
    {
      query: t.Object({
        id: t.Optional(t.String()),
        email: t.Optional(t.String()),
      }),
    },
  )

  /* -------------------------------- Surveys ------------------------------- */
  .post(
    "/survey/create",
    ({ body, headers, set }) => {
      const auth = authorize(headers, "survey:write");
      if ("error" in auth) {
        set.status = auth.status;
        return auth.error;
      }
      const data = serverData();
      if (body.courseId && !courseExists(data, body.courseId)) {
        set.status = 404;
        return apiErrorBody("not_found", `Course ${body.courseId} does not exist.`);
      }
      for (const question of body.questions) {
        if (
          (question.type === "single" || question.type === "multi") &&
          (!question.options || question.options.length < 2)
        ) {
          set.status = 422;
          return apiErrorBody(
            "missing_options",
            `Question "${question.prompt}" requires at least two options.`,
          );
        }
        if (question.type === "scale" && !question.scaleMax) {
          set.status = 422;
          return apiErrorBody(
            "missing_scale",
            `Question "${question.prompt}" requires a scaleMax between 2 and 10.`,
          );
        }
      }
      set.status = 201;
      return apiOkBody(
        createSurvey(data, { ...body, description: body.description ?? "", actor: "Survey Admin API" }),
      );
    },
    { body: createSurveySchema },
  )
  .post(
    "/survey/response",
    ({ body, headers, set }) => {
      const auth = authorize(headers, "survey:respond");
      if ("error" in auth) {
        set.status = auth.status;
        return auth.error;
      }
      const data = serverData();
      const survey = data.surveys.find((entry) => entry.id === body.surveyId);
      if (!survey) {
        set.status = 404;
        return apiErrorBody("not_found", `Survey ${body.surveyId} does not exist.`);
      }
      if (survey.status !== "active") {
        set.status = 409;
        return apiErrorBody(
          "survey_not_active",
          `Survey "${survey.title}" is ${survey.status} and is not accepting responses.`,
        );
      }
      const missing = survey.questions
        .filter((question) => question.required)
        .filter((question) => {
          const answer = body.answers[question.id];
          if (answer === undefined || answer === null) return true;
          if (typeof answer === "string") return answer.trim().length === 0;
          if (Array.isArray(answer)) return answer.length === 0;
          return false;
        })
        .map((question) => ({ id: question.id, prompt: question.prompt }));
      if (missing.length > 0) {
        set.status = 422;
        return apiErrorBody("missing_required_answers", "Required questions are unanswered.", missing);
      }
      set.status = 201;
      const result = submitSurveyResponse(data, {
        surveyId: body.surveyId,
        segment: body.segment ?? "student",
        answers: body.answers,
        actor: "Respondent API",
      });
      if (!result) {
        set.status = 404;
        return apiErrorBody("not_found", "Survey record missing.");
      }
      return apiOkBody(result);
    },
    { body: submitResponseSchema },
  );

/** Eden Treaty client type: `const api = treaty<App>(...)` */
export type App = typeof app;
