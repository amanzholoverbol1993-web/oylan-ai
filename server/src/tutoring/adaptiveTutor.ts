/**
 * Adaptive Learning Engine (Section 7)
 * e-roy/ai-math-tutor идеясына сүйеніп, Қазақстанның 4 сынып тобына бейімделді:
 * 1–4, 5–6, 7–9, 10–11.
 * Оқушының СЫНЫБЫ мен нақты БІЛІМ ДЕҢГЕЙІ (mastery) бөлек сақталады!
 */
export type KazakhstanGradeBand = "1-4" | "5-6" | "7-9" | "10-11";
export type MasteryLevel = "foundational" | "developing" | "proficient" | "advanced";

export function getKazakhstanGradeBand(grade: number): KazakhstanGradeBand {
  if (grade <= 4) return "1-4";
  if (grade <= 6) return "5-6";
  if (grade <= 9) return "7-9";
  return "10-11";
}

export function deriveMasteryLevel(params: {
  topicMasteryPercent: number;
  independentCount: number;
  hintsUsedRecently: number;
  repeatedErrorCount: number;
}): MasteryLevel {
  // Бір ғана қате жауапқа қарап оқушыны төмен бағаламаймыз!
  if (params.topicMasteryPercent >= 85 && params.independentCount >= 2 && params.hintsUsedRecently <= 1) {
    return "advanced";
  }
  if (params.topicMasteryPercent >= 65) return "proficient";
  if (params.repeatedErrorCount >= 3 || (params.topicMasteryPercent > 0 && params.topicMasteryPercent < 40)) {
    return "foundational";
  }
  return "developing";
}

export function buildAdaptiveGuidance(params: {
  grade: number;
  masteryLevel: MasteryLevel;
  language: "kk" | "ru";
  frequentMistakes: string[];
}): string {
  const band = getKazakhstanGradeBand(params.grade);

  const bandRulesKk: Record<KazakhstanGradeBand, string> = {
    "1-4":
      "1–4-СЫНЫП: өте қысқа сөйлемдер, қарапайым сөздер, күнделікті өмірлік мысалдар (жеміс, ойыншық, уақыт), жеңіл ойын элементтері, бір уақытта бір ғана тапсырма, күрделі термин кездессе бірден қарапайым түсіндір.",
    "5-6":
      "5–6-СЫНЫП: логикалық сұрақтар, салыстыру, қарапайым алгоритмдер және көрнекі мысалдар қолдан.",
    "7-9":
      "7–9-СЫНЫП: ғылыми терминдерді, формулаларды, ХБЖ өлшем бірліктерін, физикалық құбылыстарды және кезеңдік талдауды қолдан.",
    "10-11":
      "10–11-СЫНЫП: терең ғылыми түсіндіру, күрделі есептер, аналитикалық ойлау, ҰБТ/олимпиадалық деңгейдегі дәлелдемелі тәсілді қолдан.",
  };

  const bandRulesRu: Record<KazakhstanGradeBand, string> = {
    "1-4":
      "1–4 КЛАСС: короткие предложения, простые слова, примеры из жизни, игровые образы, одна задача за раз.",
    "5-6":
      "5–6 КЛАСС: логические вопросы, сравнения, простые алгоритмы, наглядные примеры.",
    "7-9":
      "7–9 КЛАСС: научные термины, формулы, единицы СИ, физический смысл и пошаговый разбор.",
    "10-11":
      "10–11 КЛАСС: глубокое научное объяснение, аналитические подходы, уровень ЕНТ и олимпиадных задач.",
  };

  const masteryNote =
    params.masteryLevel === "foundational"
      ? params.language === "ru"
        ? "Адаптация: объясняй мягче и разбивай каждый шаг на более мелкие части."
        : "Бейімдеу: өте сабырлы түрде, есепті кішігірім қарапайым қадамдарға бөліп түсіндір."
      : params.masteryLevel === "advanced"
      ? params.language === "ru"
        ? "Адаптация: можно задавать более глубокие вопросы 'почему' и предлагать усложнённые варианты."
        : "Бейімдеу: «неліктен олай?» деген тереңірек сұрақтар қойып, күрделірек қадамдарға жетелеуге болады."
      : "";

  const mistakeReminder =
    params.frequentMistakes.includes("UNIT_ERROR")
      ? params.language === "ru"
        ? "Напоминание из истории: ученик ранее ошибался в переводе единиц измерения — сначала проверь СИ!"
        : "Тарих ескертпесі: оқушы бұрын өлшем бірліктерін түрлендіруде қателескен — есептеуді бастамас бұрын ХБЖ-ны тексеруді еске сал!"
      : params.frequentMistakes.includes("SIGN_ERROR")
      ? params.language === "ru"
        ? "Напоминание из истории: обрати внимание на знаки (+/−) при переносе."
        : "Тарих ескертпесі: оқушы бұрын таңба ауыстыруда қателескен — +/− таңбасын тексеруге бағытта!"
      : "";

  return [
    params.language === "ru" ? bandRulesRu[band] : bandRulesKk[band],
    masteryNote,
    mistakeReminder,
  ]
    .filter(Boolean)
    .join("\n");
}
