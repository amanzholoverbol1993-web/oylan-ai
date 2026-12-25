import crypto from "node:crypto";
import type { ExplanationStyle } from "./explainer.js";
import type { SkillKey } from "./assessor.js";
import type { InfographicSpec } from "./visualizer.js";
import type {
  PracticeAttemptRecord,
  PracticeSummary,
  PracticeTask,
} from "./practiceGenerator.js";
import {
  createInitialLessonState,
  type LessonStateSnapshot,
} from "../tutoring/conversationState.js";

export interface StudentProfile {
  id: string;
  role: "student" | "teacher" | "admin";
  name: string;
  grade: number;
  language: "kk" | "ru";
  consentSource: "parent" | "school";
  consentGivenAt: string;
  interests: string[];
  explanationStyle: ExplanationStyle;
  diagnosticDone: boolean;
  skillScores: Record<SkillKey, number>;
  classId?: string;
  createdAt: string;
}

export interface LessonMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  skillsUsed?: string[];
  visualSpec?: InfographicSpec;
  hasImage?: boolean;
  createdAt: string;
}

export interface AttemptRecord {
  id: string;
  answer: string;
  status: "correct" | "intermediate" | "wrong" | "unverified";
  errorCategory?: string;
  knowledgePenalty: boolean;
  createdAt: string;
}

export interface LessonRecord {
  id: string;
  userId: string;
  subject: string;
  topic: string;
  grade: number;
  taskType: string;
  initialQuestion: string;
  latestExplanation: string;
  visualSpec?: InfographicSpec;
  messages: LessonMessage[];
  attempts: AttemptRecord[];
  errors: string[];
  failedAttemptsCount: number;
  solved: boolean;
  masteryPercent: number;
  favorite: boolean;
  note: string;
  problemRaw?: string;
  tutoringState?: LessonStateSnapshot;
  methodExplanationPending?: boolean;
  reviewDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PracticeRun {
  id: string;
  lessonId: string;
  userId: string;
  subject: string;
  topic: string;
  tasks: PracticeTask[];
  records: PracticeAttemptRecord[];
  currentIndex: number; // 0..9
  completed: boolean;
  summary?: PracticeSummary;
  createdAt: string;
  updatedAt: string;
}

export interface HistoricalPracticeStat {
  id: string;
  userId: string;
  subject: string;
  topic: string;
  masteryPercent: number;
  correctFirstTry: number;
  independentCount: number;
  totalTasks: number;
  mainErrorType?: string;
  nextReviewDate: string;
  createdAt: string;
}

export interface TeacherClass {
  id: string;
  teacherId: string;
  name: string;
  grade: number;
  joinCode: string;
  studentIds: string[];
  createdAt: string;
}

export interface Assignment {
  id: string;
  teacherId: string;
  classId: string;
  title: string;
  subject: string;
  topic: string;
  prompt: string;
  dueDate?: string;
  createdAt: string;
}

export interface ApiUsageEntry {
  userId: string;
  latencyMs: number;
  model: string;
  approxTokens: number;
  approxCostUsd: number;
  ok: boolean;
  timestamp: string;
}

// Қатаң оқшауланған ішкі сақтау орны (userId кілті бойынша!)
const users = new Map<string, StudentProfile>();
const lessons = new Map<string, LessonRecord>();
const practiceRuns = new Map<string, PracticeRun>();
const practiceHistory: HistoricalPracticeStat[] = [];
const classes = new Map<string, TeacherClass>();
const assignments = new Map<string, Assignment>();
const apiLogs: ApiUsageEntry[] = [];
const quotaCounters = new Map<string, { day: string; count: number }>();

// Қауіпсіз оқу контентінің кэші (жеке дерексіз!)
const safeConceptCache = new Map<string, { content: string; visual?: InfographicSpec; createdAt: number }>();

export function getSafeCacheKey(params: { subject: string; gradeBand: string; normalizedPrompt: string; language: string }) {
  return crypto
    .createHash("sha256")
    .update(`${params.subject}|${params.gradeBand}|${params.language}|${params.normalizedPrompt.toLowerCase().trim()}`)
    .digest("hex");
}

export function getCachedConcept(key: string) {
  const hit = safeConceptCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.createdAt > 1000 * 60 * 60 * 24) {
    safeConceptCache.delete(key);
    return null;
  }
  return hit;
}

export function setCachedConcept(key: string, content: string, visual?: InfographicSpec) {
  if (safeConceptCache.size > 300) {
    const first = safeConceptCache.keys().next().value;
    if (first) safeConceptCache.delete(first);
  }
  safeConceptCache.set(key, { content, visual, createdAt: Date.now() });
}

export function defaultSkillScores(): Record<SkillKey, number> {
  return {
    logic: 50,
    reading: 50,
    math_literacy: 50,
    pattern: 50,
    spatial: 50,
    cause_effect: 50,
  };
}

export function createStudentProfile(input: {
  id?: string;
  name: string;
  grade: number;
  language?: "kk" | "ru";
  consentSource: "parent" | "school";
  interests?: string[];
  explanationStyle?: ExplanationStyle;
  classCode?: string;
}): StudentProfile {
  const id = input.id || crypto.randomUUID();
  let joinedClassId: string | undefined;
  if (input.classCode) {
    const code = input.classCode.trim().toUpperCase();
    for (const c of classes.values()) {
      if (c.joinCode === code) {
        if (!c.studentIds.includes(id)) c.studentIds.push(id);
        joinedClassId = c.id;
        break;
      }
    }
  }
  const profile: StudentProfile = {
    id,
    role: "student",
    name: input.name.trim(),
    grade: input.grade,
    language: input.language || "kk",
    consentSource: input.consentSource,
    consentGivenAt: new Date().toISOString(),
    interests: input.interests || [],
    explanationStyle: input.explanationStyle || "step_by_step",
    diagnosticDone: false,
    skillScores: defaultSkillScores(),
    classId: joinedClassId,
    createdAt: new Date().toISOString(),
  };
  users.set(id, profile);
  return profile;
}

export function getStudentProfile(id: string): StudentProfile | null {
  return users.get(id) ?? null;
}

export function ensureStudentProfileFromSession(session: {
  uid: string;
  name?: string;
  grade?: number;
  consentSource?: "parent" | "school";
}): StudentProfile | null {
  const existing = users.get(session.uid);
  if (existing) return existing;
  if (!session.name || !session.grade) return null;
  return createStudentProfile({
    id: session.uid,
    name: session.name,
    grade: session.grade,
    consentSource: session.consentSource || "parent",
  });
}

export function updateStudentProfile(
  id: string,
  patch: Partial<Pick<StudentProfile, "name" | "grade" | "language" | "interests" | "explanationStyle" | "diagnosticDone" | "skillScores">>
): StudentProfile | null {
  const p = users.get(id);
  if (!p) return null;
  if (patch.name !== undefined) p.name = patch.name.trim();
  if (patch.grade !== undefined) p.grade = patch.grade;
  if (patch.language !== undefined) p.language = patch.language;
  if (patch.interests !== undefined) p.interests = patch.interests;
  if (patch.explanationStyle !== undefined) p.explanationStyle = patch.explanationStyle;
  if (patch.diagnosticDone !== undefined) p.diagnosticDone = patch.diagnosticDone;
  if (patch.skillScores !== undefined) p.skillScores = patch.skillScores;
  return p;
}

export function consumeMemoryDailyQuota(userId: string, limit: number) {
  const day = new Date().toISOString().slice(0, 10);
  const cur = quotaCounters.get(userId);
  if (!cur || cur.day !== day) {
    quotaCounters.set(userId, { day, count: 1 });
    return { allowed: true, used: 1, remaining: Math.max(0, limit - 1) };
  }
  if (cur.count >= limit) return { allowed: false, used: limit, remaining: 0 };
  cur.count += 1;
  return { allowed: true, used: cur.count, remaining: Math.max(0, limit - cur.count) };
}

export function createLesson(params: {
  id?: string;
  userId: string;
  subject: string;
  topic: string;
  grade: number;
  taskType: string;
  initialQuestion: string;
}): LessonRecord {
  const id = params.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const lesson: LessonRecord = {
    id,
    userId: params.userId,
    subject: params.subject,
    topic: params.topic,
    grade: params.grade,
    taskType: params.taskType,
    initialQuestion: params.initialQuestion,
    latestExplanation: "",
    messages: [],
    attempts: [],
    errors: [],
    failedAttemptsCount: 0,
    solved: false,
    masteryPercent: 0,
    favorite: false,
    note: "",
    problemRaw: params.initialQuestion,
    tutoringState: createInitialLessonState(),
    createdAt: now,
    updatedAt: now,
  };
  lessons.set(id, lesson);
  return lesson;
}

/** Қатаң userId тексерісі — бір оқушы екіншісінің сабағын ешқашан көре алмайды! */
export function getLessonForUser(lessonId: string, userId: string): LessonRecord | null {
  const l = lessons.get(lessonId);
  if (!l || l.userId !== userId) return null;
  return l;
}

export function listLessonsForUser(
  userId: string,
  filters?: { subject?: string; search?: string; favoritesOnly?: boolean }
): LessonRecord[] {
  const out: LessonRecord[] = [];
  const q = filters?.search?.trim().toLowerCase();
  for (const l of lessons.values()) {
    if (l.userId !== userId) continue;
    if (filters?.subject && filters.subject !== "all" && l.subject !== filters.subject) continue;
    if (filters?.favoritesOnly && !l.favorite) continue;
    if (q) {
      const hay = `${l.subject} ${l.topic} ${l.initialQuestion} ${l.note}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    out.push(l);
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function deleteLessonForUser(
  lessonId: string,
  userId: string,
  keepStats: boolean
): boolean {
  const l = lessons.get(lessonId);
  if (!l || l.userId !== userId) return false;
  lessons.delete(lessonId);
  if (!keepStats) {
    for (const [rid, run] of practiceRuns.entries()) {
      if (run.lessonId === lessonId && run.userId === userId) practiceRuns.delete(rid);
    }
    for (let i = practiceHistory.length - 1; i >= 0; i--) {
      if (practiceHistory[i].userId === userId && practiceHistory[i].topic === l.topic) {
        practiceHistory.splice(i, 1);
      }
    }
  }
  return true;
}

export function deleteAllDataForUser(userId: string): number {
  let deleted = 0;
  for (const [id, l] of lessons.entries()) {
    if (l.userId === userId) {
      lessons.delete(id);
      deleted++;
    }
  }
  for (const [id, r] of practiceRuns.entries()) {
    if (r.userId === userId) practiceRuns.delete(id);
  }
  for (let i = practiceHistory.length - 1; i >= 0; i--) {
    if (practiceHistory[i].userId === userId) practiceHistory.splice(i, 1);
  }
  return deleted;
}

export function savePracticeRun(run: PracticeRun) {
  practiceRuns.set(run.id, run);
}

export function getPracticeRunForUser(runId: string, userId: string): PracticeRun | null {
  const r = practiceRuns.get(runId);
  if (!r || r.userId !== userId) return null;
  return r;
}

export function recordPracticeHistoryStat(stat: HistoricalPracticeStat) {
  practiceHistory.push(stat);
  // Соңғы жетістік білім картасын жаңартады; ескілері сақталады!
  const user = users.get(stat.userId);
  if (user) {
    const bump = stat.masteryPercent >= 80 ? 8 : stat.masteryPercent >= 50 ? 3 : -2;
    user.skillScores.math_literacy = Math.min(100, Math.max(15, user.skillScores.math_literacy + bump));
    user.skillScores.logic = Math.min(100, Math.max(15, user.skillScores.logic + Math.round(bump * 0.6)));
  }
}

export function getPracticeHistoryForUser(userId: string): HistoricalPracticeStat[] {
  return practiceHistory
    .filter((s) => s.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function logApiUsage(entry: ApiUsageEntry) {
  apiLogs.push(entry);
  if (apiLogs.length > 2000) apiLogs.shift();
}

export function getApiUsageStats(userId?: string) {
  const rows = userId ? apiLogs.filter((l) => l.userId === userId) : apiLogs;
  if (!rows.length) {
    return { calls: 0, avgLatencyMs: 0, totalCostUsd: 0, avgCostPerCallUsd: 0 };
  }
  const avgLatencyMs = Math.round(rows.reduce((s, r) => s + r.latencyMs, 0) / rows.length);
  const totalCostUsd = Number(rows.reduce((s, r) => s + r.approxCostUsd, 0).toFixed(5));
  return {
    calls: rows.length,
    avgLatencyMs,
    totalCostUsd,
    avgCostPerCallUsd: Number((totalCostUsd / rows.length).toFixed(6)),
  };
}

// --- Мұғалім сыныптары мен тапсырмалары ---
export function createTeacherClass(teacherId: string, name: string, grade: number): TeacherClass {
  const id = crypto.randomUUID();
  const joinCode = crypto.randomBytes(3).toString("hex").toUpperCase();
  const cls: TeacherClass = {
    id,
    teacherId,
    name: name.trim(),
    grade,
    joinCode,
    studentIds: [],
    createdAt: new Date().toISOString(),
  };
  classes.set(id, cls);
  return cls;
}

export function listClassesForTeacher(teacherId: string): TeacherClass[] {
  return Array.from(classes.values()).filter((c) => c.teacherId === teacherId);
}

export function assignStudentToClass(teacherId: string, classId: string, studentId: string): boolean {
  const c = classes.get(classId);
  if (!c || c.teacherId !== teacherId) return false;
  if (!users.has(studentId)) return false;
  if (!c.studentIds.includes(studentId)) c.studentIds.push(studentId);
  const s = users.get(studentId);
  if (s) s.classId = classId;
  return true;
}

export function createAssignment(params: {
  teacherId: string;
  classId: string;
  title: string;
  subject: string;
  topic: string;
  prompt: string;
  dueDate?: string;
}): Assignment | null {
  const c = classes.get(params.classId);
  if (!c || c.teacherId !== params.teacherId) return null;
  const a: Assignment = {
    id: crypto.randomUUID(),
    teacherId: params.teacherId,
    classId: params.classId,
    title: params.title.trim(),
    subject: params.subject.trim(),
    topic: params.topic.trim(),
    prompt: params.prompt.trim(),
    dueDate: params.dueDate,
    createdAt: new Date().toISOString(),
  };
  assignments.set(a.id, a);
  return a;
}

export function listAssignmentsForTeacher(teacherId: string): Assignment[] {
  return Array.from(assignments.values())
    .filter((a) => a.teacherId === teacherId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getAllStudentsInTeacherClasses(teacherId: string): StudentProfile[] {
  const ids = new Set<string>();
  for (const c of listClassesForTeacher(teacherId)) {
    for (const sid of c.studentIds) ids.add(sid);
  }
  const out: StudentProfile[] = [];
  for (const sid of ids) {
    const u = users.get(sid);
    if (u) out.push(u);
  }
  return out;
}

export function getAllLessonsForStudentIds(studentIds: string[]): LessonRecord[] {
  const set = new Set(studentIds);
  return Array.from(lessons.values()).filter((l) => set.has(l.userId));
}

export function getAllPracticeHistoryForStudentIds(studentIds: string[]): HistoricalPracticeStat[] {
  const set = new Set(studentIds);
  return practiceHistory.filter((h) => set.has(h.userId));
}
