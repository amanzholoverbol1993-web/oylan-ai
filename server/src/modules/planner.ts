import {
  getPracticeHistoryForUser,
  getStudentProfile,
  listLessonsForUser,
} from "./memory.js";
import { SKILL_LABELS, type SkillKey } from "./assessor.js";

export interface KnowledgeMapNode {
  subject: string;
  topic: string;
  mastery: number;
  latestMastery: number;
  attempts: number;
  status: "mastered" | "learning" | "needs_review";
  nextReviewDate?: string;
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

export function buildKnowledgeMap(userId: string): {
  skills: Array<{ key: SkillKey; label: string; score: number }>;
  topics: KnowledgeMapNode[];
  overallMastery: number;
} {
  const profile = getStudentProfile(userId);
  const lessons = listLessonsForUser(userId);
  const history = getPracticeHistoryForUser(userId);

  const byTopic = new Map<string, KnowledgeMapNode>();

  for (const l of lessons) {
    const key = `${l.subject}::${l.topic}`;
    const existing = byTopic.get(key);
    if (!existing) {
      byTopic.set(key, {
        subject: l.subject,
        topic: l.topic,
        mastery: l.masteryPercent,
        latestMastery: l.masteryPercent,
        attempts: l.attempts.length,
        status: l.masteryPercent >= 80 ? "mastered" : l.masteryPercent >= 45 ? "learning" : "needs_review",
        nextReviewDate: l.reviewDate,
      });
    } else {
      existing.attempts += l.attempts.length;
      if (l.masteryPercent > existing.mastery) existing.mastery = l.masteryPercent;
    }
  }

  // Соңғы 10 тапсырма нәтижесі жеке бағытқа басымдық береді (мыс. бұрын 2/10, кейін 10/10 → mastered!)
  // history createdAt бойынша кему ретімен сұрыпталған
  const latestApplied = new Set<string>();
  for (const h of history) {
    const key = `${h.subject}::${h.topic}`;
    if (latestApplied.has(key)) continue;
    latestApplied.add(key);
    const node = byTopic.get(key);
    if (node) {
      node.latestMastery = h.masteryPercent;
      node.mastery = h.masteryPercent;
      node.nextReviewDate = h.nextReviewDate;
      node.status = h.masteryPercent >= 80 ? "mastered" : h.masteryPercent >= 50 ? "learning" : "needs_review";
    } else {
      byTopic.set(key, {
        subject: h.subject,
        topic: h.topic,
        mastery: h.masteryPercent,
        latestMastery: h.masteryPercent,
        attempts: h.totalTasks,
        status: h.masteryPercent >= 80 ? "mastered" : h.masteryPercent >= 50 ? "learning" : "needs_review",
        nextReviewDate: h.nextReviewDate,
      });
    }
  }

  const topics = Array.from(byTopic.values()).sort((a, b) => a.latestMastery - b.latestMastery);
  const overallMastery = topics.length
    ? Math.round(topics.reduce((s, t) => s + t.latestMastery, 0) / topics.length)
    : 0;

  const scores = profile?.skillScores ?? {
    logic: 50,
    reading: 50,
    math_literacy: 50,
    pattern: 50,
    spatial: 50,
    cause_effect: 50,
  };
  const skills = (Object.keys(SKILL_LABELS) as SkillKey[]).map((key) => ({
    key,
    label: SKILL_LABELS[key],
    score: scores[key] ?? 50,
  }));

  return { skills, topics, overallMastery };
}

export function buildLearningPath(userId: string): LearningPathStep[] {
  const map = buildKnowledgeMap(userId);
  const steps: LearningPathStep[] = [];
  let order = 1;

  for (const t of map.topics) {
    if (t.status === "needs_review") {
      steps.push({
        order: order++,
        title: `«${t.topic}» тақырыбын бекіту`,
        subject: t.subject,
        reason: `Соңғы нәтижең ${t.latestMastery}% — жеңіл қадамдармен қайта өтсек, бірден нығаяды.`,
        priority: "high",
        actionLabel: "Қайта жаттығу",
        suggestedTopic: t.topic,
      });
    }
  }

  for (const t of map.topics) {
    if (t.status === "learning") {
      steps.push({
        order: order++,
        title: `«${t.topic}» бойынша 10 бекіту тапсырмасы`,
        subject: t.subject,
        reason: `Қазіргі деңгейің ${t.latestMastery}% — аз ғана тәжірибеден соң толық меңгересің.`,
        priority: "medium",
        actionLabel: "Жаттығуды бастау",
        suggestedTopic: t.topic,
      });
    }
  }

  const weakestSkill = [...map.skills].sort((a, b) => a.score - b.score)[0];
  if (weakestSkill && weakestSkill.score < 70) {
    steps.push({
      order: order++,
      title: `«${weakestSkill.label}» дағдысын дамыту`,
      subject: "Жалпы дағды",
      reason: `Қазіргі бағдар: ${weakestSkill.score}%. Күнделікті 1 қысқа есеппен оңай өсіруге болады.`,
      priority: "medium",
      actionLabel: "Мысал сұрау",
      suggestedTopic: weakestSkill.label,
    });
  }

  if (!steps.length) {
    steps.push({
      order: 1,
      title: "Кез келген жаңа тақырыпты баста",
      subject: "Барлық пәндер",
      reason: "Есеп, теориялық сұрақ немесе сурет жіберсең, жеке оқу бағытың автоматты түрде құрылады.",
      priority: "low",
      actionLabel: "Сабақ бастау",
      suggestedTopic: "Ом заңы",
    });
  }

  return steps.slice(0, 8);
}
