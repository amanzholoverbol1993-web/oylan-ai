export const STUDENT_INTERESTS = [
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

export type StudentInterest = (typeof STUDENT_INTERESTS)[number];

export type ExplanationStyle = "visual" | "step_by_step" | "examples" | "concise";

export function getGradeBand(grade: number): "1-4" | "5-7" | "8-11" {
  if (grade <= 4) return "1-4";
  if (grade <= 7) return "5-7";
  return "8-11";
}

export function getInterestAnalogyInstruction(interests: string[] = [], topic = ""): string {
  if (!interests.length) return "";
  const lower = interests.map((x) => x.toLowerCase());
  const notes: string[] = [];

  if (lower.some((i) => i.includes("футбол") || i.includes("спорт"))) {
    notes.push("футбол добы, пас, жылдамдық немесе матч есебі арқылы өмірлік мысал келтір");
  }
  if (lower.some((i) => i.includes("ғарыш"))) {
    notes.push("ғаламшарлар, зымыран немесе тартылыс күші арқылы мысал келтір");
  }
  if (lower.some((i) => i.includes("өнер") || i.includes("сурет"))) {
    notes.push("сурет композициясы, түстер үйлесімі немесе пропорция арқылы мысал келтір");
  }
  if (lower.some((i) => i.includes("ойын") || i.includes("компьютер"))) {
    notes.push("ойын деңгейлері, ұпай не кейіпкер энергиясы арқылы мысал келтір");
  }
  if (lower.some((i) => i.includes("робот") || i.includes("техника"))) {
    notes.push("датчик, механизм немесе робот командалары арқылы мысал келтір");
  }
  if (lower.some((i) => i.includes("музыка"))) {
    notes.push("нота, ырғақ немесе дыбыс толқыны арқылы мысал келтір");
  }
  if (lower.some((i) => i.includes("көлік"))) {
    notes.push("автокөлік жылдамдығы, жол немесе қозғалтқыш арқылы мысал келтір");
  }
  if (lower.some((i) => i.includes("табиғат") || i.includes("жануар"))) {
    notes.push("табиғат құбылыстары не жануарлар әлемі арқылы мысал келтір");
  }
  if (!notes.length) return "";
  return `Оқушының қызығушылығына (${interests.slice(0, 3).join(", ")}) сай ${topic ? `«${topic}» тақырыбына` : ""} ${notes[0]}.`;
}

export function getGradeAdaptationRule(grade: number): string {
  const band = getGradeBand(grade);
  if (band === "1-4") {
    return "БАСТАУЫШ СЫНЫП (1–4): өте қарапайым, қысқа сөйлемдер, күнделікті ойыншық/жеміс/табиғат мысалдары, күрделі терминдерсіз түсіндір.";
  }
  if (band === "5-7") {
    return "ОРТА БУЫН (5–7): анық терминдерді қарапайым мағынасымен бірге бер, өмірлік мысал мен қадамдық алгоритмді үйлестір.";
  }
  return "ЖОҒАРЫ СЫНЫП (8–11): ғылыми дәлдікті, ХБЖ өлшем бірліктерін, формулаларды түрлендіруді және себеп-салдарлық талдауды қамты.";
}

export function buildTenPartLessonInstruction(params: {
  grade: number;
  subject: string;
  taskType: string;
  interests?: string[];
  explanationStyle?: ExplanationStyle;
  isGradedTask: boolean;
}): string {
  const styleNote =
    params.explanationStyle === "visual"
      ? "Көрнекі сызба мен қысқа пункттерді басым қолдан."
      : params.explanationStyle === "examples"
      ? "Алдымен өмірлік мысалды анық келтір."
      : params.explanationStyle === "concise"
      ? "Артық сөзсіз, ықшам әрі нақты жаз."
      : "Әр қадамды ретімен, нөмірлеп түсіндір.";

  const kazakhLitRule =
    params.subject === "Қазақ әдебиеті" || params.subject === "Қазақ тілі"
      ? "\nҚАЗАҚ ТІЛІ/ӘДЕБИЕТІ ЕРЕЖЕСІ: Сұралған дәл шығармаға/өлеңге ғана сүйен (мыс., Абайдың «Қыс» өлеңі сұралса, басқа өлеңге ауыспа). Сөз құрамына талдауда басқа ұқсас сөз арқылы түсіндір. «Күн жарқырап тұр» сияқты сөйлемдерде күрделі етістікті тұтас мүше ретінде ал. Эссе/шығарма сұралса, дайын мәтін жазба!"
      : "";

  if (!params.isGradedTask) {
    return `${getGradeAdaptationRule(params.grade)} ${styleNote} ${getInterestAnalogyInstruction(params.interests, params.subject)}
ТЕОРИЯЛЫҚ СҰРАҚ ҚҰРЫЛЫМЫ:
1. Негізгі ұғымға 1–2 сөйлеммен нақты анықтама бер.
2. Қарапайым тілмен түсіндірме.
3. Өмірден мысал.
4. Қажет болса негізгі формула немесе салыстыру.
5. Соңында оқушының түсінгенін тексеруге арналған 1 қысқа сұрақ қой.${kazakhLitRule}`;
  }

  return `${getGradeAdaptationRule(params.grade)} ${styleNote} ${getInterestAnalogyInstruction(params.interests, params.subject)}
БАҒАЛАНАТЫН ТАПСЫРМА ҚҰРЫЛЫМЫ (оқулықтағыдай анық, бірінші әрекет — ТҮСІНДІРУ):
1. Сандық есеп болса ғана: «Берілгені:» және «Табу керек:» (әр шаманы ЖЕКЕ жолға жаз, қажет болса ХБЖ-ге ауыстыр; шын/жалған, тест немесе кесте болса бұл блокты жазба).
2. Қарапайым түсіндірме және өмірден 1 қысқа мысал.
3. Қажетті ереже не формула (бөлшегі бар формула болса \`[[formula: ...]]\` ішінде жаз; әр шаманың мағынасы мен өлшем бірлігін түсіндір).
4. Қадамдық талдау (тек дәл осы хабарламадағы/суреттегі шарт бойынша!).
5. Соңғы амалды (және шын/жалған, A/B/C, a/b сияқты барлық тармақтың қорытындысын!) ОҚУШЫНЫҢ ӨЗІНЕ қалдырып ТОҚТА! ЕШҚАШАН соңғы сандық нәтижені, дұрыс нұсқа әрпін, дайын эссені немесе толық кодты жазба!${kazakhLitRule}`;
}
