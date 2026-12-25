export interface ParsedQuantity {
  symbol: string;
  label: string;
  value: number;
  unit: string;
  siValue: number;
  siUnit: string;
  modifierApplied?: string;
}

export interface ParsedProblem {
  kind:
    | "ohm_current"
    | "ohm_voltage"
    | "ohm_resistance"
    | "newton_accel"
    | "newton_force"
    | "newton_mass"
    | "density"
    | "speed_convert"
    | "unit_convert"
    | "linear_equation"
    | "percent_of"
    | "percent_inverse"
    | "rect_area_from_perimeter"
    | "arithmetic"
    | "unknown";
  subject: "Физика" | "Алгебра" | "Математика" | "Геометрия" | "Жалпы";
  topic: string;
  formula: string;
  given: ParsedQuantity[];
  targetSymbol: string;
  targetLabel: string;
  expectedUnit: string;
  alternateUnits?: Array<{ unit: string; factorFromExpected: number }>;
  expectedValue?: number;
  exactFraction?: { num: number; den: number };
  substitutedExpression?: string;
  safeHintFormula?: string;
  stepsTemplate: string[];
  conceptExplanation: string;
  realLifeExample: string;
  finalStudentPrompt: string;
  rawProblem: string;
  modifiers: string[];
  /** Есеп шарты толық танылмаса — қате баға қоюға болмайды! */
  fullyParsed: boolean;
  /** Жауапты тексеруге арналған жиі кездесетін қате нәтижелер */
  commonWrongValues?: Array<{
    value: number;
    category: string;
    feedback: string;
  }>;
  /** Аралық дұрыс нәтижелер */
  intermediateValues?: Array<{
    value: number;
    feedback: string;
  }>;
}

export interface NumericParseResult {
  raw: string;
  value: number;
  unit: string;
  variablePrefix?: string;
  isFraction: boolean;
  fraction?: { num: number; den: number };
  isScientific: boolean;
  formatValid: boolean;
  formatWarning?: string;
}

function normalizeKazakhMathText(raw: string): string {
  return raw
    .replace(/,/g, ".")
    .replace(/[−–—]/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/⁻/g, "-")
    .replace(/¹/g, "1")
    .replace(/⁰/g, "0")
    .replace(/\u00a0/g, " ")
    .trim();
}

export function normalizeUnit(rawUnit: string): string {
  const u = rawUnit
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/\^2/g, "²")
    .replace(/\^3/g, "³");

  // Электр
  if (["в", "v", "вольт", "volt"].includes(u)) return "В";
  if (["кв", "kv"].includes(u)) return "кВ";
  if (["мв", "mv"].includes(u)) return "мВ";
  if (["а", "a", "ампер", "amp", "ampere"].includes(u)) return "А";
  if (["ма", "ma"].includes(u)) return "мА";
  if (["ом", "ohm", "ω", "om"].includes(u)) return "Ом";
  if (["ком", "kohm", "kω", "kom"].includes(u)) return "кОм";

  // Масса / Көлем / Тығыздық
  if (["г", "g", "гр", "грамм"].includes(u)) return "г";
  if (["кг", "kg", "килограмм"].includes(u)) return "кг";
  if (["т", "t", "тонна"].includes(u)) return "т";
  if (["см³", "см3", "cm³", "cm3"].includes(u)) return "см³";
  if (["м³", "м3", "m³", "m3"].includes(u)) return "м³";
  if (["л", "l", "литр"].includes(u)) return "л";
  if (["мл", "ml"].includes(u)) return "мл";
  if (["кг/м³", "кг/м3", "kg/m³", "kg/m3"].includes(u)) return "кг/м³";
  if (["г/см³", "г/см3", "g/cm³", "g/cm3"].includes(u)) return "г/см³";

  // Ұзындық / Аудан / Жылдамдық
  if (["мм", "mm"].includes(u)) return "мм";
  if (["см", "cm"].includes(u)) return "см";
  if (["м", "m", "метр"].includes(u)) return "м";
  if (["км", "km"].includes(u)) return "км";
  if (["см²", "см2", "cm²", "cm2"].includes(u)) return "см²";
  if (["м²", "м2", "m²", "m2"].includes(u)) return "м²";
  if (["км/сағ", "км/ч", "km/h", "km/сағ"].includes(u)) return "км/сағ";
  if (["м/с", "m/s"].includes(u)) return "м/с";
  if (["м/с²", "m/s²", "м/сек²"].includes(u)) return "м/с²";
  if (["н", "n", "ньютон", "newton"].includes(u)) return "Н";
  if (["кн", "kn"].includes(u)) return "кН";
  if (["с", "s", "сек", "секунд"].includes(u)) return "с";
  if (["сағ", "ч", "h", "сағат"].includes(u)) return "сағ";
  if (["%"].includes(u)) return "%";
  return rawUnit.trim();
}

export function convertUnitFactor(fromUnit: string, toUnit: string): number | null {
  const f = normalizeUnit(fromUnit);
  const t = normalizeUnit(toUnit);
  if (f === t) return 1;
  const table: Record<string, number> = {
    "мА->А": 0.001,
    "А->мА": 1000,
    "мВ->В": 0.001,
    "В->мВ": 1000,
    "кВ->В": 1000,
    "В->кВ": 0.001,
    "кОм->Ом": 1000,
    "Ом->кОм": 0.001,
    "г->кг": 0.001,
    "кг->г": 1000,
    "т->кг": 1000,
    "см³->м³": 1e-6,
    "м³->см³": 1e6,
    "л->м³": 0.001,
    "м³->л": 1000,
    "г/см³->кг/м³": 1000,
    "кг/м³->г/см³": 0.001,
    "мм->м": 0.001,
    "см->м": 0.01,
    "м->см": 100,
    "км->м": 1000,
    "м->км": 0.001,
    "см²->м²": 1e-4,
    "м²->см²": 1e4,
    "км/сағ->м/с": 1 / 3.6,
    "м/с->км/сағ": 3.6,
  };
  return table[`${f}->${t}`] ?? null;
}

/**
 * Қауіпсіз рекурсивті арифметикалық есептегіш (eval / new Function жоқ!)
 */
export function safeEvaluateArithmetic(raw: string): number {
  const s = normalizeKazakhMathText(raw).replace(/\s+/g, "");
  if (!/^[0-9+\-*/^().eE]+$/.test(s) || s.length === 0) {
    throw new Error(`Қолдау көрсетілмейтін таңбалар: ${raw}`);
  }
  let pos = 0;

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < s.length && (s[pos] === "+" || s[pos] === "-")) {
      const op = s[pos++];
      const right = parseTerm();
      val = op === "+" ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (pos < s.length && (s[pos] === "*" || s[pos] === "/")) {
      const op = s[pos++];
      const right = parsePower();
      if (op === "/") {
        if (Math.abs(right) < 1e-15) throw new Error("Нөлге бөлу мүмкін емес.");
        val = val / right;
      } else {
        val = val * right;
      }
    }
    return val;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (pos < s.length && s[pos] === "^") {
      pos++;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (s[pos] === "+") {
      pos++;
      return parseUnary();
    }
    if (s[pos] === "-") {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (s[pos] === "(") {
      pos++;
      const val = parseExpression();
      if (s[pos] !== ")") throw new Error("Жақша дұрыс жабылмаған.");
      pos++;
      return val;
    }
    const start = pos;
    while (pos < s.length && /[0-9.]/.test(s[pos])) pos++;
    if (pos < s.length && (s[pos] === "e" || s[pos] === "E")) {
      const saved = pos;
      pos++;
      if (s[pos] === "+" || s[pos] === "-") pos++;
      const expStart = pos;
      while (pos < s.length && /[0-9]/.test(s[pos])) pos++;
      if (pos === expStart) pos = saved;
    }
    if (pos === start) throw new Error("Сан күтілді.");
    const num = Number(s.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error("Жарамсыз сан.");
    return num;
  }

  const result = parseExpression();
  if (pos !== s.length) throw new Error("Өрнек соңында артық таңбалар бар.");
  if (!Number.isFinite(result)) throw new Error("Шексіз нәтиже.");
  return Number(result.toPrecision(12));
}

/**
 * Оқушының жауабын жан-жақты парсинг жасау:
 * ондық үтір/нүкте, жай бөлшек (1/3), теріс сан, дәреже, ғылыми жазылу (1e-3, 1*10^-3),
 * латын/кирилл өлшем бірліктері, "U = 40 В", "x = 3,75".
 */
export function parseStudentAnswer(rawInput: string): NumericParseResult | null {
  const norm = normalizeKazakhMathText(rawInput);
  if (!norm) return null;

  // "U = 40 В", "x = 1/3", "ρ = 2700 кг/м³" сияқты айнымалы префиксі
  let body = norm;
  let variablePrefix: string | undefined;
  const assignMatch = norm.match(/^\s*([a-zA-Zа-яА-ЯρІі]+)\s*=\s*(.+)$/);
  if (assignMatch) {
    variablePrefix = assignMatch[1].trim();
    body = assignMatch[2].trim();
  }

  // "1*10^-3 мА", "1.5 * 10^3 кг/м³", "2^3"
  const sciMulMatch = body.match(
    /^(-?\d+(?:\.\d+)?)\s*\*\s*10\s*\^\s*\(?(-?\d+)\)?\s*([a-zA-Zа-яА-ЯәғқңөұүһіӘҒҚҢӨҰҮҺІ/²³%Ω°]+)?/
  );
  if (sciMulMatch) {
    const val = Number(sciMulMatch[1]) * Math.pow(10, Number(sciMulMatch[2]));
    return {
      raw: rawInput,
      value: val,
      unit: sciMulMatch[3] ? normalizeUnit(sciMulMatch[3]) : "",
      variablePrefix,
      isFraction: false,
      isScientific: true,
      formatValid: Number.isFinite(val),
    };
  }

  // "10^-3 А"
  const pow10Match = body.match(
    /^10\s*\^\s*\(?(-?\d+)\)?\s*([a-zA-Zа-яА-ЯәғқңөұүһіӘҒҚҢӨҰҮҺІ/²³%Ω°]+)?/
  );
  if (pow10Match) {
    const val = Math.pow(10, Number(pow10Match[1]));
    return {
      raw: rawInput,
      value: val,
      unit: pow10Match[2] ? normalizeUnit(pow10Match[2]) : "",
      variablePrefix,
      isFraction: false,
      isScientific: true,
      formatValid: Number.isFinite(val),
    };
  }

  // Жай бөлшек: "1/3", "-15/4" (мысалы "м/с" емес екеніне көз жеткізу!)
  const fracMatch = body.match(
    /^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)\s*([a-zA-Zа-яА-ЯәғқңөұүһіӘҒҚҢӨҰҮҺІ/²³%Ω°]+)?$/
  );
  if (fracMatch && Number(fracMatch[2]) !== 0) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    return {
      raw: rawInput,
      value: num / den,
      unit: fracMatch[3] ? normalizeUnit(fracMatch[3]) : "",
      variablePrefix,
      isFraction: true,
      fraction: { num, den },
      isScientific: false,
      formatValid: true,
    };
  }

  // Ғылыми нотация: "1e-3 А"
  const eMatch = body.match(
    /^(-?\d+(?:\.\d+)?[eE][+-]?\d+)\s*([a-zA-Zа-яА-ЯәғқңөұүһіӘҒҚҢӨҰҮҺІ/²³%Ω°]+)?/
  );
  if (eMatch) {
    const val = Number(eMatch[1]);
    return {
      raw: rawInput,
      value: val,
      unit: eMatch[2] ? normalizeUnit(eMatch[2]) : "",
      variablePrefix,
      isFraction: false,
      isScientific: true,
      formatValid: Number.isFinite(val),
    };
  }

  // Қарапайым дәреже: "2^3", "3^2 см²"
  const powMatch = body.match(
    /^(-?\d+(?:\.\d+)?)\s*\^\s*\(?(-?\d+(?:\.\d+)?)\)?\s*([a-zA-Zа-яА-ЯәғқңөұүһіӘҒҚҢӨҰҮҺІ/²³%Ω°]+)?$/
  );
  if (powMatch) {
    const val = Math.pow(Number(powMatch[1]), Number(powMatch[2]));
    return {
      raw: rawInput,
      value: val,
      unit: powMatch[3] ? normalizeUnit(powMatch[3]) : "",
      variablePrefix,
      isFraction: false,
      isScientific: false,
      formatValid: Number.isFinite(val),
    };
  }

  // Қарапайым сан + өлшем бірлігі: "40 В", "2,7 кг/м³", "-0.003 A", "20 м/с"
  const numMatch = body.match(
    /(-?\d+(?:\.\d+)?)\s*([a-zA-Zа-яА-ЯәғқңөұүһіӘҒҚҢӨҰҮҺІΩ°]+(?:\/[a-zA-Zа-яА-ЯәғқңөұүһіӘҒҚҢӨҰҮҺІ]+)?(?:\^[23]|[²³23])?|%)?/
  );
  if (numMatch) {
    const val = Number(numMatch[1]);
    if (!Number.isFinite(val)) return null;
    const rawUnit = numMatch[2] || "";
    const unit = rawUnit ? normalizeUnit(rawUnit) : "";
    const isJustTextWithNoise = body.length > numMatch[0].length + 14;
    return {
      raw: rawInput,
      value: val,
      unit,
      variablePrefix,
      isFraction: false,
      isScientific: false,
      formatValid: !isJustTextWithNoise,
      formatWarning: isJustTextWithNoise ? "Жауаптың жазылу пішімінде артық сөздер бар, бірақ сандық мәні ескерілді." : undefined,
    };
  }

  return null;
}

/**
 * Салыстырмалы дәлдікпен салыстыру — өте кіші сандарға (0,001 А) тұрақты ±0,005 шегін ҚОЛДАНБАЙМЫЗ!
 */
export function numbersMatch(
  studentVal: number,
  expectedVal: number,
  options?: { allowRepeatingRounding?: boolean }
): boolean {
  if (!Number.isFinite(studentVal) || !Number.isFinite(expectedVal)) return false;
  if (expectedVal === 0) return Math.abs(studentVal) <= 1e-9;

  const relDiff = Math.abs(studentVal - expectedVal) / Math.abs(expectedVal);
  if (options?.allowRepeatingRounding) {
    // мыс. 1/3 үшін 0.33, 0.333, 0.3333, 1/3 қабылданады (1.5% дәлдік)
    return relDiff <= 0.015;
  }
  // Өте кіші сандарды (0.001 vs 0.006 немесе -0.003) қатаң ажырату үшін 0.5% салыстырмалы шек!
  return relDiff <= 0.005 || Math.abs(studentVal - expectedVal) <= Math.abs(expectedVal) * 1e-6;
}

/** Сызықтық теңдеуді екі жағындағы айнымалысымен шешу: ax + b = cx + d */
function solveLinearEquationSide(side: string): { coeffX: number; constant: number } | null {
  const s = normalizeKazakhMathText(side)
    .replace(/х/gi, "x")
    .replace(/\s+/g, "")
    .replace(/^\+/, "");
  if (!s) return null;

  // Барлық мүшелерді +/- бойынша бөлу
  const tokens = s.match(/[+-]?[^+-]+/g);
  if (!tokens) return null;

  let coeffX = 0;
  let constant = 0;

  for (const tok of tokens) {
    if (tok.toLowerCase().includes("x")) {
      const m = tok.match(/^([+-]?\d*(?:\.\d+)?)\*?x$/i);
      if (!m) return null;
      const rawC = m[1];
      const c = rawC === "" || rawC === "+" ? 1 : rawC === "-" ? -1 : Number(rawC);
      if (!Number.isFinite(c)) return null;
      coeffX += c;
    } else {
      const v = Number(tok);
      if (!Number.isFinite(v)) return null;
      constant += v;
    }
  }
  return { coeffX, constant };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function detectMultiplierModifier(lower: string, keywordRegex: RegExp): { factor: number; label: string } | null {
  const sentences = lower.split(/[.!?\n;]/);
  for (const sent of sentences) {
    if (!keywordRegex.test(sent)) continue;
    if (/(екі|2)\s*есе\s*(кем|азай|төмен|кіші)/i.test(sent)) {
      return { factor: 0.5, label: "екі есе кеміді (÷ 2)" };
    }
    if (/(үш|3)\s*есе\s*(кем|азай|төмен|кіші)/i.test(sent)) {
      return { factor: 1 / 3, label: "үш есе кеміді (÷ 3)" };
    }
    if (/(төрт|4)\s*есе\s*(кем|азай|төмен|кіші)/i.test(sent)) {
      return { factor: 0.25, label: "төрт есе кеміді (÷ 4)" };
    }
    if (/(екі|2)\s*есе\s*(арт|көбей|өс|жоғар|үлкен)/i.test(sent)) {
      return { factor: 2, label: "екі есе артты (× 2)" };
    }
    if (/(үш|3)\s*есе\s*(арт|көбей|өс|жоғар|үлкен)/i.test(sent)) {
      return { factor: 3, label: "үш есе артты (× 3)" };
    }
    if (/(төрт|4)\s*есе\s*(арт|көбей|өс|жоғар|үлкен)/i.test(sent)) {
      return { factor: 4, label: "төрт есе артты (× 4)" };
    }
  }
  return null;
}

/**
 * Есептің шартын толық талдап, ІШКІ есептеуді орындайды.
 * ЕШҚАШАН expectedValue мәнін оқушыға тікелей жіберме!
 */
export function parseAndSolveInternally(rawText: string): ParsedProblem {
  const norm = normalizeKazakhMathText(rawText);
  const lower = norm.toLowerCase();
  const modifiers: string[] = [];

  // 1) Жылдамдықты түрлендіру: "72 км/сағ жылдамдықты м/с-қа айналдыр"
  const speedConv = norm.match(/(-?\d+(?:\.\d+)?)\s*(км\/сағ|км\/ч|km\/h|м\/с|m\/s).{0,40}(м\/с|m\/s|км\/сағ|км\/ч|km\/h)/i);
  if (speedConv) {
    const val = Number(speedConv[1]);
    const fromU = normalizeUnit(speedConv[2]);
    const toU = normalizeUnit(speedConv[3]);
    const factor = convertUnitFactor(fromU, toU);
    if (factor !== null) {
      const expected = Number((val * factor).toPrecision(10));
      return {
        kind: "speed_convert",
        subject: "Физика",
        topic: "Жылдамдық өлшем бірліктерін түрлендіру",
        formula: fromU === "км/сағ" ? "v (м/с) = v (км/сағ) ÷ 3,6" : "v (км/сағ) = v (м/с) × 3,6",
        given: [{ symbol: "v", label: "Жылдамдық", value: val, unit: fromU, siValue: expected, siUnit: toU }],
        targetSymbol: "v",
        targetLabel: `Жылдамдық (${toU})`,
        expectedUnit: toU,
        expectedValue: expected,
        substitutedExpression: fromU === "км/сағ" ? `${val} ÷ 3,6` : `${val} × 3,6`,
        safeHintFormula: fromU === "км/сағ" ? "1 км = 1000 м, 1 сағ = 3600 с → 1000/3600 = 1/3,6" : "1 м/с = 3,6 км/сағ",
        conceptExplanation:
          "Жылдамдық дененің бірлік уақытта қанша жол жүргенін көрсетеді. 1 километрде 1000 метр, ал 1 сағатта 3600 секунд бар.",
        realLifeExample: "Автокөліктің спидометрі жылдамдықты км/сағ-пен көрсетеді, ал физика есептерінде көбіне м/с қажет.",
        stepsTemplate: [
          "1) Қашықтықты метрге ауыстыр (× 1000).",
          "2) Уақытты секундқа ауыстыр (1 сағат = 3600 с).",
          `3) Қысқаша тәсіл: ${fromU === "км/сағ" ? "км/сағ мәнін 3,6-ға бөл" : "м/с мәнін 3,6-ға көбейт"}.`,
        ],
        finalStudentPrompt: `Енді ${fromU === "км/сағ" ? `${val} ÷ 3,6` : `${val} × 3,6`} амалын орындап, нәтижені ${toU} өлшем бірлігімен жаз.`,
        rawProblem: rawText,
        modifiers,
        fullyParsed: true,
        commonWrongValues: [
          {
            value: fromU === "км/сағ" ? val * 3.6 : val / 3.6,
            category: "Амалды қате қолдану",
            feedback:
              fromU === "км/сағ"
                ? "Сен 3,6-ға көбейтіп жібердің. км/сағ-тан м/с-қа өткенде сан кішірейеді, сондықтан 3,6-ға бөлеміз."
                : "Сен 3,6-ға бөліп жібердің. м/с-тан км/сағ-қа өткенде сан үлкейеді, сондықтан 3,6-ға көбейтеміз.",
          },
          {
            value: val * 1000,
            category: "Өлшем бірлігін түрлендірмеу",
            feedback: "Километрді метрге ауыстырдың, бірақ сағатты 3600 секундқа бөлуді ұмыттың.",
          },
        ],
      };
    }
  }

  // 2) Тығыздық: "Массасы 540 г, көлемі 200 см³. Тығыздығын кг/м³ түрінде тап."
  if (/тығыздық|тығыздығ|плотность/i.test(lower)) {
    const mMatch = norm.match(/(-?\d+(?:\.\d+)?)\s*(кг|г|т|kg|g|t)(?![a-zа-я/])/i);
    const vMatch = norm.match(/(-?\d+(?:\.\d+)?)\s*(см\^?3|см³|cm\^?3|cm³|м\^?3|м³|m\^?3|m³|л|мл)/i);
    if (mMatch && vMatch) {
      const mVal = Number(mMatch[1]);
      const mUnit = normalizeUnit(mMatch[2]);
      const vVal = Number(vMatch[1]);
      const vUnit = normalizeUnit(vMatch[2]);
      const mSi = mVal * (convertUnitFactor(mUnit, "кг") ?? 1);
      const vSi = vVal * (convertUnitFactor(vUnit, "м³") ?? 1);
      const wantsKgM3 = /кг\/м|kg\/m/i.test(lower) || (!/г\/см|g\/cm/i.test(lower));
      const expected = wantsKgM3
        ? Number((mSi / vSi).toPrecision(10))
        : Number(((mSi * 1000) / (vSi * 1e6)).toPrecision(10));
      const expectedUnit = wantsKgM3 ? "кг/м³" : "г/см³";
      const wrongNoConvert = Number((mVal / vVal).toPrecision(10));

      return {
        kind: "density",
        subject: "Физика",
        topic: "Заттың тығыздығы",
        formula: "ρ = m / V",
        given: [
          { symbol: "m", label: "Масса", value: mVal, unit: mUnit, siValue: mSi, siUnit: "кг" },
          { symbol: "V", label: "Көлем", value: vVal, unit: vUnit, siValue: vSi, siUnit: "м³" },
        ],
        targetSymbol: "ρ",
        targetLabel: "Тығыздық",
        expectedUnit,
        expectedValue: expected,
        substitutedExpression: wantsKgM3 ? `${mSi} / ${vSi}` : `${mVal} / ${vVal}`,
        conceptExplanation:
          "Тығыздық — заттың бірлік көлемінде қанша масса барын көрсететін шама. Бірдей көлемдегі темір ағаштан ауыр, себебі темірдің тығыздығы жоғары.",
        realLifeExample: "Су мен майды араластырсаң, тығыздығы аз май бетіне қалқып шығады.",
        stepsTemplate: [
          `1) Массаны ХБЖ-ға (кг) ауыстыр: ${mVal} ${mUnit} = ${mSi} кг.`,
          `2) Көлемді ХБЖ-ға (м³) ауыстыр: ${vVal} ${vUnit} = ${vSi} м³ (еске сақта: 1 м³ = 1 000 000 см³!).`,
          `3) Формулаға қой: ρ = m / V.`,
        ],
        finalStudentPrompt: wantsKgM3
          ? `Енді ХБЖ бірлігіндегі массаны (${mSi} кг) көлемге (${vSi} м³) бөл. Нәтижені кг/м³-пен жаз.`
          : `Енді массаны көлемге бөліп, нәтижені г/см³-пен жаз.`,
        rawProblem: rawText,
        modifiers,
        fullyParsed: true,
        commonWrongValues: wantsKgM3
          ? [
              {
                value: wrongNoConvert,
                category: "Өлшем бірлігін түрлендірмеу",
                feedback: `Сен г/см³ мәнін таптың, бірақ есепте кг/м³ сұралған. Есіңде болсын: 1 г/см³ = 1000 кг/м³! Сондықтан ${wrongNoConvert} санын 1000-ға көбейту керек.`,
              },
              {
                value: mSi / vVal,
                category: "Өлшем бірлігін түрлендірмеу",
                feedback: "Массаны кг-ға ауыстырдың, бірақ көлемді см³-тан м³-қа ауыстыруды ұмыттың (1 см³ = 0,000001 м³).",
              },
            ]
          : [],
        intermediateValues: wantsKgM3
          ? [
              {
                value: mSi,
                feedback: `Массаны дұрыс ХБЖ-ға (кг) ауыстырдың! Енді көлемді де м³-қа ауыстырып (${vSi} м³), ρ = m / V амалын орында.`,
              },
            ]
          : [],
      };
    }
  }

  // 2.5) Ньютонның 2-заңы: "Массасы 2 кг денеге 10 Н күш әсер етеді. Үдеуін тап."
  const hasNewtonCtx =
    /(үдеу|күш|ньютон|f\s*=\s*m\s*a|f\s*=\s*\d|a\s*=\s*\d)/i.test(lower) &&
    /(\d+(?:\.\d+)?)\s*(кг|г|т|kg|g|кн|н|kn|n)(?![a-zа-я/])/i.test(norm);
  if (hasNewtonCtx) {
    const mMatch = norm.match(/(?:масса[а-яәғқңөұүһі]*|m\s*=?)\s*(-?\d+(?:\.\d+)?)\s*(кг|г|т|kg|g)/i) || norm.match(/(-?\d+(?:\.\d+)?)\s*(кг|г|т|kg|g)(?![a-zа-я/])/i);
    const fMatch = norm.match(/(?:күш[а-яәғқңөұүһі]*|f\s*=?)\s*(-?\d+(?:\.\d+)?)\s*(кн|н|kn|n)/i) || norm.match(/(-?\d+(?:\.\d+)?)\s*(кн|н|kn|n)(?![a-zа-я/])/i);
    if (mMatch && fMatch) {
      const mVal = Number(mMatch[1]);
      const mUnit = normalizeUnit(mMatch[2]);
      const fVal = Number(fMatch[1]);
      const fUnitRaw = fMatch[2].toLowerCase();
      const fSi = fUnitRaw === "кн" || fUnitRaw === "kn" ? fVal * 1000 : fVal;
      const mSi = mVal * (convertUnitFactor(mUnit, "кг") ?? 1);
      if (mSi > 0) {
        const expectedA = Number((fSi / mSi).toPrecision(10));
        return {
          kind: "newton_accel",
          subject: "Физика",
          topic: "Ньютонның екінші заңы (F = ma)",
          formula: "F = m × a   →   a = F / m",
          given: [
            { symbol: "m", label: "Масса", value: mVal, unit: mUnit, siValue: mSi, siUnit: "кг" },
            { symbol: "F", label: "Күш", value: fVal, unit: fUnitRaw === "кн" || fUnitRaw === "kn" ? "кН" : "Н", siValue: fSi, siUnit: "Н" },
          ],
          targetSymbol: "a",
          targetLabel: "Үдеу",
          expectedUnit: "м/с²",
          expectedValue: expectedA,
          substitutedExpression: `a = ${fSi} / ${mSi}`,
          conceptExplanation:
            "Ньютонның екінші заңы бойынша дененің үдеуі түсірілген күшке тура пропорционал, ал дененің массасына кері пропорционал.",
          realLifeExample: "Бірдей күшпен бос арбаны итерсек, ол ауыр арбаға қарағанда тезірек үдеу алады.",
          stepsTemplate: [
            `1) Берілген шамаларды ХБЖ-ға келтір: F = ${fSi} Н, m = ${mSi} кг.`,
            "2) F = m × a формуласынан үдеуді өрнекте: a = F / m.",
            `3) Сандарды орнына қой: a = ${fSi} / ${mSi}.`,
          ],
          finalStudentPrompt: `Енді F = m × a формуласынан a шамасын тауып, нәтижені м/с² өлшем бірлігімен жаз.`,
          rawProblem: rawText,
          modifiers,
          fullyParsed: true,
          commonWrongValues: [
            {
              value: Number((fSi * mSi).toPrecision(10)),
              category: "Формуланы қате таңдау",
              feedback: "Сен берілген шамаларды дұрыс анықтадың. Енді F = ma формуласынан a шамасын жеке шығарғанда, массаны көбейтеміз бе, әлде бөлеміз бе?",
            },
            {
              value: Number((mSi / fSi).toPrecision(10)),
              category: "Шамалардың орнын ауыстыру",
              feedback: "Сен массаны күшке бөліп жібердің. a = F / m формуласында күш алымда, масса бөлімде тұрады.",
            },
          ],
        };
      }
    }
  }

  // 3) Ом заңы (ток күші / кернеу / кедергі — "екі есе кемісе" сияқты модификаторлармен!)
  const hasOhmContext =
    /ом заң|ток күші|кернеу|кедергі|\bu\s*=|\bi\s*=|\br\s*=|вольт|ампер|\bом\b/i.test(lower) &&
    !/кернеулік/i.test(lower);

  if (hasOhmContext) {
    const uMatch =
      norm.match(/(?:кернеу[а-яәғқңөұүһі]*|u\s*=?)\s*(-?\d+(?:\.\d+)?)\s*(кв|мв|в|kv|mv|v)?/i) ||
      norm.match(/(-?\d+(?:\.\d+)?)\s*(кв|мв|в|kv|mv|v)(?![a-zа-я/])/i);
    const rMatch =
      norm.match(/(?:кедергі[а-яәғқңөұүһі]*|r\s*=?)\s*(-?\d+(?:\.\d+)?)\s*(ком|ом|kohm|ohm)?/i) ||
      norm.match(/(-?\d+(?:\.\d+)?)\s*(ком|ом|kohm|ohm)(?![a-zа-я/])/i);
    const iMatch =
      norm.match(/(?:ток\s*күші[а-яәғқңөұүһі]*|ток[а-яәғқңөұүһі]*|i\s*=?)?\s*(-?\d+(?:\.\d+)?)\s*(ма|а|ma|a)(?![a-zа-я/])/i);

    let U = uMatch ? Number(uMatch[1]) * (convertUnitFactor(uMatch[2] || "В", "В") ?? 1) : undefined;
    let R = rMatch ? Number(rMatch[1]) * (convertUnitFactor(rMatch[2] || "Ом", "Ом") ?? 1) : undefined;
    let I = iMatch ? Number(iMatch[1]) * (convertUnitFactor(iMatch[2] || "А", "А") ?? 1) : undefined;

    const uBase = U;
    const rBase = R;
    const uMod = detectMultiplierModifier(lower, /кернеу/i);
    const rMod = detectMultiplierModifier(lower, /кедергі/i);
    if (U !== undefined && uMod) {
      U = Number((U * uMod.factor).toPrecision(10));
      modifiers.push(`Кернеу ${uMod.label}`);
    }
    if (R !== undefined && rMod) {
      R = Number((R * rMod.factor).toPrecision(10));
      modifiers.push(`Кедергі ${rMod.label}`);
    }

    // Қай шама ізделіп тұр?
    const asksVoltage = /кернеу(?:ді|ін|і)?\s*(?:тап|есепте|қандай|неге\s*тең)/i.test(lower) || (U === undefined && I !== undefined && R !== undefined);
    const asksResistance = /кедергі(?:ді|ні|сін|сі)?\s*(?:тап|есепте|қандай|неге\s*тең)/i.test(lower) || (R === undefined && U !== undefined && I !== undefined);

    if (asksVoltage && I !== undefined && R !== undefined) {
      const expected = Number((I * R).toPrecision(10));
      return {
        kind: "ohm_voltage",
        subject: "Физика",
        topic: "Ом заңы (кернеуді табу)",
        formula: "U = I × R",
        given: [
          { symbol: "I", label: "Ток күші", value: I, unit: "А", siValue: I, siUnit: "А" },
          { symbol: "R", label: "Кедергі", value: R, unit: "Ом", siValue: R, siUnit: "Ом" },
        ],
        targetSymbol: "U",
        targetLabel: "Кернеу",
        expectedUnit: "В",
        alternateUnits: [
          { unit: "мВ", factorFromExpected: 1000 },
          { unit: "кВ", factorFromExpected: 0.001 },
        ],
        expectedValue: expected,
        substitutedExpression: `U = ${I} × ${R}`,
        conceptExplanation:
          "Кернеу — зарядтарды тізбек бойымен қозғалысқа келтіретін «электр қысымы». Ом заңы I = U / R формуласынан U шамасын өрнектесек, U = I × R шығады.",
        realLifeExample: "Тар құбырдан (үлкен кедергі) көбірек су (үлкен ток) өткізу үшін қысым (кернеу) соғұрлым жоғары болуы керек.",
        stepsTemplate: [
          `1) Берілгені: I = ${I} А, R = ${R} Ом.`,
          "2) Формула: U = I × R.",
          `3) Сандарды орнына қой: U = ${I} × ${R}.`,
        ],
        finalStudentPrompt: `Енді ${I} санын ${R} санына көбейтіп, кернеуді вольтпен (В) жаз.`,
        rawProblem: rawText,
        modifiers,
        fullyParsed: true,
        commonWrongValues: [
          {
            value: I / R,
            category: "Формуланы қате таңдау",
            feedback: "Сен бөлу амалын қолдандың. Кернеуді тапқанда I = U / R формуласынан U = I × R шығады, сондықтан ток күшін кедергіге көбейтеміз.",
          },
          {
            value: R / I,
            category: "Шамалардың орнын ауыстыру",
            feedback: "Кернеу кедергіні токқа бөлу арқылы емес, оларды көбейту арқылы табылады: U = I × R.",
          },
        ],
      };
    }

    if (asksResistance && U !== undefined && I !== undefined && I !== 0) {
      const expected = Number((U / I).toPrecision(10));
      return {
        kind: "ohm_resistance",
        subject: "Физика",
        topic: "Ом заңы (кедергіні табу)",
        formula: "R = U / I",
        given: [
          { symbol: "U", label: "Кернеу", value: U, unit: "В", siValue: U, siUnit: "В" },
          { symbol: "I", label: "Ток күші", value: I, unit: "А", siValue: I, siUnit: "А" },
        ],
        targetSymbol: "R",
        targetLabel: "Кедергі",
        expectedUnit: "Ом",
        expectedValue: expected,
        substitutedExpression: `R = ${U} / ${I}`,
        conceptExplanation: "Кедергі өткізгіштің электр тогының өтуіне қаншалықты қарсыласатынын көрсетеді.",
        realLifeExample: "Жіңішке әрі ұзын сымда зарядтарға өту қиын — оның кедергісі үлкен.",
        stepsTemplate: [
          `1) Берілгені: U = ${U} В, I = ${I} А.`,
          "2) Формула: R = U / I.",
          `3) Сандарды орнына қой: R = ${U} / ${I}.`,
        ],
        finalStudentPrompt: `Енді ${U} санын ${I} санына бөліп, кедергіні Оммен жаз.`,
        rawProblem: rawText,
        modifiers,
        fullyParsed: true,
        commonWrongValues: [
          {
            value: I / U,
            category: "Шамалардың орнын ауыстыру",
            feedback: "Сен алым мен бөлімді ауыстырып алдың: R = U / I формуласында кернеу алымда, ток күші бөлімде тұрады.",
          },
          {
            value: U * I,
            category: "Амалды қате қолдану",
            feedback: "Көбейту арқылы қуат табылады (P = U × I). Ал кедергіні табу үшін U-ды I-ге бөлеміз.",
          },
        ],
      };
    }

    if (U !== undefined && R !== undefined && R !== 0) {
      const expected = Number((U / R).toPrecision(10));
      const wrongs: Array<{ value: number; category: string; feedback: string }> = [
        {
          value: Number((R / U).toPrecision(10)),
          category: "Шамалардың орнын ауыстыру",
          feedback: `Сен шамалардың орнын ауыстырып алдың. Ом заңында кернеуді кедергіге бөлеміз. Сондықтан алымға ${U}, бөлімге ${R} жазылады.`,
        },
        {
          value: Number((U * R).toPrecision(10)),
          category: "Амалды қате қолдану",
          feedback: "Ток күшін табу үшін кернеу мен кедергіні көбейтпей, кернеуді кедергіге бөлеміз: I = U / R.",
        },
      ];
      if (uMod && uBase !== undefined) {
        wrongs.push({
          value: Number((uBase / R).toPrecision(10)),
          category: "Сұрақты дұрыс түсінбеу",
          feedback: `Сен бастапқы кернеуді (${uBase} В) қолдандың! Есеп шартында «${modifiers.join(", ")}» деген өзгеріс бар. Сондықтан жаңа кернеу U = ${U} В болады.`,
        });
      }
      if (rMod && rBase !== undefined) {
        wrongs.push({
          value: Number((U / rBase).toPrecision(10)),
          category: "Сұрақты дұрыс түсінбеу",
          feedback: `Есеп шартындағы өзгерісті ескеру керек (${modifiers.join(", ")}). Жаңа кедергі R = ${R} Ом болады.`,
        });
      }

      return {
        kind: "ohm_current",
        subject: "Физика",
        topic: "Ом заңы (ток күшін табу)",
        formula: "I = U / R",
        given: [
          {
            symbol: "U",
            label: "Кернеу",
            value: U,
            unit: "В",
            siValue: U,
            siUnit: "В",
            modifierApplied: uMod?.label,
          },
          {
            symbol: "R",
            label: "Кедергі",
            value: R,
            unit: "Ом",
            siValue: R,
            siUnit: "Ом",
            modifierApplied: rMod?.label,
          },
        ],
        targetSymbol: "I",
        targetLabel: "Ток күші",
        expectedUnit: "А",
        alternateUnits: [{ unit: "мА", factorFromExpected: 1000 }],
        expectedValue: expected,
        substitutedExpression: `I = ${U} / ${R}`,
        conceptExplanation:
          "Ток күші өткізгіш арқылы электр зарядының қаншалықты қарқынды өтетінін сипаттайды. Кернеу зарядтардың қозғалуына әсер етеді, ал кедергі қозғалысты тежейді. Кернеу артса, кедергі тұрақты болған кезде ток күші артады.",
        realLifeExample: "Құбырдағы су сияқты: қысым (кернеу) жоғары болса, су (ток) қатты ағады; құбыр тар (кедергі үлкен) болса, су ағыны баяулайды.",
        stepsTemplate: [
          uMod
            ? `1) Шарттағы өзгерісті ескер: бастапқы кернеу ${uBase} В ${uMod.label} → жаңа U = ${U} В.`
            : `1) Берілген кернеу: U = ${U} В.`,
          `2) Кедергі: R = ${R} Ом.`,
          `3) Ом заңына қой: I = U / R = ${U} / ${R}.`,
        ],
        finalStudentPrompt: `Енді ${U} санын ${R} санына бөл. Нәтижені ампермен (А) немесе миллиампермен (мА) жаз.`,
        rawProblem: rawText,
        modifiers,
        fullyParsed: true,
        commonWrongValues: wrongs,
      };
    }
  }

  // 4) Тік төртбұрыштың периметрі мен ені → ауданы
  if (/(тік\s*төртбұрыш|тіктөртбұрыш)/i.test(lower) && /периметр/i.test(lower) && /аудан/i.test(lower)) {
    const pMatch = norm.match(/периметр[а-яәғқңөұүһі]*\s*(?:=\s*)?(\d+(?:\.\d+)?)\s*(мм|см|м|км)?/i);
    const sideMatch = norm.match(/(?:ені|ұзындығ[а-яәғқңөұүһі]*|бір\s*қабырға[а-яәғқңөұүһі]*)\s*(?:=\s*)?(\d+(?:\.\d+)?)\s*(мм|см|м|км)?/i);
    if (pMatch && sideMatch) {
      const P = Number(pMatch[1]);
      const b = Number(sideMatch[1]);
      const u = normalizeUnit(pMatch[2] || sideMatch[2] || "см");
      const a = P / 2 - b;
      if (a > 0) {
        const S = Number((a * b).toPrecision(10));
        return {
          kind: "rect_area_from_perimeter",
          subject: "Геометрия",
          topic: "Тік төртбұрыштың периметрі мен ауданы",
          formula: "P = 2(a + b),   S = a × b",
          given: [
            { symbol: "P", label: "Периметрі", value: P, unit: u, siValue: P, siUnit: u },
            { symbol: "b", label: "Ені", value: b, unit: u, siValue: b, siUnit: u },
          ],
          targetSymbol: "S",
          targetLabel: "Ауданы",
          expectedUnit: u === "см" ? "см²" : u === "м" ? "м²" : `${u}²`,
          expectedValue: S,
          substitutedExpression: `a = ${P}/2 − ${b}, кейін S = a × ${b}`,
          conceptExplanation:
            "Периметр — фигураның барлық қабырғаларының қосындысы. Аудан — ішкі беттің өлшемі, ол ұзындық пен еннің көбейтіндісіне тең.",
          realLifeExample: "Қоршаудың ұзындығы — периметр, ал сол ауладағы газонның көлемі — аудан.",
          stepsTemplate: [
            `1) Алдымен жарты периметрді тап: P / 2 = ${P} / 2 = ${P / 2} ${u}.`,
            `2) Белгісіз ұзындықты тап: a = ${P / 2} − ${b}.`,
            `3) Табылған ұзындықты еніне (${b} ${u}) көбейт: S = a × b.`,
          ],
          finalStudentPrompt: `Енді алдымен ұзындықты тауып, соны еніне (${b} ${u}) көбейт. Ауданды ${u}² түрінде жаз.`,
          rawProblem: rawText,
          modifiers,
          fullyParsed: true,
          commonWrongValues: [
            {
              value: P * b,
              category: "Формуланы қате таңдау",
              feedback: `Сен периметрді (${P}) еніне (${b}) көбейтіп жібердің. Ауданды табу үшін алдымен ұзындықты табу керек: a = P/2 − b, содан кейін ғана S = a × b.`,
            },
            {
              value: (P - b) * b,
              category: "Амалды қате қолдану",
              feedback: "Периметрде екі ұзындық пен екі ен бар! Сондықтан алдымен P-ны 2-ге бөліп, содан кейін b-ны азайту керек.",
            },
          ],
          intermediateValues: [
            {
              value: a,
              feedback: `Жарайсың! Ұзындықты дұрыс таптың (a = ${a} ${u}). Енді соңғы қадам: ауданды табу үшін S = ${a} × ${b} есепте!`,
            },
          ],
        };
      }
    }
  }

  // 5) Кері пайыз: "240 қай санның 15%-ы?"
  const invPctMatch = norm.match(/(-?\d+(?:\.\d+)?)\s*(?:саны\s*)?қай\s*санның\s*(\d+(?:\.\d+)?)\s*(?:%|пайыз)/i);
  if (invPctMatch) {
    const part = Number(invPctMatch[1]);
    const pct = Number(invPctMatch[2]);
    if (pct !== 0) {
      const whole = Number(((part * 100) / pct).toPrecision(10));
      const wrongDirect = Number(((part * pct) / 100).toPrecision(10));
      const onePercent = Number((part / pct).toPrecision(10));
      return {
        kind: "percent_inverse",
        subject: "Математика",
        topic: "Пайыз бойынша толық санды табу (кері пайыз)",
        formula: "Толық сан = (Бөлік ÷ Пайыз) × 100",
        given: [
          { symbol: "b", label: "Берілген бөлік", value: part, unit: "", siValue: part, siUnit: "" },
          { symbol: "p", label: "Оның пайызы", value: pct, unit: "%", siValue: pct, siUnit: "%" },
        ],
        targetSymbol: "x",
        targetLabel: "Толық сан (100%)",
        expectedUnit: "",
        expectedValue: whole,
        substitutedExpression: `(${part} ÷ ${pct}) × 100`,
        conceptExplanation:
          "Бұл — кері пайыз есебі! Мұнда берілген сан бүтіннің 100%-ы емес, тек белгілі бір пайызға тең бөлігі. Біз толық 100%-ды іздеп отырмыз.",
        realLifeExample: "Дүкенде 15% жеңілдік 240 теңге болса, заттың толық бағасы 240-тан әлдеқайда үлкен болады.",
        stepsTemplate: [
          `1) Алдымен 1%-ға қанша сан келетінін тап: ${part} ÷ ${pct}.`,
          "2) Толық сан — 100% болғандықтан, нәтижені 100-ге көбейт.",
        ],
        finalStudentPrompt: `Енді (${part} ÷ ${pct}) × 100 өрнегін есептеп, толық санды жаз.`,
        rawProblem: rawText,
        modifiers,
        fullyParsed: true,
        commonWrongValues: [
          {
            value: wrongDirect,
            category: "Амалды қате қолдану",
            feedback: `Сен ${part} санының ${pct}%-ын таптың! Ал есепте ${part} — бүтіннің ${pct}% бөлігі екені айтылған. Сондықтан ${part}-ты ${pct}-ге бөліп, 100-ге көбейту керек.`,
          },
        ],
        intermediateValues: [
          {
            value: onePercent,
            feedback: `Керемет! 1%-ға тең бөлікті дұрыс таптың (${onePercent}). Бізге толық 100% қажет — енді ${onePercent} × 100 есепте!`,
          },
        ],
      };
    }
  }

  // 6) Тікелей пайыз: "240 санының 15%-ын тап" немесе "15-тің 20 пайызы"
  const pctKk = norm.match(
    /(-?\d+(?:\.\d+)?)\s*(?:[-–]?(?:тің|тың|дің|дың|нің|ның|санының))?\s+(\d+(?:\.\d+)?)\s*(?:пайыз[ыа]?|%)/i
  );
  const pctRu = norm.match(/(\d+(?:\.\d+)?)\s*(?:%|процент[а-яё]*)\s*(?:от|of)\s*(-?\d+(?:\.\d+)?)/i);
  if (pctKk || pctRu) {
    const base = pctKk ? Number(pctKk[1]) : Number(pctRu![2]);
    const pct = pctKk ? Number(pctKk[2]) : Number(pctRu![1]);
    const computed = Number(((base * pct) / 100).toPrecision(10));
    const onePct = Number((base / 100).toPrecision(10));
    return {
      kind: "percent_of",
      subject: "Математика",
      topic: "Санның пайызын табу",
      formula: "Бөлік = (Сан ÷ 100) × Пайыз",
      given: [
        { symbol: "N", label: "Толық сан", value: base, unit: "", siValue: base, siUnit: "" },
        { symbol: "p", label: "Пайыз мөлшері", value: pct, unit: "%", siValue: pct, siUnit: "%" },
      ],
      targetSymbol: "B",
      targetLabel: "Пайызға сәйкес сан",
      expectedUnit: "",
      expectedValue: computed,
      substitutedExpression: `(${base} ÷ 100) × ${pct}`,
      conceptExplanation:
        "Пайыз (%) — кез келген бүтін санның жүзден бір бөлігі. Сондықтан алдымен 1%-ды тауып, содан кейін керекті пайыз санына көбейтеміз.",
      realLifeExample: "Телефон заряды 100 тең бөлікке бөлінген: 15% заряд дегеніміз — 100 бөліктің 15-і.",
      stepsTemplate: [
        `1) 1%-ды табу үшін толық санды 100-ге бөл: ${base} ÷ 100 = ${onePct}.`,
        `2) Бізге ${pct}% керек, сондықтан ${onePct} санын ${pct}-ге көбейт.`,
      ],
      finalStudentPrompt: `Енді ${onePct} × ${pct} өрнегін есептеп, нәтижесін жаз.`,
      rawProblem: rawText,
      modifiers,
      fullyParsed: true,
      intermediateValues: [
        {
          value: onePct,
          feedback: `Бір пайызын дұрыс таптың! Бізге осындай ${pct} бөлік қажет. Енді ${onePct} × ${pct} өрнегін есепте.`,
        },
      ],
      commonWrongValues: [
        {
          value: base - pct,
          category: "Амалды қате қолдану",
          feedback: `Сен ${base} санынан ${pct}-ті азайттың. Пайыз жүзден алынған үлесті білдіреді. Сондықтан алдымен ${base}-ты 100-ге бөлеміз.`,
        },
        {
          value: pct,
          category: "Сұрақты дұрыс түсінбеу",
          feedback: `Бұл есепте ${pct} — пайыздың мөлшері. Біз сол пайызға сәйкес келетін санды іздеп отырмыз.`,
        },
        {
          value: base + pct,
          category: "Амалды қате қолдану",
          feedback: "Пайыз табу үшін сандарды қоспаймыз: алдымен 100-ге бөліп, сосын пайыз мөлшеріне көбейтеміз.",
        },
      ],
    };
  }

  // 7) Сызықтық теңдеу: "3x + 6 = 21 − x", "3x + 1 = 2", "2x = 8"
  const eqCandidate = norm.replace(/теңдеуді?\s*шеш:?/i, "").replace(/шеш:?/i, "").trim();
  const eqSplit = eqCandidate.match(/^([^=]+)=([^=]+)$/);
  if (eqSplit && /[xх]/i.test(eqCandidate) && !/кернеу|кедергі|ток|u\s*=|i\s*=|r\s*=/i.test(lower)) {
    const left = solveLinearEquationSide(eqSplit[1]);
    const right = solveLinearEquationSide(eqSplit[2]);
    if (left && right) {
      const aNet = left.coeffX - right.coeffX;
      const bNet = right.constant - left.constant;
      if (Math.abs(aNet) > 1e-12) {
        const expected = Number((bNet / aNet).toPrecision(10));
        const isIntegers = Number.isInteger(bNet) && Number.isInteger(aNet);
        const g = isIntegers ? gcd(bNet, aNet) : 1;
        const fracNum = isIntegers ? (aNet < 0 ? -bNet / g : bNet / g) : undefined;
        const fracDen = isIntegers ? Math.abs(aNet / g) : undefined;

        const wrongs: Array<{ value: number; category: string; feedback: string }> = [];
        // Таңба қатесі: оң жақтағы x-ті теріс таңбамен ауыстырмай қателесу
        if (right.coeffX !== 0 && Math.abs(left.coeffX + right.coeffX) > 1e-9) {
          wrongs.push({
            value: Number((bNet / (left.coeffX + right.coeffX)).toPrecision(10)),
            category: "Таңба қатесі",
            feedback: "Теңдіктің бір жағынан екінші жағына мүшені көшіргенде оның таңбасы қарама-қарсыға ауысады! (−x сол жаққа +x болып өтеді.)",
          });
        }
        // Бос мүше таңбасын ауыстырмау
        if (Math.abs(aNet) > 1e-9 && left.constant !== 0) {
          wrongs.push({
            value: Number(((right.constant + left.constant) / aNet).toPrecision(10)),
            category: "Таңба қатесі",
            feedback: "Санды теңдіктің оң жағына көшіргенде таңбасын ауыстыруды ұмыттың (+ сан − болып, − сан + болып өтеді).",
          });
        }
        // 3x + 6 = 21 - x -> 5 (x-ті оң жақта мүлде ескермеу)
        if (right.coeffX !== 0 && left.coeffX !== 0) {
          wrongs.push({
            value: Number((bNet / left.coeffX).toPrecision(10)),
            category: "Таңба қатесі",
            feedback: "Оң жақтағы белгісіз мүшені сол жаққа жинауды ұмытып кеттің! Алдымен барлық x-ті бір жаққа, сандарды екінші жаққа ауыстыр.",
          });
        }

        return {
          kind: "linear_equation",
          subject: "Алгебра",
          topic: "Сызықтық теңдеулерді шешу",
          formula: "ax + b = cx + d  →  (a − c)x = d − b",
          given: [],
          targetSymbol: "x",
          targetLabel: "Теңдеу түбірі (x)",
          expectedUnit: "",
          expectedValue: expected,
          exactFraction: fracNum !== undefined && fracDen !== undefined && fracDen > 1 ? { num: fracNum, den: fracDen } : undefined,
          substitutedExpression: `${aNet}x = ${bNet}`,
          conceptExplanation:
            "Сызықтық теңдеу — таразы сияқты: теңдіктің екі жағы әрдайым тепе-тең болуы керек. Белгісіз x мүшелерін сол жаққа, жай сандарды оң жаққа таңбасын ауыстырып жинаймыз.",
          realLifeExample: "Таразының екі табағынан бірдей салмақ алсақ, тепе-теңдік сақталады.",
          stepsTemplate: [
            "1) Барлық x бар мүшелерді сол жаққа көшір (таңбасы қарама-қарсыға ауысады!).",
            "2) Барлық жай сандарды оң жаққа көшір (таңбасын ауыстыр!).",
            `3) Ұқсас мүшелерді біріктір: ${aNet}x = ${bNet}.`,
            `4) Екі жағын ${aNet}-ке бөл.`,
          ],
          finalStudentPrompt: `Енді ${bNet} санын ${aNet} санына бөл. Жауабыңды жай бөлшекпен де, ондық бөлшекпен де жаза аласың.`,
          rawProblem: rawText,
          modifiers,
          fullyParsed: true,
          commonWrongValues: wrongs,
        };
      }
    }
  }

  // 8) Жалпы өлшем бірліктерін түрлендіру (мыс: "200 грамм кг қанша болады")
  const unitConv = norm.match(
    /(-?\d+(?:\.\d+)?)\s*(грамм|кг|г|т|см|мм|м|км|ма|а|мв|кв|в|ком|ом|см\^?3|м\^?3|см³|м³|л|мл)\b.{0,30}\b(кг|г|т|см|мм|м|км|ма|а|мв|кв|в|ком|ом|см\^?3|м\^?3|см³|м³|л|мл)\b/i
  );
  if (unitConv) {
    const val = Number(unitConv[1]);
    const fromU = normalizeUnit(unitConv[2]);
    const toU = normalizeUnit(unitConv[3]);
    const factor = convertUnitFactor(fromU, toU);
    if (factor !== null && fromU !== toU) {
      const expected = Number((val * factor).toPrecision(10));
      return {
        kind: "unit_convert",
        subject: "Физика",
        topic: "Өлшем бірліктерін түрлендіру",
        formula: factor >= 1 ? `1 ${fromU} = ${factor} ${toU}` : `1 ${toU} = ${Number((1 / factor).toPrecision(8))} ${fromU}`,
        given: [{ symbol: "x", label: "Берілген мән", value: val, unit: fromU, siValue: expected, siUnit: toU }],
        targetSymbol: "x",
        targetLabel: `Мәні (${toU})`,
        expectedUnit: toU,
        expectedValue: expected,
        substitutedExpression: factor >= 1 ? `${val} × ${factor}` : `${val} ÷ ${Number((1 / factor).toPrecision(8))}`,
        conceptExplanation: "Өлшем бірлігін ауыстырғанда шаманың нақты мөлшері өзгермейді — тек өлшеу масштабы өзгереді.",
        realLifeExample: "1000 грамдық қант пен 1 кг қант — дәл бірдей салмақ.",
        stepsTemplate: [
          `1) Қатынасты еске түсір: ${factor >= 1 ? `1 ${fromU} = ${factor} ${toU}` : `1 ${toU} = ${Number((1 / factor).toPrecision(8))} ${fromU}`}.`,
          `2) Көбейту не бөлуді таңда: ${factor >= 1 ? "кіші бірлікке өтеміз → көбейтеміз" : "үлкен бірлікке өтеміз → бөлеміз"}.`,
        ],
        finalStudentPrompt: `Енді амалды орындап, нәтижені ${toU} өлшем бірлігімен жаз.`,
        rawProblem: rawText,
        modifiers,
        fullyParsed: true,
        commonWrongValues: [
          {
            value: Number((val / factor).toPrecision(10)),
            category: "Амалды қате қолдану",
            feedback: factor < 1 ? "Үлкен өлшем бірлігіне өткенде сан кішірейеді — көбейтпей, бөлу керек!" : "Кіші өлшем бірлігіне өткенде сан үлкейеді — бөлмей, көбейту керек!",
          },
        ],
      };
    }
  }

  // 9) Таза арифметикалық өрнек (мыс: "20 / 0.1", "240 * 0.15")
  const cleanArith = norm.replace(/[^\d+\-*/^().\s]/g, "").trim();
  if (
    cleanArith.length >= 3 &&
    /[+\-*/^]/.test(cleanArith) &&
    cleanArith.replace(/\s+/g, "").length >= norm.replace(/\s+/g, "").replace(/[=?]/g, "").length * 0.65
  ) {
    try {
      const val = safeEvaluateArithmetic(cleanArith);
      return {
        kind: "arithmetic",
        subject: "Математика",
        topic: "Арифметикалық өрнекті есептеу",
        formula: "Амалдар реті: ( ) → дәреже → × / ÷ → + / −",
        given: [],
        targetSymbol: "нәтиже",
        targetLabel: "Өрнек мәні",
        expectedUnit: "",
        expectedValue: val,
        substitutedExpression: cleanArith,
        conceptExplanation: "Өрнекті дұрыс есептеу үшін амалдардың орындалу ретін сақтау маңызды: алдымен жақша іші, кейін көбейту мен бөлу, соңында қосу мен азайту.",
        realLifeExample: "Дүкенде алдымен бағаны дана санына көбейтіп, соңында бәрін қосамыз.",
        stepsTemplate: ["1) Өрнектегі амалдардың ретін белгіле.", "2) Әр амалды ретімен орында."],
        finalStudentPrompt: `Енді «${cleanArith}» өрнегін өзің есептеп, жауабын жаз.`,
        rawProblem: rawText,
        modifiers,
        fullyParsed: true,
      };
    } catch {
      // Fall through to unknown
    }
  }

  return {
    kind: "unknown",
    subject: "Жалпы",
    topic: "",
    formula: "",
    given: [],
    targetSymbol: "",
    targetLabel: "",
    expectedUnit: "",
    stepsTemplate: [],
    conceptExplanation: "",
    realLifeExample: "",
    finalStudentPrompt: "",
    rawProblem: rawText,
    modifiers,
    fullyParsed: false,
  };
}
