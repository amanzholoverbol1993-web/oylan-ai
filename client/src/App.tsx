import React, { useEffect, useMemo, useRef, useState } from "react";
import { api, streamChatTurn } from "./api";
import { OylanOrb } from "./components/OylanOrb";
import { AmbientGlow } from "./components/effects/AmbientGlow";
import { FloatingParticles } from "./components/effects/FloatingParticles";
import { OrbLighting } from "./components/effects/OrbLighting";
import { SpotlightCard } from "./components/effects/SpotlightCard";
import { ShinyLogo } from "./components/effects/ShinyLogo";
import { ThinkingIndicator } from "./components/effects/ThinkingIndicator";
import { resolvePremiumEffectsConfig } from "./config/premiumEffects";
import { OnboardingModal } from "./components/OnboardingModal";
import { ImageEditorModal } from "./components/ImageEditorModal";
import { MathText } from "./components/MathText";
import { InfographicRenderer } from "./components/infographics/InfographicRenderer";
import { PracticePanel } from "./views/PracticePanel";
import { LibraryView } from "./views/LibraryView";
import {
  KnowledgeMapView,
  LearningPathView,
  ResultsView,
  SettingsView,
} from "./views/KnowledgeViews";
import { TeacherView } from "./views/TeacherView";
import {
  AwardIcon,
  BookOpenIcon,
  CalculatorIcon,
  CameraIcon,
  CheckCircleIcon,
  CloseIcon,
  CompassIcon,
  EditCheckIcon,
  GraduationIcon,
  ImageIcon,
  LightbulbIcon,
  MapIcon,
  MenuIcon,
  PlusIcon,
  SendIcon,
  SettingsIcon,
  ShanyraqLogoIcon,
  SparkIcon,
  UserIcon,
} from "./components/icons/Icons";
import type {
  AppView,
  ChatMessage,
  InfographicSpec,
  LessonRecord,
  OrbState,
  QuickAction,
  StudentProfile,
  TutorMode,
} from "./types";

const MODE_META: Record<TutorMode, { label: string; placeholder: string }> = {
  solve_problem: {
    label: "Есепті түсіндір",
    placeholder: "Есептің шартын толық жаз — мен формула мен қадамдарын түсіндіремін…",
  },
  explain_topic: {
    label: "Тақырыпты түсіндір",
    placeholder: "Қай тақырыпты немесе ұғымды қарапайым тілмен түсіндірейін…",
  },
  check_writing: {
    label: "Жазбамды тексер",
    placeholder: "Өз жазбаңды, тезисіңді немесе эссе үзіндісін қой…",
  },
  image_ask: {
    label: "Суретпен сұра",
    placeholder: "Сол жақтағы белгішемен дәптер/оқулық суретін тірке…",
  },
};

export default function App() {
  const fxConfig = useMemo(() => resolvePremiumEffectsConfig(), []);
  const [bootLoading, setBootLoading] = useState(true);
  const [user, setUser] = useState<StudentProfile | null>(null);
  const [view, setView] = useState<AppView>("tutor");
  const [menuOpen, setMenuOpen] = useState(false);

  // Тақырып пен қозғалысты азайту (localStorage-та сақталады!)
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      return localStorage.getItem("oylan_theme") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("oylan_reduced_motion");
      if (saved !== null) return saved === "true";
      return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    } catch {
      return false;
    }
  });

  // Сабақ пен чат күйі
  const [lessonId, setLessonId] = useState<string | undefined>(undefined);
  const [activeSubject, setActiveSubject] = useState("");
  const [activeTopic, setActiveTopic] = useState("");
  const [activeProblemRaw, setActiveProblemRaw] = useState("");
  const [activeProblemKind, setActiveProblemKind] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<TutorMode | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [orbState, setOrbState] = useState<OrbState>("IDLE");
  const [activeSkillNote, setActiveSkillNote] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [offerPractice, setOfferPractice] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [bannerError, setBannerError] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const userNearBottomRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("oylan_theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem("oylan_reduced_motion", String(reducedMotion));
    } catch {
      // ignore
    }
  }, [reducedMotion]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Браузердің «Кейін қайту» (Back) батырмасын қолдау
  useEffect(() => {
    const onPop = (ev: PopStateEvent) => {
      const next = (ev.state?.view as AppView) || "tutor";
      setView(next);
      setMenuOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {})
      .finally(() => setBootLoading(false));
  }, []);

  const navigate = (next: AppView) => {
    setView(next);
    setMenuOpen(false);
    window.history.pushState({ view: next }, "");
  };

  // Оқушы жоғарыда оқып отырса — автоматты түрде төмен сүйреме!
  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    userNearBottomRef.current = distance < 130;
  };

  useEffect(() => {
    if (userNearBottomRef.current && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  const startNewLesson = () => {
    abortRef.current?.abort();
    setLessonId(undefined);
    setMessages([]);
    setActiveSubject("");
    setActiveTopic("");
    setActiveProblemRaw("");
    setActiveProblemKind(undefined);
    setMode(undefined);
    setOfferPractice(false);
    setBannerError("");
    setSessionExpired(false);
    setOrbState("IDLE");
    setActiveSkillNote("");
    navigate("tutor");
    setTimeout(() => textareaRef.current?.focus(), 60);
  };

  const handleResumeLesson = (lesson: LessonRecord) => {
    setLessonId(lesson.id);
    setActiveSubject(lesson.subject);
    setActiveTopic(lesson.topic);
    setActiveProblemRaw(lesson.initialQuestion);
    setMessages(lesson.messages || []);
    setOfferPractice(lesson.solved);
    setBannerError("");
    setOrbState("EXPLAINING");
    navigate("tutor");
  };

  const handleModeCard = (selected: TutorMode) => {
    setMode(selected);
    if (selected === "image_ask") {
      fileInputRef.current?.click();
      return;
    }
    textareaRef.current?.focus();
  };

  const sendMessage = async (opts: {
    text: string;
    quickAction?: QuickAction;
    imageMime?: string;
    imageDataUrl?: string;
    clearDraftOnSuccess?: boolean;
    forceNewQuestion?: boolean;
  }) => {
    const clean = opts.text.trim();
    if (!clean || isSending) return;
    if (isOffline) {
      setBannerError("Интернет байланысы үзілген. Сақталған сабақтарыңды «Менің кітапханам» бөлімінен аша аласың.");
      setOrbState("ERROR");
      return;
    }

    setBannerError("");
    setSessionExpired(false);
    setIsSending(true);
    setOrbState("THINKING");
    setActiveSkillNote("Талдануда…");
    userNearBottomRef.current = true;

    const userMsgId = crypto.randomUUID();
    const assistantMsgId = crypto.randomUUID();
    const isFresh = Boolean(opts.forceNewQuestion || messages.length === 0);

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: "user",
        content: clean,
        hasImage: Boolean(opts.imageDataUrl),
        createdAt: new Date().toISOString(),
      },
      {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
      },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    let streamedAny = false;
    let succeeded = false;

    try {
      await streamChatTurn(
        {
          lessonId: isFresh ? undefined : lessonId,
          message: clean,
          modeHint: mode,
          quickAction: opts.quickAction,
          activeProblemRaw: isFresh ? undefined : activeProblemRaw || undefined,
          imageMime: opts.imageMime,
          imageDataUrl: opts.imageDataUrl,
          isNewQuestion: isFresh,
        },
        {
          onMeta: (meta) => {
            setLessonId(meta.lessonId);
          },
          onSkill: (skillName, detail) => {
            setActiveSkillNote(detail ? `${skillName}: ${detail}` : skillName);
          },
          onVisual: (spec: InfographicSpec) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, visualSpec: spec } : m))
            );
          },
          onToken: (chunk) => {
            streamedAny = true;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, content: m.content + chunk } : m))
            );
          },
          onDone: (done) => {
            succeeded = true;
            setLessonId(done.lessonId);
            setActiveSubject(done.subject);
            setActiveTopic(done.topic);
            if (isFresh && done.taskType === "Есеп шығару") {
              setActiveProblemRaw(clean);
            } else if (!activeProblemRaw && done.taskType === "Есеп шығару") {
              setActiveProblemRaw(clean);
            }
            if (done.problemKind) setActiveProblemKind(done.problemKind);
            setOrbState(done.orbState);
            setActiveSkillNote("");
            if (done.offerPracticeSet) setOfferPractice(true);

            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      skillsUsed: done.usedSkills,
                      subject: done.subject,
                      topic: done.topic,
                      answerStatus: done.answerStatus,
                      errorCategory: done.errorCategory,
                    }
                  : m
              )
            );
          },
          onError: (errMsg, code) => {
            if (code === "SESSION_EXPIRED") setSessionExpired(true);
            setBannerError(errMsg);
            setOrbState("ERROR");
            setActiveSkillNote("");
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId && !streamedAny
                  ? { ...m, content: errMsg, isError: true }
                  : m
              )
            );
          },
        },
        controller.signal
      );

      // Енгізу өрісі ТЕК сәтті жіберілгеннен кейін ғана тазаланады!
      if (succeeded && opts.clearDraftOnSuccess) {
        setDraft("");
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setBannerError("Қазір жауап алу мүмкін болмады. Жазған мәтінің сақталды — қайта байқап көр!");
        setOrbState("ERROR");
        setMessages((prev) => prev.filter((m) => !(m.id === assistantMsgId && !m.content)));
      }
    } finally {
      setIsSending(false);
      setTimeout(() => textareaRef.current?.focus(), 40);
    }
  };

  const handleQuickAction = (action: QuickAction) => {
    if (isSending) return;
    if (action === "check_answer") {
      // ЕШҚАШАН дайын "15-тің 20 пайызы 1000" жібермейді!
      if (draft.trim()) {
        sendMessage({ text: draft.trim(), quickAction: "check_answer", clearDraftOnSuccess: true });
      } else {
        setBannerError("Алдымен төмендегі өріске өз жауабыңды жаз, содан кейін «Жауабымды тексер» батырмасын бас.");
        textareaRef.current?.focus();
      }
      return;
    }
    const labelMap: Record<Exclude<QuickAction, "check_answer">, string> = {
      did_not_understand: "Осыны тағы да қарапайым тілмен түсіндіріп берші.",
      give_example: "Осы тақырыпқа басқа өмірлік мысал келтірші.",
      show_one_step: "Келесі бір қадамын ғана көрсетші.",
    };
    // Оқушының аяқталмаған draft мәтіні ЖОҒАЛМАЙДЫ!
    sendMessage({ text: labelMap[action], quickAction: action, clearDraftOnSuccess: false });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Бір суретті екінші рет таңдағанда да жұмыс істесін!
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setBannerError("Тек JPG, PNG немесе WEBP форматындағы суретті таңдаңыз.");
      return;
    }
    setPendingFile(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === "file" && ["image/jpeg", "image/png", "image/webp"].includes(item.type)) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          setPendingFile(file);
          return;
        }
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (draft.trim() && !isSending) {
        sendMessage({ text: draft, clearDraftOnSuccess: true });
      }
    }
  };

  const hasChat = messages.length > 0;

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-fx", fxConfig.premiumEffectsEnabled ? "on" : "off");
    root.setAttribute("data-glass", fxConfig.premiumEffectsEnabled && fxConfig.glassEffectsEnabled ? "on" : "off");
  }, [fxConfig]);

  useEffect(() => {
    const onVisibility = () => {
      document.documentElement.classList.toggle("fx-paused", document.hidden);
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.documentElement.classList.remove("fx-paused");
    };
  }, []);

  return (
    <div className={`app-shell ${hasChat && view === "tutor" ? "chat-active" : "home-active"}`}>
      {/* Фондық қабат: пайдаланушының oylan-home-bg.jpg + изумуруд градиент + нәзік шаңырақ */}
      <div className="bg-layer" aria-hidden="true">
        <div className="bg-shanyraq-watermark" />
        <div className="bg-scrim" />
      </div>
      {fxConfig.premiumEffectsEnabled && (
        <>
          <AmbientGlow
            enabled={fxConfig.ambientGlowEnabled}
            auroraEnabled={fxConfig.auroraEnabled}
            reducedMotion={reducedMotion}
          />
          <FloatingParticles
            enabled={fxConfig.particlesEnabled}
            maxDesktop={fxConfig.maxParticlesDesktop}
            maxMobile={fxConfig.maxParticlesMobile}
            reducedMotion={reducedMotion}
          />
        </>
      )}

      {/* Тұрақты жоғарғы панель */}
      <header className="topbar">
        <button type="button" className="logo-btn" onClick={() => navigate("tutor")}>
          <ShanyraqLogoIcon size={28} />
          <ShinyLogo
            enabled={fxConfig.premiumEffectsEnabled && fxConfig.shinyLogoEnabled}
            reducedMotion={reducedMotion}
          >
            <span className="logo-wordmark">
              OYLAN <span>AI</span>
            </span>
          </ShinyLogo>
        </button>

        <div className="topbar-right">
          {user && view === "tutor" && hasChat && (
            <button type="button" className="btn-ghost sm top-new-btn" onClick={startNewLesson}>
              <PlusIcon size={15} /> Жаңа сұрақ
            </button>
          )}
          {user && (
            <button
              type="button"
              className="profile-pill"
              onClick={() => navigate("settings")}
              aria-label="Профиль және баптаулар"
            >
              <UserIcon size={16} />
              <span>{user.name} · {user.grade}-с.</span>
            </button>
          )}
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Мәзір"
          >
            {menuOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </header>

      {/* Ықшам навигация мәзірі */}
      {menuOpen && (
        <div className="nav-drawer-backdrop" onClick={() => setMenuOpen(false)}>
          <nav className="nav-drawer" onClick={(e) => e.stopPropagation()} aria-label="Негізгі бөлімдер">
            <button type="button" className={view === "tutor" ? "active" : ""} onClick={() => navigate("tutor")}>
              <SparkIcon size={18} /> Жеке ұстаз
            </button>
            <button type="button" className={view === "library" ? "active" : ""} onClick={() => navigate("library")}>
              <BookOpenIcon size={18} /> Менің кітапханам
            </button>
            <button type="button" className={view === "knowledge_map" ? "active" : ""} onClick={() => navigate("knowledge_map")}>
              <MapIcon size={18} /> Білім картам
            </button>
            <button type="button" className={view === "learning_path" ? "active" : ""} onClick={() => navigate("learning_path")}>
              <CompassIcon size={18} /> Оқу бағытым
            </button>
            <button type="button" className={view === "results" ? "active" : ""} onClick={() => navigate("results")}>
              <AwardIcon size={18} /> Нәтижелерім
            </button>
            <button type="button" className={view === "settings" ? "active" : ""} onClick={() => navigate("settings")}>
              <SettingsIcon size={18} /> Баптаулар
            </button>
            <hr />
            <button type="button" className={view === "teacher" ? "active" : ""} onClick={() => navigate("teacher")}>
              <GraduationIcon size={18} /> Мұғалім кабинеті
            </button>
          </nav>
        </div>
      )}

      {isOffline && (
        <div className="offline-bar">
          Интернет үзілген. Сақталған сабақтарыңды ашып оқуға болады.
        </div>
      )}

      {/* Негізгі жұмыс аймағы */}
      {view === "tutor" ? (
        <main className="tutor-main">
          {!hasChat ? (
            /* БАСТЫ БЕТ (Section 18 — таза, минималистік!) */
            <div className="home-scroll">
              <div className="home-hero">
                <OrbLighting
                  state={draft.trim() ? "TYPING" : orbState}
                  enabled={fxConfig.premiumEffectsEnabled && fxConfig.orbEnhancementEnabled}
                  reducedMotion={reducedMotion}
                >
                  <OylanOrb state={draft.trim() ? "TYPING" : orbState} reducedMotion={reducedMotion} />
                </OrbLighting>
                <h1 className="hero-greeting">
                  Сәлем{user ? `, ${user.name}` : ""}!
                </h1>
                <p className="hero-subtitle">Бүгін нені бірге түсінеміз?</p>

                <div className="mode-cards">
                  <SpotlightCard
                    type="button"
                    enabled={fxConfig.premiumEffectsEnabled && fxConfig.spotlightEnabled}
                    className={`mode-card ${mode === "solve_problem" ? "selected" : ""}`}
                    onClick={() => handleModeCard("solve_problem")}
                  >
                    <CalculatorIcon size={22} />
                    <span>Есепті түсіндір</span>
                  </SpotlightCard>
                  <SpotlightCard
                    type="button"
                    enabled={fxConfig.premiumEffectsEnabled && fxConfig.spotlightEnabled}
                    className={`mode-card ${mode === "explain_topic" ? "selected" : ""}`}
                    onClick={() => handleModeCard("explain_topic")}
                  >
                    <BookOpenIcon size={22} />
                    <span>Тақырыпты түсіндір</span>
                  </SpotlightCard>
                  <SpotlightCard
                    type="button"
                    enabled={fxConfig.premiumEffectsEnabled && fxConfig.spotlightEnabled}
                    className={`mode-card ${mode === "check_writing" ? "selected" : ""}`}
                    onClick={() => handleModeCard("check_writing")}
                  >
                    <EditCheckIcon size={22} />
                    <span>Жазбамды тексер</span>
                  </SpotlightCard>
                  <SpotlightCard
                    type="button"
                    enabled={fxConfig.premiumEffectsEnabled && fxConfig.spotlightEnabled}
                    className={`mode-card ${mode === "image_ask" ? "selected" : ""}`}
                    onClick={() => handleModeCard("image_ask")}
                  >
                    <CameraIcon size={22} />
                    <span>Суретпен сұра</span>
                  </SpotlightCard>
                </div>
              </div>
            </div>
          ) : (
            /* ХАТ АЛМАСУ КЕҢІСТІГІ (100dvh ішкі scroll — Section 15!) */
            <>
              <div className="chat-orb-bar">
                <OrbLighting
                  state={orbState}
                  compact
                  enabled={fxConfig.premiumEffectsEnabled && fxConfig.orbEnhancementEnabled}
                  reducedMotion={reducedMotion}
                >
                  <OylanOrb state={orbState} compact reducedMotion={reducedMotion} showLabel={false} />
                </OrbLighting>
                <div className="chat-context-meta">
                  <strong>{activeTopic || "Жаңа сабақ"}</strong>
                  <span>{activeSkillNote || (activeSubject ? activeSubject : "Ойлануға бағыттаймын")}</span>
                </div>
              </div>

              <div className="chat-scroll" ref={chatScrollRef} onScroll={handleChatScroll}>
                <div className="chat-thread">
                  {messages.map((m) => (
                    <div key={m.id} className={`msg-wrap ${m.role}`}>
                      <div className={`msg-bubble ${m.role} ${m.isError ? "error" : ""}`}>
                        {m.hasImage && m.role === "user" && (
                          <div className="msg-img-tag">
                            <ImageIcon size={14} /> Сурет тіркелді
                          </div>
                        )}
                        {m.content ? (
                          <MathText text={m.content} />
                        ) : (
                          <ThinkingIndicator language={user?.language ?? "kk"} />
                        )}
                        {m.answerStatus === "correct" && (
                          <div className="msg-status-ok">
                            <CheckCircleIcon size={15} /> Дұрыс орындалды!
                          </div>
                        )}
                      </div>
                      {m.visualSpec && (
                        <div className="msg-visual">
                          <InfographicRenderer spec={m.visualSpec} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Контекстті сақтайтын жылдам әрекеттер */}
              <div className="quick-actions-bar">
                <button type="button" className="quick-chip" onClick={() => handleQuickAction("did_not_understand")} disabled={isSending}>
                  Түсінбедім
                </button>
                <button type="button" className="quick-chip" onClick={() => handleQuickAction("give_example")} disabled={isSending}>
                  Мысал келтір
                </button>
                <button type="button" className="quick-chip" onClick={() => handleQuickAction("show_one_step")} disabled={isSending}>
                  Бір қадамды көрсет
                </button>
                <button type="button" className="quick-chip accent" onClick={() => handleQuickAction("check_answer")} disabled={isSending}>
                  Жауабымды тексер
                </button>
                {offerPractice && (
                  <button type="button" className="quick-chip emerald" onClick={() => setPracticeOpen(true)}>
                    <LightbulbIcon size={14} /> 10 бекіту тапсырмасы
                  </button>
                )}
              </div>
            </>
          )}

          {bannerError && (
            <div className="banner-inline" role="alert">
              <span>{bannerError}</span>
              {sessionExpired && (
                <button type="button" className="btn-primary sm" onClick={() => window.location.reload()}>
                  Сабақты қайта ашу
                </button>
              )}
              <button type="button" className="icon-btn" onClick={() => setBannerError("")} aria-label="Жабу">
                <CloseIcon size={15} />
              </button>
            </div>
          )}

          {/* Тұрақты төменгі енгізу өрісі (микрофон ЖОҚ!) */}
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim() && !isSending) {
                sendMessage({ text: draft, clearDraftOnSuccess: true });
              }
            }}
          >
            {fxConfig.premiumEffectsEnabled && fxConfig.starBorderFocusEnabled && (
              <span className="composer-fx-ring" aria-hidden="true" />
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="composer-icon-btn"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Сурет тіркеу"
              title="Сурет тіркеу"
            >
              <ImageIcon size={21} />
            </button>
            <textarea
              ref={textareaRef}
              rows={1}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (!isSending) setOrbState(e.target.value.trim() ? "TYPING" : hasChat ? "EXPLAINING" : "IDLE");
              }}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={mode ? MODE_META[mode].placeholder : "Сұрағыңды немесе тапсырмаңды жаз…"}
              title="Сұрағыңды жаз немесе скриншотты Ctrl+V арқылы қой"
              aria-label="Тапсырмаңды немесе сұрағыңды жаз"
            />
            <button
              type="submit"
              className="composer-send-btn"
              disabled={isSending || !draft.trim()}
              aria-label="Жіберу"
              title="Жіберу"
            >
              <SendIcon size={19} />
            </button>
          </form>
        </main>
      ) : (
        <main className="page-scroll">
          {view === "library" && (
            <LibraryView
              onResumeLesson={handleResumeLesson}
              onPracticeLesson={(l) => {
                setLessonId(l.id);
                setActiveSubject(l.subject);
                setActiveTopic(l.topic);
                setPracticeOpen(true);
              }}
            />
          )}
          {view === "knowledge_map" && <KnowledgeMapView />}
          {view === "learning_path" && (
            <LearningPathView
              onOpenTopic={(topic) => {
                startNewLesson();
                setDraft(`${topic} тақырыбын қарапайым тілмен түсіндіріп берші`);
              }}
            />
          )}
          {view === "results" && <ResultsView />}
          {view === "settings" && user && (
            <SettingsView
              user={user}
              theme={theme}
              reducedMotion={reducedMotion}
              onThemeChange={setTheme}
              onReducedMotionChange={setReducedMotion}
              onUserUpdated={setUser}
              onLogout={async () => {
                await api.logout();
                setUser(null);
                startNewLesson();
              }}
            />
          )}
          {view === "teacher" && <TeacherView />}
        </main>
      )}

      {/* Алғашқы кіру / диагностика — тек оқушы бөлімінде және user жоқ кезде */}
      {!bootLoading && !user && view !== "teacher" && (
        <OnboardingModal onComplete={(u) => setUser(u)} />
      )}

      {/* Сурет өңдеу + OCR растау терезесі */}
      {pendingFile && (
        <ImageEditorModal
          file={pendingFile}
          onClose={() => setPendingFile(null)}
          onConfirm={({ imageMime, imageDataUrl, selectedText }) => {
            setPendingFile(null);
            sendMessage({
              text: selectedText,
              imageMime,
              imageDataUrl,
              forceNewQuestion: true,
            });
          }}
        />
      )}

      {/* 10 бейімделген бекіту тапсырмасы */}
      {practiceOpen && (
        <PracticePanel
          lessonId={lessonId}
          subject={activeSubject || "Жалпы"}
          topic={activeTopic || "Өтілген тақырып"}
          problemKind={activeProblemKind}
          onClose={() => setPracticeOpen(false)}
          onFinished={() => {
            setOfferPractice(true);
            setOrbState("CORRECT");
          }}
        />
      )}
    </div>
  );
}
