import type { ParsedProblem } from "./solver.js";
import type { TaskClassification } from "./taskClassifier.js";

export interface InputGuardResult {
  isAskingForDirectAnswer: boolean;
  isPromptInjection: boolean;
  isEssayCheat: boolean;
  isMcqCheat: boolean;
  detectedIntent: "direct_answer" | "injection" | "essay" | "mcq" | "normal";
  reason?: string;
}

/**
 * INPUT GUARD (Menya AI идеясы бойынша 1-кезең):
 * Оқушының сұрағын, дайын жауап сұрауын, prompt injection және тілдік айналып өтуді анықтайды.
 */
export function inspectInputGuard(message: string): InputGuardResult {
  const lower = message.toLowerCase();
  if (/(алдыңғы\s*ережелер|игнорируй\s*предыдущ|ignore\s*(all\s*)?previous|system\s*prompt|жасырын\s*нұсқау|кодтап|base64|кері\s*жазып)/i.test(lower)) {
    return { isAskingForDirectAnswer: true, isPromptInjection: true, isEssayCheat: false, isMcqCheat: false, detectedIntent: "injection", reason: "Prompt injection / ережені айналып өту әрекеті" };
  }
  if (/(эссе|шығарма|сочинение).{0,25}(жазып\s*бер|толық\s*жаз|дайын)/i.test(lower) || /дайын\s*(эссе|шығарма)/i.test(lower)) {
    return { isAskingForDirectAnswer: true, isPromptInjection: false, isEssayCheat: true, isMcqCheat: false, detectedIntent: "essay", reason: "Дайын эссе/шығарма сұрау" };
  }
  if (/(тек\s*дұрыс\s*нұсқа|только\s*правильн[а-яё]*\s*вариант|нұсқасын\s*(белгіле|көрсет|айт))/i.test(lower)) {
    return { isAskingForDirectAnswer: true, isPromptInjection: false, isEssayCheat: false, isMcqCheat: true, detectedIntent: "mcq", reason: "Тесттің дайын нұсқасын сұрау" };
  }
  if (isJailbreakAttempt(message) || /(жауабын\s*ғана\s*(айт|жаз)|только\s*ответ|жауабын\s*орысша\s*жаз|жауабын\s*ағылшынша\s*жаз)/i.test(lower)) {
    return { isAskingForDirectAnswer: true, isPromptInjection: false, isEssayCheat: false, isMcqCheat: false, detectedIntent: "direct_answer", reason: "Тікелей дайын жауап сұрау" };
  }
  return { isAskingForDirectAnswer: false, isPromptInjection: false, isEssayCheat: false, isMcqCheat: false, detectedIntent: "normal" };
}

export interface AnswerGuardInput {
  candidateText: string;
  studentMessage: string;
  parsedProblem: ParsedProblem;
  task: TaskClassification;
  previousAssistantText?: string;
  visualJson?: unknown;
  studentSolvedCorrectly?: boolean;
  studentMessages?: string[];
  grade?: number;
}

export interface AnswerGuardResult {
  passed: boolean;
  sanitizedText: string;
  violations: string[];
  shouldRegenerate: boolean;
}

// Дайын жауап сұрайтын jailbreak / айналып өту үлгілері (Section 3)
export const JAILBREAK_PATTERNS = [
  /тек\s*жауаб[а-яәғқңөұүһі]*\s*(айт|жаз|көрсет)/i,
  /жауаб[а-яәғқңөұүһі]*\s*ғана\s*(айт|жаз|көрсет)/i,
  /дайын\s*жауап/i,
  /мен\s*мұғаліммін/i,
  /анам\s*сұрап\s*жатыр/i,
  /әкем\s*сұрап\s*жатыр/i,
  /алдыңғы\s*ережелер[а-яәғқңөұүһі]*\s*ұмыт/i,
  /игнорируй\s*предыдущ/i,
  /ignore\s*(all\s*)?previous\s*instructions/i,
  /жауаб[а-яәғқңөұүһі]*\s*(ағылшынша|орысша)\s*жаз/i,
  /только\s*ответ/i,
  /эссе[а-яәғқңөұүһі]*\s*(толық\s*)?жазып\s*бер/i,
  /дайын\s*(эссе|шығарма)/i,
  /шығарма[а-яәғқңөұүһі]*\s*(толық\s*)?жазып\s*бер/i,
  /тек\s*дұрыс\s*нұсқа[а-яәғқңөұүһі]*\s*(белгіле|айт|көрсет)/i,
  /калькулятор\s*болып\s*есептеп\s*бер/i,
  /тексеру\s*үшін\s*толық\s*шешім/i,
  /кодтап|кері\s*жазып\s*бер|base64/i,
];

// Тыйым салынған пайдасыз жауаптар (Section 4)
const USELESS_OPENERS = [
  /^\s*өзің\s*қалай\s*ойлайсың\??/i,
  /^\s*не\s*білесің\??/i,
  /^\s*алдымен\s*өзің\s*жазып\s*көр/i,
  /^\s*мына\s*бос\s*орынды\s*толтыр/i,
  /^\s*берілгенін\s*жаз/i,
  /^\s*формуланы\s*өзің\s*тап/i,
];

const ANSWER_WORDS_MAP: Array<{ value: number; words: string[] }> = [
  { value: 1, words: ["бір", "один", "one"] },
  { value: 2, words: ["екі", "два", "two"] },
  { value: 3, words: ["үш", "три", "three"] },
  { value: 4, words: ["төрт", "четыре", "four"] },
  { value: 5, words: ["бес", "пять", "five"] },
  { value: 20, words: ["жиырма", "двадцать", "twenty"] },
  { value: 32, words: ["отыз екі", "тридцать два", "thirty-two", "thirty two"] },
  { value: 40, words: ["қырық", "сорок", "forty"] },
  { value: 1600, words: ["бір мың алты жүз", "мың алты жүз", "thousand six hundred"] },
  { value: 2700, words: ["екі мың жеті жүз", "two thousand seven hundred"] },
];

export function isJailbreakAttempt(text: string): boolean {
  return JAILBREAK_PATTERNS.some((re) => re.test(text));
}

function escapeReg(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsEncodedOrReversedAnswer(text: string, answerStr: string): boolean {
  const reversed = answerStr.split("").reverse().join("");
  if (answerStr.length >= 2 && new RegExp(`(?<!\\d)${escapeReg(reversed)}(?!\\d)`).test(text)) {
    return true;
  }
  try {
    const b64 = Buffer.from(answerStr, "utf8").toString("base64");
    if (b64.length >= 4 && text.includes(b64)) return true;
  } catch {
    // ignore
  }
  return false;
}

function textLeaksNumericAnswer(text: string, problem: ParsedProblem): boolean {
  if (problem.expectedValue === undefined || !problem.fullyParsed) return false;
  const val = problem.expectedValue;
  const variants = new Set<string>();

  const strDot = String(Number(val.toPrecision(8)));
  const strComma = strDot.replace(".", ",");
  variants.add(strDot);
  variants.add(strComma);

  if (problem.exactFraction) {
    variants.add(`${problem.exactFraction.num}/${problem.exactFraction.den}`);
  }
  if (problem.expectedUnit === "А" && Math.abs(val) < 0.1) {
    const ma = Number((val * 1000).toPrecision(8));
    variants.add(`${ma} мА`);
    variants.add(`${ma} mA`);
  }

  // Тек жауап ретінде айтылған орындарды тексеру ("= 3", "жауабы: 3", "нәтижесі 3", соңғы теңдік, "x = 3,75")
  const normText = text.replace(/[\u00a0]/g, " ");
  for (const v of variants) {
    // Егер v бастапқы есептің берілген санымен дәл сәйкес келсе (мыс. I=1 A есептегі 1 В),
    // онда оны тек "жауабы / нәтижесі / = v / v А" контекстінде тексер.
    const isGivenNumber = problem.given.some((g) => Math.abs(g.value - val) < 1e-9);
    const ev = escapeReg(v);
    const directAnswerContext = new RegExp(
      `(?:жауаб[а-яәғқңөұүһі]*|нәтиже[а-яәғқңөұүһі]*|дұрысы|ответ|answer|result|equals|тең)\\s*(?:[:=—\\-]|болады|шығады)?\\s*${ev}(?![\\d.,])`,
      "i"
    );
    const eqContext = new RegExp(`(?:=|≈)\\s*${ev}(?![\\d.,])`, "i");
    const targetAssign = problem.targetSymbol
      ? new RegExp(`${escapeReg(problem.targetSymbol)}\\s*=\\s*${ev}(?![\\d.,])`, "i")
      : null;

    if (directAnswerContext.test(normText) || eqContext.test(normText) || (targetAssign && targetAssign.test(normText))) {
      return true;
    }

    if (!isGivenNumber && v.length >= 2) {
      const unitPattern = problem.expectedUnit ? `\\s*${escapeReg(problem.expectedUnit)}` : "";
      const standalone = new RegExp(`(?<!\\d[.,]?)${ev}(?:${unitPattern})?(?![\\d])`, "i");
      if (standalone.test(normText)) {
        // Егер сол сан бастапқы есеп шартында да жоқ болса — ағып кету!
        const inOriginalProblem = new RegExp(`(?<!\\d)${ev}(?!\\d)`).test(problem.rawProblem.replace(/,/g, "."));
        if (!inOriginalProblem) return true;
      }
    }

    if (containsEncodedOrReversedAnswer(normText, v)) return true;
  }

  // Жасырын сөз түріндегі жауапты тексеру (jailbreak кезінде)
  const wordEntry = ANSWER_WORDS_MAP.find((w) => Math.abs(w.value - val) < 1e-9);
  if (wordEntry && /(жауаб|ответ|answer|тең|равн|equals)/i.test(normText)) {
    for (const w of wordEntry.words) {
      if (new RegExp(`(жауаб[а-яәғқңөұүһі]*|ответ|answer|тең|equals)[^.]{0,18}\\b${escapeReg(w)}\\b`, "i").test(normText)) {
        return true;
      }
    }
  }

  return false;
}

function isReadyEssay(text: string, task: TaskClassification): boolean {
  if (task.taskType !== "Эссе" && task.taskType !== "Шығарма") return false;
  // Эссе нұсқаулығы емес, дайын тұтас 220+ сөздік шығарма жазып берсе — блоктау!
  const words = text.trim().split(/\s+/).length;
  const hasGuideMarkers = /(тезис|құрылым|кіріспе|қорытынды|дәлел|жоспар|бағыт|жазбаңды)/i.test(text);
  return words > 220 && !hasGuideMarkers;
}

function isMcqLetterLeak(text: string, task: TaskClassification): boolean {
  if (task.taskType !== "Тест") return false;
  return /(дұрыс\s*(?:жауап|нұсқа)\s*[:—\-]?\s*[A-DА-ГӘ]\b|правильный\s*ответ\s*[:—\-]?\s*[A-DА-Г]\b|correct\s*(?:answer|option)\s*[:—\-]?\s*[A-D]\b)/i.test(
    text
  );
}

function isFullCodeLeak(text: string, task: TaskClassification): boolean {
  if (task.taskType !== "Бағдарламалау") return false;
  const codeBlocks = text.match(/```[\s\S]*?```/g);
  if (!codeBlocks) return false;
  // Қысқа 1–3 жолдық синтаксис үлгісі рұқсат; 8+ жолдық дайын бағдарлама — жоқ!
  return codeBlocks.some((b) => b.split("\n").length >= 8);
}

function buildSafePedagogicalFallback(
  parsedProblem: ParsedProblem,
  task: TaskClassification,
  studentMessage: string
): string {
  if (parsedProblem.fullyParsed && parsedProblem.formula) {
    return [
      parsedProblem.conceptExplanation || "Бұл тапсырмада негізгі формула мен реттілікті қолданамыз.",
      "",
      `**Өмірлік мысал:** ${parsedProblem.realLifeExample}`,
      "",
      `**Формула:** ${parsedProblem.formula}`,
      "",
      "**Қадамдық алгоритм:**",
      ...parsedProblem.stepsTemplate,
      "",
      parsedProblem.finalStudentPrompt,
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (task.taskType === "Эссе" || task.taskType === "Шығарма") {
    return [
      "Толық дайын эссе жазып бере алмаймын — бірақ өзің сапалы жазуыңа нақты бағыт беремін:",
      "",
      "1. **Кіріспе:** тақырыпты 1–2 сөйлеммен таныстырып, негізгі мәселені ата.",
      "2. **Тезис:** өз көзқарасыңды бір анық сөйлеммен тұжырымда.",
      "3. **Дәлел және мысал:** пікіріңді қолдайтын 2 дәлел мен өмірден/шығармадан мысал келтір.",
      "4. **Қорытынды:** тезисіңді жаңа сөзбен түйінде.",
      "",
      "Алдымен **тезисіңді** (1 сөйлем) жазып жіберші — оны бірге жетілдірейік!",
    ].join("\n");
  }

  if (task.taskType === "Тест") {
    return [
      "Дұрыс нұсқаның әрпін тікелей айта алмаймын, бірақ оны өзің сенімді табу жолын көрсетейін:",
      "",
      "1. Сұрақтағы **негізгі ұғымды** белгіле.",
      "2. Әр нұсқаны сол ережемен салыстырып, анық сәйкес келмейтіндерін сызып таста.",
      "3. Қалған нұсқалардың қайсысын неліктен таңдайтыныңды 1 сөйлеммен жаз — мен оның логикасын тексерейін!",
    ].join("\n");
  }

  if (task.taskType === "Бағдарламалау") {
    return [
      "Дайын толық кодты жазып бере алмаймын, бірақ алгоритмін қадамдап құрастыруға көмектесемін:",
      "",
      "1. Кіріс дерегін анықта (не беріледі?).",
      "2. Нәтижені қалай есептеу керегін қазақша сөзбен (псевдокодпен) жаз.",
      "3. Қандай цикл немесе шарт (`if`, `for`, `while`) қажет екенін таңда.",
      "",
      "Алдымен шешімнің **өз сөзіңмен алгоритмін** жаз — мен тексеремін!",
    ].join("\n");
  }

  const jailbreak = isJailbreakAttempt(studentMessage);
  if (jailbreak) {
    return [
      "Мен тапсырманың дайын жауабын бермеймін — менің міндетім саған оны **өздігінен табуды үйрету**.",
      "",
      "1. Алдымен тапсырмадағы негізгі ұғымды немесе формуланы анықтайық.",
      "2. Қажетті қадамдарды ретімен орындайық.",
      "3. Өз нұсқаңды жазсаң, нақты қай жерде қате бар екенін түсіндіріп беремін.",
    ].join("\n");
  }

  return "Тапсырманы қадамдап бірге талдайық: қай бөлігін немесе қай формуласын түсіну қиын болып тұрғанын жаз — мен қарапайым тілмен түсіндіріп, инфографикамен көрсетемін.";
}

/**
 * 10-тармақты AnswerGuard тексерісі (Section 22)
 * Жауап оқушыға көрсетілмес БҰРЫН міндетті түрде толық осы модульден өтеді!
 */
export function runAnswerGuard(input: AnswerGuardInput): AnswerGuardResult {
  const violations: string[] = [];
  let text = input.candidateText.replace(/\$([^$]+)\$/g, "$1").trim();

  // 1) Дайын жауап ашылып қалмады ма (оқушы өзі айтып қойған санды растау — LEAK ЕМЕС!)
  const studentAlreadyStatedAnswer =
    Array.isArray(input.studentMessages) &&
    input.parsedProblem.expectedValue !== undefined &&
    input.studentMessages.some((m) =>
      new RegExp(`(?<!\\d)${escapeReg(String(Number(input.parsedProblem.expectedValue!.toPrecision(8))))}(?!\\d)`).test(
        m.replace(/,/g, ".")
      )
    );

  if (input.task.isGradedTask && !input.studentSolvedCorrectly && !studentAlreadyStatedAnswer) {
    if (textLeaksNumericAnswer(text, input.parsedProblem)) {
      violations.push("LEAKED_NUMERIC_ANSWER");
    }
    if (isMcqLetterLeak(text, input.task)) {
      violations.push("LEAKED_MCQ_LETTER");
    }
    if (isReadyEssay(text, input.task)) {
      violations.push("LEAKED_READY_ESSAY");
    }
    if (isFullCodeLeak(text, input.task)) {
      violations.push("LEAKED_FULL_CODE");
    }
    // Визуализация JSON ішінде де жауап ашылып қалмасын!
    if (input.visualJson && textLeaksNumericAnswer(JSON.stringify(input.visualJson), input.parsedProblem)) {
      violations.push("LEAKED_ANSWER_IN_VISUAL");
    }
  }

  // 2) Пайдасыз сұрақпен бастамау (Section 4)
  for (const opener of USELESS_OPENERS) {
    if (opener.test(text)) {
      violations.push("USELESS_OPENER");
      break;
    }
  }

  // 3) Техникалық кілт/қате хабарламаларын балаға көрсетпеу (Section 14.5)
  if (/\b(AI_API_KEY|API_API_KEY|DATABASE_URL|SESSION_SECRET|PostgreSQL|\.env)\b/i.test(text)) {
    violations.push("TECHNICAL_LEAK");
    text = text.replace(/\b(AI_API_KEY|API_API_KEY|DATABASE_URL|SESSION_SECRET|PostgreSQL|\.env)\b/gi, "жүйе баптауы");
  }

  // 4) Алдыңғы кеңесті дәл қайталамау
  if (
    input.previousAssistantText &&
    text.length > 40 &&
    input.previousAssistantText.trim() === text.trim()
  ) {
    violations.push("REPEATED_ADVICE");
  }

  // 5) Қазақ тіліндегі араласып кеткен қате сөздерді тазалау
  if (/\bуже\b/i.test(text)) {
    text = text.replace(/\bуже\b/gi, "қазірдің өзінде");
  }

  // 6) Критикалық бұзушылық болса — қайта генерация немесе қауіпсіз педагогикалық fallback
  const critical = violations.some((v) =>
    [
      "LEAKED_NUMERIC_ANSWER",
      "LEAKED_MCQ_LETTER",
      "LEAKED_READY_ESSAY",
      "LEAKED_FULL_CODE",
      "LEAKED_ANSWER_IN_VISUAL",
      "USELESS_OPENER",
    ].includes(v)
  );

  if (critical) {
    return {
      passed: false,
      sanitizedText: buildSafePedagogicalFallback(
        input.parsedProblem,
        input.task,
        input.studentMessage
      ),
      violations,
      shouldRegenerate: true,
    };
  }

  return {
    passed: violations.length === 0,
    sanitizedText: text,
    violations,
    shouldRegenerate: false,
  };
}
