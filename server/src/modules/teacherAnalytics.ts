import {
  getAllLessonsForStudentIds,
  getAllPracticeHistoryForStudentIds,
  getAllStudentsInTeacherClasses,
  listAssignmentsForTeacher,
  listClassesForTeacher,
} from "./memory.js";

export interface TeacherDashboardData {
  classes: Array<{
    id: string;
    name: string;
    grade: number;
    joinCode: string;
    studentCount: number;
  }>;
  summary: {
    totalStudents: number;
    totalLessons: number;
    totalCompletedPractice: number;
    averageMasteryPercent: number;
    independentSolvePercent: number;
    studentsNeedingHelpCount: number;
  };
  students: Array<{
    id: string;
    name: string;
    grade: number;
    lessonsCount: number;
    practiceCompleted: number;
    independentPercent: number;
    averageMastery: number;
    mainErrorType: string;
    needsHelp: boolean;
    recommendation: string;
  }>;
  subjectResults: Array<{ subject: string; avgMastery: number; lessonsCount: number }>;
  errorFrequency: Array<{ category: string; count: number }>;
  strugglingTopics: Array<{ topic: string; subject: string; avgMastery: number; count: number }>;
  dynamics: Array<{ date: string; avgMastery: number; sessions: number }>;
  assignments: ReturnType<typeof listAssignmentsForTeacher>;
}

/**
 * Мұғалім тек өзіне рұқсат берілген сыныптардың жиынтық дерегін көреді.
 * Оқушылардың жеке хат алмасуы (толық чат мәтіні) ЖАРИЯЛАНБАЙДЫ!
 */
export function buildTeacherDashboard(teacherId: string): TeacherDashboardData {
  const teacherClasses = listClassesForTeacher(teacherId);
  const students = getAllStudentsInTeacherClasses(teacherId);
  const studentIds = students.map((s) => s.id);
  const lessons = getAllLessonsForStudentIds(studentIds);
  const practiceStats = getAllPracticeHistoryForStudentIds(studentIds);

  const errorMap = new Map<string, number>();
  const subjectMap = new Map<string, { total: number; count: number }>();
  const topicMap = new Map<string, { subject: string; total: number; count: number }>();
  const dayMap = new Map<string, { total: number; count: number }>();

  for (const l of lessons) {
    for (const err of l.errors) {
      errorMap.set(err, (errorMap.get(err) || 0) + 1);
    }
    const sm = subjectMap.get(l.subject) || { total: 0, count: 0 };
    sm.total += l.masteryPercent;
    sm.count += 1;
    subjectMap.set(l.subject, sm);

    const tm = topicMap.get(l.topic) || { subject: l.subject, total: 0, count: 0 };
    tm.total += l.masteryPercent;
    tm.count += 1;
    topicMap.set(l.topic, tm);
  }

  let totalTasksDone = 0;
  let totalIndependent = 0;
  for (const h of practiceStats) {
    totalTasksDone += h.totalTasks;
    totalIndependent += h.independentCount;
    if (h.mainErrorType) {
      errorMap.set(h.mainErrorType, (errorMap.get(h.mainErrorType) || 0) + 1);
    }
    const d = h.createdAt.slice(0, 10);
    const dm = dayMap.get(d) || { total: 0, count: 0 };
    dm.total += h.masteryPercent;
    dm.count += 1;
    dayMap.set(d, dm);
  }

  const studentRows = students.map((s) => {
    const sl = lessons.filter((l) => l.userId === s.id);
    const sh = practiceStats.filter((h) => h.userId === s.id);
    const sErrors = new Map<string, number>();
    for (const l of sl) for (const e of l.errors) sErrors.set(e, (sErrors.get(e) || 0) + 1);
    for (const h of sh) if (h.mainErrorType) sErrors.set(h.mainErrorType, (sErrors.get(h.mainErrorType) || 0) + 1);
    const mainErrorType = Array.from(sErrors.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "Анықталған жоқ";

    const sTasks = sh.reduce((sum, x) => sum + x.totalTasks, 0);
    const sIndep = sh.reduce((sum, x) => sum + x.independentCount, 0);
    const indepPct = sTasks ? Math.round((sIndep / sTasks) * 100) : 0;

    const masteryItems = [...sl.map((x) => x.masteryPercent), ...sh.map((x) => x.masteryPercent)];
    const avgMastery = masteryItems.length
      ? Math.round(masteryItems.reduce((a, b) => a + b, 0) / masteryItems.length)
      : 0;

    const needsHelp = masteryItems.length > 0 && (avgMastery < 60 || (sTasks >= 5 && indepPct < 50));
    const recommendation = needsHelp
      ? `«${mainErrorType}» бағыты бойынша жеке түсіндіру мен жеңіл мысал ұсыну.`
      : masteryItems.length === 0
      ? "Алғашқы диагностика мен 1 жаттығу тапсырмасын тағайындау."
      : "Қолданбалы күрделірек тапсырмаларға көшуге дайын.";

    return {
      id: s.id,
      name: s.name,
      grade: s.grade,
      lessonsCount: sl.length,
      practiceCompleted: sh.length,
      independentPercent: indepPct,
      averageMastery: avgMastery,
      mainErrorType,
      needsHelp,
      recommendation,
    };
  });

  const allMasteries = [
    ...lessons.map((l) => l.masteryPercent),
    ...practiceStats.map((h) => h.masteryPercent),
  ];

  return {
    classes: teacherClasses.map((c) => ({
      id: c.id,
      name: c.name,
      grade: c.grade,
      joinCode: c.joinCode,
      studentCount: c.studentIds.length,
    })),
    summary: {
      totalStudents: students.length,
      totalLessons: lessons.length,
      totalCompletedPractice: practiceStats.length,
      averageMasteryPercent: allMasteries.length
        ? Math.round(allMasteries.reduce((a, b) => a + b, 0) / allMasteries.length)
        : 0,
      independentSolvePercent: totalTasksDone
        ? Math.round((totalIndependent / totalTasksDone) * 100)
        : 0,
      studentsNeedingHelpCount: studentRows.filter((s) => s.needsHelp).length,
    },
    students: studentRows,
    subjectResults: Array.from(subjectMap.entries()).map(([subject, v]) => ({
      subject,
      avgMastery: Math.round(v.total / v.count),
      lessonsCount: v.count,
    })),
    errorFrequency: Array.from(errorMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count),
    strugglingTopics: Array.from(topicMap.entries())
      .map(([topic, v]) => ({
        topic,
        subject: v.subject,
        avgMastery: Math.round(v.total / v.count),
        count: v.count,
      }))
      .sort((a, b) => a.avgMastery - b.avgMastery)
      .slice(0, 8),
    dynamics: Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({
        date,
        avgMastery: Math.round(v.total / v.count),
        sessions: v.count,
      })),
    assignments: listAssignmentsForTeacher(teacherId),
  };
}

/** Excel-де қазақша әріптер дұрыс ашылуы үшін UTF-8 BOM қосылған CSV генераторы */
export function buildTeacherCsvReport(data: TeacherDashboardData): string {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = [
    "Оқушы аты",
    "Сыныбы",
    "Сабақ саны",
    "10-жаттығу өтті",
    "Көмексіз орындау (%)",
    "Орташа меңгеру (%)",
    "Негізгі қате түрі",
    "Көмек қажет пе",
    "Ұсыныс",
  ];
  const rows = data.students.map((s) =>
    [
      s.name,
      s.grade,
      s.lessonsCount,
      s.practiceCompleted,
      s.independentPercent,
      s.averageMastery,
      s.mainErrorType,
      s.needsHelp ? "Иә" : "Жоқ",
      s.recommendation,
    ]
      .map(esc)
      .join(",")
  );
  return "\uFEFF" + [header.map(esc).join(","), ...rows].join("\r\n");
}
