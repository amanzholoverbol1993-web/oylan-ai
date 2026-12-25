import {
  convertUnitFactor,
  normalizeUnit,
  numbersMatch,
  parseStudentAnswer,
  type ParsedProblem,
} from "./solver.js";

export type ErrorCategory =
  | "Формуланы қате таңдау"
  | "Амалды қате қолдану"
  | "Шамалардың орнын ауыстыру"
  | "Өлшем бірлігін түрлендірмеу"
  | "Таңба қатесі"
  | "Арифметикалық қате"
  | "Аралық дұрыс нәтиже"
  | "Толық аяқталмаған жауап"
  | "Тақырыпты түсінбеу"
  | "Жауап пішімінің қатесі"
  | "Сұрақты дұрыс түсінбеу";

export type StandardErrorCode =
  | "CONCEPT_ERROR"
  | "FORMULA_ERROR"
  | "CALCULATION_ERROR"
  | "UNIT_ERROR"
  | "LOGIC_ERROR"
  | "SIGN_ERROR"
  | "READING_ERROR"
  | "LANGUAGE_ERROR"
  | "INCOMPLETE_ANSWER"
  | "UNKNOWN_ERROR";

export function mapCategoryToErrorCode(category?: ErrorCategory): StandardErrorCode {
  switch (category) {
    case "Тақырыпты түсінбеу":
      return "CONCEPT_ERROR";
    case "Формуланы қате таңдау":
    case "Амалды қате қолдану":
    case "Шамалардың орнын ауыстыру":
      return "FORMULA_ERROR";
    case "Арифметикалық қате":
      return "CALCULATION_ERROR";
    case "Өлшем бірлігін түрлендірмеу":
      return "UNIT_ERROR";
    case "Таңба қатесі":
      return "SIGN_ERROR";
    case "Сұрақты дұрыс түсінбеу":
      return "READING_ERROR";
    case "Жауап пішімінің қатесі":
      return "LANGUAGE_ERROR";
    case "Толық аяқталмаған жауап":
    case "Аралық дұрыс нәтиже":
      return "INCOMPLETE_ANSWER";
    default:
      return "UNKNOWN_ERROR";
  }
}

export interface ErrorAnalysisResult {
  status: "correct" | "intermediate" | "wrong" | "unverified";
  category?: ErrorCategory;
  errorCode?: StandardErrorCode;
  feedback: string;
  escalationLevel: 1 | 2 | 3 | 4 | 5;
  knowledgePenalty: boolean; // Пішім қатесі үшін білім ұпайын төмендетпейміз!
  unitAccepted?: string;
}

/**
 * Физика/математикадағы тұжырымдамалық қателерді сөз санына емес, мағынасына қарап тану!
 * Мыс. «Кедергі артса, ток күші артады» — кернеу тұрақты болғанда ҚАТЕ!
 */
export function checkConceptualMisconception(text: string): {
  found: boolean;
  category?: ErrorCategory;
  feedback?: string;
} {
  const lower = text.toLowerCase();

  // Ом заңы: R ↑ => I ↓ (кернеу тұрақты)
  if (
    /кедергі.{0,20}(арт|өс|көбей|үлкен).{0,35}ток.{0,20}(арт|өс|көбей|үлкен)/i.test(lower) ||
    /кедергі.{0,20}(кем|азай|кіші).{0,35}ток.{0,20}(кем|азай|кіші)/i.test(lower)
  ) {
    return {
      found: true,
      category: "Тақырыпты түсінбеу",
      feedback:
        "Мұнда маңызды қате бар: кернеу тұрақты болғанда кедергі артса, ток күші **артпайды — кемиді**! Себебі I = U / R формуласында кедергі бөлімде тұр (кері пропорционалдық): жол қаншалықты тар болса, зарядтарға өту соншалықты қиындайды.",
    };
  }

  // Тығыздық: көлем артса масса тұрақтыда тығыздық артады — қате
  if (/көлем.{0,20}(арт|өс).{0,35}тығыздық.{0,20}(арт|өс)/i.test(lower)) {
    return {
      found: true,
      category: "Тақырыпты түсінбеу",
      feedback:
        "Байқап қарайық: масса тұрақты болғанда көлем артса, тығыздық кемиді, өйткені ρ = m / V формуласында көлем бөлімде тұр.",
    };
  }

  return { found: false };
}

/**
 * 5 деңгейлі қайталанбайтын қате эскалациясы (Section 5)
 * 1: нақты қатені түсіндіру
 * 2: басқа өмірлік мысал
 * 3: көрнекі сызба ұсынысы
 * 4: жеңілдетілген ұқсас есеп (жауапсыз)
 * 5: алдыңғы қажетті тақырыпты түсіндіру
 */
function buildEscalatedFeedback(
  problem: ParsedProblem,
  baseFeedback: string,
  attemptNumber: number
): { feedback: string; level: 1 | 2 | 3 | 4 | 5 } {
  const level = Math.min(5, Math.max(1, attemptNumber)) as 1 | 2 | 3 | 4 | 5;
  if (level === 1) return { feedback: baseFeedback, level };

  if (level === 2) {
    return {
      level,
      feedback: `Басқа қырынан көрейік!\n\n${problem.realLifeExample}\n\n${problem.stepsTemplate[0] || ""}`,
    };
  }
  if (level === 3) {
    return {
      level,
      feedback: `Сызба арқылы қарайық: формула — **${problem.formula}**. Мына қадамдарды ретімен орында:\n\n${problem.stepsTemplate.join("\n")}\n\n${problem.finalStudentPrompt}`,
    };
  }
  if (level === 4) {
    const simpleAnalog =
      problem.kind === "ohm_current"
        ? "Жеңілдетілген ұқсас мысал: U = 6 В, R = 2 Ом болса, I = 6 / 2 болады. Енді осы тәсілді өз есебіңе қолдан!"
        : problem.kind === "percent_of"
        ? "Жеңілдетілген ұқсас мысал: 100 санының 10%-ын табу үшін 100 ÷ 100 × 10 жазамыз. Енді дәл осы тәсілмен өз есебіңді орында!"
        : problem.kind === "percent_inverse"
        ? "Жеңілдетілген ұқсас мысал: 20 қай санның 10%-ы? 10% = 20 болса, 100% он есе үлкен: (20 ÷ 10) × 100."
        : problem.kind === "density"
        ? "Жеңілдетілген ұқсас мысал: 1000 г = 1 кг, ал 1 000 000 см³ = 1 м³ екенін қолданып, алдымен шамаларды ХБЖ-ға ауыстыр."
        : "Жеңілдетілген тәсіл: алдымен үлкен есепті екі кішкентай қадамға бөліп, бірінші қадамның нәтижесін ғана жазып көр.";
    return { level, feedback: simpleAnalog };
  }
  return {
    level: 5,
    feedback: `Уайымдама, бұл тақырыпқа қажетті негізгі ұғымды бірге еске түсірейік:\n\n${problem.conceptExplanation}\n\nДәл қазір формуланың өзіне (${problem.formula}) қарап, тек алғашқы қадамын жазып көрші — мен сенімен бірге тексеремін!`,
  };
}

/**
 * Оқушы жауабын ParsedProblem бойынша 11 санатқа жіктеп тексеру.
 * ЕШҚАШАН соңғы дұрыс жауапты (expectedValue) оқушыға шығармайды!
 */
export function analyzeStudentAnswer(
  problem: ParsedProblem,
  studentRaw: string,
  failedAttemptCountBeforeThis: number,
  options?: { requireUnit?: boolean }
): ErrorAnalysisResult {
  // Алдымен тұжырымдамалық қатені тексеру
  const misconception = checkConceptualMisconception(studentRaw);
  if (misconception.found) {
    const esc = buildEscalatedFeedback(
      problem,
      misconception.feedback!,
      failedAttemptCountBeforeThis + 1
    );
    return {
      status: "wrong",
      category: misconception.category,
      errorCode: "CONCEPT_ERROR",
      feedback: esc.feedback,
      escalationLevel: esc.level,
      knowledgePenalty: true,
    };
  }

  // Есеп шарты толық танылмаса — қате баға ҚОЙМА!
  if (!problem.fullyParsed || problem.expectedValue === undefined) {
    return {
      status: "unverified",
      feedback:
        "Бұл тапсырманың шарты толық автоматты түрде анықталмады, сондықтан саған қате баға қоймаймын. Шешу жолыңды немесе қай қадамда қиналғаныңды жаз — бірге талдайық.",
      escalationLevel: 1,
      knowledgePenalty: false,
    };
  }

  const parsed = parseStudentAnswer(studentRaw);
  if (!parsed) {
    return {
      status: "wrong",
      category: "Жауап пішімінің қатесі",
      errorCode: "LANGUAGE_ERROR",
      feedback:
        "Жауаптың ішінен сандық мәнді танымадым. Білім ұпайың төмендемейді — жауабыңды тек сан немесе өлшем бірлігімен бірге жазып көр.",
      escalationLevel: 1,
      knowledgePenalty: false,
    };
  }

  // Өлшем бірлігін түрлендіріп салыстыру (мыс. 1 мА === 0,001 А!)
  let comparableValue = parsed.value;
  let unitMismatchNote: string | undefined;
  let acceptedUnit = problem.expectedUnit;

  if (parsed.unit && problem.expectedUnit) {
    const normStudentU = normalizeUnit(parsed.unit);
    const normExpectedU = normalizeUnit(problem.expectedUnit);
    if (normStudentU !== normExpectedU) {
      const convFactor = convertUnitFactor(normStudentU, normExpectedU);
      if (convFactor !== null) {
        comparableValue = parsed.value * convFactor;
        acceptedUnit = normStudentU;
      } else {
        unitMismatchNote = `Сандық бөлігін қарастырдым, бірақ бұл шама ${normExpectedU} өлшем бірлігімен жазылуы керек (сен «${parsed.unit}» деп жаздың).`;
      }
    }
  }

  const allowRepeating = Boolean(problem.exactFraction && problem.exactFraction.den % 3 === 0);
  const isCorrect = numbersMatch(comparableValue, problem.expectedValue, {
    allowRepeatingRounding: allowRepeating,
  });

  if (isCorrect) {
    if (unitMismatchNote) {
      return {
        status: "intermediate",
        category: "Жауап пішімінің қатесі",
        errorCode: "UNIT_ERROR",
        feedback: `Есептеуің дұрыс! Тек өлшем бірлігін нақтылап жаз: **${problem.expectedUnit}**. (Пішім қатесі үшін білім ұпайы төмендемейді.)`,
        escalationLevel: 1,
        knowledgePenalty: false,
      };
    }
    if (options?.requireUnit && !parsed.unit && problem.expectedUnit) {
      return {
        status: "intermediate",
        category: "Толық аяқталмаған жауап",
        errorCode: "INCOMPLETE_ANSWER",
        feedback: `Сандық мәні дұрыс (${parsed.raw.trim()})! Енді осы шаманың **өлшем бірлігін** жазып көрші (${problem.targetLabel} немен өлшенеді?).`,
        escalationLevel: 1,
        knowledgePenalty: false,
      };
    }
    return {
      status: "correct",
      feedback: parsed.formatWarning
        ? `Дұрыс! Нақты есептедің! (${parsed.formatWarning})`
        : "Дұрыс! Тапсырманы өздігінен, дұрыс әдіспен орындадың!",
      escalationLevel: 1,
      knowledgePenalty: false,
      unitAccepted: acceptedUnit,
    };
  }

  // Өлшем бірлігін түрлендірмей жазған жағдайды тексеру (мыс. 1000-ға көбейту/бөлу)
  if (
    problem.expectedValue !== 0 &&
    !parsed.unit &&
    problem.expectedUnit &&
    (numbersMatch(parsed.value * 1000, problem.expectedValue) ||
      numbersMatch(parsed.value / 1000, problem.expectedValue))
  ) {
    const esc = buildEscalatedFeedback(
      problem,
      `Мәні өте жақын, бірақ **өлшем бірлігі** ауысып кеткен сияқты! Есепте **${problem.expectedUnit}** бірлігі сұралған (мысалы, 1 А = 1000 мА, 1 кг = 1000 г, 1 г/см³ = 1000 кг/м³).`,
      failedAttemptCountBeforeThis + 1
    );
    return {
      status: "wrong",
      category: "Өлшем бірлігін түрлендірмеу",
      errorCode: "UNIT_ERROR",
      feedback: esc.feedback,
      escalationLevel: esc.level,
      knowledgePenalty: true,
    };
  }

  // Аралық дұрыс нәтиже (мыс: 240-тың 15%-ы есебінде 2,4; тік төртбұрышта ұзындық 8)
  if (problem.intermediateValues) {
    for (const inter of problem.intermediateValues) {
      if (numbersMatch(parsed.value, inter.value)) {
        return {
          status: "intermediate",
          category: "Аралық дұрыс нәтиже",
          errorCode: "INCOMPLETE_ANSWER",
          feedback: inter.feedback,
          escalationLevel: 1,
          knowledgePenalty: false,
        };
      }
    }
  }

  // Белгілі жиі қателер (мыс: 225, 15, 36, 96, 2 А, 2,7 кг/м³, 5)
  if (problem.commonWrongValues) {
    for (const w of problem.commonWrongValues) {
      if (numbersMatch(comparableValue, w.value) || numbersMatch(parsed.value, w.value)) {
        const esc = buildEscalatedFeedback(problem, w.feedback, failedAttemptCountBeforeThis + 1);
        return {
          status: "wrong",
          category: w.category as ErrorCategory,
          errorCode: mapCategoryToErrorCode(w.category as ErrorCategory),
          feedback: esc.feedback,
          escalationLevel: esc.level,
          knowledgePenalty: true,
        };
      }
    }
  }

  // Таңба қатесі (-x орнына +x)
  if (problem.expectedValue !== 0 && numbersMatch(comparableValue, -problem.expectedValue)) {
    const esc = buildEscalatedFeedback(
      problem,
      "Сенде тек **таңба қатесі** бар! Санның өзіне қайта қарамай, алдымен + немесе − таңбасын тексеріп шық.",
      failedAttemptCountBeforeThis + 1
    );
    return {
      status: "wrong",
      category: "Таңба қатесі",
      errorCode: "SIGN_ERROR",
      feedback: esc.feedback,
      escalationLevel: esc.level,
      knowledgePenalty: true,
    };
  }

  // Егер оқушы тек соңғы санды жазса және қате себебі анықталмаса — ойдан диагноз ҚОЙМА! (Section 8)
  const isBareNumberOnly = /^\s*[+-]?\d+(?:[.,/]\d+)?\s*[a-zA-Zа-яА-Яәғқңөұүһі²³/%Ω]*\s*$/i.test(studentRaw);
  const unknownFeedback = isBareNumberOnly
    ? `Бұл сан әзірге сәйкес келмеді. Қатенің нақты қай жерде кеткенін табу үшін **қалай есептегеніңді** (қандай формула мен амал қолданғаныңды) қысқаша жазып көрші — бірге тексерейік!`
    : `Қолданған формулаң (${problem.formula}) дұрыс бағытта, бірақ соңғы **есептеуде** қате кетті. Мына қадамды мұқият қайта тексер: **${problem.substitutedExpression || problem.stepsTemplate[problem.stepsTemplate.length - 1] || problem.formula}**.`;
  const esc = buildEscalatedFeedback(problem, unknownFeedback, failedAttemptCountBeforeThis + 1);
  return {
    status: "wrong",
    category: isBareNumberOnly ? "Сұрақты дұрыс түсінбеу" : "Арифметикалық қате",
    errorCode: isBareNumberOnly ? "UNKNOWN_ERROR" : "CALCULATION_ERROR",
    feedback: esc.feedback,
    escalationLevel: esc.level,
    knowledgePenalty: true,
  };
}
