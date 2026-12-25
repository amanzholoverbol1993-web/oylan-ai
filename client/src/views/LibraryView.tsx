import React, { useEffect, useState } from "react";
import { api } from "../api";
import type { LessonRecord } from "../types";
import { BookOpenIcon, SearchIcon, StarIcon, TrashIcon, CloseIcon } from "../components/icons/Icons";

interface LibraryViewProps {
  onResumeLesson: (lesson: LessonRecord) => void;
  onPracticeLesson: (lesson: LessonRecord) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ onResumeLesson, onPracticeLesson }) => {
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [subject, setSubject] = useState("all");
  const [search, setSearch] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [noteEditId, setNoteEditId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<LessonRecord | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.listLibrary({ subject, q: search, favorites: favOnly });
      setLessons(res.lessons);
    } catch {
      // keep existing
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [subject, favOnly]);

  const subjects = Array.from(new Set(lessons.map((l) => l.subject)));

  const toggleFav = async (l: LessonRecord) => {
    const res = await api.patchLesson(l.id, { favorite: !l.favorite });
    setLessons((prev) => prev.map((x) => (x.id === l.id ? res.lesson : x)));
  };

  const saveNote = async (l: LessonRecord) => {
    const res = await api.patchLesson(l.id, { note: noteDraft });
    setLessons((prev) => prev.map((x) => (x.id === l.id ? res.lesson : x)));
    setNoteEditId(null);
  };

  const confirmDelete = async (keepStats: boolean) => {
    if (!deleteTarget) return;
    await api.deleteLesson(deleteTarget.id, keepStats);
    setLessons((prev) => prev.filter((x) => x.id !== deleteTarget.id));
    setDeleteTarget(null);
  };

  return (
    <section className="page-section">
      <div className="section-header">
        <div>
          <h2>Менің кітапханам</h2>
          <p className="muted-sm">Сақталған барлық сабақтарың, жазбаларың және қайталау күнің</p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="search-input-wrap">
          <SearchIcon size={16} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Тақырып не сұрақ іздеу..."
          />
        </div>
        <select value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="all">Барлық пән</option>
          {subjects.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <button
          type="button"
          className={`chip-toggle ${favOnly ? "selected" : ""}`}
          onClick={() => setFavOnly((v) => !v)}
        >
          <StarIcon size={15} filled={favOnly} /> Таңдаулы
        </button>
        <button type="button" className="btn-secondary" onClick={load}>Іздеу</button>
      </div>

      {loading ? (
        <p className="muted-sm">Жүктеліп жатыр…</p>
      ) : lessons.length === 0 ? (
        <div className="empty-card">
          <BookOpenIcon size={34} />
          <p>Әзірге сақталған сабақ жоқ. «Жеке ұстаз» бөлімінде алғашқы сұрағыңды жаз!</p>
        </div>
      ) : (
        <div className="card-grid">
          {lessons.map((l) => (
            <article key={l.id} className="lib-card">
              <div className="lib-card-top">
                <span className="info-badge">{l.subject}</span>
                <button
                  type="button"
                  className={`icon-btn ${l.favorite ? "fav-on" : ""}`}
                  onClick={() => toggleFav(l)}
                  aria-label="Таңдаулыға қосу"
                >
                  <StarIcon size={18} filled={l.favorite} />
                </button>
              </div>
              <h4>{l.topic}</h4>
              <p className="muted-sm">{l.initialQuestion.slice(0, 110)}{l.initialQuestion.length > 110 ? "…" : ""}</p>
              <div className="lib-meta">
                <span>Меңгеру: <strong>{l.masteryPercent}%</strong></span>
                <span>{l.taskType}</span>
                {l.reviewDate && <span>Қайталау: {l.reviewDate}</span>}
              </div>

              {noteEditId === l.id ? (
                <div className="note-editor">
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Жеке жазбаңды енгіз..."
                  />
                  <div className="btn-row">
                    <button type="button" className="btn-primary sm" onClick={() => saveNote(l)}>Сақтау</button>
                    <button type="button" className="btn-ghost sm" onClick={() => setNoteEditId(null)}>Жабу</button>
                  </div>
                </div>
              ) : (
                l.note && <p className="lib-note">Жазба: {l.note}</p>
              )}

              <div className="lib-actions">
                <button type="button" className="btn-primary sm" onClick={() => onResumeLesson(l)}>
                  Жалғастыру
                </button>
                <button type="button" className="btn-secondary sm" onClick={() => onPracticeLesson(l)}>
                  Қайта жаттығу
                </button>
                <button
                  type="button"
                  className="btn-ghost sm"
                  onClick={() => {
                    setNoteEditId(l.id);
                    setNoteDraft(l.note || "");
                  }}
                >
                  Жазба
                </button>
                <button
                  type="button"
                  className="icon-btn danger-text"
                  onClick={() => setDeleteTarget(l)}
                  aria-label="Сабақты өшіру"
                >
                  <TrashIcon size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Сабақты өшіру">
          <div className="modal-sheet modal-sm">
            <div className="modal-header">
              <h3>Сабақты өшіру</h3>
              <button type="button" className="icon-btn" onClick={() => setDeleteTarget(null)} aria-label="Жабу">
                <CloseIcon size={18} />
              </button>
            </div>
            <p className="muted-sm">
              «{deleteTarget.topic}» сабағын өшіргің келе ме? Статистикалық нәтижелеріңді сақтауға не бірге өшіруге болады:
            </p>
            <div className="choice-stack">
              <button type="button" className="btn-secondary" onClick={() => confirmDelete(true)}>
                Нәтижесін сақтап, сабақты ғана өшіру
              </button>
              <button type="button" className="btn-ghost danger-text" onClick={() => confirmDelete(false)}>
                Нәтижесімен бірге толық өшіру
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
