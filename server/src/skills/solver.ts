import type { SkillToolDefinition } from "./explainer.js";

export const solverTool: SkillToolDefinition = {
  type: "function",
  function: {
    name: "verify_math_with_code",
    description:
      "Есепші скиллі: математикалық өрнекті, пайызды (мысалы '15-тің 20 пайызы' немесе '20% от 15') немесе сызықтық теңдеуді (мысалы '2x + 6 = 14') НАҚТЫ КОДПЕН есептейді және баланың жауабын тексереді. Баланың жауабын бағаламас бұрын міндетті түрде осы құралды шақыр!",
    parameters: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description:
            "Тексерілетін өрнек не есеп (мыс: '15 * 20 / 100', '15-тің 20 пайызы', '20% от 15', '2x + 6 = 14').",
        },
        studentAnswer: {
          type: "string",
          description: "Баланың айтқан жауабы (бар болса, мысалы '1000' немесе 'x=4').",
        },
      },
      required: ["expression"],
    },
  },
};

export interface SolverResult {
  skill: "Есепші";
  ok: boolean;
  normalizedExpression: string;
  computedValue?: number;
  computedLabel?: string;
  studentAnswerNumber?: number;
  isStudentCorrect?: boolean;
  steps?: string[];
  error?: string;
}

/**
 * Қауіпсіз рекурсивті өрнек есептегіш (eval / new Function мүлде ҚОЛДАНЫЛМАЙДЫ).
 * +, -, *, /, ^, жақшалар және ондық сандарды қолдайды.
 */
export function safeEvaluateArithmetic(raw: string): number {
  const s = raw
    .replace(/,/g, ".")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/\s+/g, "");

  if (!/^[0-9+\-*/^().]+$/.test(s) || s.length === 0) {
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
        if (Math.abs(right) < 1e-12) throw new Error("Нөлге бөлу мүмкін емес.");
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
    if (pos === start) throw new Error("Сан күтілді.");
    const num = Number(s.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error("Жарамсыз сан.");
    return num;
  }

  const result = parseExpression();
  if (pos !== s.length) throw new Error("Өрнек соңында артық таңбалар бар.");
  if (!Number.isFinite(result)) throw new Error("Шексіз нәтиже.");
  return Number(result.toFixed(6));
}

function parseStudentNumeric(ans: string): number | undefined {
  const cleaned = ans.replace(/,/g, ".").match(/-?\d+(?:\.\d+)?/);
  if (!cleaned) return undefined;
  const val = Number(cleaned[0]);
  return Number.isFinite(val) ? val : undefined;
}

export function executeSolverSkill(args: {
  expression: string;
  studentAnswer?: string;
}): SolverResult {
  const text = args.expression.trim().replace(/,/g, ".");
  const studentNum = args.studentAnswer ? parseStudentNumeric(args.studentAnswer) : undefined;

  // 1) Қазақша пайыз: "15-тің 20 пайызы", "15-тен 20%", "15 санының 20 пайызы"
  const kkPercent = text.match(
    /(-?\d+(?:\.\d+)?)\s*(?:[-–]?(?:тің|тың|дің|дың|нің|ның|санының))?\s+(\d+(?:\.\d+)?)\s*(?:пайыз[ыа]?|%)/i
  );
  if (kkPercent) {
    const base = Number(kkPercent[1]);
    const pct = Number(kkPercent[2]);
    const computed = Number(((base * pct) / 100).toFixed(6));
    const isCorrect = studentNum !== undefined ? Math.abs(studentNum - computed) < 1e-6 : undefined;
    return {
      skill: "Есепші",
      ok: true,
      normalizedExpression: `${base} * ${pct} / 100`,
      computedValue: computed,
      computedLabel: `${base} санының ${pct}% = ${computed}`,
      studentAnswerNumber: studentNum,
      isStudentCorrect: isCorrect,
      steps: [
        `1) ${pct}%-ды бөлшек не ондық түрге ауыстыр: ${pct} / 100 = ${pct / 100}`,
        `2) Бастапқы санға көбейт: ${base} × ${pct / 100} = ${computed}`,
      ],
    };
  }

  // 2) Орысша / ағылшынша пайыз: "20% от 15", "20% of 15"
  const ruPercent = text.match(/(\d+(?:\.\d+)?)\s*(?:%|процент\w*)\s*(?:от|of)\s*(-?\d+(?:\.\d+)?)/i);
  if (ruPercent) {
    const pct = Number(ruPercent[1]);
    const base = Number(ruPercent[2]);
    const computed = Number(((base * pct) / 100).toFixed(6));
    const isCorrect = studentNum !== undefined ? Math.abs(studentNum - computed) < 1e-6 : undefined;
    return {
      skill: "Есепші",
      ok: true,
      normalizedExpression: `${base} * ${pct} / 100`,
      computedValue: computed,
      computedLabel: `${pct}% от ${base} = ${computed}`,
      studentAnswerNumber: studentNum,
      isStudentCorrect: isCorrect,
      steps: [
        `1) ${pct}% = ${pct} / 100 = ${pct / 100}`,
        `2) ${base} × ${pct / 100} = ${computed}`,
      ],
    };
  }

  // 3) Қарапайым сызықтық теңдеу: "ax + b = c" немесе "x - 5 = 3"
  const eq = text.match(/^(-?\d*(?:\.\d+)?)\s*[xх]\s*([+\-])\s*(\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)$/i);
  if (eq) {
    const aRaw = eq[1];
    const a = aRaw === "" || aRaw === "+" ? 1 : aRaw === "-" ? -1 : Number(aRaw);
    const b = Number(eq[3]) * (eq[2] === "+" ? 1 : -1);
    const c = Number(eq[4]);
    if (Math.abs(a) < 1e-12) {
      return {
        skill: "Есепші",
        ok: false,
        normalizedExpression: text,
        error: "Айнымалы коэффициенті 0-ге тең.",
      };
    }
    const x = Number(((c - b) / a).toFixed(6));
    const isCorrect = studentNum !== undefined ? Math.abs(studentNum - x) < 1e-6 : undefined;
    const invOp = b >= 0 ? `− ${b}` : `+ ${Math.abs(b)}`;
    return {
      skill: "Есепші",
      ok: true,
      normalizedExpression: `${a}x ${b >= 0 ? "+" : "-"} ${Math.abs(b)} = ${c}`,
      computedValue: x,
      computedLabel: `x = ${x}`,
      studentAnswerNumber: studentNum,
      isStudentCorrect: isCorrect,
      steps: [
        `1) Теңдеудің екі жағынан бос мүшені ауыстыр: ${a}x = ${c} ${invOp} = ${c - b}`,
        `2) Екі жағын ${a}-ге бөл: x = ${x}`,
      ],
    };
  }

  // 4) Таза арифметикалық өрнек
  try {
    const computed = safeEvaluateArithmetic(text);
    const isCorrect = studentNum !== undefined ? Math.abs(studentNum - computed) < 1e-6 : undefined;
    return {
      skill: "Есепші",
      ok: true,
      normalizedExpression: text,
      computedValue: computed,
      computedLabel: `${computed}`,
      studentAnswerNumber: studentNum,
      isStudentCorrect: isCorrect,
    };
  } catch (err) {
    return {
      skill: "Есепші",
      ok: false,
      normalizedExpression: text,
      error: err instanceof Error ? err.message : "Өрнекті кодпен есептеу мүмкін болмады.",
    };
  }
}
