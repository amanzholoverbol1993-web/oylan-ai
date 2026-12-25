/**
 * Unit & Mathematical Equivalence Validator (Section 5.3)
 * eval() мүлде ҚОЛДАНЫЛМАЙДЫ!
 * Қолдайды: 0.5 = 1/2 = 50%, 1 км = 1000 м, 2 кН = 2000 Н, 3,6 км/сағ = 1 м/с, 5 м/с²!
 */
import { normalizeUnit, numbersMatch, parseStudentAnswer } from "../modules/solver.js";

export function normalizeExtendedUnit(raw: string): string {
  const u = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/\^2/g, "²")
    .replace(/\^3/g, "³");

  if (["н", "n", "ньютон", "newton"].includes(u)) return "Н";
  if (["кн", "kn"].includes(u)) return "кН";
  if (["м/с²", "м/с2", "m/s²", "m/s2", "м/сек²"].includes(u)) return "м/с²";
  if (["см/с²", "cm/s²"].includes(u)) return "см/с²";
  if (["дж", "j", "джоуль"].includes(u)) return "Дж";
  if (["кдж", "kj"].includes(u)) return "кДж";
  if (["вт", "w", "ватт"].includes(u)) return "Вт";
  if (["па", "pa", "паскаль"].includes(u)) return "Па";
  if (["кпа", "kpa"].includes(u)) return "кПа";
  return normalizeUnit(raw);
}

const EXTENDED_FACTORS: Record<string, number> = {
  "кН->Н": 1000,
  "Н->кН": 0.001,
  "кДж->Дж": 1000,
  "Дж->кДж": 0.001,
  "кПа->Па": 1000,
  "Па->кПа": 0.001,
  "см/с²->м/с²": 0.01,
  "м/с²->см/с²": 100,
  "км->м": 1000,
  "м->км": 0.001,
  "см->м": 0.01,
  "м->см": 100,
  "мм->м": 0.001,
  "г->кг": 0.001,
  "кг->г": 1000,
  "т->кг": 1000,
  "мА->А": 0.001,
  "А->мА": 1000,
  "мВ->В": 0.001,
  "В->мВ": 1000,
  "кВ->В": 1000,
  "В->кВ": 0.001,
  "кОм->Ом": 1000,
  "Ом->кОм": 0.001,
  "км/сағ->м/с": 1 / 3.6,
  "м/с->км/сағ": 3.6,
  "г/см³->кг/м³": 1000,
  "кг/м³->г/см³": 0.001,
  "см³->м³": 1e-6,
  "м³->см³": 1e6,
};

export function convertExtendedUnit(value: number, fromUnit: string, toUnit: string): number | null {
  const f = normalizeExtendedUnit(fromUnit);
  const t = normalizeExtendedUnit(toUnit);
  if (f === t) return value;
  const factor = EXTENDED_FACTORS[`${f}->${t}`];
  return factor !== undefined ? value * factor : null;
}

/**
 * Әмбебап эквиваленттілік тексеруші:
 * 0.5 == 1/2 == 50%, 1 км == 1000 м, 2 кН == 2000 Н, 3,6 км/сағ == 1 м/с
 */
export function areAnswersEquivalent(aRaw: string, bRaw: string): {
  equivalent: boolean;
  reason: string;
  unitMismatch?: boolean;
} {
  const a = parseStudentAnswer(aRaw);
  const b = parseStudentAnswer(bRaw);
  if (!a || !b) {
    const eqText = aRaw.trim().toLowerCase() === bRaw.trim().toLowerCase();
    return { equivalent: eqText, reason: eqText ? "Дәл сәйкестік" : "Мәтін сәйкес емес" };
  }

  let aVal = a.value;
  let bVal = b.value;
  const aUnit = a.unit ? normalizeExtendedUnit(a.unit) : "";
  const bUnit = b.unit ? normalizeExtendedUnit(b.unit) : "";

  // Пайыз ↔ ондық бөлшек эквиваленттілігі (0.5 === 50%, 1/2 === 50%)
  if (aUnit === "%" && !bUnit) aVal = aVal / 100;
  else if (bUnit === "%" && !aUnit) bVal = bVal / 100;
  else if (aUnit && bUnit && aUnit !== bUnit) {
    const conv = convertExtendedUnit(aVal, aUnit, bUnit);
    if (conv !== null) {
      aVal = conv;
    } else {
      return {
        equivalent: false,
        unitMismatch: true,
        reason: `Өлшем бірліктері үйлеспейді: ${aUnit} пен ${bUnit}.`,
      };
    }
  }

  const eq = numbersMatch(aVal, bVal, { allowRepeatingRounding: a.isFraction || b.isFraction });
  return {
    equivalent: eq,
    reason: eq
      ? "Сандық және өлшем бірлік мәндері эквивалентті"
      : "Мәндер сәйкес емес",
  };
}
