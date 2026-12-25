import { getGradeBand } from "./explainer.js";

export type SkillKey =
  | "logic"
  | "reading"
  | "math_literacy"
  | "pattern"
  | "spatial"
  | "cause_effect";

export const SKILL_LABELS: Record<SkillKey, string> = {
  logic: "Логикалық ойлау",
  reading: "Мәтінді түсіну",
  math_literacy: "Математикалық сауаттылық",
  pattern: "Заңдылықты анықтау",
  spatial: "Кеңістіктік ойлау",
  cause_effect: "Себеп-салдар байланысын түсіну",
};

export interface DiagnosticQuestion {
  id: string;
  skill: SkillKey;
  prompt: string;
  options: Array<{ key: string; label: string }>;
  // Ішкі тексеруге ғана арналған (клиентке жіберілмейді!)
  correctKey: string;
}

const QUESTIONS_1_4: DiagnosticQuestion[] = [
  {
    id: "d14_logic",
    skill: "logic",
    prompt: "Айданада 3 алма бар. Ол 1 алмасын досына беріп, тағы 2 алма сатып алды. Алмасы бұрынғыдан көп пе, аз ба?",
    options: [
      { key: "more", label: "Көп болады" },
      { key: "less", label: "Аз болады" },
      { key: "same", label: "Бірдей болады" },
    ],
    correctKey: "more",
  },
  {
    id: "d14_reading",
    skill: "reading",
    prompt: "«Ертең жаңбыр жауса, біз ойынды сыныпта өткіземіз». Қандай жағдайда ойын далада болмайды?",
    options: [
      { key: "sun", label: "Күн ашық болса" },
      { key: "rain", label: "Жаңбыр жауса" },
      { key: "wind", label: "Жел соқса" },
    ],
    correctKey: "rain",
  },
  {
    id: "d14_math",
    skill: "math_literacy",
    prompt: "Бір қорапта 4 қарындаш бар. Осындай 3 қорапта барлығы неше қарындаш?",
    options: [
      { key: "7", label: "7" },
      { key: "12", label: "12" },
      { key: "10", label: "10" },
    ],
    correctKey: "12",
  },
  {
    id: "d14_pattern",
    skill: "pattern",
    prompt: "Қатарды жалғастыр: 2, 4, 6, 8, ...",
    options: [
      { key: "9", label: "9" },
      { key: "10", label: "10" },
      { key: "12", label: "12" },
    ],
    correctKey: "10",
  },
  {
    id: "d14_spatial",
    skill: "spatial",
    prompt: "Текшенің (кубтың) неше жағы бар?",
    options: [
      { key: "4", label: "4" },
      { key: "6", label: "6" },
      { key: "8", label: "8" },
    ],
    correctKey: "6",
  },
  {
    id: "d14_cause",
    skill: "cause_effect",
    prompt: "Өсімдікті ұзақ уақыт суармасақ не болады?",
    options: [
      { key: "grow", label: "Жылдам өседі" },
      { key: "wilt", label: "Солып қалады" },
      { key: "ice", label: "Мұзға айналады" },
    ],
    correctKey: "wilt",
  },
];

const QUESTIONS_5_7: DiagnosticQuestion[] = [
  {
    id: "d57_logic",
    skill: "logic",
    prompt: "Арман Бекзаттан биік, ал Бекзат Дамирден биік. Ең аласасы кім?",
    options: [
      { key: "arman", label: "Арман" },
      { key: "bekzat", label: "Бекзат" },
      { key: "damir", label: "Дамир" },
    ],
    correctKey: "damir",
  },
  {
    id: "d57_reading",
    skill: "reading",
    prompt: "«Орман ағаштары ауаны тазартып, жануарларға пана болады. Сондықтан өрттен сақ болу маңызды». Мәтіннің негізгі ойы қандай?",
    options: [
      { key: "protect", label: "Орманды қорғау қажет" },
      { key: "winter", label: "Қыста ағаштар ұйықтайды" },
      { key: "wood", label: "Ағаштан жиһаз жасайды" },
    ],
    correctKey: "protect",
  },
  {
    id: "d57_math",
    skill: "math_literacy",
    prompt: "200 санының 25%-ы неге тең?",
    options: [
      { key: "25", label: "25" },
      { key: "50", label: "50" },
      { key: "175", label: "175" },
    ],
    correctKey: "50",
  },
  {
    id: "d57_pattern",
    skill: "pattern",
    prompt: "Заңдылықты тап: 3, 6, 12, 24, ...",
    options: [
      { key: "30", label: "30" },
      { key: "36", label: "36" },
      { key: "48", label: "48" },
    ],
    correctKey: "48",
  },
  {
    id: "d57_spatial",
    skill: "spatial",
    prompt: "Қағазды ортасынан 1 рет бүктеп, ортасынан 1 тесік тестік. Қағазды жазғанда неше тесік көрінеді?",
    options: [
      { key: "1", label: "1" },
      { key: "2", label: "2" },
      { key: "4", label: "4" },
    ],
    correctKey: "2",
  },
  {
    id: "d57_cause",
    skill: "cause_effect",
    prompt: "Қалада көлік саны күрт артса, қандай экологиялық салдар туындайды?",
    options: [
      { key: "clean", label: "Ауа тазарады" },
      { key: "pollute", label: "Ауа ластануы артады" },
      { key: "rain", label: "Өзендер көбейеді" },
    ],
    correctKey: "pollute",
  },
];

const QUESTIONS_8_11: DiagnosticQuestion[] = [
  {
    id: "d811_logic",
    skill: "logic",
    prompt: "«Барлық квадрат — тік төртбұрыш. ABCD фигурасы — квадрат». Қай тұжырым міндетті түрде дұрыс?",
    options: [
      { key: "rect", label: "ABCD — тік төртбұрыш" },
      { key: "tri", label: "ABCD — үшбұрыш" },
      { key: "none", label: "Анықтау мүмкін емес" },
    ],
    correctKey: "rect",
  },
  {
    id: "d811_reading",
    skill: "reading",
    prompt: "Ғылыми мәтінде автор гипотезаны растау үшін ең алдымен неге сүйенуі керек?",
    options: [
      { key: "rumor", label: "Жалпы пікірге" },
      { key: "data", label: "Тексерілген дерек пен тәжірибеге" },
      { key: "emotion", label: "Эмоцияға" },
    ],
    correctKey: "data",
  },
  {
    id: "d811_math",
    skill: "math_literacy",
    prompt: "72 км/сағ жылдамдықты м/с-қа айналдырғанда қандай мән шығады?",
    options: [
      { key: "10", label: "10 м/с" },
      { key: "20", label: "20 м/с" },
      { key: "259", label: "259,2 м/с" },
    ],
    correctKey: "20",
  },
  {
    id: "d811_pattern",
    skill: "pattern",
    prompt: "Тізбектің келесі мүшесін тап: 1, 4, 9, 16, ...",
    options: [
      { key: "20", label: "20" },
      { key: "25", label: "25" },
      { key: "32", label: "32" },
    ],
    correctKey: "25",
  },
  {
    id: "d811_spatial",
    skill: "spatial",
    prompt: "Тік бұрышты үшбұрыштың катеттері 3 және 4 болса, гипотенузасы қандай?",
    options: [
      { key: "5", label: "5" },
      { key: "6", label: "6" },
      { key: "7", label: "7" },
    ],
    correctKey: "5",
  },
  {
    id: "d811_cause",
    skill: "cause_effect",
    prompt: "Тізбекте кернеу тұрақты болғанда кедергіні 2 есе арттырсақ, ток күшіне не болады?",
    options: [
      { key: "up", label: "2 есе артады" },
      { key: "down", label: "2 есе кемиді" },
      { key: "same", label: "Өзгермейді" },
    ],
    correctKey: "down",
  },
];

export function getDiagnosticQuestionsForGrade(grade: number) {
  const band = getGradeBand(grade);
  const src = band === "1-4" ? QUESTIONS_1_4 : band === "5-7" ? QUESTIONS_5_7 : QUESTIONS_8_11;
  return {
    band,
    estimatedMinutes: 4,
    questions: src.map(({ correctKey: _hidden, ...pub }) => ({
      ...pub,
      skillLabel: SKILL_LABELS[pub.skill],
    })),
  };
}

export function evaluateDiagnosticAnswers(
  grade: number,
  answers: Array<{ id: string; selectedKey: string }>
): {
  band: "1-4" | "5-7" | "8-11";
  skillScores: Record<SkillKey, number>;
  overallPercent: number;
  note: string;
} {
  const band = getGradeBand(grade);
  const src = band === "1-4" ? QUESTIONS_1_4 : band === "5-7" ? QUESTIONS_5_7 : QUESTIONS_8_11;
  const map = new Map(answers.map((a) => [a.id, a.selectedKey]));

  const skillScores: Record<SkillKey, number> = {
    logic: 50,
    reading: 50,
    math_literacy: 50,
    pattern: 50,
    spatial: 50,
    cause_effect: 50,
  };

  let correct = 0;
  for (const q of src) {
    const picked = map.get(q.id);
    if (picked === q.correctKey) {
      skillScores[q.skill] = 85;
      correct += 1;
    } else if (picked) {
      skillScores[q.skill] = 45;
    }
  }
  const overallPercent = Math.round((correct / src.length) * 100);
  return {
    band,
    skillScores,
    overallPercent,
    note: "Бұл — бастапқы бағдар ғана. Әр сабақ пен жаттығу сайын дағды көрсеткіштерің жаңарып отырады.",
  };
}
