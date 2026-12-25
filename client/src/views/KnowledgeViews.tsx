import React, { useEffect, useState } from "react";
import { api } from "../api";
import {
  ALL_INTERESTS,
  type ExplanationStyle,
  type KnowledgeMapData,
  type LearningPathStep,
  type StudentProfile,
} from "../types";
import { AwardIcon, CompassIcon, MapIcon, SunMoonIcon, TrashIcon } from "../components/icons/Icons";

export const KnowledgeMapView: React.FC = () => {
  const [data, setData] = useState<KnowledgeMapData | null>(null);
  useEffect(() => {
    api.knowledgeMap().then(setData).catch(() => {});
  }, []);

  if (!data) return <section className="page-section"><p className="muted-sm">Білім картасы жүктеліп жатыр…</p></section>;

  return (
    <section className="page-section">
      <div className="section-header">
        <div>
          <h2>Білім картам</h2>
          <p className="muted-sm">Жалпы меңгеру бағдары: <strong>{data.overallMastery}%</strong></p>
        </div>
      </div>

      <div className="card-grid two-col">
        <div className="panel-card">
          <h3><MapIcon size={18} /> 6 негізгі дағды</h3>
          <div className="pct-bars">
            {data.skills.map((s) => (
              <div key={s.key} className="pct-bar-row">
                <div className="pct-bar-meta">
                  <span>{s.label}</span>
                  <strong>{s.score}%</strong>
                </div>
                <div className="pct-bar-track">
                  <div
                    className="pct-bar-fill"
                    style={{ width: `${s.score}%`, background: s.score >= 75 ? "#32E6AE" : s.score >= 55 ? "#18B88A" : "#D9B66F" }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel-card">
          <h3>Өтілген тақырыптар</h3>
          {data.topics.length === 0 ? (
            <p className="muted-sm">Алғашқы сабақ пен 10 тапсырмадан кейін тақырып картасы толады.</p>
          ) : (
            <div className="pct-bars">
              {data.topics.map((t, i) => (
                <div key={i} className="pct-bar-row">
                  <div className="pct-bar-meta">
                    <span>{t.subject}: {t.topic}</span>
                    <strong>{t.latestMastery}%</strong>
                  </div>
                  <div className="pct-bar-track">
                    <div
                      className="pct-bar-fill"
                      style={{
                        width: `${Math.max(4, t.latestMastery)}%`,
                        background: t.status === "mastered" ? "#32E6AE" : t.status === "needs_review" ? "#D9B66F" : "#18B88A",
                      }}
                    />
                  </div>
                  {t.nextReviewDate && <span className="muted-xs">Қайталау күні: {t.nextReviewDate}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export const LearningPathView: React.FC<{ onOpenTopic: (topic: string) => void }> = ({ onOpenTopic }) => {
  const [steps, setSteps] = useState<LearningPathStep[]>([]);
  useEffect(() => {
    api.learningPath().then((r) => setSteps(r.steps)).catch(() => {});
  }, []);

  return (
    <section className="page-section">
      <div className="section-header">
        <div>
          <h2>Оқу бағытым</h2>
          <p className="muted-sm">Соңғы жетістігіңе бейімделген жеке жоспар</p>
        </div>
      </div>

      <div className="card-grid">
        {steps.map((s) => (
          <article key={s.order} className={`panel-card priority-${s.priority}`}>
            <div className="lib-card-top">
              <span className="info-badge">{s.subject}</span>
              <span className="muted-sm">{s.order}-қадам</span>
            </div>
            <h4><CompassIcon size={16} /> {s.title}</h4>
            <p className="muted-sm">{s.reason}</p>
            <button type="button" className="btn-primary sm" onClick={() => onOpenTopic(s.suggestedTopic)}>
              {s.actionLabel}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
};

export const ResultsView: React.FC = () => {
  const [res, setRes] = useState<{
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
  } | null>(null);

  useEffect(() => {
    api.results().then(setRes).catch(() => {});
  }, []);

  if (!res) return <section className="page-section"><p className="muted-sm">Нәтижелер жүктеліп жатыр…</p></section>;

  return (
    <section className="page-section">
      <div className="section-header">
        <h2>Нәтижелерім</h2>
      </div>
      <div className="stat-row">
        <div className="stat-box"><span>Өтілген сабақ</span><strong>{res.totalLessons}</strong></div>
        <div className="stat-box"><span>Өздігінен шешкен</span><strong>{res.solvedLessons}</strong></div>
        <div className="stat-box"><span>Таңдаулы</span><strong>{res.favoritesCount}</strong></div>
        <div className="stat-box"><span>10-жаттығу жинағы</span><strong>{res.practiceHistory.length}</strong></div>
      </div>

      <div className="panel-card">
        <h3><AwardIcon size={18} /> Бекіту жаттығуларының тарихы</h3>
        {res.practiceHistory.length === 0 ? (
          <p className="muted-sm">Есепті дұрыс орындап, 10 бекіту тапсырмасын өткен соң толық тарих осында сақталады.</p>
        ) : (
          <div className="info-table-scroll">
            <table className="info-table">
              <thead>
                <tr>
                  <th>Тақырып</th>
                  <th>Пән</th>
                  <th>Нәтиже</th>
                  <th>Көмексіз</th>
                  <th>Қайталау</th>
                </tr>
              </thead>
              <tbody>
                {res.practiceHistory.map((h) => (
                  <tr key={h.id}>
                    <td>{h.topic}</td>
                    <td>{h.subject}</td>
                    <td>{h.masteryPercent}% ({h.correctFirstTry}/{h.totalTasks})</td>
                    <td>{h.independentCount}/{h.totalTasks}</td>
                    <td>{h.nextReviewDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};

interface SettingsViewProps {
  user: StudentProfile;
  theme: "dark" | "light";
  reducedMotion: boolean;
  onThemeChange: (t: "dark" | "light") => void;
  onReducedMotionChange: (v: boolean) => void;
  onUserUpdated: (u: StudentProfile) => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  theme,
  reducedMotion,
  onThemeChange,
  onReducedMotionChange,
  onUserUpdated,
  onLogout,
}) => {
  const [name, setName] = useState(user.name);
  const [grade, setGrade] = useState(user.grade);
  const [interests, setInterests] = useState<string[]>(user.interests || []);
  const [style, setStyle] = useState<ExplanationStyle>(user.explanationStyle || "step_by_step");
  const [msg, setMsg] = useState("");
  const [kbNote, setKbNote] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    api.kbStats().then((s) => setKbNote(s.note)).catch(() => {});
  }, []);

  const save = async () => {
    try {
      const { user: updated } = await api.updateProfile({
        name: name.trim(),
        grade,
        interests,
        explanationStyle: style,
      });
      if (updated) onUserUpdated(updated);
      setMsg("Профиль баптаулары сақталды.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Сақтау кезінде қате шықты.");
    }
  };

  const clearHistory = async () => {
    await api.deleteAllHistory();
    setConfirmClear(false);
    setMsg("Барлық сабақ тарихы өшірілді.");
  };

  return (
    <section className="page-section">
      <div className="section-header">
        <h2>Баптаулар</h2>
      </div>

      <div className="card-grid two-col">
        <div className="panel-card">
          <h3>Профиль</h3>
          <label className="field-stack">
            <span className="field-label">Атың</span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field-stack">
            <span className="field-label">Сыныбың</span>
            <select value={grade} onChange={(e) => setGrade(Number(e.target.value))}>
              {Array.from({ length: 11 }).map((_, i) => (
                <option key={i + 1} value={i + 1}>{i + 1}-сынып</option>
              ))}
            </select>
          </label>
          <label className="field-stack">
            <span className="field-label">Түсіндіру тәсілі</span>
            <select value={style} onChange={(e) => setStyle(e.target.value as ExplanationStyle)}>
              <option value="step_by_step">Қадамдап ретімен</option>
              <option value="visual">Сызба және инфографикамен</option>
              <option value="examples">Өмірлік мысалдармен</option>
              <option value="concise">Қысқа әрі нақты</option>
            </select>
          </label>
          <div className="field-stack">
            <span className="field-label">Қызығушылықтар</span>
            <div className="interest-grid">
              {ALL_INTERESTS.map((it) => (
                <button
                  key={it}
                  type="button"
                  className={`chip-toggle ${interests.includes(it) ? "selected" : ""}`}
                  onClick={() =>
                    setInterests((prev) =>
                      prev.includes(it) ? prev.filter((x) => x !== it) : prev.length < 6 ? [...prev, it] : prev
                    )
                  }
                >
                  {it}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="btn-primary" onClick={save}>Сақтау</button>
          {msg && <p className="notice-soft ok">{msg}</p>}
        </div>

        <div className="panel-card">
          <h3>Интерфейс және қауіпсіздік</h3>
          <button
            type="button"
            className="setting-row-btn"
            onClick={() => onThemeChange(theme === "dark" ? "light" : "dark")}
          >
            <SunMoonIcon size={18} />
            <span>Тақырып: <strong>{theme === "dark" ? "Қараңғы (изумруд)" : "Ашық"}</strong></span>
          </button>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => onReducedMotionChange(e.target.checked)}
            />
            <span>Қозғалысты азайту (шар анимациясын баяулату/тоқтату)</span>
          </label>

          {kbNote && <div className="notice-soft">{kbNote}</div>}

          <div className="btn-row">
            <button type="button" className="btn-ghost danger-text" onClick={() => setConfirmClear(true)}>
              <TrashIcon size={16} /> Тарихты өшіру
            </button>
            <button type="button" className="btn-secondary" onClick={onLogout}>Шығу</button>
          </div>

          {confirmClear && (
            <div className="notice-soft warn">
              <p>Барлық сақталған сабақтарың өшіріледі. Растайсың ба?</p>
              <div className="btn-row">
                <button type="button" className="btn-primary sm" onClick={clearHistory}>Иә, өшіру</button>
                <button type="button" className="btn-ghost sm" onClick={() => setConfirmClear(false)}>Болдырмау</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
