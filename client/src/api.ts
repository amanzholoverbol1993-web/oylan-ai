import type {
  DiagnosticQuestion,
  ExplanationStyle,
  InfographicSpec,
  KnowledgeMapData,
  LearningPathStep,
  LessonRecord,
  OrbState,
  PracticeSummary,
  PracticeTaskPublic,
  QuickAction,
  StudentProfile,
  TeacherDashboardData,
  TutorMode,
} from "./types";

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      (data && typeof data.error === "string" && data.error) ||
        "Қазір сервермен байланысу мүмкін болмады. Қайта байқап көр."
    ) as Error & { code?: string; status?: number };
    err.code = data?.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const api = {
  health: () =>
    jsonRequest<{
      ok: boolean;
      aiConfigured: boolean;
      storageMode: string;
      dbConnected: boolean;
      teacherCabinetConfigured: boolean;
      knowledgeBase: { totalDocuments: number; totalChunks: number; note: string };
    }>("/api/health"),

  aiStatus: () =>
    jsonRequest<{
      liveConnected: boolean;
      model: string;
      latencyMs: number;
      errorCode?: string;
      stats: { calls: number; avgLatencyMs: number; totalCostUsd: number };
    }>("/api/ai/status"),

  me: () => jsonRequest<{ user: StudentProfile | null }>("/api/auth/me"),

  consentRegister: (payload: {
    name: string;
    grade: number;
    language: "kk" | "ru";
    consentGiven: true;
    consentSource: "parent" | "school";
    interests: string[];
    explanationStyle: ExplanationStyle;
    classCode?: string;
  }) =>
    jsonRequest<{ user: StudentProfile }>("/api/auth/consent", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProfile: (payload: {
    name?: string;
    grade?: number;
    language?: "kk" | "ru";
    interests?: string[];
    explanationStyle?: ExplanationStyle;
  }) =>
    jsonRequest<{ user: StudentProfile }>("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  logout: () => jsonRequest<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),

  getDiagnostic: () =>
    jsonRequest<{ band: string; estimatedMinutes: number; questions: DiagnosticQuestion[] }>(
      "/api/diagnostic"
    ),

  submitDiagnostic: (answers: Array<{ id: string; selectedKey: string }>) =>
    jsonRequest<{
      band: string;
      skillScores: Record<string, number>;
      overallPercent: number;
      note: string;
    }>("/api/diagnostic/submit", {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),

  ocrPhoto: (imageMime: string, imageDataUrl: string) =>
    jsonRequest<{
      readable: boolean;
      issue?: string;
      extractedText: string;
      detectedTasks: string[];
    }>("/api/photo/ocr", {
      method: "POST",
      body: JSON.stringify({ imageMime, imageDataUrl }),
    }),

  listLibrary: (params?: { subject?: string; q?: string; favorites?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.subject) sp.set("subject", params.subject);
    if (params?.q) sp.set("q", params.q);
    if (params?.favorites) sp.set("favorites", "true");
    const qs = sp.toString();
    return jsonRequest<{ lessons: LessonRecord[] }>(`/api/library${qs ? `?${qs}` : ""}`);
  },

  getLesson: (id: string) => jsonRequest<{ lesson: LessonRecord }>(`/api/library/${id}`),

  patchLesson: (id: string, patch: { favorite?: boolean; note?: string }) =>
    jsonRequest<{ lesson: LessonRecord }>(`/api/library/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  deleteLesson: (id: string, keepStats: boolean) =>
    jsonRequest<{ ok: boolean }>(`/api/library/${id}?keepStats=${keepStats ? "true" : "false"}`, {
      method: "DELETE",
    }),

  deleteAllHistory: () =>
    jsonRequest<{ ok: boolean; deletedLessons: number }>("/api/history", { method: "DELETE" }),

  startPractice: (payload: {
    lessonId?: string;
    subject: string;
    topic: string;
    problemKind?: string;
    methodExplanation?: string;
  }) =>
    jsonRequest<{
      runId: string;
      totalTasks: number;
      currentIndex: number;
      task: PracticeTaskPublic;
    }>("/api/practice/start", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  answerPractice: (
    runId: string,
    payload: { answer: string; hintsUsed: number; timeSpentSeconds: number; attempts: number }
  ) =>
    jsonRequest<{
      correct: boolean;
      feedback: string;
      hint?: string;
      advance: boolean;
      completed?: boolean;
      currentIndex?: number;
      task?: PracticeTaskPublic;
      summary?: PracticeSummary;
    }>(`/api/practice/${runId}/answer`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  knowledgeMap: () => jsonRequest<KnowledgeMapData>("/api/knowledge-map"),
  learningPath: () => jsonRequest<{ steps: LearningPathStep[] }>("/api/learning-path"),
  results: () =>
    jsonRequest<{
      practiceHistory: Array<{
        id: string;
        subject: string;
        topic: string;
        masteryPercent: number;
        correctFirstTry: number;
        independentCount: number;
        totalTasks: number;
        mainErrorType?: string;
        nextReviewDate: string;
        createdAt: string;
      }>;
      totalLessons: number;
      solvedLessons: number;
      favoritesCount: number;
    }>("/api/results"),

  kbStats: () =>
    jsonRequest<{
      totalDocuments: number;
      totalChunks: number;
      subjectsCovered: string[];
      note: string;
    }>("/api/kb/stats"),

  teacherMe: () =>
    jsonRequest<{ teacher: { id: string; name: string; role: string } | null }>("/api/teacher/me"),

  teacherLogin: (password: string, name: string) =>
    jsonRequest<{ ok: boolean; teacher: { id: string; name: string; role: string } }>(
      "/api/teacher/login",
      { method: "POST", body: JSON.stringify({ password, name }) }
    ),

  teacherLogout: () => jsonRequest<{ ok: boolean }>("/api/teacher/logout", { method: "POST" }),

  teacherDashboard: () => jsonRequest<TeacherDashboardData>("/api/teacher/dashboard"),

  teacherCreateClass: (name: string, grade: number) =>
    jsonRequest<{ class: { id: string; name: string; grade: number; joinCode: string } }>(
      "/api/teacher/classes",
      { method: "POST", body: JSON.stringify({ name, grade }) }
    ),

  teacherCreateAssignment: (payload: {
    classId: string;
    title: string;
    subject: string;
    topic: string;
    prompt: string;
    dueDate?: string;
  }) =>
    jsonRequest<{ assignment: { id: string } }>("/api/teacher/assignments", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  teacherAddKbDoc: (payload: {
    title: string;
    subject: string;
    grade: number;
    topic: string;
    learningObjective: string;
    source: string;
    format: "txt" | "pdf" | "docx";
    textContent: string;
  }) =>
    jsonRequest<{ id: string; title: string; chunkCount: number }>("/api/kb/documents", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export interface StreamDonePayload {
  lessonId: string;
  subject: string;
  topic: string;
  taskType: string;
  usedSkills: string[];
  answerStatus: "none" | "correct" | "intermediate" | "wrong" | "unverified";
  errorCategory?: string;
  aiMode: string;
  orbState: OrbState;
  offerPracticeSet?: boolean;
  promptMethodCheck?: boolean;
  problemKind?: string;
  latencyMs?: number;
}

export async function streamChatTurn(
  payload: {
    lessonId?: string;
    message: string;
    modeHint?: TutorMode;
    quickAction?: QuickAction;
    activeProblemRaw?: string;
    imageMime?: string;
    imageDataUrl?: string;
    isNewQuestion?: boolean;
  },
  handlers: {
    onMeta?: (meta: { lessonId: string; quotaRemaining: number; quotaLimit: number }) => void;
    onSkill?: (skillName: string, detail?: string) => void;
    onVisual?: (spec: InfographicSpec) => void;
    onToken: (chunk: string) => void;
    onDone: (done: StreamDonePayload) => void;
    onError: (message: string, code?: string) => void;
  },
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch("/api/chat", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    handlers.onError(
      data?.error || "Қазір байланыс орнату мүмкін болмады. Сәл кейінірек қайта байқап көр.",
      data?.code
    );
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const rawEv of events) {
      const lines = rawEv.split("\n");
      let evName = "message";
      let evData = "";
      for (const l of lines) {
        if (l.startsWith("event:")) evName = l.slice(6).trim();
        else if (l.startsWith("data:")) evData += l.slice(5).trim();
      }
      if (!evData) continue;
      try {
        const parsed = JSON.parse(evData);
        if (evName === "meta") handlers.onMeta?.(parsed);
        else if (evName === "skill") handlers.onSkill?.(parsed.skillName, parsed.detail);
        else if (evName === "visual") handlers.onVisual?.(parsed.spec);
        else if (evName === "token") handlers.onToken(parsed.chunk || "");
        else if (evName === "done") handlers.onDone(parsed);
        else if (evName === "error") handlers.onError(parsed.message || "Қате шықты.");
      } catch {
        // ignore partial JSON chunk
      }
    }
  }
}
