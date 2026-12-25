import React, { useEffect, useState } from "react";
import { api } from "../api";
import type { PracticeSummary, PracticeTaskPublic } from "../types";
import { AwardIcon, CheckCircleIcon, CloseIcon, LightbulbIcon } from "../components/icons/Icons";

interface PracticePanelProps {
  lessonId?: string;
  subject: string;
  topic: string;
  problemKind?: string;
  onClose: () => void;
  onFinished: (summary: PracticeSummary) => void;
}

export const PracticePanel: React.FC<PracticePanelProps> = ({
  lessonId,
  subject,
  topic,
  problemKind,
  onClose,
  onFinished,
}) => {
  const [stage, setStage] = useState<"method" | "running" | "summary">("method");
  const [methodText, setMethodText] = useState("");
  const [runId, setRunId] = useState("");
  const [task, setTask] = useState<PracticeTaskPublic | null>(null);
  const [totalTasks, setTotalTasks] = useState(10);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackTone, setFeedbackTone] = useState<"ok" | "retry" | "">("");
  const [loading, setLoading] = useState(false);
  const [taskStartedAt, setTaskStartedAt] = useState(Date.now());
  const [summary, setSummary] = useState<PracticeSummary | null>(null);

  useEffect(() => {
    setTaskStartedAt(Date.now());
  }, [currentIndex]);

  const handleStart = async () => {
    setLoading(true);
    setFeedback("");
    try {
      const res = await api.startPractice({
        lessonId,
        subject,
        topic,
        problemKind,
        methodExplanation: methodText.trim() || undefined,
      });
      setRunId(res.runId);
      setTotalTasks(res.totalTasks);
      setCurrentIndex(res.currentIndex);
      setTask(res.task);
      setStage("running");
      setAttempts(0);
      setHintsUsed(0);
      setShowHint(false);
      setAnswer("");
      setTaskStartedAt(Date.now());
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Жаттығуды бастау мүмкін болмады.");
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async (val: string) => {
    if (!runId || !task || !val.trim() || loading) return;
    setLoading(true);
    const nextAttempt = attempts + 1;
    setAttempts(nextAttempt);
    try {
      const elapsed = Math.max(1, Math.round((Date.now() - taskStartedAt) / 1000));
      const res = await api.answerPractice(runId, {
        answer: val.trim(),
        hintsUsed,
        timeSpentSeconds: elapsed,
        attempts: nextAttempt,
      });
      setFeedback(res.feedback);
      setFeedbackTone(res.correct ? "ok" : "retry");
      if (res.completed && res.summary) {
        setSummary(res.summary);
        setStage("summary");
        onFinished(res.summary);
      } else if (res.advance && res.task) {
        setTask(res.task);
        setCurrentIndex(res.currentIndex ?? currentIndex + 1);
        setAnswer("");
        setAttempts(0);
        setHintsUsed(0);
        setShowHint(false);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Жауапты тексеру кезінде қате шықты.");
      setFeedbackTone("retry");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="10 бекіту тапсырмасы">
      <div className="modal-sheet modal-wide">
        <div className="modal-header">
          <div>
            <h3>10 бекіту тапсырмасы</h3>
            <span className="muted-sm">{subject} · {topic}</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Жабу">
            <CloseIcon size={20} />
          </button>
        </div>

        {stage === "method" && (
          <div className="practice-body">
            <p>
              Жауапты кездейсоқ таппағаныңды бекіту үшін, бұл есепте қандай <strong>формула немесе әдіс</strong> қолданғаныңды өз сөзіңмен қысқаша жазшы:
            </p>
            <textarea
              rows={3}
              value={methodText}
              onChange={(e) => setMethodText(e.target.value)}
              placeholder="Мысалы: Ом заңын қолданып, кернеуді кедергіге бөлдім."
            />
            {feedback && <div className="notice-soft warn">{feedback}</div>}
            <div className="modal-footer">
              <button type="button" className="btn-ghost" onClick={handleStart} disabled={loading}>
                Бірден 10 тапсырманы бастау
              </button>
              <button type="button" className="btn-primary" onClick={handleStart} disabled={loading}>
                {loading ? "Дайындалып жатыр…" : "Әдісімді сақтап бастау"}
              </button>
            </div>
          </div>
        )}

        {stage === "running" && task && (
          <div className="practice-body">
            <div className="practice-progress-head">
              <span>{currentIndex + 1} / {totalTasks} тапсырма</span>
              <span className="info-badge">{task.categoryLabel}</span>
            </div>
            <div className="pct-bar-track">
              <div
                className="pct-bar-fill"
                style={{ width: `${((currentIndex + 1) / totalTasks) * 100}%`, background: "#32E6AE" }}
              />
            </div>

            <div className="practice-question-card">
              <p>{task.prompt}</p>
              {task.expectedUnit && <span className="muted-sm">Өлшем бірлігі: {task.expectedUnit}</span>}
            </div>

            {showHint && (
              <div className="notice-soft">
                <LightbulbIcon size={16} /> <strong>Ишара:</strong> {task.hint}
              </div>
            )}

            {task.choices ? (
              <div className="choice-stack">
                {task.choices.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className="choice-btn"
                    onClick={() => submitAnswer(c.key)}
                    disabled={loading}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitAnswer(answer);
                }}
                className="practice-input-row"
              >
                <input
                  type="text"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Жауабыңды жаз..."
                />
                <button type="submit" className="btn-primary" disabled={loading || !answer.trim()}>
                  Тексеру
                </button>
              </form>
            )}

            {feedback && (
              <div className={`notice-soft ${feedbackTone === "ok" ? "ok" : "warn"}`}>
                {feedback}
              </div>
            )}

            <div className="modal-footer">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  if (!showHint) setHintsUsed((h) => h + 1);
                  setShowHint(true);
                }}
              >
                <LightbulbIcon size={16} /> Ишара алу
              </button>
              <button type="button" className="btn-ghost" onClick={onClose}>
                Кейін жалғастыру
              </button>
            </div>
          </div>
        )}

        {stage === "summary" && summary && (
          <div className="practice-body">
            <div className="summary-hero">
              <AwardIcon size={36} />
              <h4>Жаттығу аяқталды: {summary.masteryPercent}% меңгерілді!</h4>
              <p className="muted-sm">
                Бірінші талпыныста дұрыс: {summary.correctFirstTry}/{summary.totalTasks} ·
                Көмексіз орындағандар: {summary.independentCount}/{summary.totalTasks}
              </p>
            </div>

            <div className="summary-grid">
              <div className="mini-stat-card">
                <strong>Меңгерген дағдылар</strong>
                <p>{summary.masteredSkills.length ? summary.masteredSkills.join(", ") : "Келесі жаттығумен нығайады"}</p>
              </div>
              <div className="mini-stat-card">
                <strong>Қайта қарауды қажет ететіндер</strong>
                <p>{summary.reviewTopics.length ? summary.reviewTopics.join(", ") : "Бәрі тамаша!"}</p>
              </div>
              <div className="mini-stat-card">
                <strong>Келесі ұсынылатын сабақ</strong>
                <p>{summary.recommendedNextLesson}</p>
              </div>
              <div className="mini-stat-card">
                <strong>Қайталау күні</strong>
                <p>{summary.nextReviewDate}</p>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-primary" onClick={onClose}>
                <CheckCircleIcon size={18} /> Дайын
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
