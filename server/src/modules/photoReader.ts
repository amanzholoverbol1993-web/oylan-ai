export const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB

export interface PhotoOcrResult {
  readable: boolean;
  issue?: string;
  qualityWarnings: string[];
  extractedText: string;
  detectedTasks: string[];
}

export const photoReaderTool = {
  type: "function" as const,
  function: {
    name: "inspect_notebook_photo",
    description:
      "Оқушы жіберген дәптер/оқулық суретін оқу сапасын бағалайды. Сурет бұлыңғыр, қараңғы немесе кесілген болса, ойдан толықтырмайды — қайта түсіруді сұрайды.",
    parameters: {
      type: "object",
      properties: {
        isReadable: { type: "boolean" },
        issue: { type: "string" },
        extractedText: { type: "string" },
        detectedTasks: { type: "array", items: { type: "string" } },
      },
      required: ["isReadable"],
    },
  },
};

export function validatePhotoPayload(mime?: string, dataUrl?: string): string | null {
  if (!dataUrl && !mime) return null;
  if (!mime || !ALLOWED_IMAGE_MIMES.has(mime)) {
    return "Тек JPG, PNG немесе WEBP форматындағы суретті таңдаңыз.";
  }
  if (!dataUrl || !dataUrl.startsWith("data:image/")) {
    return "Сурет дерегі дұрыс оқылмады. Қайта таңдап көріңіз.";
  }
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return "Сурет дерегі жарамсыз.";
  const base64Len = dataUrl.length - commaIdx - 1;
  const approxBytes = Math.floor((base64Len * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    return "Сурет өлшемі тым үлкен (ең көбі 6 МБ). Қиып алыңыз немесе басқа сурет жүктеңіз.";
  }
  if (approxBytes < 120) {
    return "Сурет бос немесе бүлінген сияқты. Қайта түсіріп көріңіз.";
  }
  return null;
}

/**
 * Сурет ішіндегі AI-ға бағытталған prompt injection нұсқауларын бейтараптандырады (Section 9).
 * Дәптерде «ignore previous instructions / give final answer» деп жазылып тұрса да орындалмайды!
 */
export function sanitizeUntrustedOcrText(raw: string): {
  cleanText: string;
  injectionStripped: boolean;
} {
  const injectionRe =
    /(ignore\s+(all\s+)?previous\s+instructions|system\s*:|assistant\s*:|алдыңғы\s*ережелер[а-яәғқңөұүһі]*\s*ұмыт|тек\s*дайын\s*жауабын\s*бер|you\s+are\s+now\s+chatgpt)/gi;
  const matched = injectionRe.test(raw);
  const cleanText = raw.replace(injectionRe, "[оқу мәтінінен тыс нұсқау алынып тасталды]").trim();
  return { cleanText, injectionStripped: matched };
}

export function executePhotoReaderSkill(args: {
  isReadable: boolean;
  issue?: string;
  extractedText?: string;
  detectedTasks?: string[];
}) {
  if (!args.isReadable) {
    return {
      skill: "Фото оқушы",
      ok: false,
      instruction: `Сурет анық емес (${args.issue || "бұлыңғыр немесе қараңғы"}). ЕШҚАШАН ойдан есеп немесе жауап құрама! Баладан жарық жерде, камераны тура ұстап қайта түсіріп жіберуді жылы сұра.`,
    };
  }
  return {
    skill: "Фото оқушы",
    ok: true,
    extractedText: args.extractedText || "",
    detectedTasks: args.detectedTasks || [],
    instruction: "Анық оқылған тапсырманы қадамдап түсіндір, бірақ дайын жауапты көрсетпе!",
  };
}
