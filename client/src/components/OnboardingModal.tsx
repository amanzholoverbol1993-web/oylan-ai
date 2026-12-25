import React, { useState } from "react";
import { api } from "../api";
import {
  ALL_INTERESTS,
  type DiagnosticQuestion,
  type ExplanationStyle,
  type StudentProfile,
} from "../types";
import { ShanyraqLogoIcon, CheckCircleIcon } from "./icons/Icons";

interface OnboardingModalProps {
  onComplete: (user: StudentProfile) => void;
}

/**
 * Sections 10 & 21:
 * - «Айша» және «5-сынып» автоматты түрде ҚОЙЫЛМАЙДЫ!
 * - Келісім белгісі алдын ала БЕЛГІЛЕНБЕЙДІ!
 * - 14 қызығушылық, түсіндіру тәсілі және жас ерекшелігіне сай 5-минуттық диагностика!
 * - 844×390 экранда да қиылмайтын ішкі scroll!
 */
export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onComplete }) => {
  const [step, setStep] = useState<"profile" | "diagnostic">("profile");
  const [name, setName] = useState("");
  const [grade, setGrade] = useState<string>("");
  const [language, setLanguage] = useState<"kk" | "ru">("kk");
  const [consentSource, setConsentSource] = useState<"parent" | "school" | "">("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [interests, setInterests] = useState<string[]>([]);
  const [explanationStyle, setExplanationStyle] = useState<ExplanationStyle>("step_by_step");
  const [classCode, setClassCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [createdUser, setCreatedUser] = useState<StudentProfile | null>(null);
  const [questions, setQuestions] = useState<DiagnosticQuestion[]>([]);
  const [diagBand, setDiagBand] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : prev.length < 6 ? [...prev, item] : prev
    );
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Өз атыңды немесе лақап атыңды жаз (кемінде 2 әріп).");
      return;
    }
    const gNum = Number(grade);
    if (!grade || !Number.isInteger(gNum) || gNum < 1 || gNum > 11) {
      setError("Сыныбыңды таңда (1–11).");
      return;
    }
    if (!consentSource || !consentChecked) {
      setError("Жалғастыру үшін ата-ана немесе мектеп келісімін белгіле.");
      return;
    }

    setSubmitting(true);
    try {
      const { user } = await api.consentRegister({
        name: name.trim(),
        grade: gNum,
        language,
        consentGiven: true,
        consentSource,
        interests,
        explanationStyle,
        classCode: classCode.trim() || undefined,
      });
      setCreatedUser(user);
      const diag = await api.getDiagnostic();
      setDiagBand(diag.band);
      setQuestions(diag.questions);
      setStep("diagnostic");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Тіркелу кезінде қате шықты.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDiagSubmit = async (skip = false) => {
    if (!createdUser) return;
    if (skip) {
      onComplete(createdUser);
      return;
    }
    const list = Object.entries(answers).map(([id, selectedKey]) => ({ id, selectedKey }));
    if (list.length === 0) {
      onComplete(createdUser);
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitDiagnostic(list);
      onComplete({ ...createdUser, diagnosticDone: true, skillScores: res.skillScores });
    } catch {
      onComplete(createdUser);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="OYLAN AI тіркелу">
      <div className="modal-sheet modal-onboarding">
        <div className="modal-header">
          <div className="brand-inline">
            <ShanyraqLogoIcon size={28} />
            <div>
              <h3>OYLAN AI</h3>
              <span className="muted-sm">Жауапты өзің тап. Мен жолын көрсетемін.</span>
            </div>
          </div>
        </div>

        {step === "profile" ? (
          <form onSubmit={handleProfileSubmit} className="onboarding-form">
            <div className="field-row-2">
              <label className="field-stack">
                <span className="field-label">Атың немесе лақап атың</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Атыңды жаз"
                  autoComplete="off"
                />
              </label>

              <label className="field-stack">
                <span className="field-label">Сыныбың</span>
                <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                  <option value="">Сыныпты таңда</option>
                  {Array.from({ length: 11 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>{i + 1}-сынып</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="field-row-2">
              <label className="field-stack">
                <span className="field-label">Оқу тілі</span>
                <select value={language} onChange={(e) => setLanguage(e.target.value as "kk" | "ru")}>
                  <option value="kk">Қазақ тілі</option>
                  <option value="ru">Орыс тілі</option>
                </select>
              </label>

              <label className="field-stack">
                <span className="field-label">Түсіндіру тәсілі</span>
                <select value={explanationStyle} onChange={(e) => setExplanationStyle(e.target.value as ExplanationStyle)}>
                  <option value="step_by_step">Қадамдап ретімен</option>
                  <option value="visual">Сызба және инфографикамен</option>
                  <option value="examples">Өмірлік мысалдармен</option>
                  <option value="concise">Қысқа әрі нақты</option>
                </select>
              </label>
            </div>

            <div className="field-stack">
              <span className="field-label">Қызығушылықтарың (мысалдарды соған бейімдеймін, 6-ға дейін):</span>
              <div className="interest-grid">
                {ALL_INTERESTS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip-toggle ${interests.includes(item) ? "selected" : ""}`}
                    onClick={() => toggleInterest(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <label className="field-stack">
              <span className="field-label">Сынып коды (мұғалім берсе ғана, міндетті емес)</span>
              <input
                type="text"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                placeholder="Мыс.: A1B2C3"
                autoComplete="off"
              />
            </label>

            <div className="consent-box">
              <p className="field-label">Келісім кімнің атынан беріледі?</p>
              <div className="radio-row">
                <button
                  type="button"
                  className={`chip-toggle ${consentSource === "parent" ? "selected" : ""}`}
                  onClick={() => setConsentSource("parent")}
                >
                  Ата-ана келісімі
                </button>
                <button
                  type="button"
                  className={`chip-toggle ${consentSource === "school" ? "selected" : ""}`}
                  onClick={() => setConsentSource("school")}
                >
                  Мектеп келісімі
                </button>
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                />
                <span>
                  Тек аты, сыныбы және оқу тақырыптары сақталатынын растаймын. Жеке мекенжай мен телефон сұралмайды.
                </span>
              </label>
            </div>

            {error && <div className="notice-soft warn">{error}</div>}

            <div className="modal-footer">
              <button type="submit" className="btn-primary full-sm" disabled={submitting}>
                {submitting ? "Сақталып жатыр…" : "Бастау"}
              </button>
            </div>
          </form>
        ) : (
          <div className="onboarding-form">
            <p className="muted-sm">
              Қысқа бастапқы бағдар ({diagBand}-сыныптар, ~3 минут). Бұл сенің деңгейіңді түпкілікті шешпейді — оқу барысында жаңарып отырады!
            </p>
            <div className="diag-list">
              {questions.map((q, idx) => (
                <div key={q.id} className="diag-card">
                  <div className="diag-meta">{idx + 1}. {q.skillLabel}</div>
                  <p className="diag-prompt">{q.prompt}</p>
                  <div className="diag-options">
                    {q.options.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        className={`chip-toggle ${answers[q.id] === opt.key ? "selected" : ""}`}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-ghost" onClick={() => handleDiagSubmit(true)}>
                Кейінірек өту
              </button>
              <button type="button" className="btn-primary" onClick={() => handleDiagSubmit(false)} disabled={submitting}>
                <CheckCircleIcon size={18} /> Аяқтау
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
