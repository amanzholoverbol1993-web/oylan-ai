import {
  createEmptyMastery,
  estimateMastery,
  updateTopicMastery,
  type MasteryEvidence,
  type TopicMasteryRecord,
} from "../analytics/masteryCalculator.js";

export interface HintEventRecord {
  lessonId: string;
  topic: string;
  level: 1 | 2 | 3;
  timestamp: string;
}

export interface StudentMemoryRecord {
  userId: string;
  grade: number;
  preferredLanguage: "kk" | "ru";
  currentSubject: string;
  currentTopic: string;
  masteredTopics: string[];
  difficultTopics: string[];
  mistakeCounts: Record<string, number>;
  hintHistory: HintEventRecord[];
  topicMasteries: Record<string, TopicMasteryRecord>;
  lastLearningSession: string | null;
}

// Қатаң оқшауланған жад (userId бойынша!)
const memoryStore = new Map<string, StudentMemoryRecord>();

export function getOrCreateStudentMemory(params: {
  userId: string;
  grade: number;
  preferredLanguage: "kk" | "ru";
}): StudentMemoryRecord {
  const existing = memoryStore.get(params.userId);
  if (existing) {
    existing.grade = params.grade;
    existing.preferredLanguage = params.preferredLanguage;
    return existing;
  }
  const created: StudentMemoryRecord = {
    userId: params.userId,
    grade: params.grade,
    preferredLanguage: params.preferredLanguage,
    currentSubject: "",
    currentTopic: "",
    masteredTopics: [],
    difficultTopics: [],
    mistakeCounts: {},
    hintHistory: [],
    topicMasteries: {},
    lastLearningSession: null,
  };
  memoryStore.set(params.userId, created);
  return created;
}

export function recordStudentMistake(userId: string, errorCode: string, topic: string) {
  const mem = memoryStore.get(userId);
  if (!mem || !errorCode) return;
  mem.mistakeCounts[errorCode] = (mem.mistakeCounts[errorCode] || 0) + 1;
  if (mem.mistakeCounts[errorCode] >= 2 && topic && !mem.difficultTopics.includes(topic)) {
    mem.difficultTopics.push(topic);
  }
}

export function recordHintEvent(userId: string, lessonId: string, topic: string, level: 1 | 2 | 3) {
  const mem = memoryStore.get(userId);
  if (!mem) return;
  mem.hintHistory.push({
    lessonId,
    topic,
    level,
    timestamp: new Date().toISOString(),
  });
  if (mem.hintHistory.length > 100) mem.hintHistory.shift();
}

export function recordVerifiedTaskEvidence(
  userId: string,
  subject: string,
  topic: string,
  ev: MasteryEvidence
): TopicMasteryRecord | null {
  const mem = memoryStore.get(userId);
  if (!mem) return null;
  const key = `${subject}::${topic}`;
  const prev = mem.topicMasteries[key] || createEmptyMastery(subject, topic);
  const updated = updateTopicMastery(prev, ev);
  mem.topicMasteries[key] = updated;
  mem.currentSubject = subject;
  mem.currentTopic = topic;
  mem.lastLearningSession = new Date(ev.timestampMs).toISOString();

  if (updated.status === "mastered") {
    if (!mem.masteredTopics.includes(topic)) mem.masteredTopics.push(topic);
    mem.difficultTopics = mem.difficultTopics.filter((t) => t !== topic);
  } else if (updated.incorrect >= 2 && estimateMastery(updated).percent < 55) {
    if (!mem.difficultTopics.includes(topic)) mem.difficultTopics.push(topic);
  }
  return updated;
}

export function getFrequentMistakeCodes(userId: string, minCount = 2): string[] {
  const mem = memoryStore.get(userId);
  if (!mem) return [];
  return Object.entries(mem.mistakeCounts)
    .filter(([, count]) => count >= minCount)
    .sort((a, b) => b[1] - a[1])
    .map(([code]) => code);
}

export function clearStudentMemory(userId: string): boolean {
  return memoryStore.delete(userId);
}
