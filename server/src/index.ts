import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { z } from "zod";
import { config, getMissingEnv } from "./config.js";
import { checkDbHealth } from "./db/pool.js";
import {
  createSessionCookieValue,
  parseCookies,
  requireSession,
  requireTeacherRole,
  SESSION_COOKIE,
  TEACHER_COOKIE,
  verifySessionCookieValue,
  type AuthedRequest,
} from "./middleware/auth.js";
import {
  extractTextFromPhoto,
  probeLiveAiConnection,
  runOylanBufferedTurn,
  type HistoryItem,
} from "./orchestrator.js";
import { validatePhotoPayload } from "./modules/photoReader.js";
import {
  assignStudentToClass,
  consumeMemoryDailyQuota,
  createAssignment,
  createLesson,
  createStudentProfile,
  createTeacherClass,
  deleteAllDataForUser,
  deleteLessonForUser,
  ensureStudentProfileFromSession,
  getApiUsageStats,
  getLessonForUser,
  getPracticeHistoryForUser,
  getPracticeRunForUser,
  getStudentProfile,
  listLessonsForUser,
  recordPracticeHistoryStat,
  savePracticeRun,
  updateStudentProfile,
} from "./modules/memory.js";
import {
  evaluateDiagnosticAnswers,
  getDiagnosticQuestionsForGrade,
} from "./modules/assessor.js";
import {
  buildPracticeSummary,
  generatePracticeSet,
  stripPracticeTaskSecrets,
} from "./modules/practiceGenerator.js";
import { numbersMatch, parseStudentAnswer } from "./modules/solver.js";
import { buildKnowledgeMap, buildLearningPath } from "./modules/planner.js";
import {
  deleteKnowledgeDocument,
  getKnowledgeBaseStats,
  indexKnowledgeMaterial,
  listKnowledgeDocuments,
} from "./modules/knowledgeRetriever.js";
import {
  buildTeacherCsvReport,
  buildTeacherDashboard,
} from "./modules/teacherAnalytics.js";

const app = express();
const rateBuckets = new Map<string, { windowStart: number; count: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const cur = rateBuckets.get(key);
  if (!cur || now - cur.windowStart > 60_000) {
    rateBuckets.set(key, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= config.rateLimitPerMinute) return false;
  cur.count += 1;
  return true;
}

function getClientStudent(req: AuthedRequest) {
  if (!req.userId) return null;
  return (
    getStudentProfile(req.userId) ||
    (req.sessionData ? ensureStudentProfileFromSession(req.sessionData) : null)
  );
}

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || origin === config.clientOrigin || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
  })
);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=()");
  next();
});
app.use(express.json({ limit: "9mb" }));

// --- 1) Жүйе күйі (балаға техникалық кілт/ENV атауларын көрсетпейді!) ---
app.get("/api/health", async (_req, res) => {
  const db = await checkDbHealth();
  const aiConfigured = Boolean(config.aiApiKey);
  res.status(db.ok ? 200 : 503).json({
    ok: db.ok,
    aiConfigured,
    storageMode: db.mode,
    dbConnected: db.ok && db.mode === "postgres",
    teacherCabinetConfigured: Boolean(config.teacherPassword),
    knowledgeBase: getKnowledgeBaseStats(),
  });
});

// Нақты ЖИ байланысын тексеру (ережелер жұмыс істегені үшін «қосылды» демейді!)
app.get("/api/ai/status", async (_req, res) => {
  const probe = await probeLiveAiConnection();
  res.json({
    liveConnected: probe.connected,
    model: probe.model,
    primaryModel: probe.primaryModel,
    usedFallback: Boolean(probe.usedFallback),
    latencyMs: probe.latencyMs,
    errorCode: probe.errorCode,
    stats: getApiUsageStats(),
  });
});

// --- 2) Оқушы тіркелуі / Профиль / Сессия ---
const ConsentSchema = z.object({
  name: z.string().trim().min(2, "Атыңды кемінде 2 әріппен жаз.").max(60),
  grade: z.number().int().min(1).max(11),
  language: z.enum(["kk", "ru"]).default("kk"),
  consentGiven: z.literal(true, {
    errorMap: () => ({ message: "Жалғастыру үшін ата-ана немесе мектеп келісімін белгілеңіз." }),
  }),
  consentSource: z.enum(["parent", "school"]),
  interests: z.array(z.string().max(40)).max(8).optional(),
  explanationStyle: z.enum(["visual", "step_by_step", "examples", "concise"]).optional(),
  classCode: z.string().max(20).optional(),
});

app.post("/api/auth/consent", (req, res) => {
  try {
    const body = ConsentSchema.parse(req.body);
    const profile = createStudentProfile({
      name: body.name,
      grade: body.grade,
      language: body.language,
      consentSource: body.consentSource,
      interests: body.interests,
      explanationStyle: body.explanationStyle,
      classCode: body.classCode,
    });
    const cookieVal = createSessionCookieValue({
      uid: profile.id,
      role: "student",
      name: profile.name,
      grade: profile.grade,
      consentSource: profile.consentSource,
    });
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE}=${encodeURIComponent(cookieVal)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}${
        config.isProduction ? "; Secure" : ""
      }`
    );
    res.status(201).json({ user: profile });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0]?.message || "Деректерді тексеріп қайта енгізіңіз." });
      return;
    }
    res.status(400).json({ error: "Тіркелу кезінде қате шықты. Қайта байқап көріңіз." });
  }
});

app.get("/api/auth/me", (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const session = verifySessionCookieValue(cookies[SESSION_COOKIE]);
  if (!session) {
    res.json({ user: null });
    return;
  }
  const profile = getStudentProfile(session.uid) || ensureStudentProfileFromSession(session);
  res.json({ user: profile });
});

const ProfilePatchSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  grade: z.number().int().min(1).max(11).optional(),
  language: z.enum(["kk", "ru"]).optional(),
  interests: z.array(z.string().max(40)).max(8).optional(),
  explanationStyle: z.enum(["visual", "step_by_step", "examples", "concise"]).optional(),
});

app.patch("/api/auth/profile", requireSession, (req: AuthedRequest, res) => {
  try {
    const patch = ProfilePatchSchema.parse(req.body);
    const existing = getClientStudent(req);
    if (!existing) {
      res.status(401).json({ error: "Қайта кіріңіз." });
      return;
    }
    const updated = updateStudentProfile(existing.id, patch);
    if (updated) {
      const cookieVal = createSessionCookieValue({
        uid: updated.id,
        role: "student",
        name: updated.name,
        grade: updated.grade,
        consentSource: updated.consentSource,
      });
      res.setHeader(
        "Set-Cookie",
        `${SESSION_COOKIE}=${encodeURIComponent(cookieVal)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}`
      );
    }
    res.json({ user: updated });
  } catch {
    res.status(400).json({ error: "Профиль деректерін жаңарту мүмкін болмады." });
  }
});

app.post("/api/auth/logout", (_req, res) => {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
  res.json({ ok: true });
});

// --- 3) Алғашқы диагностика (1–4, 5–7, 8–11 сыныптарға бөлек!) ---
app.get("/api/diagnostic", requireSession, (req: AuthedRequest, res) => {
  const user = getClientStudent(req);
  if (!user) {
    res.status(401).json({ error: "Қайта кіріңіз." });
    return;
  }
  res.json(getDiagnosticQuestionsForGrade(user.grade));
});

const DiagnosticSubmitSchema = z.object({
  answers: z.array(z.object({ id: z.string(), selectedKey: z.string() })).min(1).max(12),
});

app.post("/api/diagnostic/submit", requireSession, (req: AuthedRequest, res) => {
  try {
    const body = DiagnosticSubmitSchema.parse(req.body);
    const user = getClientStudent(req);
    if (!user) {
      res.status(401).json({ error: "Қайта кіріңіз." });
      return;
    }
    const result = evaluateDiagnosticAnswers(user.grade, body.answers);
    updateStudentProfile(user.id, {
      diagnosticDone: true,
      skillScores: result.skillScores,
    });
    res.json(result);
  } catch {
    res.status(400).json({ error: "Диагностика жауаптарын тексеру мүмкін болмады." });
  }
});

// --- 4) Суреттен мәтін оқу (OCR → оқушы растау/түзету → түсіндіру) ---
const PhotoOcrSchema = z.object({
  imageMime: z.string(),
  imageDataUrl: z.string(),
});

app.post("/api/photo/ocr", requireSession, async (req: AuthedRequest, res) => {
  if (!checkRateLimit(`ocr:${req.userId}`)) {
    res.status(429).json({ error: "Сұраныстар тым жиі жіберілді. Сәл күтіп қайта байқап көр." });
    return;
  }
  try {
    const body = PhotoOcrSchema.parse(req.body);
    const err = validatePhotoPayload(body.imageMime, body.imageDataUrl);
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    const result = await extractTextFromPhoto(body.imageDataUrl);
    res.json(result);
  } catch (err) {
    res.status(503).json({
      error:
        err instanceof Error
          ? err.message
          : "Суретті оқу кезінде қате шықты. Қайта түсіріп немесе мәтінмен жазып көр.",
    });
  }
});

// --- 5) Негізгі оқу диалогы (SSE, бірақ БУФЕРЛЕНГЕН + AnswerGuard тексергеннен кейін!) ---
const ChatSchema = z.object({
  lessonId: z.string().uuid().optional(),
  message: z.string().trim().min(1, "Сұрағыңды немесе тапсырмаңды жаз.").max(3500),
  modeHint: z.enum(["solve_problem", "explain_topic", "check_writing", "image_ask"]).optional(),
  quickAction: z.enum(["did_not_understand", "give_example", "check_answer", "show_one_step"]).optional(),
  activeProblemRaw: z.string().max(2500).optional(),
  imageMime: z.string().optional(),
  imageDataUrl: z.string().optional(),
  isNewQuestion: z.boolean().optional(),
});

app.post("/api/chat", requireSession, async (req: AuthedRequest, res) => {
  if (!checkRateLimit(`chat:${req.userId}`)) {
    res.status(429).json({ error: "Тым жылдам сұраныс жіберілді. 1 минуттан соң қайта байқап көр." });
    return;
  }

  let body: z.infer<typeof ChatSchema>;
  try {
    body = ChatSchema.parse(req.body);
  } catch (err) {
    res.status(400).json({
      error: err instanceof z.ZodError ? err.errors[0]?.message : "Сұрақ мәтіні жарамсыз.",
    });
    return;
  }

  const photoErr = validatePhotoPayload(body.imageMime, body.imageDataUrl);
  if (photoErr) {
    res.status(400).json({ error: photoErr });
    return;
  }

  const user = getClientStudent(req);
  if (!user) {
    res.status(401).json({ code: "SESSION_EXPIRED", error: "Сабақты жалғастыру үшін қайта кіріңіз." });
    return;
  }

  const quota = consumeMemoryDailyQuota(user.id, config.dailyRequestLimit);
  if (!quota.allowed) {
    res.status(429).json({
      error: `Бүгінгі оқу сұраныстарының шегі (${config.dailyRequestLimit}) аяқталды. Ертең қайта жалғастырайық!`,
    });
    return;
  }

  // Сабақ контекстін қатаң оқшаулау: жаңа сұрақ болса бұрынғы контекст араласпайды!
  let lesson =
    !body.isNewQuestion && body.lessonId ? getLessonForUser(body.lessonId, user.id) : null;

  if (!lesson) {
    lesson = createLesson({
      userId: user.id,
      subject: "Басқа пәндер",
      topic: body.message.slice(0, 64),
      grade: user.grade,
      taskType: "Теориялық сұрақ",
      initialQuestion: body.message,
    });
  }

  const history: HistoryItem[] = lesson.messages.slice(-8).map((m) => ({
    role: m.role,
    content: m.content,
  }));
  const previousAssistantText = [...lesson.messages]
    .reverse()
    .find((m) => m.role === "assistant")?.content;

  // Оқушы хабарламасын сақтау (сурет жеке ақпараты серверде қажетсіз сақталмайды!)
  lesson.messages.push({
    id: crypto.randomUUID(),
    role: "user",
    content: body.message,
    hasImage: Boolean(body.imageDataUrl),
    createdAt: new Date().toISOString(),
  });
  lesson.updatedAt = new Date().toISOString();

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent("meta", {
    lessonId: lesson.id,
    quotaRemaining: quota.remaining,
    quotaLimit: config.dailyRequestLimit,
  });

  try {
    const activeProb = body.isNewQuestion
      ? undefined
      : body.activeProblemRaw || lesson.problemRaw || lesson.initialQuestion;

    const outcome = await runOylanBufferedTurn(
      {
        userId: user.id,
        studentName: user.name,
        grade: user.grade,
        language: user.language,
        interests: user.interests,
        explanationStyle: user.explanationStyle,
        message: body.message,
        modeHint: body.modeHint,
        quickAction: body.quickAction,
        imageDataUrl: body.imageDataUrl,
        activeProblemRaw: activeProb,
        lessonId: lesson.id,
        lessonState: lesson.tutoringState,
        failedAttempts: lesson.failedAttemptsCount,
        previousAssistantText,
        history,
      },
      {
        onSkill: (skillName, detail) => sendEvent("skill", { skillName, detail }),
        onVisual: (spec) => sendEvent("visual", { spec }),
        onToken: (chunk) => sendEvent("token", { chunk }),
        onDone: () => {},
      }
    );

    // Сабақ дерегін жаңарту (жауаптар, қате санаты, меңгеру деңгейі)
    if (lesson.messages.length <= 2) {
      lesson.subject = outcome.subject;
      lesson.topic = outcome.topic;
      lesson.taskType = outcome.taskType;
    }
    lesson.latestExplanation = outcome.fullText;
    if (outcome.nextLessonState) lesson.tutoringState = outcome.nextLessonState;
    if (outcome.visualSpec) lesson.visualSpec = outcome.visualSpec;
    if (outcome.answerStatus === "correct") {
      lesson.solved = true;
      lesson.failedAttemptsCount = 0;
      lesson.masteryPercent = Math.max(lesson.masteryPercent, 75);
      lesson.methodExplanationPending = true;
      lesson.attempts.push({
        id: crypto.randomUUID(),
        answer: body.message,
        status: "correct",
        knowledgePenalty: false,
        createdAt: new Date().toISOString(),
      });
    } else if (outcome.answerStatus === "wrong") {
      if (outcome.knowledgePenalty) lesson.failedAttemptsCount += 1;
      if (outcome.errorCategory && !lesson.errors.includes(outcome.errorCategory)) {
        lesson.errors.push(outcome.errorCategory);
      }
      lesson.attempts.push({
        id: crypto.randomUUID(),
        answer: body.message,
        status: "wrong",
        errorCategory: outcome.errorCategory,
        knowledgePenalty: outcome.knowledgePenalty,
        createdAt: new Date().toISOString(),
      });
    } else if (outcome.answerStatus === "intermediate") {
      lesson.masteryPercent = Math.max(lesson.masteryPercent, 40);
      lesson.attempts.push({
        id: crypto.randomUUID(),
        answer: body.message,
        status: "intermediate",
        errorCategory: outcome.errorCategory,
        knowledgePenalty: false,
        createdAt: new Date().toISOString(),
      });
    } else if (!outcome.isGradedTask && outcome.aiMode !== "unavailable") {
      lesson.masteryPercent = Math.max(lesson.masteryPercent, 35);
    }

    lesson.messages.push({
      id: crypto.randomUUID(),
      role: "assistant",
      content: outcome.fullText,
      skillsUsed: outcome.usedSkills,
      visualSpec: outcome.visualSpec,
      createdAt: new Date().toISOString(),
    });
    lesson.updatedAt = new Date().toISOString();

    sendEvent("done", {
      lessonId: lesson.id,
      subject: outcome.subject,
      topic: outcome.topic,
      taskType: outcome.taskType,
      usedSkills: outcome.usedSkills,
      answerStatus: outcome.answerStatus,
      errorCategory: outcome.errorCategory,
      aiMode: outcome.aiMode,
      orbState: outcome.orbState,
      offerPracticeSet: outcome.offerPracticeSet,
      promptMethodCheck: outcome.promptMethodCheck,
      problemKind: outcome.problemKind,
      errorCode: outcome.errorCode,
      tutoringState: outcome.tutoringState,
      hintLevelUsed: outcome.hintLevelUsed,
      latencyMs: outcome.latencyMs,
    });
    res.end();
  } catch (err) {
    sendEvent("error", {
      message:
        err instanceof Error
          ? err.message
          : "Қазір жауап алу мүмкін болмады. Интернетті тексеріп, қайта байқап көр.",
    });
    res.end();
  }
});

// --- 6) Жеке кітапхана (CRUD, сүзгі, іздеу, таңдаулы, жазба, өшіру таңдауы) ---
app.get("/api/library", requireSession, (req: AuthedRequest, res) => {
  const subject = typeof req.query.subject === "string" ? req.query.subject : undefined;
  const search = typeof req.query.q === "string" ? req.query.q : undefined;
  const fav = req.query.favorites === "true";
  const list = listLessonsForUser(req.userId!, { subject, search, favoritesOnly: fav });
  res.json({ lessons: list });
});

app.get("/api/library/:id", requireSession, (req: AuthedRequest, res) => {
  const lesson = getLessonForUser(req.params.id, req.userId!);
  if (!lesson) {
    res.status(404).json({ error: "Сабақ табылмады." });
    return;
  }
  res.json({ lesson });
});

const LibraryPatchSchema = z.object({
  favorite: z.boolean().optional(),
  note: z.string().max(1000).optional(),
});

app.patch("/api/library/:id", requireSession, (req: AuthedRequest, res) => {
  const lesson = getLessonForUser(req.params.id, req.userId!);
  if (!lesson) {
    res.status(404).json({ error: "Сабақ табылмады." });
    return;
  }
  try {
    const body = LibraryPatchSchema.parse(req.body);
    if (body.favorite !== undefined) lesson.favorite = body.favorite;
    if (body.note !== undefined) lesson.note = body.note;
    lesson.updatedAt = new Date().toISOString();
    res.json({ lesson });
  } catch {
    res.status(400).json({ error: "Сабақ жазбасын сақтау мүмкін болмады." });
  }
});

app.delete("/api/library/:id", requireSession, (req: AuthedRequest, res) => {
  const keepStats = req.query.keepStats !== "false";
  const ok = deleteLessonForUser(req.params.id, req.userId!, keepStats);
  if (!ok) {
    res.status(404).json({ error: "Сабақ табылмады." });
    return;
  }
  res.json({ ok: true, keptStats: keepStats });
});

app.delete("/api/history", requireSession, (req: AuthedRequest, res) => {
  const deleted = deleteAllDataForUser(req.userId!);
  res.json({ ok: true, deletedLessons: deleted });
});

// --- 7) 10 бейімделген бекіту тапсырмасы ---
const PracticeStartSchema = z.object({
  lessonId: z.string().uuid().optional(),
  subject: z.string().min(1).max(80),
  topic: z.string().min(1).max(160),
  problemKind: z.string().optional(),
  methodExplanation: z.string().max(800).optional(),
});

app.post("/api/practice/start", requireSession, (req: AuthedRequest, res) => {
  const user = getClientStudent(req);
  if (!user) {
    res.status(401).json({ error: "Қайта кіріңіз." });
    return;
  }
  try {
    const body = PracticeStartSchema.parse(req.body);
    const tasks = generatePracticeSet({
      subject: body.subject,
      topic: body.topic,
      grade: user.grade,
      problemKind: body.problemKind as never,
    });
    const run = {
      id: crypto.randomUUID(),
      lessonId: body.lessonId || "",
      userId: user.id,
      subject: body.subject,
      topic: body.topic,
      tasks,
      records: [],
      currentIndex: 0,
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    savePracticeRun(run);
    res.status(201).json({
      runId: run.id,
      totalTasks: tasks.length,
      currentIndex: 0,
      task: stripPracticeTaskSecrets(tasks[0]),
    });
  } catch {
    res.status(400).json({ error: "Жаттығу жинағын бастау мүмкін болмады." });
  }
});

const PracticeAnswerSchema = z.object({
  answer: z.string().trim().min(1).max(600),
  hintsUsed: z.number().int().min(0).max(5).default(0),
  timeSpentSeconds: z.number().min(0).max(3600).default(15),
  attempts: z.number().int().min(1).max(10).default(1),
});

app.post("/api/practice/:runId/answer", requireSession, (req: AuthedRequest, res) => {
  const run = getPracticeRunForUser(req.params.runId, req.userId!);
  if (!run) {
    res.status(404).json({ error: "Жаттығу сессиясы табылмады." });
    return;
  }
  try {
    const body = PracticeAnswerSchema.parse(req.body);
    const task = run.tasks[run.currentIndex];
    if (!task) {
      res.status(400).json({ error: "Барлық тапсырма аяқталған.", summary: run.summary });
      return;
    }

    let correct = false;
    let errorType: string | undefined;
    if (task.expectedChoiceKey) {
      correct = body.answer.trim().toLowerCase() === task.expectedChoiceKey.toLowerCase();
      if (!correct) errorType = "Тақырыпты түсінбеу";
    } else if (task.expectedNumeric !== undefined) {
      const parsed = parseStudentAnswer(body.answer);
      if (!parsed) {
        res.json({
          correct: false,
          errorType: "Жауап пішімінің қатесі",
          feedback: "Жауабыңды сан түрінде жазып көр (білім ұпайың төмендемейді).",
          advance: false,
        });
        return;
      }
      correct = numbersMatch(parsed.value, task.expectedNumeric, { allowRepeatingRounding: true });
      if (!correct) errorType = "Арифметикалық қате";
    } else {
      // Ашық сұрақ — сөз санына емес, мазмұндылығына қарай бағалау (кемінде 2 мағыналы сөз!)
      correct = body.answer.replace(/[^\p{L}\p{N}\s]/gu, "").trim().split(/\s+/).filter((w) => w.length >= 2).length >= 2;
      if (!correct) errorType = "Толық аяқталмаған жауап";
    }

    const existing = run.records.find((r) => r.taskIndex === task.index);
    if (!correct && body.attempts < 2) {
      res.json({
        correct: false,
        errorType,
        feedback: task.errorExplanationIfWrong,
        hint: task.hint,
        advance: false,
      });
      return;
    }

    const record = {
      taskIndex: task.index,
      firstAttemptCorrect: correct && body.attempts === 1 && !existing,
      attempts: body.attempts,
      hintsUsed: body.hintsUsed,
      errorType: correct ? undefined : errorType,
      timeSpentSeconds: Math.round(body.timeSpentSeconds),
      independent: correct && body.hintsUsed === 0,
      needsTeacherHelp: !correct && body.attempts >= 2,
      completed: true,
    };
    run.records.push(record);
    run.currentIndex += 1;
    run.updatedAt = new Date().toISOString();

    if (run.currentIndex >= run.tasks.length) {
      run.completed = true;
      const summary = buildPracticeSummary(run.topic, run.tasks, run.records);
      run.summary = summary;
      recordPracticeHistoryStat({
        id: crypto.randomUUID(),
        userId: run.userId,
        subject: run.subject,
        topic: run.topic,
        masteryPercent: summary.masteryPercent,
        correctFirstTry: summary.correctFirstTry,
        independentCount: summary.independentCount,
        totalTasks: summary.totalTasks,
        mainErrorType: summary.mainErrorType,
        nextReviewDate: summary.nextReviewDate,
        createdAt: new Date().toISOString(),
      });
      if (run.lessonId) {
        const lesson = getLessonForUser(run.lessonId, run.userId);
        if (lesson) {
          lesson.masteryPercent = summary.masteryPercent;
          lesson.reviewDate = summary.nextReviewDate;
        }
      }
      res.json({
        correct,
        feedback: correct ? "Керемет! Соңғы тапсырманы да орындадың!" : task.errorExplanationIfWrong,
        advance: true,
        completed: true,
        summary,
      });
      return;
    }

    res.json({
      correct,
      feedback: correct ? "Дұрыс! Келесі тапсырмаға өтейік." : `${task.errorExplanationIfWrong} Келесі тапсырманы жеңілдетіп беремін.`,
      advance: true,
      completed: false,
      currentIndex: run.currentIndex,
      task: stripPracticeTaskSecrets(run.tasks[run.currentIndex]),
    });
  } catch {
    res.status(400).json({ error: "Жаттығу жауабын тексеру мүмкін болмады." });
  }
});

// --- 8) Білім картасы, Оқу бағыты, Нәтижелер ---
app.get("/api/knowledge-map", requireSession, (req: AuthedRequest, res) => {
  res.json(buildKnowledgeMap(req.userId!));
});

app.get("/api/learning-path", requireSession, (req: AuthedRequest, res) => {
  res.json({ steps: buildLearningPath(req.userId!) });
});

app.get("/api/results", requireSession, (req: AuthedRequest, res) => {
  const history = getPracticeHistoryForUser(req.userId!);
  const lessons = listLessonsForUser(req.userId!);
  res.json({
    practiceHistory: history,
    totalLessons: lessons.length,
    solvedLessons: lessons.filter((l) => l.solved).length,
    favoritesCount: lessons.filter((l) => l.favorite).length,
  });
});

// --- 9) RAG Білім қоры (шын статистика — қорда жоқ материалды бар демейді!) ---
app.get("/api/kb/stats", (_req, res) => {
  res.json(getKnowledgeBaseStats());
});

app.get("/api/kb/documents", requireTeacherRole, (_req, res) => {
  res.json({ documents: listKnowledgeDocuments() });
});

const KbDocSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subject: z.string().trim().min(2).max(80),
  grade: z.number().int().min(1).max(11),
  topic: z.string().trim().min(2).max(160),
  learningObjective: z.string().max(400).default(""),
  source: z.string().trim().min(2).max(160),
  version: z.string().max(24).optional(),
  format: z.enum(["txt", "pdf", "docx"]).default("txt"),
  textContent: z.string().trim().min(20).max(50_000),
});

app.post("/api/kb/documents", requireTeacherRole, (req, res) => {
  try {
    const body = KbDocSchema.parse(req.body);
    const doc = indexKnowledgeMaterial(body);
    res.status(201).json({ id: doc.id, title: doc.title, chunkCount: doc.chunks.length });
  } catch {
    res.status(400).json({ error: "Оқу материалын индекстеу мүмкін болмады. Өрістерді тексеріңіз." });
  }
});

app.delete("/api/kb/documents/:id", requireTeacherRole, (req, res) => {
  const ok = deleteKnowledgeDocument(req.params.id);
  res.status(ok ? 200 : 404).json({ ok });
});

// --- 10) Мұғалім кабинеті (бөлек рөл + бөлек құпиясөзбен!) ---
const TeacherLoginSchema = z.object({
  password: z.string().min(1),
  name: z.string().trim().min(2).max(60).default("Мұғалім"),
});

app.post("/api/teacher/login", (req, res) => {
  if (!config.teacherPassword) {
    res.status(503).json({
      error: "Мұғалім кабинетіне арналған құпиясөз серверде әлі бапталмаған.",
    });
    return;
  }
  try {
    const body = TeacherLoginSchema.parse(req.body);
    const a = Buffer.from(body.password);
    const b = Buffer.from(config.teacherPassword);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: "Құпиясөз қате. Қайта тексеріп енгізіңіз." });
      return;
    }
    const teacherId = "teacher-primary";
    const cookieVal = createSessionCookieValue({
      uid: teacherId,
      role: "teacher",
      name: body.name,
    });
    res.setHeader(
      "Set-Cookie",
      `${TEACHER_COOKIE}=${encodeURIComponent(cookieVal)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 12}${
        config.isProduction ? "; Secure" : ""
      }`
    );
    res.json({ ok: true, teacher: { id: teacherId, name: body.name, role: "teacher" } });
  } catch {
    res.status(400).json({ error: "Кіру деректері жарамсыз." });
  }
});

app.post("/api/teacher/logout", (_req, res) => {
  res.setHeader("Set-Cookie", `${TEACHER_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
  res.json({ ok: true });
});

app.get("/api/teacher/me", (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const s = verifySessionCookieValue(cookies[TEACHER_COOKIE]);
  if (!s || (s.role !== "teacher" && s.role !== "admin")) {
    res.json({ teacher: null });
    return;
  }
  res.json({ teacher: { id: s.uid, name: s.name || "Мұғалім", role: s.role } });
});

app.get("/api/teacher/dashboard", requireTeacherRole, (req: AuthedRequest, res) => {
  res.json(buildTeacherDashboard(req.userId!));
});

const ClassSchema = z.object({
  name: z.string().trim().min(2).max(60),
  grade: z.number().int().min(1).max(11),
});

app.post("/api/teacher/classes", requireTeacherRole, (req: AuthedRequest, res) => {
  try {
    const body = ClassSchema.parse(req.body);
    const cls = createTeacherClass(req.userId!, body.name, body.grade);
    res.status(201).json({ class: cls });
  } catch {
    res.status(400).json({ error: "Сынып құру мүмкін болмады." });
  }
});

app.post("/api/teacher/classes/:id/assign", requireTeacherRole, (req: AuthedRequest, res) => {
  const studentId = typeof req.body?.studentId === "string" ? req.body.studentId : "";
  const ok = assignStudentToClass(req.userId!, req.params.id, studentId);
  if (!ok) {
    res.status(404).json({ error: "Сынып немесе оқушы табылмады." });
    return;
  }
  res.json({ ok: true });
});

const AssignmentSchema = z.object({
  classId: z.string().uuid(),
  title: z.string().trim().min(2).max(140),
  subject: z.string().trim().min(2).max(80),
  topic: z.string().trim().min(2).max(140),
  prompt: z.string().trim().min(5).max(1500),
  dueDate: z.string().optional(),
});

app.post("/api/teacher/assignments", requireTeacherRole, (req: AuthedRequest, res) => {
  try {
    const body = AssignmentSchema.parse(req.body);
    const created = createAssignment({ ...body, teacherId: req.userId! });
    if (!created) {
      res.status(404).json({ error: "Сынып табылмады." });
      return;
    }
    res.status(201).json({ assignment: created });
  } catch {
    res.status(400).json({ error: "Үй тапсырмасын құру мүмкін болмады." });
  }
});

app.get("/api/teacher/export.csv", requireTeacherRole, (req: AuthedRequest, res) => {
  const data = buildTeacherDashboard(req.userId!);
  const csv = buildTeacherCsvReport(data);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="oylan-class-report.csv"');
  res.send(csv);
});

// Production: serve built React client (client/dist) on same origin for Render/Railway/VPS
const __serverDir = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__serverDir, "../../client/dist");
const clientIndexHtml = path.join(clientDistDir, "index.html");
if (fs.existsSync(clientIndexHtml)) {
  app.use(express.static(clientDistDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      next();
      return;
    }
    res.sendFile(clientIndexHtml);
  });
}

app.listen(config.port, "0.0.0.0", () => {
  const missing = getMissingEnv();
  console.log(`OYLAN AI сервері іске қосылды: http://localhost:${config.port}`);
  console.log(
    config.isDbEnabled
      ? "Дерекқор режимі: PostgreSQL"
      : "Дерекқор режимі: жедел жад (PostgreSQL қосылмаған)"
  );
  if (missing.length > 0) {
    console.warn(`Ескерту: серверлік баптауда бос өріс бар (${missing.length}).`);
  }
});
