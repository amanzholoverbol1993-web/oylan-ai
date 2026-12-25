import type { ParsedProblem } from "./solver.js";

export type PracticeCategory =
  | "core_skill" // 1–3: негізгі дағдыны бекіту
  | "inverse_compare" // 4–6: кері есептер және салыстыру
  | "error_analysis" // 7–8: қате шешімді талдау
  | "real_life"; // 9–10: өмірлік жағдаятта қолдану

export interface PracticeTask {
  index: number; // 1..10
  difficulty: 1 | 2 | 3;
  category: PracticeCategory;
  categoryLabel: string;
  prompt: string;
  hint: string;
  expectedNumeric?: number;
  expectedUnit?: string;
  expectedChoiceKey?: string;
  choices?: Array<{ key: string; label: string }>;
  errorExplanationIfWrong: string;
  skillTag: string;
}

export interface PracticeAttemptRecord {
  taskIndex: number;
  firstAttemptCorrect: boolean;
  attempts: number;
  hintsUsed: number;
  errorType?: string;
  timeSpentSeconds: number;
  independent: boolean; // көмексіз, 1-ші не қатесіз орындады ма
  needsTeacherHelp: boolean;
  completed: boolean;
}

export interface PracticeSummary {
  totalTasks: number;
  completedTasks: number;
  correctFirstTry: number;
  independentCount: number;
  hintsUsedTotal: number;
  masteryPercent: number;
  masteredSkills: string[];
  reviewTopics: string[];
  recommendedNextLesson: string;
  nextReviewDate: string; // ISO date
  mainErrorType?: string;
}

/**
 * Тақырып бойынша 10 бейімделген бекіту тапсырмасын жасайды:
 * 1–3: негізгі дағдыны бекіту
 * 4–6: кері есептер және салыстыру
 * 7–8: қате шешімді талдау
 * 9–10: өмірлік жағдаятта қолдану
 * (Бұл жердегі expectedNumeric тек серверде тексеру үшін сақталады, браузерге ЖІБЕРІЛМЕЙДІ!)
 */
export function generatePracticeSet(params: {
  subject: string;
  topic: string;
  grade: number;
  problemKind?: ParsedProblem["kind"];
}): PracticeTask[] {
  const kind = params.problemKind;

  if (kind === "ohm_current" || kind === "ohm_voltage" || kind === "ohm_resistance" || /ом заң|ток күші|кернеу|кедергі/i.test(params.topic)) {
    return [
      {
        index: 1,
        difficulty: 1,
        category: "core_skill",
        categoryLabel: "Негізгі дағдыны бекіту",
        prompt: "Кернеу 12 В, кедергі 4 Ом. Ток күшін ампермен (А) тап.",
        hint: "I = U / R формуласын қолдан.",
        expectedNumeric: 3,
        expectedUnit: "А",
        errorExplanationIfWrong: "Ом заңы бойынша кернеуді кедергіге бөлеміз: 12 ÷ 4.",
        skillTag: "Ом заңы — ток күші",
      },
      {
        index: 2,
        difficulty: 1,
        category: "core_skill",
        categoryLabel: "Негізгі дағдыны бекіту",
        prompt: "Кернеу 24 В, кедергі 8 Ом. Тізбектегі ток күші қандай?",
        hint: "Алымға U (24 В), бөлімге R (8 Ом) қой.",
        expectedNumeric: 3,
        expectedUnit: "А",
        errorExplanationIfWrong: "Шамалардың орнын ауыстырмай, 24-ті 8-ге бөл.",
        skillTag: "Ом заңы — ток күші",
      },
      {
        index: 3,
        difficulty: 2,
        category: "core_skill",
        categoryLabel: "Негізгі дағдыны бекіту",
        prompt: "Кернеу 15 В, кедергі 30 Ом. Ток күшін ампермен жаз.",
        hint: "Нәтиже 1-ден кіші ондық бөлшек болады: 15 ÷ 30.",
        expectedNumeric: 0.5,
        expectedUnit: "А",
        errorExplanationIfWrong: "15 ÷ 30 өрнегін орындағанда алым бөлімнен кіші болғандықтан 0,5 сияқты бөлшек шығады.",
        skillTag: "Ом заңы — бөлшек нәтиже",
      },
      {
        index: 4,
        difficulty: 2,
        category: "inverse_compare",
        categoryLabel: "Кері есеп",
        prompt: "Ток күші 2 А, кедергі 9 Ом. Кернеуді вольтпен (В) тап.",
        hint: "I = U / R формуласынан U = I × R өрнегін шығар.",
        expectedNumeric: 18,
        expectedUnit: "В",
        errorExplanationIfWrong: "Кернеуді табу үшін ток күшін кедергіге көбейтеміз: U = I × R.",
        skillTag: "Ом заңы — кернеу",
      },
      {
        index: 5,
        difficulty: 2,
        category: "inverse_compare",
        categoryLabel: "Кері есеп",
        prompt: "Кернеу 36 В, ток күші 4 А. Өткізгіштің кедергісін Оммен тап.",
        hint: "R = U / I формуласын пайдалан.",
        expectedNumeric: 9,
        expectedUnit: "Ом",
        errorExplanationIfWrong: "Кедергіні табу үшін кернеуді ток күшіне бөлеміз: R = U / I.",
        skillTag: "Ом заңы — кедергі",
      },
      {
        index: 6,
        difficulty: 2,
        category: "inverse_compare",
        categoryLabel: "Салыстыру",
        prompt: "Кернеу тұрақты болғанда өткізгіштің кедергісі 2 есе артса, ток күші қалай өзгереді?",
        hint: "I = U / R формуласында R бөлімде тұрғанына назар аудар.",
        choices: [
          { key: "up", label: "2 есе артады" },
          { key: "down", label: "2 есе кемиді" },
          { key: "same", label: "Өзгермейді" },
        ],
        expectedChoiceKey: "down",
        errorExplanationIfWrong: "Кедергі бөлімде тұрғандықтан, ол артса ток күші керісінше кемиді.",
        skillTag: "Кері пропорционалдық",
      },
      {
        index: 7,
        difficulty: 2,
        category: "error_analysis",
        categoryLabel: "Қате шешімді талдау",
        prompt: "Оқушы U = 10 В, R = 20 Ом есебінде I = 20 / 10 = 2 А деп жазды. Қандай қате кетті?",
        hint: "Алым мен бөлімге қай шама жазылуы керегін тексер.",
        choices: [
          { key: "swap", label: "Шамалардың орнын ауыстырып алған" },
          { key: "unit", label: "Өлшем бірлігін қате жазған" },
          { key: "ok", label: "Ешқандай қате жоқ" },
        ],
        expectedChoiceKey: "swap",
        errorExplanationIfWrong: "Ом заңында алымға U (10), бөлімге R (20) жазылуы керек.",
        skillTag: "Қатені анықтау",
      },
      {
        index: 8,
        difficulty: 3,
        category: "error_analysis",
        categoryLabel: "Қате шешімді талдау",
        prompt: "Кернеу 5 В, кедергі 1000 Ом. Оқушы 5000 А деп жауап берді. Қандай дұрыс амал орындау керек еді?",
        hint: "5 пен 1000-ды көбейтті ме, әлде бөлді ме?",
        choices: [
          { key: "div", label: "5-ті 1000-ға бөлу керек (0,005 А немесе 5 мА)" },
          { key: "add", label: "5 пен 1000-ды қосу керек" },
          { key: "mul", label: "Дұрыс, көбейту керек" },
        ],
        expectedChoiceKey: "div",
        errorExplanationIfWrong: "I = U / R болғандықтан, U-ды R-ге бөлеміз (көбейтпейміз).",
        skillTag: "Өлшем бірлігі және амал",
      },
      {
        index: 9,
        difficulty: 3,
        category: "real_life",
        categoryLabel: "Өмірлік жағдаят",
        prompt: "Қолшамның батареясы 4,5 В, ал шамның кедергісі 9 Ом. Шамнан өтетін ток күшін ампермен тап.",
        hint: "I = 4,5 / 9 амалын орында.",
        expectedNumeric: 0.5,
        expectedUnit: "А",
        errorExplanationIfWrong: "Батарея кернеуін (4,5 В) шам кедергісіне (9 Ом) бөлу қажет.",
        skillTag: "Өмірлік қолдану",
      },
      {
        index: 10,
        difficulty: 3,
        category: "real_life",
        categoryLabel: "Өмірлік жағдаят",
        prompt: "Телефон зарядтағышы 5 В кернеумен жұмыс істейді. Егер ток күші 2 А болса, кабель мен телефонның жалпы кедергісі неше Ом?",
        hint: "R = U / I формуласын пайдалан.",
        expectedNumeric: 2.5,
        expectedUnit: "Ом",
        errorExplanationIfWrong: "Кедергіні табу үшін кернеуді (5 В) ток күшіне (2 А) бөлеміз.",
        skillTag: "Өмірлік қолдану",
      },
    ];
  }

  if (kind === "percent_of" || kind === "percent_inverse" || /пайыз/i.test(params.topic)) {
    return [
      { index: 1, difficulty: 1, category: "core_skill", categoryLabel: "Негізгі дағдыны бекіту", prompt: "200 санының 10%-ын тап.", hint: "Алдымен 200-ді 100-ге бөліп, 10-ға көбейт.", expectedNumeric: 20, errorExplanationIfWrong: "1% = 200 ÷ 100, кейін × 10.", skillTag: "Пайызды табу" },
      { index: 2, difficulty: 1, category: "core_skill", categoryLabel: "Негізгі дағдыны бекіту", prompt: "80 санының 25%-ын тап.", hint: "25% — санның төрттен бір бөлігі.", expectedNumeric: 20, errorExplanationIfWrong: "80 ÷ 100 × 25 амалын орында.", skillTag: "Пайызды табу" },
      { index: 3, difficulty: 2, category: "core_skill", categoryLabel: "Негізгі дағдыны бекіту", prompt: "300 санының 15%-ын тап.", hint: "1%-ды тап (300 ÷ 100), кейін 15-ке көбейт.", expectedNumeric: 45, errorExplanationIfWrong: "300 ÷ 100 = 3, енді 3 × 15 есепте.", skillTag: "Пайызды табу" },
      { index: 4, difficulty: 2, category: "inverse_compare", categoryLabel: "Кері есеп", prompt: "30 қай санның 10%-ы?", hint: "10% — бүтіннің оннан бір бөлігі.", expectedNumeric: 300, errorExplanationIfWrong: "Бөлікті пайызға бөліп, 100-ге көбейтеміз: (30 ÷ 10) × 100.", skillTag: "Кері пайыз" },
      { index: 5, difficulty: 2, category: "inverse_compare", categoryLabel: "Кері есеп", prompt: "60 қай санның 20%-ы?", hint: "(60 ÷ 20) × 100 өрнегін есепте.", expectedNumeric: 300, errorExplanationIfWrong: "Кері пайызда сан үлкейеді: 60 ÷ 20 × 100.", skillTag: "Кері пайыз" },
      {
        index: 6, difficulty: 2, category: "inverse_compare", categoryLabel: "Салыстыру",
        prompt: "Қайсысы үлкен: 100-дің 20%-ы ма, әлде 200-дің 10%-ы ма?",
        hint: "Екеуін де жеке-жеке есептеп салыстыр.",
        choices: [
          { key: "a", label: "100-дің 20%-ы үлкен" },
          { key: "b", label: "200-дің 10%-ы үлкен" },
          { key: "eq", label: "Екеуі тең" },
        ],
        expectedChoiceKey: "eq",
        errorExplanationIfWrong: "Екеуінің де мәнін есептеп көрсең, бірдей сан шығады.",
        skillTag: "Пайызды салыстыру",
      },
      {
        index: 7, difficulty: 2, category: "error_analysis", categoryLabel: "Қате шешімді талдау",
        prompt: "Оқушы «120-ның 15%-ы» деген есепке 120 − 15 = 105 деп жауап берді. Қандай қате жіберді?",
        hint: "Пайыз азайту амалын білдіре ме?",
        choices: [
          { key: "op", label: "Бөлу/көбейтудің орнына азайту амалын қолданған" },
          { key: "unit", label: "Өлшем бірлігін қате жазған" },
          { key: "ok", label: "Дұрыс шешкен" },
        ],
        expectedChoiceKey: "op",
        errorExplanationIfWrong: "Пайыз — жүзден алынған бөлік, сондықтан 120 ÷ 100 × 15 жасау керек.",
        skillTag: "Қатені талдау",
      },
      {
        index: 8, difficulty: 3, category: "error_analysis", categoryLabel: "Қате шешімді талдау",
        prompt: "«50 қай санның 25%-ы?» есебінде оқушы 12,5 деп жазды. Ол нені шатастырды?",
        hint: "50-дің 25%-ын тапты ма, әлде 50 = 25% болған бүтін санды ма?",
        choices: [
          { key: "inv", label: "Кері пайыздың орнына тікелей пайызды есептеді" },
          { key: "sign", label: "Таңба қатесі жіберді" },
          { key: "ok", label: "Дұрыс жауап" },
        ],
        expectedChoiceKey: "inv",
        errorExplanationIfWrong: "Берілген сан 25% болса, толық 100% одан үлкен болады.",
        skillTag: "Қатені талдау",
      },
      { index: 9, difficulty: 3, category: "real_life", categoryLabel: "Өмірлік жағдаят", prompt: "Дәптердің бағасы 400 теңге. 10% жеңілдік жасалса, қанша теңге жеңілдік болады?", hint: "400 теңгенің 10%-ын тап.", expectedNumeric: 40, expectedUnit: "тг", errorExplanationIfWrong: "400 ÷ 100 × 10 амалын орында.", skillTag: "Өмірлік қолдану" },
      { index: 10, difficulty: 3, category: "real_life", categoryLabel: "Өмірлік жағдаят", prompt: "Сыныпта 25 оқушы бар. 20%-ы футбол үйірмесіне барады. Неше оқушы футболға барады?", hint: "25 × 20 ÷ 100 есепте.", expectedNumeric: 5, errorExplanationIfWrong: "25-тің 1%-ы — 0,25, соны 20-ға көбейт.", skillTag: "Өмірлік қолдану" },
    ];
  }

  // Барлық басқа тақырыптарға әмбебап 10 бекіту тапсырмасы (әр пәнге сай!)
  const t = params.topic || params.subject;
  return [
    { index: 1, difficulty: 1, category: "core_skill", categoryLabel: "Негізгі дағдыны бекіту", prompt: `«${t}» тақырыбының негізгі ережесін немесе анықтамасын өз сөзіңмен 1–2 сөйлеммен жаз.`, hint: "Негізгі ұғымды қарапайым тілмен сипатта.", errorExplanationIfWrong: "Тақырыптың басты белгісін атау жеткілікті.", skillTag: "Негізгі ұғым" },
    { index: 2, difficulty: 1, category: "core_skill", categoryLabel: "Негізгі дағдыны бекіту", prompt: `Осы тақырыпта қолданылатын 1 маңызды формула, ереже немесе кілттік сөзді жаз.`, hint: "Жоғарыдағы түсіндірмеден басты ережені еске түсір.", errorExplanationIfWrong: "Ең басты қағиданы ата.", skillTag: "Ереже білімі" },
    { index: 3, difficulty: 2, category: "core_skill", categoryLabel: "Негізгі дағдыны бекіту", prompt: `«${t}» бойынша 1-қадам ретінде алдымен нені анықтау керек?`, hint: "Берілген дерек пе, әлде негізгі ұғым ба?", errorExplanationIfWrong: "Алдымен шарттағы негізгі ақпаратты бөліп аламыз.", skillTag: "Алгоритм" },
    { index: 4, difficulty: 2, category: "inverse_compare", categoryLabel: "Кері тапсырма", prompt: `Егер осы тақырыптағы басты шарт керісінше өзгерсе, нәтиже қалай өзгеруі мүмкін?`, hint: "Себеп пен салдар байланысына қара.", errorExplanationIfWrong: "Бір шарт өзгергенде екіншісіне қалай әсер ететінін байқа.", skillTag: "Себеп-салдар" },
    { index: 5, difficulty: 2, category: "inverse_compare", categoryLabel: "Салыстыру", prompt: `«${t}» ұғымын өзіне ұқсас басқа бір мектеп ұғымымен салыстырып, 1 айырмашылығын жаз.`, hint: "Қай белгісі бойынша бөлінеді?", errorExplanationIfWrong: "Ұқсастығы мен айырмашылығын бөлек ата.", skillTag: "Салыстыру" },
    { index: 6, difficulty: 2, category: "inverse_compare", categoryLabel: "Кері сұрақ", prompt: `Бұл тақырыпты ${params.grade > 4 ? "кіші сынып оқушысына" : "досыңа"} қалай түсіндірер едің?`, hint: "Ең қарапайым сөздерді қолдан.", errorExplanationIfWrong: "Терминсіз қарапайым мысал қос.", skillTag: "Түсінгенін жеткізу" },
    { index: 7, difficulty: 2, category: "error_analysis", categoryLabel: "Қатені талдау", prompt: `Оқушылар «${t}» тақырыбында ең жиі қандай қате жібереді деп ойлайсың?`, hint: "Ережені, таңбаны не өлшем бірлігін шатастыруы мүмкін.", errorExplanationIfWrong: "Жиі кездесетін 1 шатасу себебін жаз.", skillTag: "Қатені алдын алу" },
    { index: 8, difficulty: 3, category: "error_analysis", categoryLabel: "Қатені талдау", prompt: `Өз шешіміңнің дұрыс екенін тексерудің 1 тәсілін ұсын.`, hint: "Кері амал, өлшем бірлігі не мысалмен тексеру.", errorExplanationIfWrong: "Шешімді кері қойып тексеру өте тиімді.", skillTag: "Өзін-өзі тексеру" },
    { index: 9, difficulty: 3, category: "real_life", categoryLabel: "Өмірлік қолдану", prompt: `«${t}» тақырыбын күнделікті өмірде қай жерде кездестіресің? 1 мысал келтір.`, hint: "Үйде, мектепте, спортта не табиғатта.", errorExplanationIfWrong: "Нақты бір өмірлік жағдаятты сипатта.", skillTag: "Өмірлік байланыс" },
    { index: 10, difficulty: 3, category: "real_life", categoryLabel: "Өмірлік қолдану", prompt: `Осы тақырып бойынша өзің 1 қысқа сұрақ не тапсырма ойлап жаз.`, hint: "Сыныптасыңа берердей қызық сұрақ болсын.", errorExplanationIfWrong: "Шарты анық шағын сұрақ құрастыр.", skillTag: "Шығармашылық қолдану" },
  ];
}

export function buildPracticeSummary(
  topic: string,
  tasks: PracticeTask[],
  records: PracticeAttemptRecord[]
): PracticeSummary {
  const completed = records.filter((r) => r.completed);
  const correctFirstTry = completed.filter((r) => r.firstAttemptCorrect).length;
  const independentCount = completed.filter((r) => r.independent).length;
  const hintsUsedTotal = records.reduce((s, r) => s + r.hintsUsed, 0);
  const masteryPercent = tasks.length
    ? Math.round((correctFirstTry * 0.7 + independentCount * 0.3) / tasks.length * 100)
    : 0;

  const errorCounts = new Map<string, number>();
  for (const r of records) {
    if (r.errorType) errorCounts.set(r.errorType, (errorCounts.get(r.errorType) || 0) + 1);
  }
  const mainErrorType = Array.from(errorCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];

  const masteredSkills = Array.from(
    new Set(
      completed
        .filter((r) => r.firstAttemptCorrect)
        .map((r) => tasks.find((t) => t.index === r.taskIndex)?.skillTag)
        .filter((x): x is string => Boolean(x))
    )
  );
  const reviewTopics = Array.from(
    new Set(
      completed
        .filter((r) => !r.firstAttemptCorrect || r.needsTeacherHelp)
        .map((r) => tasks.find((t) => t.index === r.taskIndex)?.skillTag)
        .filter((x): x is string => Boolean(x))
    )
  );

  // Аралық қайталау: 80%+ → 5 күн, 50–79% → 2 күн, <50% → ертең (1 күн)
  const daysUntilReview = masteryPercent >= 80 ? 5 : masteryPercent >= 50 ? 2 : 1;
  const reviewDate = new Date(Date.now() + daysUntilReview * 86_400_000).toISOString().slice(0, 10);

  return {
    totalTasks: tasks.length,
    completedTasks: completed.length,
    correctFirstTry,
    independentCount,
    hintsUsedTotal,
    masteryPercent: Math.min(100, Math.max(0, masteryPercent)),
    masteredSkills,
    reviewTopics,
    recommendedNextLesson:
      masteryPercent >= 80
        ? `«${topic}» бойынша күрделірек қолданбалы тапсырмалар`
        : `«${topic}» — қате жіберілген қадамдарды жеңіл мысалдармен қайталау`,
    nextReviewDate: reviewDate,
    mainErrorType,
  };
}

/** Браузерге қауіпсіз нұсқасын қайтару (expectedNumeric/expectedChoiceKey жіберілмейді!) */
export function stripPracticeTaskSecrets(task: PracticeTask) {
  return {
    index: task.index,
    difficulty: task.difficulty,
    category: task.category,
    categoryLabel: task.categoryLabel,
    prompt: task.prompt,
    hint: task.hint,
    expectedUnit: task.expectedUnit,
    choices: task.choices,
    skillTag: task.skillTag,
  };
}
