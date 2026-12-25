export type OrbState =
  | "IDLE"
  | "TYPING"
  | "THINKING"
  | "EXPLAINING"
  | "CORRECT"
  | "RETRY"
  | "ERROR";

export type AppView =
  | "tutor"
  | "library"
  | "knowledge_map"
  | "learning_path"
  | "results"
  | "settings"
  | "teacher";

export type TutorMode = "solve_problem" | "explain_topic" | "check_writing" | "image_ask";
export type QuickAction = "did_not_understand" | "give_example" | "check_answer" | "show_one_step";
export type ExplanationStyle = "visual" | "step_by_step" | "examples" | "concise";

export interface StudentProfile {
  id: string;
  role: "student" | "teacher" | "admin";
  name: string;
  grade: number;
  language: "kk" | "ru";
  consentSource: "parent" | "school";
  interests: string[];
  explanationStyle: ExplanationStyle;
  diagnosticDone: boolean;
  skillScores: Record<string, number>;
  createdAt?: string;
}

export interface InfographicSpec {
  type:
    | "FormulaCard"
    | "StepByStepGuide"
    | "InteractiveDiagram"
    | "PhysicsSimulation"
    | "MathGraph"
    | "GeometryDiagram"
    | "FractionVisualizer"
    | "PercentageVisualizer"
    | "Timeline"
    | "MindMap"
    | "ComparisonTable"
    | "ProcessFlow"
    | "BiologyDiagram"
    | "ChemistryMolecule"
    | "GrammarTree"
    | "EssayStructure"
    | "LearningMap";
  title: string;
  [key: string]: unknown;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  skillsUsed?: string[];
  visualSpec?: InfographicSpec;
  hasImage?: boolean;
  subject?: string;
  topic?: string;
  answerStatus?: "none" | "correct" | "intermediate" | "wrong" | "unverified";
  errorCategory?: string;
  isError?: boolean;
  createdAt: string;
}

export interface LessonRecord {
  id: string;
  subject: string;
  topic: string;
  grade: number;
  taskType: string;
  initialQuestion: string;
  latestExplanation: string;
  visualSpec?: InfographicSpec;
  messages: ChatMessage[];
  errors: string[];
  failedAttemptsCount: number;
  solved: boolean;
  masteryPercent: number;
  favorite: boolean;
  note: string;
  reviewDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DiagnosticQuestion {
  id: string;
  skill: string;
  skillLabel: string;
  prompt: string;
  options: Array<{ key: string; label: string }>;
}

export interface PracticeTaskPublic {
  index: number;
  difficulty: 1 | 2 | 3;
  category: string;
  categoryLabel: string;
  prompt: string;
  hint: string;
  expectedUnit?: string;
  choices?: Array<{ key: string; label: string }>;
  skillTag: string;
}

export interface PracticeSummary {
  totalTasks: number;
  completedTasks: number;
  correctFirstTry: number;
  independentCount: number;
  hintsUsedTotal: number;
  masteryPercent: number;
  masteredSkills: string[];
  reviewTopics: string[];
  recommendedNextLesson: string;
  nextReviewDate: string;
  mainErrorType?: string;
}

export interface KnowledgeMapData {
  skills: Array<{ key: string; label: string; score: number }>;
  topics: Array<{
    subject: string;
    topic: string;
    mastery: number;
    latestMastery: number;
    attempts: number;
    status: "mastered" | "learning" | "needs_review";
    nextReviewDate?: string;
  }>;
  overallMastery: number;
}

export interface LearningPathStep {
  order: number;
  title: string;
  subject: string;
  reason: string;
  priority: "high" | "medium" | "low";
  actionLabel: string;
  suggestedTopic: string;
}

export interface TeacherDashboardData {
  classes: Array<{ id: string; name: string; grade: number; joinCode: string; studentCount: number }>;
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
  assignments: Array<{ id: string; classId: string; title: string; subject: string; topic: string; prompt: string; dueDate?: string; createdAt: string }>;
}

export const ALL_INTERESTS = [
  "Футбол",
  "Спорт",
  "Компьютерлік ойындар",
  "Техника",
  "Робототехника",
  "Ғарыш",
  "Музыка",
  "Өнер",
  "Табиғат",
  "Жануарлар",
  "Көліктер",
  "Ғылым",
  "Кітап оқу",
  "Басқа",
] as const;
