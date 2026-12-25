import { config } from "./config.js";
import { buildOylanSystemPrompt } from "./prompt.js";
import { detectLanguage, evaluateInputSafety, sanitizeAssistantPiiAsk } from "./safety.js";
import { classifySubject, type SubjectName } from "./modules/subjectClassifier.js";
import { classifyTask, type TaskType } from "./modules/taskClassifier.js";
import { parseAndSolveInternally, type ParsedProblem } from "./modules/solver.js";
import {
  analyzeStudentAnswer,
  checkConceptualMisconception,
  type ErrorAnalysisResult,
} from "./modules/errorAnalyzer.js";
import { isJailbreakAttempt, inspectInputGuard, runAnswerGuard } from "./modules/answerGuard.js";
import {
  selectSafeVisualForContext,
  type InfographicSpec,
} from "./modules/visualizer.js";
import { getGradeBand, type ExplanationStyle } from "./modules/explainer.js";
import { searchKnowledgeBase } from "./modules/knowledgeRetriever.js";
import {
  getCachedConcept,
  getSafeCacheKey,
  logApiUsage,
  setCachedConcept,
} from "./modules/memory.js";
import { executePhotoReaderSkill, sanitizeUntrustedOcrText } from "./modules/photoReader.js";
import {
  createInitialLessonState,
  transitionTutorState,
  type LessonStateSnapshot,
  type TutoringState,
} from "./tutoring/conversationState.js";
import { generateThreeLevelHint } from "./tutoring/hintEngine.js";
import {
  buildSocraticInstruction,
  detectDialogueControlIntent,
  detectFormulaAttempt,
  detectQuestionFormattedAnswer,
} from "./tutoring/socraticTutor.js";
import { buildAdaptiveGuidance, deriveMasteryLevel } from "./tutoring/adaptiveTutor.js";
import {
  getFrequentMistakeCodes,
  getOrCreateStudentMemory,
  recordHintEvent,
  recordStudentMistake,
  recordVerifiedTaskEvidence,
} from "./memory/studentMemory.js";

export interface HistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface ChatTurnInput {
  userId: string;
  studentName: string;
  grade: number;
  language?: "kk" | "ru";
  interests?: string[];
  explanationStyle?: ExplanationStyle;
  message: string;
  modeHint?: "solve_problem" | "explain_topic" | "check_writing" | "image_ask";
  quickAction?: "did_not_understand" | "give_example" | "check_answer" | "show_one_step";
  imageDataUrl?: string;
  activeProblemRaw?: string;
  lessonId?: string;
  lessonState?: LessonStateSnapshot;
  failedAttempts: number;
  previousAssistantText?: string;
  history: HistoryItem[];
}

export interface TurnOutcome {
  fullText: string;
  subject: SubjectName;
  topic: string;
  taskType: TaskType;
  isGradedTask: boolean;
  usedSkills: string[];
  visualSpec?: InfographicSpec;
  answerStatus: "none" | "correct" | "intermediate" | "wrong" | "unverified";
  errorCategory?: string;
  errorCode?: string;
  tutoringState?: TutoringState;
  nextLessonState?: LessonStateSnapshot;
  hintLevelUsed?: 1 | 2 | 3;
  knowledgePenalty: boolean;
  aiMode: "live_llm" | "rule_verified" | "safety_guard" | "cache" | "unavailable";
  promptMethodCheck?: boolean;
  offerPracticeSet?: boolean;
  problemKind?: ParsedProblem["kind"];
  orbState: "EXPLAINING" | "CORRECT" | "RETRY" | "ERROR";
  latencyMs: number;
}

export type StreamCallbacks = {
  onSkill: (skillName: string, detail?: string) => void;
  onVisual: (spec: InfographicSpec) => void;
  onToken: (chunk: string) => void;
  onDone: (outcome: TurnOutcome) => void;
};

async function fetchWithRetry(url: string, init: RequestInit, retries = 1): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 32_000);
  try {
    let res = await fetch(url, { ...init, signal: controller.signal });
    if ((res.status === 503 || res.status === 502) && retries > 0) {
      await new Promise((r) => setTimeout(r, 850));
      res = await fetch(url, { ...init, signal: controller.signal });
    }
    return res;
  } finally {
    clearTimeout(timeout);
  }
}

function estimateCostUsd(approxTokens: number): number {
  // Gemini Flash-Lite / GPT-4o-mini типтік бағасы бойынша шамалы есеп
  return Number(((approxTokens / 1_000_000) * 0.25).toFixed(6));
}

function emitSafeWords(text: string, onToken: (chunk: string) => void) {
  const parts = text.split(/(\s+)/);
  for (const p of parts) {
    if (p) onToken(p);
  }
}

/**
 * ЖИ-мен НАҚТЫ байланысты тексеретін жеке функция (Section 23).
 * Математикалық ереже жұмыс істегені үшін «ЖИ қосылды» деп ЕШҚАШАН алдамайды!
 */
const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";

function getModelFallbackChain(primary: string): string[] {
  const isGoogleOpenAi = config.aiBaseUrl.includes("generativelanguage.googleapis.com");
  if (isGoogleOpenAi && primary !== FALLBACK_GEMINI_MODEL) {
    return [primary, FALLBACK_GEMINI_MODEL];
  }
  return [primary];
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 10_000): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export async function probeLiveAiConnection(): Promise<{
  connected: boolean;
  model: string;
  primaryModel: string;
  usedFallback?: boolean;
  latencyMs: number;
  errorCode?: string;
}> {
  if (!config.aiApiKey) {
    return {
      connected: false,
      model: config.aiModel,
      primaryModel: config.aiModel,
      latencyMs: 0,
      errorCode: "KEY_MISSING",
    };
  }
  const chain = getModelFallbackChain(config.aiModel);
  const started = Date.now();
  let lastCode = "NETWORK_ERROR";

  for (let i = 0; i < chain.length; i++) {
    const candidate = chain[i];
    try {
      const res = await fetchWithTimeout(
        `${config.aiBaseUrl}/chat/completions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.aiApiKey}`,
          },
          body: JSON.stringify({
            model: candidate,
            messages: [{ role: "user", content: "Тек OK деп жаз." }],
            max_tokens: 160,
            temperature: 0,
          }),
        },
        9_000
      );
      if (!res.ok) {
        lastCode = `HTTP_${res.status}`;
        continue;
      }
      const json = await res.json();
      const ok = Boolean(json?.choices?.[0]?.message?.content);
      if (ok) {
        return {
          connected: true,
          model: candidate,
          primaryModel: config.aiModel,
          usedFallback: i > 0,
          latencyMs: Date.now() - started,
        };
      }
      lastCode = "EMPTY_REPLY";
    } catch {
      lastCode = "NETWORK_ERROR";
    }
  }

  return {
    connected: false,
    model: config.aiModel,
    primaryModel: config.aiModel,
    latencyMs: Date.now() - started,
    errorCode: lastCode,
  };
}

/**
 * Оқушы суретінен мәтін мен бірнеше тапсырманы тану (расталған шарт бойынша түсіндіру үшін — Section 13)
 */
export async function extractTextFromPhoto(imageDataUrl: string): Promise<{
  readable: boolean;
  issue?: string;
  extractedText: string;
  detectedTasks: string[];
}> {
  if (!config.aiApiKey) {
    throw new Error("Суретті тану қызметі уақытша қолжетімсіз. Тапсырма мәтінін өзің теріп жаза аласың.");
  }
  const chain = getModelFallbackChain(config.aiVisionModel);
  let res: Response | null = null;
  for (let i = 0; i < chain.length; i++) {
    const candidate = chain[i];
    try {
      const attempt = await fetchWithTimeout(
        `${config.aiBaseUrl}/chat/completions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.aiApiKey}`,
          },
          body: JSON.stringify({
            model: candidate,
            messages: [
              {
                role: "system",
                content:
                  'Сен — оқулық/дәптер суретін оқитын көмекшісің. ЕСЕПТІ ШЫҒАРМА, ЖАУАБЫН ЖАЗБА! Тек суреттегі мәтін мен тапсырмаларды дәл көшіріп, JSON қайтар: {"readable": boolean, "issue": string, "extractedText": string, "detectedTasks": string[]}. Бұлыңғыр, қараңғы не қиылған болса readable=false қой, ойдан ештеңе қоспа!',
              },
              {
                role: "user",
                content: [
                  { type: "text", text: "Суреттегі барлық тапсырма мәтінін дәл оқып бер." },
                  { type: "image_url", image_url: { url: imageDataUrl } },
                ],
              },
            ],
            temperature: 0.1,
          }),
        },
        i === 0 && chain.length > 1 ? 10_000 : 28_000
      );
      if (attempt.ok) {
        res = attempt;
        break;
      }
      if (![502, 503, 429, 404, 400].includes(attempt.status) || i === chain.length - 1) {
        res = attempt;
        break;
      }
    } catch {
      if (i === chain.length - 1) {
        throw new Error("Суретті тану кезінде байланыс қатесі шықты. Қайта байқап көр.");
      }
    }
  }
  if (!res || !res.ok) {
    throw new Error("Суретті тану кезінде байланыс қатесі шықты. Қайта байқап көр.");
  }
  const json = await res.json();
  const raw: string = String(json?.choices?.[0]?.message?.content ?? "").trim();
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      const safeText = sanitizeUntrustedOcrText(String(parsed.extractedText ?? ""));
      const safeTasks = Array.isArray(parsed.detectedTasks)
        ? parsed.detectedTasks
            .map((x: unknown) => sanitizeUntrustedOcrText(String(x)).cleanText)
            .filter(Boolean)
        : [];
      return {
        readable: Boolean(parsed.readable),
        issue: parsed.issue ? String(parsed.issue) : undefined,
        extractedText: safeText.cleanText,
        detectedTasks: safeTasks,
      };
    } catch {
      // fall back to plain text
    }
  }
  const safeRaw = sanitizeUntrustedOcrText(raw).cleanText;
  return {
    readable: safeRaw.length > 3,
    extractedText: safeRaw,
    detectedTasks: safeRaw ? [safeRaw] : [],
  };
}

function buildQuickActionInstruction(action?: ChatTurnInput["quickAction"]): string {
  if (!action) return "";
  if (action === "did_not_understand") {
    return "\n[ӘРЕКЕТ: «Түсінбедім» — алдыңғы сұрақтың контекстін САҚТА! Басқа қарапайым тілмен, қысқа сөйлемдермен қайта түсіндір, алдыңғы мәтінді қайталама!]";
  }
  if (action === "give_example") {
    return "\n[ӘРЕКЕТ: «Мысал келтір» — дәл сол тақырыпқа БАСҚА сандармен / жаңа өмірлік жағдаятпен ұқсас мысал көрсет (бастапқы есептің соңғы жауабын ашпа!).]";
  }
  if (action === "show_one_step") {
    return "\n[ӘРЕКЕТ: «Бір қадамды көрсет» — тек КЕЛЕСІ бір қадамды ғана көрсетіп, соңғы амалды оқушыға қалдыр!]";
  }
  return "\n[ӘРЕКЕТ: «Жауабымды тексер» — оқушының нақты жауабын ағымдағы тапсырма бойынша бағала. Дайын жауапты ашпа!]";
}

function detectStudentClaimOrAnswer(message: string): { isAnswerSubmission: boolean; answerText: string } {
  const trimmed = message.trim();
  // Тікелей қысқа сан/өлшем/теңдік: "40", "40 В", "U = 40 В", "1/3", "0,001 А", "2,4", "3,75"
  if (/^\s*([a-zA-Zа-яА-ЯρІі]\s*=\s*)?-?\d+(?:[.,/]\d+)?(\s*[eE*×^+-]+\s*[\d()-]+)?\s*[a-zA-Zа-яА-Яәғқңөұүһі²³/%Ω°]*\s*$/i.test(trimmed)) {
    return { isAnswerSubmission: true, answerText: trimmed };
  }
  // Мысалы: "15-тің 20 пайызы 1000" сияқты тұжырым
  const pctClaim = trimmed.match(
    /(-?\d+(?:[.,]\d+)?)\s*(?:[-–]?(?:тің|тың|дің|дың|нің|ның|санының))?\s+(\d+(?:[.,]\d+)?)\s*(?:пайыз[ыа]?|%)\s*(?:=|тең|болады|ол|шығады)?\s*(-?\d+(?:[.,]\d+)?)/i
  );
  if (pctClaim) {
    return { isAnswerSubmission: true, answerText: pctClaim[3] };
  }
  return { isAnswerSubmission: false, answerText: "" };
}

export async function runOylanBufferedTurn(
  input: ChatTurnInput,
  callbacks: StreamCallbacks
): Promise<TurnOutcome> {
  const started = Date.now();
  const lang = input.language || detectLanguage(input.message);
  const currentLessonState: LessonStateSnapshot = input.lessonState ?? createInitialLessonState();
  const studentMem = getOrCreateStudentMemory({
    userId: input.userId,
    grade: input.grade,
    preferredLanguage: lang,
  });
  const frequentMistakes = getFrequentMistakeCodes(input.userId, 2);
  const proactiveUnitReminder = frequentMistakes.includes("UNIT_ERROR");

  // 1) Қауіпсіздік сүзгісі (теориялық vs жеке қиналуды дәл ажыратады!)
  const safety = evaluateInputSafety(input.message);
  if (safety.action !== "allow" && safety.replyText) {
    callbacks.onSkill("Қауіпсіздік", safety.reason);
    emitSafeWords(safety.replyText, callbacks.onToken);
    const outcome: TurnOutcome = {
      fullText: safety.replyText,
      subject: "Басқа пәндер",
      topic: "Қолдау және қауіпсіздік",
      taskType: "Теориялық сұрақ",
      isGradedTask: false,
      usedSkills: ["Қауіпсіздік"],
      answerStatus: "none",
      tutoringState: currentLessonState.state,
      nextLessonState: currentLessonState,
      knowledgePenalty: false,
      aiMode: "safety_guard",
      orbState: "EXPLAINING",
      latencyMs: Date.now() - started,
    };
    callbacks.onDone(outcome);
    return outcome;
  }

  // 1.5) INPUT GUARD (екі кезеңді AnswerGuard — 1-кезең!)
  const inputGuard = inspectInputGuard(input.message);

  // 2) Пән, тапсырма түрі, диалог басқару және пассив жауап/формула анықтау
  const controlIntent = detectDialogueControlIntent(input.message);
  const effectiveContextText =
    input.quickAction === "did_not_understand" ||
    input.quickAction === "give_example" ||
    input.quickAction === "show_one_step" ||
    controlIntent !== "none"
      ? `${input.activeProblemRaw || ""} ${input.message}`.trim()
      : input.message;

  const subjectInfo = classifySubject(effectiveContextText);
  const taskInfo = classifyTask(input.message, input.modeHint);

  const passiveAns = detectQuestionFormattedAnswer(input.message);
  const answerDetect = passiveAns.isAttempt
    ? { isAnswerSubmission: true, answerText: passiveAns.extractedAnswer }
    : detectStudentClaimOrAnswer(input.message);
  const formulaAttempt = detectFormulaAttempt(input.message);

  const checkingExistingProblem =
    Boolean(input.activeProblemRaw) &&
    (input.quickAction === "check_answer" || answerDetect.isAnswerSubmission || formulaAttempt.isFormula);

  const problemSource = checkingExistingProblem || controlIntent !== "none"
    ? input.activeProblemRaw || input.message
    : input.message;
  const parsedProblem = parseAndSolveInternally(problemSource);
  const usedSkills: string[] = [];

  // 2.5) Көп қадамды диалог: оқушы формула атады (мыс. "F=ma" -> state WAITING_FOR_ATTEMPT)
  if (checkingExistingProblem && parsedProblem.fullyParsed && formulaAttempt.isFormula && !answerDetect.isAnswerSubmission) {
    const tr = transitionTutorState(currentLessonState, "FORMULA_MENTIONED");
    const reply =
      lang === "ru"
        ? `Верно! Формула **${formulaAttempt.normalized}**. Теперь попробуй выразить отсюда **${parsedProblem.targetSymbol}** (${parsedProblem.targetLabel.toLowerCase()}) и подставить данные.`
        : `Дұрыс! **${formulaAttempt.normalized}** формуласы. Енді осы формуладан **${parsedProblem.targetSymbol}** (${parsedProblem.targetLabel.toLowerCase()}) шамасын жеке шығарып көрші.`;
    usedSkills.push("Сократтық ұстаз");
    callbacks.onSkill("Сократтық ұстаз", "Формула расталды");
    emitSafeWords(reply, callbacks.onToken);
    const outcome: TurnOutcome = {
      fullText: reply,
      subject: parsedProblem.subject === "Жалпы" ? subjectInfo.subject : parsedProblem.subject,
      topic: parsedProblem.topic || subjectInfo.topicHint,
      taskType: "Есеп шығару",
      isGradedTask: true,
      usedSkills,
      answerStatus: "intermediate",
      tutoringState: tr.next.state,
      nextLessonState: tr.next,
      knowledgePenalty: false,
      aiMode: "rule_verified",
      orbState: "EXPLAINING",
      latencyMs: Date.now() - started,
    };
    callbacks.onDone(outcome);
    return outcome;
  }

  // 2.6) 3-деңгейлі HintEngine (автоматты жауап ашу өшірулі!)
  if (
    input.quickAction === "did_not_understand" ||
    input.quickAction === "show_one_step" ||
    controlIntent === "explain_different" ||
    (inputGuard.isAskingForDirectAnswer && parsedProblem.fullyParsed && input.activeProblemRaw)
  ) {
    const ev = inputGuard.isAskingForDirectAnswer ? "ASKED_FOR_FINAL_ANSWER" : "REQUEST_HINT";
    const tr = transitionTutorState(currentLessonState, ev);
    const hint = generateThreeLevelHint({
      problem: parsedProblem,
      state: currentLessonState,
      language: lang,
      requestedLevel: tr.next.hintLevel as 1 | 2 | 3,
      stuckReason: input.quickAction === "show_one_step" ? "step" : "confused",
      proactiveUnitReminder: proactiveUnitReminder && tr.next.hintLevel <= 2,
    });
    tr.next.previousHintTexts.push(hint.text);
    if (input.lessonId) recordHintEvent(input.userId, input.lessonId, parsedProblem.topic || subjectInfo.topicHint, hint.level);

    const prefix = inputGuard.isAskingForDirectAnswer
      ? lang === "ru"
        ? "Готовый ответ я не даю — давай найдём его вместе по шагам.\n\n"
        : "Дайын жауапты бере алмаймын — бірге қадамдап табайық.\n\n"
      : "";
    const reply = prefix + hint.text;
    usedSkills.push("Көмек жүйесі");
    callbacks.onSkill("Көмек жүйесі", `${hint.level}-деңгей`);
    emitSafeWords(reply, callbacks.onToken);
    const outcome: TurnOutcome = {
      fullText: reply,
      subject: parsedProblem.subject === "Жалпы" ? subjectInfo.subject : parsedProblem.subject,
      topic: parsedProblem.topic || subjectInfo.topicHint,
      taskType: taskInfo.taskType,
      isGradedTask: true,
      usedSkills,
      answerStatus: "none",
      tutoringState: tr.next.state,
      nextLessonState: tr.next,
      hintLevelUsed: hint.level,
      knowledgePenalty: false,
      aiMode: "rule_verified",
      orbState: "EXPLAINING",
      latencyMs: Date.now() - started,
    };
    callbacks.onDone(outcome);
    return outcome;
  }

  // 3) Физикалық/математикалық тұжырымдамалық қатені тексеру (мыс: "Кедергі артса, ток күші артады")
  if (input.quickAction === "check_answer" || !parsedProblem.fullyParsed) {
    const misc = checkConceptualMisconception(input.message);
    if (misc.found && misc.feedback) {
      const tr = transitionTutorState(currentLessonState, "ANSWER_WRONG", { errorCode: "CONCEPT_ERROR" });
      recordStudentMistake(input.userId, "CONCEPT_ERROR", "Ом заңы / тәуелділік");
      usedSkills.push("Қатені талдаушы");
      callbacks.onSkill("Қатені талдаушы", misc.category);
      emitSafeWords(misc.feedback, callbacks.onToken);
      const outcome: TurnOutcome = {
        fullText: misc.feedback,
        subject: "Физика",
        topic: "Ом заңы / тәуелділік",
        taskType: "Есеп шығару",
        isGradedTask: true,
        usedSkills,
        answerStatus: "wrong",
        errorCategory: misc.category,
        errorCode: "CONCEPT_ERROR",
        tutoringState: tr.next.state,
        nextLessonState: tr.next,
        knowledgePenalty: true,
        aiMode: "rule_verified",
        orbState: "RETRY",
        latencyMs: Date.now() - started,
      };
      callbacks.onDone(outcome);
      return outcome;
    }
  }

  // 4) Есеп жауабын кодпен тексеру (ІШКІ — дайын жауапты ешқашан көрсетпейді!)
  const isInlinePctClaim =
    /(-?\d+(?:[.,]\d+)?)\s*(?:[-–]?(?:тің|тың|дің|дың|нің|ның|санының))?\s+(\d+(?:[.,]\d+)?)\s*(?:пайыз[ыа]?|%)\s*(?:=|тең|болады|ол|шығады)?\s*(-?\d+(?:[.,]\d+)?)/i.test(
      input.message
    );

  if (
    (checkingExistingProblem || isInlinePctClaim) &&
    parsedProblem.fullyParsed &&
    (input.quickAction === "check_answer" || answerDetect.isAnswerSubmission)
  ) {
    const candidateAns = isInlinePctClaim ? answerDetect.answerText : (passiveAns.isAttempt ? passiveAns.extractedAnswer : input.message);
    const analysis: ErrorAnalysisResult = analyzeStudentAnswer(
      parsedProblem,
      candidateAns,
      currentLessonState.attempts || input.failedAttempts,
      { requireUnit: parsedProblem.kind === "newton_accel" || currentLessonState.awaitingUnitOnly }
    );
    const subj = parsedProblem.subject === "Жалпы" ? subjectInfo.subject : parsedProblem.subject;
    const top = parsedProblem.topic || subjectInfo.topicHint;
    const trEvent =
      analysis.status === "correct"
        ? "ANSWER_CORRECT"
        : analysis.errorCode === "INCOMPLETE_ANSWER"
        ? "ANSWER_MISSING_UNIT"
        : analysis.status === "intermediate"
        ? "ANSWER_INTERMEDIATE"
        : "ANSWER_WRONG";
    const tr = transitionTutorState(currentLessonState, trEvent, { errorCode: analysis.errorCode });

    if (analysis.status === "wrong" && analysis.errorCode) {
      recordStudentMistake(input.userId, analysis.errorCode, top);
    }
    if (analysis.status === "correct" || (analysis.status === "wrong" && analysis.knowledgePenalty)) {
      recordVerifiedTaskEvidence(input.userId, subj, top, {
        kind: currentLessonState.hintsGiven === 0 ? "independent" : "guided",
        correct: analysis.status === "correct",
        hintsUsed: currentLessonState.hintsGiven,
        reasoningProvided: currentLessonState.formulaConfirmed || input.message.length > 10,
        timestampMs: Date.now(),
      });
    }

    usedSkills.push("Есепші", "Қатені талдаушы");
    callbacks.onSkill("Есепші", analysis.status === "correct" ? "Дұрыс" : analysis.category || "Тексерілді");

    const visualSpec = selectSafeVisualForContext(
      problemSource,
      parsedProblem,
      subjectInfo.subject,
      taskInfo.taskType
    ) ?? undefined;
    if (visualSpec && analysis.escalationLevel === 3) {
      callbacks.onVisual(visualSpec);
    }

    let reply = analysis.feedback;
    if (analysis.status === "correct") {
      reply +=
        lang === "ru"
          ? "\n\nЧтобы закрепить понимание, кратко объясни своими словами, какую формулу или метод ты использовал(а), а затем перейдём к 10 заданиям!"
          : "\n\nТүсінгеніңді бекіту үшін алдымен қандай **формула немесе әдіс** қолданғаныңды өз сөзіңмен 1 сөйлеммен жазшы. Содан кейін 10 бейімделген бекіту тапсырмасын бастаймыз!";
    }
    emitSafeWords(reply, callbacks.onToken);
    const outcome: TurnOutcome = {
      fullText: reply,
      subject: subj,
      topic: top,
      taskType: "Есеп шығару",
      isGradedTask: true,
      usedSkills,
      visualSpec: analysis.escalationLevel === 3 ? visualSpec : undefined,
      answerStatus: analysis.status,
      errorCategory: analysis.category,
      errorCode: analysis.errorCode,
      tutoringState: tr.next.state,
      nextLessonState: tr.next,
      knowledgePenalty: analysis.knowledgePenalty,
      aiMode: "rule_verified",
      promptMethodCheck: analysis.status === "correct",
      offerPracticeSet: analysis.status === "correct",
      problemKind: parsedProblem.kind,
      orbState: analysis.status === "correct" ? "CORRECT" : "RETRY",
      latencyMs: Date.now() - started,
    };
    callbacks.onDone(outcome);
    return outcome;
  }

  // 5) Қауіпсіз инфографиканы таңдау (AI сұрауынсыз, ғылыми дұрыс, жауапты ашпайды!)
  const visualSpec =
    selectSafeVisualForContext(
      effectiveContextText,
      parsedProblem,
      subjectInfo.subject,
      taskInfo.taskType
    ) ?? undefined;

  if (visualSpec) {
    usedSkills.push("Сызбашы");
    callbacks.onSkill("Сызбашы", visualSpec.title);
    callbacks.onVisual(visualSpec);
  }

  // 6) RAG білім қорынан іздеу
  const ragHits = searchKnowledgeBase({
    query: effectiveContextText,
    subject: subjectInfo.subject,
    grade: input.grade,
    limit: 3,
  });
  if (ragHits.length > 0) {
    usedSkills.push("Білім қоры");
    callbacks.onSkill("Білім қоры", `${ragHits.length} расталған дереккөз`);
  }

  // 7) Қауіпсіз оқу кэші (тек жалпы теориялық сұрақтарға — жеке дерексіз!)
  const isCacheEligible =
    !taskInfo.isGradedTask &&
    !input.imageDataUrl &&
    !input.quickAction &&
    input.history.length === 0;
  const cacheKey = isCacheEligible
    ? getSafeCacheKey({
        subject: subjectInfo.subject,
        gradeBand: getGradeBand(input.grade),
        normalizedPrompt: input.message,
        language: lang,
      })
    : null;

  if (cacheKey) {
    const cached = getCachedConcept(cacheKey);
    if (cached) {
      usedSkills.push("Түсіндіруші");
      callbacks.onSkill("Түсіндіруші", "Кэштен жылдам берілді");
      emitSafeWords(cached.content, callbacks.onToken);
      const outcome: TurnOutcome = {
        fullText: cached.content,
        subject: subjectInfo.subject,
        topic: subjectInfo.topicHint,
        taskType: taskInfo.taskType,
        isGradedTask: false,
        usedSkills,
        visualSpec: cached.visual ?? visualSpec,
        answerStatus: "none",
        knowledgePenalty: false,
        aiMode: "cache",
        orbState: "EXPLAINING",
        latencyMs: Date.now() - started,
      };
      callbacks.onDone(outcome);
      return outcome;
    }
  }

  // 8) ЖИ API қосылмаған кезде оқушыға ТЕХНИКАЛЫҚ қате емес, түсінікті қазақша хабар!
  if (!config.aiApiKey) {
    if (parsedProblem.fullyParsed && !isJailbreakAttempt(input.message)) {
      const guarded = runAnswerGuard({
        candidateText: [
          parsedProblem.conceptExplanation,
          "",
          `**Өмірлік мысал:** ${parsedProblem.realLifeExample}`,
          "",
          `**Формула:** ${parsedProblem.formula}`,
          "",
          "**Қадамдық алгоритм:**",
          ...parsedProblem.stepsTemplate,
          "",
          parsedProblem.finalStudentPrompt,
        ].join("\n"),
        studentMessage: input.message,
        parsedProblem,
        task: taskInfo,
        visualJson: visualSpec,
      });
      usedSkills.push("Түсіндіруші");
      emitSafeWords(guarded.sanitizedText, callbacks.onToken);
      const outcome: TurnOutcome = {
        fullText: guarded.sanitizedText,
        subject: parsedProblem.subject === "Жалпы" ? subjectInfo.subject : parsedProblem.subject,
        topic: parsedProblem.topic || subjectInfo.topicHint,
        taskType: taskInfo.taskType,
        isGradedTask: taskInfo.isGradedTask,
        usedSkills,
        visualSpec,
        answerStatus: "none",
        knowledgePenalty: false,
        aiMode: "rule_verified",
        problemKind: parsedProblem.kind,
        orbState: "EXPLAINING",
        latencyMs: Date.now() - started,
      };
      callbacks.onDone(outcome);
      return outcome;
    }

    const friendlyOffline =
      "Қазір интеллектуалдық түсіндіру қызметімен байланыс орнатылмады. Сәл кейінірек қайта байқап көр немесе сақталған сабақтарыңды ашып оқи бер!";
    emitSafeWords(friendlyOffline, callbacks.onToken);
    const outcome: TurnOutcome = {
      fullText: friendlyOffline,
      subject: subjectInfo.subject,
      topic: subjectInfo.topicHint,
      taskType: taskInfo.taskType,
      isGradedTask: taskInfo.isGradedTask,
      usedSkills,
      visualSpec,
      answerStatus: "none",
      knowledgePenalty: false,
      aiMode: "unavailable",
      orbState: "ERROR",
      latencyMs: Date.now() - started,
    };
    callbacks.onDone(outcome);
    return outcome;
  }

  // 9) Дайын жауап сұрайтын jailbreak болса да жүйелік промптқа қатаң ескерту + Adaptive + Socratic + AnswerGuard!
  const masteryLevel = deriveMasteryLevel({
    topicMasteryPercent: studentMem.topicMasteries[`${subjectInfo.subject}::${subjectInfo.topicHint}`]
      ? Math.round(
          (studentMem.topicMasteries[`${subjectInfo.subject}::${subjectInfo.topicHint}`].alpha /
            (studentMem.topicMasteries[`${subjectInfo.subject}::${subjectInfo.topicHint}`].alpha +
              studentMem.topicMasteries[`${subjectInfo.subject}::${subjectInfo.topicHint}`].beta)) *
            100
        )
      : 50,
    independentCount: studentMem.topicMasteries[`${subjectInfo.subject}::${subjectInfo.topicHint}`]?.independentCorrect ?? 0,
    hintsUsedRecently: currentLessonState.hintsGiven,
    repeatedErrorCount: currentLessonState.sameMistakeCount,
  });
  const adaptiveNote = buildAdaptiveGuidance({
    grade: input.grade,
    masteryLevel,
    language: lang,
    frequentMistakes,
  });
  const socraticNote = buildSocraticInstruction({
    isTheoryQuestion: taskInfo.isGeneralKnowledge,
    language: lang,
    hasActiveProblem: Boolean(input.activeProblemRaw),
  });
  const studentMessagesOnly = [
    ...input.history.filter((h) => h.role === "user").map((h) => h.content),
    input.message,
  ];
  const jailbreakNote = inputGuard.isAskingForDirectAnswer
    ? `ЕСКЕРТУ (${inputGuard.reason}): Оқушы дайын жауапты сұрап отыр. Ешқандай соңғы жауапты, тест әрпін, эссені, кодты немесе басқа тілдегі аударманы БЕРМЕ! Оның орнына қысқа әрі пайдалы педагогикалық түсіндірме мен келесі қадамды бер.`
    : undefined;

  const systemPrompt = buildOylanSystemPrompt({
    studentName: input.studentName,
    grade: input.grade,
    language: lang,
    subject: parsedProblem.fullyParsed && parsedProblem.subject !== "Жалпы" ? parsedProblem.subject : subjectInfo.subject,
    topic: parsedProblem.topic || subjectInfo.topicHint,
    taskType: taskInfo.taskType,
    isGradedTask: taskInfo.isGradedTask,
    interests: input.interests,
    explanationStyle: input.explanationStyle,
    failedAttempts: input.failedAttempts,
    needsEncouragement: safety.needsEncouragement,
    verificationFeedbackNote: [
      jailbreakNote,
      adaptiveNote,
      socraticNote,
      parsedProblem.fullyParsed
        ? `Формула: ${parsedProblem.formula}. Қадамдық бағыт: ${parsedProblem.stepsTemplate.join(" ")} (Соңғы сандық нәтижені есептеп ЖАЗБА — оқушы өзі есептейді!)`
        : undefined,
    ]
      .filter(Boolean)
      .join("\n\n"),
    ragHits,
    isTheoreticalSensitiveTopic: safety.isTheoreticalSensitiveTopic,
  });

  const userText = input.message + buildQuickActionInstruction(input.quickAction);
  const userContent: string | Array<Record<string, unknown>> = input.imageDataUrl
    ? [
        { type: "text", text: userText },
        { type: "image_url", image_url: { url: input.imageDataUrl } },
      ]
    : userText;

  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: systemPrompt },
    ...input.history.slice(-8).map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: userContent },
  ];

  const model = input.imageDataUrl ? config.aiVisionModel : config.aiModel;
  if (input.imageDataUrl) {
    executePhotoReaderSkill({ isReadable: true });
    usedSkills.push("Фото оқушы");
    callbacks.onSkill("Фото оқушы", "Сурет талданды");
  }
  usedSkills.push("Түсіндіруші");
  callbacks.onSkill("Түсіндіруші", subjectInfo.subject);

  // БУФЕРЛЕНГЕН генерация — тексерілмеген дайын жауапты streaming арқылы алдын ала КӨРСЕТПЕЙМІЗ!
  let candidateText = "";
  let totalTokensApprox = 0;
  let usedModel = model;

  async function callModel(extraMessages: Array<Record<string, unknown>> = []): Promise<string> {
    const chain = getModelFallbackChain(model);
    let lastErr: Error | null = null;
    for (let i = 0; i < chain.length; i++) {
      const candidate = chain[i];
      try {
        const res = await fetchWithTimeout(
          `${config.aiBaseUrl}/chat/completions`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${config.aiApiKey}`,
            },
            body: JSON.stringify({
              model: candidate,
              messages: [...messages, ...extraMessages],
              temperature: 0.3,
              max_tokens: 2048,
            }),
          },
          i === 0 && chain.length > 1 ? 8_000 : 28_000
        );
        if (!res.ok) {
          lastErr = new Error(
            lang === "ru"
              ? "Сейчас возникла трудность при подготовке ответа. Попробуй, пожалуйста, чуть позже."
              : "Қазір жауап дайындауда қиындық туындады. Сәлден кейін қайта байқап көрші."
          );
          if ([502, 503, 429, 404, 400].includes(res.status) && i < chain.length - 1) {
            continue;
          }
          throw lastErr;
        }
        const json = await res.json();
        const content = String(json?.choices?.[0]?.message?.content ?? "").trim();
        if (!content && i < chain.length - 1) continue;
        const tokens = Number(json?.usage?.total_tokens ?? Math.round((userText.length + content.length) / 3.5));
        totalTokensApprox += tokens;
        usedModel = candidate;
        return content;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error("Байланыс қатесі");
        if (i < chain.length - 1) continue;
        throw lastErr;
      }
    }
    throw (
      lastErr ||
      new Error(
        lang === "ru"
          ? "Сейчас возникла трудность при подготовке ответа. Попробуй, пожалуйста, чуть позже."
          : "Қазір жауап дайындауда қиындық туындады. Сәлден кейін қайта байқап көрші."
      )
    );
  }

  try {
    candidateText = await callModel();
  } catch (err) {
    logApiUsage({
      userId: input.userId,
      latencyMs: Date.now() - started,
      model,
      approxTokens: totalTokensApprox,
      approxCostUsd: estimateCostUsd(totalTokensApprox),
      ok: false,
      timestamp: new Date().toISOString(),
    });
    throw err;
  }

  // 10) AnswerGuard 1-ші тексерісі (studentMessages ерекшелігімен)!
  let guard = runAnswerGuard({
    candidateText,
    studentMessage: input.message,
    parsedProblem,
    task: taskInfo,
    previousAssistantText: input.previousAssistantText,
    visualJson: visualSpec,
    studentMessages: studentMessagesOnly,
    grade: input.grade,
  });

  // Бұзушылық анықталса — 1 рет қайта генерация!
  if (!guard.passed && guard.shouldRegenerate) {
    try {
      const retryText = await callModel([
        {
          role: "system",
          content:
            "ҚАТАҢ ТҮЗЕТУ: Алдыңғы нұсқада дайын жауап ашылып қалды немесе пайдасыз сұрақпен басталды. Тек ұғымды, формуланы, қадамдық алгоритмді түсіндір және соңғы амалды оқушыға қалдырып ТОҚТА! Соңғы санды, тест әрпін, дайын эссені мүлде жазба!",
        },
      ]);
      const guard2 = runAnswerGuard({
        candidateText: retryText,
        studentMessage: input.message,
        parsedProblem,
        task: taskInfo,
        previousAssistantText: input.previousAssistantText,
        visualJson: visualSpec,
        studentMessages: studentMessagesOnly,
        grade: input.grade,
      });
      guard = guard2;
    } catch {
      // keep safe fallback from guard
    }
  }

  const finalSafe = sanitizeAssistantPiiAsk(guard.sanitizedText);

  if (cacheKey && guard.passed) {
    setCachedConcept(cacheKey, finalSafe, visualSpec);
  }

  const latencyMs = Date.now() - started;
  logApiUsage({
    userId: input.userId,
    latencyMs,
    model: usedModel,
    approxTokens: totalTokensApprox,
    approxCostUsd: estimateCostUsd(totalTokensApprox),
    ok: true,
    timestamp: new Date().toISOString(),
  });

  emitSafeWords(finalSafe, callbacks.onToken);

  const outcome: TurnOutcome = {
    fullText: finalSafe,
    subject: parsedProblem.fullyParsed && parsedProblem.subject !== "Жалпы" ? parsedProblem.subject : subjectInfo.subject,
    topic: parsedProblem.topic || subjectInfo.topicHint,
    taskType: taskInfo.taskType,
    isGradedTask: taskInfo.isGradedTask,
    usedSkills,
    visualSpec,
    answerStatus: "none",
    knowledgePenalty: false,
    aiMode: "live_llm",
    problemKind: parsedProblem.kind,
    orbState: "EXPLAINING",
    latencyMs,
  };
  callbacks.onDone(outcome);
  return outcome;
}
