import type { ParsedProblem } from "../modules/solver.js";
import type { LessonStateSnapshot } from "./conversationState.js";

/**
 * Үш деңгейлі көмек жүйесі (Section 5.2).
 * LEVEL 1 — Conceptual Hint (түсінік, заң, бастапқы білім)
 * LEVEL 2 — Relationship Hint (шамалар байланысы, формула/әдіс)
 * LEVEL 3 — Next Step Hint (бір нақты келесі қадам; СОҢҒЫ ЖАУАП ЖОҚ!)
 *
 * МАҢЫЗДЫ: Бірнеше әрекеттен кейін дайын шешім көрсету OYLAN AI-да ҚАТАҢ ӨШІРУЛІ.
 */
export interface HintResult {
  level: 1 | 2 | 3;
  levelName: "CONCEPTUAL" | "RELATIONSHIP" | "NEXT_STEP";
  text: string;
  changedApproach: boolean;
}

export function selectNextHintLevel(
  state: LessonStateSnapshot,
  stuckReason?: "concept" | "formula" | "step" | "confused"
): 1 | 2 | 3 {
  if (stuckReason === "step") return 3;
  if (stuckReason === "formula") return Math.max(2, state.hintLevel) as 2 | 3;
  if (stuckReason === "confused" && state.hintLevel >= 2) return 3;
  if (state.attempts === 0 && state.hintsGiven === 0) return 1;
  if (state.hintLevel === 1 || state.attempts < 2) return 2;
  return 3;
}

function pickNonRepeating(candidates: string[], previous: string[]): { text: string; changed: boolean } {
  for (let i = 0; i < candidates.length; i++) {
    if (!previous.includes(candidates[i])) {
      return { text: candidates[i], changed: i > 0 };
    }
  }
  return { text: candidates[candidates.length - 1], changed: true };
}

export function generateThreeLevelHint(params: {
  problem: ParsedProblem;
  state: LessonStateSnapshot;
  language: "kk" | "ru";
  requestedLevel?: 1 | 2 | 3;
  stuckReason?: "concept" | "formula" | "step" | "confused";
  proactiveUnitReminder?: boolean;
}): HintResult {
  const { problem, state, language } = params;
  const level = params.requestedLevel ?? selectNextHintLevel(state, params.stuckReason);
  const unitTip =
    params.proactiveUnitReminder && language === "kk"
      ? "Есептеуді бастамас бұрын барлық шамалар ХБЖ-да берілгенін тексеріп көрейік.\n\n"
      : params.proactiveUnitReminder && language === "ru"
      ? "Перед расчётом давай проверим, все ли величины переведены в СИ.\n\n"
      : "";

  if (!problem.fullyParsed) {
    const genericKk: Record<1 | 2 | 3, string[]> = {
      1: [
        "Бұл тапсырма қай тақырыпқа немесе ережеге жататынын алдымен анықтап алайық: шартта қандай негізгі ұғымдар берілген?",
        "Шартты екі бөлікке бөліп қарайық: не белгілі, ал нені табу керек?",
      ],
      2: [
        "Белгілі деректер мен ізделетін шаманы байланыстыратын ережені, заңды немесе формуланы еске түсірші.",
        "Осы тапсырманы басқа қарапайым өмірлік жағдайға ұқсатып көрші: қандай байланыс бар?",
      ],
      3: [
        "Тек бірінші қадамды жасап көрейік: шарттағы деректерді ретімен жазып, алғашқы амалыңды көрсетші.",
        "Егер толық есеп қиын көрінсе, тек қай амалдан (қосу, бөлу, салыстыру, талдау) бастайтыныңды жаз.",
      ],
    };
    const genericRu: Record<1 | 2 | 3, string[]> = {
      1: [
        "Давай сначала определим, к какой теме или закону относится задача: какие основные величины даны?",
        "Разделим условие на две части: что известно, а что нужно найти?",
      ],
      2: [
        "Какое правило или формула связывает известные величины с тем, что нужно найти?",
        "Попробуй представить простую жизненную ситуацию с такой же связью.",
      ],
      3: [
        "Сделаем только первый шаг: запиши данные по порядку и покажи первое действие.",
        "Выбери одно действие, с которого логичнее всего начать, и напиши его.",
      ],
    };
    const chosen = pickNonRepeating(
      (language === "ru" ? genericRu : genericKk)[level],
      state.previousHintTexts
    );
    return {
      level,
      levelName: level === 1 ? "CONCEPTUAL" : level === 2 ? "RELATIONSHIP" : "NEXT_STEP",
      text: unitTip + chosen.text,
      changedApproach: chosen.changed,
    };
  }

  // Нақты танылған есептер үшін (ЕШҚАШАН соңғы сандық нәтижені ашпайды!)
  if (level === 1) {
    const candidates =
      language === "ru"
        ? [
            `В задаче речь идёт о теме «${problem.topic}». ${problem.given.length ? `Дано: ${problem.given.map((g) => `${g.symbol} = ${g.value} ${g.unit}`.trim()).join(", ")}.` : ""} Какой закон или правило связывает эти величины с искомой?`,
            `Давай посмотрим с другой стороны: ${problem.realLifeExample} Как думаешь, какая величина здесь главная?`,
          ]
        : [
            `Бұл есеп «${problem.topic}» тақырыбына қатысты. ${problem.given.length ? `Берілгені: ${problem.given.map((g) => `${g.symbol} = ${g.value} ${g.unit}`.trim()).join(", ")}.` : ""} Осы шамаларды ${problem.targetLabel.toLowerCase()}мен байланыстыратын қандай заңды немесе ережені білесің?`,
            `Басқа қырынан қарайық: ${problem.realLifeExample} Енді шарттағы қай шама ізделетінін атап көрші.`,
          ];
    const picked = pickNonRepeating(candidates, state.previousHintTexts);
    return { level: 1, levelName: "CONCEPTUAL", text: unitTip + picked.text, changedApproach: picked.changed };
  }

  if (level === 2) {
    const candidates =
      language === "ru"
        ? [
            `Для этой задачи подойдёт формула **${problem.formula}**. Какие значения нужно подставить вместо букв?`,
            `Напоминание: ${problem.conceptExplanation} Попробуй выразить **${problem.targetSymbol}** из формулы **${problem.formula}**.`,
          ]
        : [
            `Бұл есепте **${problem.formula}** формуласы (ережесі) қолданылады. Әр әріптің орнына қай берілген шаманы қоямыз?`,
            `Еске түсірейік: ${problem.conceptExplanation} Енді **${problem.formula}** формуласынан **${problem.targetSymbol}** шамасын қалай табуға болады?`,
          ];
    const picked = pickNonRepeating(candidates, state.previousHintTexts);
    return { level: 2, levelName: "RELATIONSHIP", text: unitTip + picked.text, changedApproach: picked.changed };
  }

  // LEVEL 3 — бір нақты келесі қадам (соңғы жауапты ЕШҚАШАН есептеп бермейді!)
  const candidates =
    language === "ru"
      ? [
          `Следующий шаг: ${problem.stepsTemplate[0] || `используй ${problem.formula}`}. ${problem.substitutedExpression ? `Подстановка: ${problem.substitutedExpression}.` : ""} Выполни это действие сам(а) и напиши результат${problem.expectedUnit ? ` (${problem.expectedUnit})` : ""}.`,
          `Разложим на один маленький шаг: ${problem.stepsTemplate.slice(0, 2).join(" ")} — теперь посчитай сам(а) последний шаг!`,
        ]
      : [
          `Келесі нақты қадам: ${problem.stepsTemplate[0] || `${problem.formula} формуласын қолдан`}. ${problem.substitutedExpression ? `Сандарды қойғанда: **${problem.substitutedExpression}**.` : ""} ${problem.finalStudentPrompt}`,
          `Есепті кіші қадамға бөлейік:\n${problem.stepsTemplate.slice(0, 2).join("\n")}\n\nСоңғы амалды өзің орындап, нәтижені жаз${problem.expectedUnit ? ` (${problem.expectedUnit})` : ""}.`,
        ];
  const picked = pickNonRepeating(candidates, state.previousHintTexts);
  return { level: 3, levelName: "NEXT_STEP", text: unitTip + picked.text, changedApproach: picked.changed };
}
