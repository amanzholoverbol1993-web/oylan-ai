/**
 * Uncertainty-aware Mastery Calculator (Section 13 & HappyAxelo/menya-ai-tutor idea).
 * Beta(α, β) бағалауы — ТЕК нақты орындалған тапсырма дәлелдері есептеледі.
 * Жай хабарлама саны, сұхбат ұзындығы білім көрсеткіші ретінде ЕШҚАШАН саналмайды!
 */
export interface TopicMasteryRecord {
  topicKey: string;
  subject: string;
  topic: string;
  alpha: number;
  beta: number;
  independentCorrect: number;
  guidedCorrect: number;
  incorrect: number;
  delayedCorrect: number;
  lastSuccessAt: string | null;
  nextReviewAt: string | null;
  reviewStreak: number;
  status: "learning" | "practising" | "mastered";
}

export interface MasteryEvidence {
  kind: "guided" | "practice" | "independent";
  correct: boolean;
  hintsUsed: number;
  reasoningProvided: boolean;
  timestampMs: number;
}

const DAY_MS = 86_400_000;
const REVIEW_INTERVAL_DAYS = [1, 3, 7, 21, 60];

export function createEmptyMastery(subject: string, topic: string): TopicMasteryRecord {
  return {
    topicKey: `${subject}::${topic}`,
    subject,
    topic,
    alpha: 1,
    beta: 1,
    independentCorrect: 0,
    guidedCorrect: 0,
    incorrect: 0,
    delayedCorrect: 0,
    lastSuccessAt: null,
    nextReviewAt: null,
    reviewStreak: 0,
    status: "learning",
  };
}

export function estimateMastery(r: Pick<TopicMasteryRecord, "alpha" | "beta">) {
  const n = r.alpha + r.beta;
  const mean = r.alpha / n;
  const sd = Math.sqrt((r.alpha * r.beta) / (n * n * (n + 1)));
  return {
    mean,
    lower90: Math.max(0, mean - 1.645 * sd),
    percent: Math.round(mean * 100),
  };
}

export function updateTopicMastery(
  prev: TopicMasteryRecord,
  ev: MasteryEvidence
): TopicMasteryRecord {
  const next: TopicMasteryRecord = { ...prev };
  const isIndep = ev.kind === "independent" && ev.hintsUsed === 0;
  const isDelayed =
    isIndep &&
    prev.lastSuccessAt !== null &&
    ev.timestampMs - Date.parse(prev.lastSuccessAt) >= 2 * DAY_MS;

  if (ev.correct) {
    let weight = isIndep ? (isDelayed ? 1.5 : 1.0) : ev.kind === "practice" ? 0.5 : 0.3;
    weight = Math.max(0.1, weight - 0.1 * ev.hintsUsed);
    if (!ev.reasoningProvided) weight = Math.min(weight, 0.25);
    next.alpha += weight;
    if (isIndep) next.independentCorrect += 1;
    else next.guidedCorrect += 1;
    if (isDelayed) next.delayedCorrect += 1;
    next.lastSuccessAt = new Date(ev.timestampMs).toISOString();
    next.reviewStreak = isIndep ? prev.reviewStreak + 1 : prev.reviewStreak;
    const days = REVIEW_INTERVAL_DAYS[Math.min(next.reviewStreak, REVIEW_INTERVAL_DAYS.length - 1)];
    next.nextReviewAt = new Date(ev.timestampMs + days * DAY_MS).toISOString().slice(0, 10);
  } else {
    next.beta += isIndep ? 1.0 : 0.5;
    next.incorrect += 1;
    next.reviewStreak = 0;
    next.nextReviewAt = new Date(ev.timestampMs + DAY_MS).toISOString().slice(0, 10);
  }

  const est = estimateMastery(next);
  if (
    est.mean >= 0.8 &&
    est.lower90 >= 0.6 &&
    next.independentCorrect >= 2 &&
    next.delayedCorrect >= 1
  ) {
    next.status = "mastered";
  } else if (next.independentCorrect + next.guidedCorrect > 0) {
    next.status = "practising";
  } else {
    next.status = "learning";
  }
  return next;
}
