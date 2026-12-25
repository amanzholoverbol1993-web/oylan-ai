export interface SkillToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export const explainerTool: SkillToolDefinition = {
  type: "function",
  function: {
    name: "run_explainer",
    description:
      "Түсіндіруші скиллі: кез келген мектеп пәнін баланың сыныбына сай қарапайым тілде түсіндіру үшін құрылымдық нұсқаулық алады.",
    parameters: {
      type: "object",
      properties: {
        subject: { type: "string", description: "Пән атауы (мысалы: Физика, Биология, Тарих)" },
        topic: { type: "string", description: "Нақты тақырып" },
        grade: { type: "integer", minimum: 1, maximum: 11 },
        language: { type: "string", enum: ["kk", "ru"] },
      },
      required: ["subject", "topic", "grade", "language"],
    },
  },
};

export function executeExplainerSkill(args: {
  subject: string;
  topic: string;
  grade: number;
  language: "kk" | "ru";
}) {
  const depthHint =
    args.grade <= 4
      ? "1–4 сынып: өте қарапайым сөздер, ойын немесе күнделікті өмірдегі 1 анық мысал."
      : args.grade <= 8
      ? "5–8 сынып: себеп-салдарды түсіндіріп, 1 өмірлік мысал мен қажет болса қысқа термин бер."
      : "9–11 сынып: ғылыми дәлдікпен, бірақ түсінікті қысқа тілде түсіндіріп, өмірлік/практикалық мысал қос.";

  return {
    skill: "Түсіндіруші",
    subject: args.subject,
    topic: args.topic,
    grade: args.grade,
    language: args.language,
    guidance: depthHint,
    rule: "Білім сұрағы болса — бірден анық жауап беріп, өмірден мысал келтір. Дауыспен оқығанда 3–4 сөйлемнен аспайтындай ықшам жаз.",
  };
}
