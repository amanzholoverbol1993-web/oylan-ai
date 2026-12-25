import React, { useEffect, useState } from "react";
import { api } from "../api";
import type { TeacherDashboardData } from "../types";
import { DownloadIcon, GraduationIcon, PlusIcon, PrintIcon } from "../components/icons/Icons";

export const TeacherView: React.FC = () => {
  const [teacher, setTeacher] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [error, setError] = useState("");
  const [dash, setDash] = useState<TeacherDashboardData | null>(null);
  const [kbStats, setKbStats] = useState<{ totalDocuments: number; totalChunks: number; note: string } | null>(null);

  const [className, setClassName] = useState("");
  const [classGrade, setClassGrade] = useState(8);
  const [assignClassId, setAssignClassId] = useState("");
  const [assignTitle, setAssignTitle] = useState("");
  const [assignSubject, setAssignSubject] = useState("Физика");
  const [assignPrompt, setAssignPrompt] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // RAG материал қосу
  const [docTitle, setDocTitle] = useState("");
  const [docSubject, setDocSubject] = useState("Физика");
  const [docGrade, setDocGrade] = useState(8);
  const [docTopic, setDocTopic] = useState("");
  const [docSource, setDocSource] = useState("");
  const [docContent, setDocContent] = useState("");

  const loadDash = async () => {
    const [d, kb] = await Promise.all([api.teacherDashboard(), api.kbStats()]);
    setDash(d);
    setKbStats(kb);
    if (!assignClassId && d.classes[0]) setAssignClassId(d.classes[0].id);
  };

  useEffect(() => {
    api
      .teacherMe()
      .then(async (r) => {
        if (r.teacher) {
          setTeacher(r.teacher);
          await loadDash();
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const r = await api.teacherLogin(password, teacherName.trim() || "Мұғалім");
      setTeacher(r.teacher);
      setPassword("");
      await loadDash();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Кіру мүмкін болмады.");
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;
    await api.teacherCreateClass(className.trim(), classGrade);
    setClassName("");
    setStatusMsg("Жаңа сынып құрылды.");
    await loadDash();
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignClassId || !assignTitle.trim() || !assignPrompt.trim()) return;
    await api.teacherCreateAssignment({
      classId: assignClassId,
      title: assignTitle.trim(),
      subject: assignSubject,
      topic: assignTitle.trim(),
      prompt: assignPrompt.trim(),
    });
    setAssignTitle("");
    setAssignPrompt("");
    setStatusMsg("Үй тапсырмасы сыныпқа тағайындалды.");
    await loadDash();
  };

  const handleAddKbDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docSource.trim() || docContent.trim().length < 20) return;
    await api.teacherAddKbDoc({
      title: docTitle.trim(),
      subject: docSubject,
      grade: docGrade,
      topic: docTopic.trim() || docTitle.trim(),
      learningObjective: "",
      source: docSource.trim(),
      format: "txt",
      textContent: docContent.trim(),
    });
    setDocTitle("");
    setDocTopic("");
    setDocSource("");
    setDocContent("");
    setStatusMsg("Оқу материалы білім қорына индекстелді.");
    await loadDash();
  };

  if (loading) return <section className="page-section"><p className="muted-sm">Жүктеліп жатыр…</p></section>;

  if (!teacher) {
    return (
      <section className="page-section">
        <div className="panel-card auth-card">
          <h2><GraduationIcon size={24} /> Мұғалім кабинеті</h2>
          <p className="muted-sm">Бұл бөлім оқушы интерфейсінен бөлек, арнайы рөл және құпиясөзбен қорғалған.</p>
          <form onSubmit={handleLogin} className="onboarding-form">
            <label className="field-stack">
              <span className="field-label">Аты-жөніңіз</span>
              <input type="text" value={teacherName} onChange={(e) => setTeacherName(e.target.value)} placeholder="Мысалы: Асқар Серікұлы" />
            </label>
            <label className="field-stack">
              <span className="field-label">Құпиясөз</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </label>
            {error && <div className="notice-soft warn">{error}</div>}
            <button type="submit" className="btn-primary">Кабинетке кіру</button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="page-section printable-area">
      <div className="section-header">
        <div>
          <h2><GraduationIcon size={22} /> Мұғалім кабинеті — {teacher.name}</h2>
          <p className="muted-sm">Жеке хат алмасу жарияланбайды — тек рұқсат етілген сыныптардың жиынтық аналитикасы</p>
        </div>
        <div className="btn-row no-print">
          <a href="/api/teacher/export.csv" className="btn-secondary sm" download>
            <DownloadIcon size={15} /> Excel / CSV
          </a>
          <button type="button" className="btn-secondary sm" onClick={() => window.print()}>
            <PrintIcon size={15} /> Басып шығару
          </button>
          <button
            type="button"
            className="btn-ghost sm"
            onClick={async () => {
              await api.teacherLogout();
              setTeacher(null);
              setDash(null);
            }}
          >
            Шығу
          </button>
        </div>
      </div>

      {statusMsg && <div className="notice-soft ok">{statusMsg}</div>}

      {dash && (
        <>
          <div className="stat-row">
            <div className="stat-box"><span>Оқушылар</span><strong>{dash.summary.totalStudents}</strong></div>
            <div className="stat-box"><span>Орындалған сабақ</span><strong>{dash.summary.totalLessons}</strong></div>
            <div className="stat-box"><span>Орташа меңгеру</span><strong>{dash.summary.averageMasteryPercent}%</strong></div>
            <div className="stat-box"><span>Көмексіз орындау</span><strong>{dash.summary.independentSolvePercent}%</strong></div>
            <div className="stat-box"><span>Қолдау қажет ететін</span><strong>{dash.summary.studentsNeedingHelpCount}</strong></div>
          </div>

          <div className="card-grid two-col">
            <div className="panel-card">
              <h3>Пәндер бойынша нәтиже</h3>
              {dash.subjectResults.length === 0 ? (
                <p className="muted-sm">Әзірге дерек жоқ. Сыныпқа оқушылар қосылған соң график пайда болады.</p>
              ) : (
                <div className="pct-bars">
                  {dash.subjectResults.map((s) => (
                    <div key={s.subject} className="pct-bar-row">
                      <div className="pct-bar-meta">
                        <span>{s.subject} ({s.lessonsCount})</span>
                        <strong>{s.avgMastery}%</strong>
                      </div>
                      <div className="pct-bar-track">
                        <div className="pct-bar-fill" style={{ width: `${s.avgMastery}%`, background: "#32E6AE" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel-card">
              <h3>Қате жиілігі</h3>
              {dash.errorFrequency.length === 0 ? (
                <p className="muted-sm">Әзірге тіркелген қате жоқ.</p>
              ) : (
                <div className="pct-bars">
                  {dash.errorFrequency.slice(0, 6).map((e) => (
                    <div key={e.category} className="pct-bar-row">
                      <div className="pct-bar-meta">
                        <span>{e.category}</span>
                        <strong>{e.count}</strong>
                      </div>
                      <div className="pct-bar-track">
                        <div className="pct-bar-fill" style={{ width: `${Math.min(100, e.count * 20)}%`, background: "#D9B66F" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="panel-card">
            <h3>Оқушылар кестесі</h3>
            {dash.students.length === 0 ? (
              <p className="muted-sm">Оқушыларды сынып коды арқылы қосыңыз.</p>
            ) : (
              <div className="info-table-scroll">
                <table className="info-table">
                  <thead>
                    <tr>
                      <th>Оқушы</th>
                      <th>Сынып</th>
                      <th>Сабақ</th>
                      <th>Меңгеру</th>
                      <th>Көмексіз</th>
                      <th>Негізгі қате</th>
                      <th>Ұсыныс</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dash.students.map((s) => (
                      <tr key={s.id}>
                        <td>{s.name}</td>
                        <td>{s.grade}</td>
                        <td>{s.lessonsCount}</td>
                        <td>{s.averageMastery}%</td>
                        <td>{s.independentPercent}%</td>
                        <td>{s.mainErrorType}</td>
                        <td>{s.recommendation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card-grid two-col no-print">
            <div className="panel-card">
              <h3>Сынып құру</h3>
              <form onSubmit={handleCreateClass} className="onboarding-form">
                <div className="field-row-2">
                  <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Мысалы: 8А" />
                  <select value={classGrade} onChange={(e) => setClassGrade(Number(e.target.value))}>
                    {Array.from({ length: 11 }).map((_, i) => <option key={i + 1} value={i + 1}>{i + 1}-сынып</option>)}
                  </select>
                </div>
                <button type="submit" className="btn-primary sm"><PlusIcon size={15} /> Құру</button>
              </form>
              <div className="class-list">
                {dash.classes.map((c) => (
                  <div key={c.id} className="mini-stat-card">
                    <strong>{c.name} ({c.grade}-сынып)</strong>
                    <p className="muted-sm">Қосылу коды: <code>{c.joinCode}</code> · Оқушы: {c.studentCount}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel-card">
              <h3>Тапсырма беру</h3>
              <form onSubmit={handleCreateAssignment} className="onboarding-form">
                <select value={assignClassId} onChange={(e) => setAssignClassId(e.target.value)}>
                  <option value="">Сыныпты таңдаңыз</option>
                  {dash.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} placeholder="Тапсырма атауы" />
                <input value={assignSubject} onChange={(e) => setAssignSubject(e.target.value)} placeholder="Пән" />
                <textarea rows={2} value={assignPrompt} onChange={(e) => setAssignPrompt(e.target.value)} placeholder="Есеп шарты..." />
                <button type="submit" className="btn-primary sm">Тағайындау</button>
              </form>
            </div>
          </div>

          <div className="panel-card no-print">
            <h3>Білім қоры (RAG): {kbStats?.totalDocuments ?? 0} құжат · {kbStats?.totalChunks ?? 0} үзінді</h3>
            <p className="muted-sm">{kbStats?.note}</p>
            <form onSubmit={handleAddKbDoc} className="onboarding-form">
              <div className="field-row-2">
                <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="Материал атауы" />
                <input value={docSource} onChange={(e) => setDocSource(e.target.value)} placeholder="Дереккөз (оқулық/авторы)" />
              </div>
              <div className="field-row-2">
                <input value={docSubject} onChange={(e) => setDocSubject(e.target.value)} placeholder="Пән" />
                <select value={docGrade} onChange={(e) => setDocGrade(Number(e.target.value))}>
                  {Array.from({ length: 11 }).map((_, i) => <option key={i + 1} value={i + 1}>{i + 1}-сынып</option>)}
                </select>
              </div>
              <input value={docTopic} onChange={(e) => setDocTopic(e.target.value)} placeholder="Тақырып" />
              <textarea rows={3} value={docContent} onChange={(e) => setDocContent(e.target.value)} placeholder="Оқу материалының расталған мәтіні (TXT/үзінді)..." />
              <button type="submit" className="btn-secondary sm">Білім қорына қосу</button>
            </form>
          </div>
        </>
      )}
    </section>
  );
};
