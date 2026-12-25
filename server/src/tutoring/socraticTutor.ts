/**
 * Socratic Tutor Engine (Section 6)
 * dvelton/socrates (MIT) идеясына негізделген, бірақ OYLAN талабына бейімделген:
 * - Теориялық сұрақ болса (мыс. «Электр тогы дегеніміз не?») → нақты анықтама + өмірлік мысал!
 * - Бағаланатын есеп болса (мыс. «Массасы 2 кг денеге 10 Н күш әсер етеді») → бір жетелеуші сұрақ!
 * - Пассив жауапты тану (bluesam1/AI-Math-Tutor идеясы): «5 пе?», «жауабы 5 м/с² ма?» → ANSWER!
 */
export function detectQuestionFormattedAnswer(message: string): {
  isAttempt: boolean;
  extractedAnswer: string;
} {
  const trimmed = message.trim();
  // "менің жауабым 5 м/с², дұрыс па?", "жауабы 5 пе?", "5 бола ма?", "это 5?"
  const kkDirect = trimmed.match(
    /(?:менің\s*жауабым|жауабым?|жауап|нәтижесі|мой\s*ответ|ответ)\s*[:—\-]?\s*([+-]?\d+(?:[.,/]\d+)?(?:\s*[a-zA-Zа-яА-Яәғқңөұүһі²³/%Ω]+)?)/i
  );
  if (kkDirect) {
    return { isAttempt: true, extractedAnswer: kkDirect[1].trim() };
  }

  const kkQuestionNum = trimmed.match(
    /^\s*([+-]?\d+(?:[.,/]\d+)?(?:\s*[a-zA-Zа-яА-Яәғқңөұүһі²³/%Ω]+)?)\s*(?:пе|па|ма|ме|ба|бе|бола\s*ма|шыға\s*ма|дұрыс\s*па)\??\s*$/i
  );
  if (kkQuestionNum) {
    return { isAttempt: true, extractedAnswer: kkQuestionNum[1].trim() };
  }

  const ruQuestionNum = trimmed.match(
    /^\s*(?:это|будет|ответ)\s*([+-]?\d+(?:[.,/]\d+)?(?:\s*[a-zA-Zа-яА-Я²³/%Ω]+)?)\??\s*$/i
  );
  if (ruQuestionNum) {
    return { isAttempt: true, extractedAnswer: ruQuestionNum[1].trim() };
  }

  return { isAttempt: false, extractedAnswer: "" };
}

/** Оқушы формула атағанын анықтау (мыс: "F=ma", "I=U/R", "ρ=m/V") */
export function detectFormulaAttempt(message: string): {
  isFormula: boolean;
  normalized: string;
} {
  const compact = message.toLowerCase().replace(/\s+/g, "").replace(/[·×*]/g, "*");
  if (/(f=m\*?a|a=f\/m|m=f\/a)/i.test(compact)) {
    return { isFormula: true, normalized: "F = m × a" };
  }
  if (/(i=u\/r|u=i\*?r|r=u\/i)/i.test(compact)) {
    return { isFormula: true, normalized: "I = U / R" };
  }
  if (/(ρ=m\/v|p=m\/v|ro=m\/v|m=p\*?v)/i.test(compact)) {
    return { isFormula: true, normalized: "ρ = m / V" };
  }
  if (/(s=a\*?b|p=2\(a\+b\))/i.test(compact)) {
    return { isFormula: true, normalized: "P = 2(a + b), S = a × b" };
  }
  return { isFormula: false, normalized: "" };
}

/** Оқушы «бұрынғы есепті жалғастырайық» не «ұқсас есеп бер» десе */
export function detectDialogueControlIntent(
  message: string
): "continue_previous" | "similar_problem" | "explain_different" | "none" {
  const lower = message.toLowerCase();
  if (/(өткен\s*есеп|бұрынғы\s*есеп|жалғастырайық|продолжим\s*предыдущ|прошлую\s*задач)/i.test(lower)) {
    return "continue_previous";
  }
  if (/(ұқсас\s*есеп|похожую\s*задач|басқа\s*мысал|аналогичн)/i.test(lower)) {
    return "similar_problem";
  }
  if (/(басқаша\s*түсіндір|түсінбедім|еще\s*раз|объясни\s*по-другому|не\s*понял)/i.test(lower)) {
    return "explain_different";
  }
  return "none";
}

export function buildSocraticInstruction(params: {
  isTheoryQuestion: boolean;
  language: "kk" | "ru";
  hasActiveProblem: boolean;
}): string {
  if (params.isTheoryQuestion) {
    return params.language === "ru"
      ? "СОКРАТОВСКИЙ РЕЖИМ (ТЕОРИЯ): Это вопрос о понятии. Дай точное, понятное определение в 1–2 предложениях и простой пример из жизни. НЕ превращай вопрос о термине в угадайку!"
      : "СОКРАТТЫҚ РЕЖИМ (ТЕОРИЯ): Бұл — ұғым туралы сұрақ. Алдымен 1–2 сөйлеммен нақты, түсінікті анықтама бер, сосын өмірден 1 мысал келтір. Теориялық сұрақты бос болжауға айналдырма!";
  }

  return params.language === "ru"
    ? `СОКРАТОВСКИЙ РЕЖИМ (ЗАДАЧА):
1. Назови только то, что известно и что нужно найти.
2. Помоги вспомнить связь между величинами (НЕ выдавай готовый ответ!).
3. Задай ОДИН ясный направляющий вопрос на следующий шаг.
4. Не представляйся каждый раз и не хвали без причины.`
    : `СОКРАТТЫҚ РЕЖИМ (ТАПСЫРМА):
1. Шартта не берілгенін және нені табу керегін қысқа ата.
2. Осы шамаларды байланыстыратын заң/формуланы еске түсіруге жетеле (ДАЙЫН ЖАУАП БЕРМЕ!).
3. Бір хабарламада БІР ғана нақты жетелеуші сұрақ немесе қадам ұсын.
4. Әр хабарламада өзіңді қайта таныстырма, шаблонды мақтауларды азайт.`;
}
