import type {
  Application,
  Assessment,
  AttendanceRecord,
  Course,
  Grade,
  PlatformData,
  Student,
  Survey,
  SurveyResponse,
  SurveyQuestion,
} from "./types";

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, decimals = 0) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function letterGrade(percentage: number): string {
  if (percentage >= 93) return "A";
  if (percentage >= 90) return "A−";
  if (percentage >= 87) return "B+";
  if (percentage >= 83) return "B";
  if (percentage >= 80) return "B−";
  if (percentage >= 77) return "C+";
  if (percentage >= 73) return "C";
  if (percentage >= 70) return "C−";
  if (percentage >= 67) return "D+";
  if (percentage >= 63) return "D";
  if (percentage >= 60) return "D−";
  return "F";
}

export function percentageToGpa(percentage: number): number {
  if (percentage >= 93) return 4.0;
  if (percentage >= 90) return 3.7;
  if (percentage >= 87) return 3.3;
  if (percentage >= 83) return 3.0;
  if (percentage >= 80) return 2.7;
  if (percentage >= 77) return 2.3;
  if (percentage >= 73) return 2.0;
  if (percentage >= 70) return 1.7;
  if (percentage >= 67) return 1.3;
  if (percentage >= 63) return 1.0;
  if (percentage >= 60) return 0.7;
  return 0;
}

export function weightedPercentage(
  assessments: Assessment[],
  grades: Grade[],
  studentId: string,
): number {
  if (assessments.length === 0) return 0;
  let weighted = 0;
  let totalWeight = 0;
  for (const assessment of assessments) {
    const grade = grades.find(
      (g) => g.assessmentId === assessment.id && g.studentId === studentId,
    );
    if (!grade) continue;
    weighted += (grade.score / assessment.maxScore) * assessment.weight;
    totalWeight += assessment.weight;
  }
  if (totalWeight === 0) return 0;
  return round((weighted / totalWeight) * 100, 1);
}

export function courseAssessmentAverage(
  assessments: Assessment[],
  grades: Grade[],
  roster: Student[],
): number {
  if (roster.length === 0) return 0;
  const total = roster.reduce(
    (sum, student) => sum + weightedPercentage(assessments, grades, student.id),
    0,
  );
  return round(total / roster.length, 1);
}

export function computeStudentGpa(data: PlatformData, studentId: string): number {
  const student = data.students.find((s) => s.id === studentId);
  if (!student || student.enrolledCourseIds.length === 0) return 0;
  let points = 0;
  let credits = 0;
  for (const courseId of student.enrolledCourseIds) {
    const course = data.courses.find((c) => c.id === courseId);
    if (!course) continue;
    const assessments = data.assessments.filter((a) => a.courseId === courseId);
    const pct = weightedPercentage(assessments, data.grades, studentId);
    points += percentageToGpa(pct) * course.credits;
    credits += course.credits;
  }
  if (credits === 0) return 0;
  return round(points / credits, 2);
}

export function courseRoster(data: PlatformData, courseId: string): Student[] {
  return data.students.filter((s) => s.enrolledCourseIds.includes(courseId));
}

export function attendanceSummary(records: AttendanceRecord[]) {
  const present = records.filter((r) => r.status === "present").length;
  const late = records.filter((r) => r.status === "late").length;
  const absent = records.filter((r) => r.status === "absent").length;
  const excused = records.filter((r) => r.status === "excused").length;
  const total = records.length;
  const rate = total === 0 ? 0 : round(((present + late) / total) * 100, 1);
  return { present, late, absent, excused, total, rate };
}

export function studentAttendanceRate(data: PlatformData, studentId: string): number {
  const records = data.attendance.filter((r) => r.studentId === studentId);
  return attendanceSummary(records).rate;
}

export function courseAttendanceRate(data: PlatformData, courseId: string): number {
  const records = data.attendance.filter((r) => r.courseId === courseId);
  return attendanceSummary(records).rate;
}

export function dailyAttendanceSeries(data: PlatformData, sessionCount = 14) {
  const byDate = new Map<string, AttendanceRecord[]>();
  for (const record of data.attendance) {
    const list = byDate.get(record.date) ?? [];
    list.push(record);
    byDate.set(record.date, list);
  }
  const dates = [...byDate.keys()].sort().slice(-sessionCount);
  return dates.map((date) => {
    const summary = attendanceSummary(byDate.get(date) ?? []);
    return {
      date,
      label: new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      rate: summary.rate,
      present: summary.present,
      late: summary.late,
      absent: summary.absent,
      total: summary.total,
    };
  });
}

export function attendanceHeatmap(data: PlatformData, sessionCount = 10) {
  const dates = [...new Set(data.attendance.map((r) => r.date))].sort().slice(-sessionCount);
  const rows = data.courses.map((course) => {
    const records = data.attendance.filter((r) => r.courseId === course.id);
    return {
      course,
      cells: dates.map((date) => {
        const dayRecords = records.filter((r) => r.date === date);
        return dayRecords.length === 0 ? null : attendanceSummary(dayRecords).rate;
      }),
    };
  });
  return { dates, rows };
}

export function courseComparison(data: PlatformData) {
  return data.courses.map((course) => {
    const roster = courseRoster(data, course.id);
    const assessments = data.assessments.filter((a) => a.courseId === course.id);
    return {
      course,
      code: course.code,
      attendance: courseAttendanceRate(data, course.id),
      average: courseAssessmentAverage(assessments, data.grades, roster),
      enrolled: roster.length,
      capacity: course.capacity,
    };
  });
}

export function gradeDistribution(data: PlatformData, courseId?: string) {
  const buckets = [
    { grade: "A", min: 90, count: 0, color: "#10b981" },
    { grade: "B", min: 80, count: 0, color: "#3b82f6" },
    { grade: "C", min: 70, count: 0, color: "#f59e0b" },
    { grade: "D", min: 60, count: 0, color: "#f97316" },
    { grade: "F", min: 0, count: 0, color: "#ef4444" },
  ];
  const subjectIds = courseId
    ? data.students.filter((s) => s.enrolledCourseIds.includes(courseId))
    : data.students;
  for (const student of subjectIds) {
    const courseIds = courseId ? [courseId] : student.enrolledCourseIds;
    let points = 0;
    let credits = 0;
    for (const id of courseIds) {
      const course = data.courses.find((c) => c.id === id);
      if (!course) continue;
      const assessments = data.assessments.filter((a) => a.courseId === id);
      points += weightedPercentage(assessments, data.grades, student.id) * course.credits;
      credits += course.credits;
    }
    const pct = credits === 0 ? 0 : points / credits;
    const bucket = buckets.find((b) => pct >= b.min) ?? buckets[buckets.length - 1];
    bucket.count += 1;
  }
  return buckets;
}

export function atRiskStudents(data: PlatformData): Student[] {
  return data.students.filter((s) => s.atRisk).sort((a, b) => a.gpa - b.gpa);
}

export function enrollmentFunnel(data: PlatformData) {
  const stages: { key: string; label: string; count: number; color: string }[] = [
    { key: "submitted", label: "Applications", count: 0, color: "#64748b" },
    { key: "documents", label: "Docs verified", count: 0, color: "#3b82f6" },
    { key: "review", label: "In review", count: 0, color: "#8b5cf6" },
    { key: "accepted", label: "Accepted", count: 0, color: "#10b981" },
    { key: "enrolled", label: "Enrolled", count: 0, color: "#059669" },
  ];
  const order = ["submitted", "documents", "review", "accepted", "waitlisted", "enrolled", "rejected"];
  for (const app of data.applications) {
    const index = order.indexOf(app.stage);
    for (let i = 0; i < stages.length; i++) {
      if (index >= order.indexOf(stages[i].key)) stages[i].count += 1;
    }
  }
  return stages;
}

export function stageCounts(applications: Application[]) {
  const counts: Record<string, number> = {};
  for (const app of applications) {
    counts[app.stage] = (counts[app.stage] ?? 0) + 1;
  }
  return counts;
}

export function surveyNumeric(
  survey: Survey,
  responses: SurveyResponse[],
  question: SurveyQuestion,
): number[] {
  return responses
    .map((r) => r.answers[question.id])
    .filter((v): v is number => typeof v === "number");
}

export function surveyStats(survey: Survey, responses: SurveyResponse[]) {
  const scoped = responses.filter((r) => r.surveyId === survey.id);
  const ratingQuestions = survey.questions.filter(
    (q) => q.type === "rating" || q.type === "scale",
  );
  const ratingValues = ratingQuestions.flatMap((q) => surveyNumeric(survey, scoped, q));
  const avgRating =
    ratingValues.length === 0
      ? 0
      : round(ratingValues.reduce((a, b) => a + b, 0) / ratingValues.length, 2);
  const npsQuestion = survey.questions.find((q) => q.type === "nps");
  const npsValues = npsQuestion ? surveyNumeric(survey, scoped, npsQuestion) : [];
  const promoters = npsValues.filter((v) => v >= 9).length;
  const detractors = npsValues.filter((v) => v <= 6).length;
  const nps =
    npsValues.length === 0
      ? 0
      : Math.round(((promoters - detractors) / npsValues.length) * 100);
  const segments = new Map<string, number>();
  for (const response of scoped) {
    segments.set(response.segment, (segments.get(response.segment) ?? 0) + 1);
  }
  const textResponses = survey.questions
    .filter((q) => q.type === "text")
    .flatMap((q) =>
      scoped
        .map((r) => r.answers[q.id])
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .map((text) => ({ question: q.prompt, text, segment: "" })),
    );
  return {
    responses: scoped.length,
    avgRating,
    nps,
    completion:
      survey.invited === 0 ? 0 : round((scoped.length / survey.invited) * 100, 1),
    segments: [...segments.entries()].map(([segment, count]) => ({ segment, count })),
    textResponses,
    npsValues,
  };
}

export function surveyQuestionBreakdown(
  survey: Survey,
  responses: SurveyResponse[],
  question: SurveyQuestion,
) {
  const scoped = responses.filter((r) => r.surveyId === survey.id);
  if (question.type === "single" || question.type === "multi") {
    const counts = new Map<string, number>();
    for (const option of question.options ?? []) counts.set(option, 0);
    for (const response of scoped) {
      const answer = response.answers[question.id];
      if (Array.isArray(answer)) {
        for (const choice of answer) counts.set(choice, (counts.get(choice) ?? 0) + 1);
      } else if (typeof answer === "string") {
        counts.set(answer, (counts.get(answer) ?? 0) + 1);
      }
    }
    return { kind: "choice" as const, data: [...counts.entries()].map(([label, value]) => ({ label, value })) };
  }
  if (question.type === "rating" || question.type === "nps" || question.type === "scale") {
    const counts = new Map<number, number>();
    const max = question.type === "nps" ? 10 : question.scaleMax ?? 5;
    for (let i = question.type === "nps" ? 0 : 1; i <= max; i++) counts.set(i, 0);
    for (const value of surveyNumeric(survey, scoped, question)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return {
      kind: "numeric" as const,
      data: [...counts.entries()].map(([value, count]) => ({ label: String(value), value: count })),
    };
  }
  return {
    kind: "text" as const,
    data: scoped
      .map((r) => r.answers[question.id])
      .filter((v): v is string => typeof v === "string"),
  };
}

export function averageAttendanceByWeek(data: PlatformData) {
  const series = dailyAttendanceSeries(data, 30);
  return series;
}

export function crossSystemCorrelation(data: PlatformData) {
  const points = data.students
    .filter((s) => s.enrolledCourseIds.length > 0)
    .map((student) => {
      let points = 0;
      let credits = 0;
      for (const id of student.enrolledCourseIds) {
        const course = data.courses.find((c) => c.id === id);
        if (!course) continue;
        const assessments = data.assessments.filter((a) => a.courseId === id);
        points += weightedPercentage(assessments, data.grades, student.id) * course.credits;
        credits += course.credits;
      }
      return {
        id: student.id,
        name: student.name,
        attendance: studentAttendanceRate(data, student.id),
        grade: credits === 0 ? 0 : round(points / credits, 1),
        gpa: student.gpa,
      };
    });
  const n = points.length || 1;
  const meanX = points.reduce((s, p) => s + p.attendance, 0) / n;
  const meanY = points.reduce((s, p) => s + p.grade, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (const p of points) {
    num += (p.attendance - meanX) * (p.grade - meanY);
    denX += (p.attendance - meanX) ** 2;
    denY += (p.grade - meanY) ** 2;
  }
  const r = denX * denY === 0 ? 0 : num / Math.sqrt(denX * denY);
  return { points, correlation: round(r, 2) };
}

export function courseById(data: PlatformData, id: string): Course | undefined {
  return data.courses.find((c) => c.id === id);
}