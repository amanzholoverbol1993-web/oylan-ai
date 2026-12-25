import type { SkillToolDefinition } from "./explainer.js";

export const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const photoReaderTool: SkillToolDefinition = {
  type: "function",
  function: {
    name: "inspect_notebook_photo",
    description:
      "Фото оқушы скиллі: оқушы жіберген дәптер немесе оқулық суретінің оқылу сапасын бағалайды. Сурет бұлыңғыр, қараңғы не қиылған болса — ешқашан ойдан жауап құрамай, қайта түсіруді сұрайды.",
    parameters: {
      type: "object",
      properties: {
        isReadable: { type: "boolean", description: "Мәтін мен сандар анық оқыла ма?" },
        issue: {
          type: "string",
          description: "Оқылмаса себебі (бұлыңғыр, қараңғы, кесілген, жазуы анық емес).",
        },
        extractedText: {
          type: "string",
          description: "Суреттен анық оқылған тапсырма мәтіні (анық болса ғана).",
        },
      },
      required: ["isReadable"],
    },
  },
};

export function validatePhotoPayload(mime?: string, dataUrl?: string): string | null {
  if (!dataUrl && !mime) return null;
  if (!mime || !ALLOWED_IMAGE_MIMES.has(mime)) {
    return "Тек JPG, PNG немесе WEBP форматындағы сурет жіберіңіз.";
  }
  if (!dataUrl || !dataUrl.startsWith("data:image/")) {
    return "Сурет дерегі жарамсыз.";
  }
  const approxBytes = Math.floor((dataUrl.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    return "Сурет өлшемі тым үлкен (ең көбі 5 МБ).";
  }
  return null;
}

export function executePhotoReaderSkill(args: {
  isReadable: boolean;
  issue?: string;
  extractedText?: string;
}) {
  if (!args.isReadable) {
    return {
      skill: "Фото оқушы",
      ok: false,
      instruction: `Сурет анық емес (${args.issue || "бұлыңғыр/қараңғы"}). ЕШҚАШАН ойдан есеп немесе жауап құрама! Баладан жарық жерде, камераны тура ұстап қайта түсіріп жіберуді жылы сұра.`,
    };
  }
  return {
    skill: "Фото оқушы",
    ok: true,
    extractedText: args.extractedText || "",
    instruction:
      "Анық оқылған тапсырманы тексер. Егер есеп болса — алдымен verify_math_with_code құралын шақырып, кодпен тексер!",
  };
}
