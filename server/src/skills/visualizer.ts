import { z } from "zod";
import type { SkillToolDefinition } from "./explainer.js";

export const InfographicSpecSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("composition_bars"),
    title: z.string().min(1).max(100),
    source: z.string().max(120).optional(),
    items: z
      .array(
        z.object({
          label: z.string().min(1).max(60),
          percent: z.number().min(0).max(100),
          displayValue: z.string().max(30).optional(),
          note: z.string().max(90).optional(),
          color: z.enum(["cyan", "sky", "emerald", "gold"]).optional(),
        })
      )
      .min(2)
      .max(6),
  }),
  z.object({
    type: z.literal("process_steps"),
    title: z.string().min(1).max(100),
    steps: z
      .array(
        z.object({
          label: z.string().min(1).max(60),
          detail: z.string().min(1).max(160),
        })
      )
      .min(2)
      .max(6),
  }),
  z.object({
    type: z.literal("comparison_table"),
    title: z.string().min(1).max(100),
    headers: z.tuple([z.string().max(40), z.string().max(40)]),
    rows: z
      .array(
        z.object({
          feature: z.string().max(50),
          left: z.string().max(90),
          right: z.string().max(90),
        })
      )
      .min(2)
      .max(6),
  }),
  z.object({
    type: z.literal("water_cycle"),
    title: z.string().min(1).max(100),
    caption: z.string().max(180).optional(),
  }),
]);

export type InfographicSpec = z.infer<typeof InfographicSpecSchema>;

/** USGS (U.S. Geological Survey) деректері бойынша тексерілген гидросфера құрамы */
export const VERIFIED_HYDROSPHERE_BARS: InfographicSpec = {
  type: "composition_bars",
  title: "Жердегі гидросфераның құрамы",
  source: "Дереккөз: USGS (U.S. Geological Survey)",
  items: [
    {
      label: "Мұхиттар мен теңіздер",
      percent: 96.5,
      displayValue: "96,5%",
      note: "Тұзды су",
      color: "cyan",
    },
    {
      label: "Мұздықтар мен мұз жамылғысы",
      percent: 1.74,
      displayValue: "1,74%",
      note: "Тұщы судың ~68,6%-ы осында",
      color: "sky",
    },
    {
      label: "Жерасты сулары",
      percent: 1.7,
      displayValue: "1,7%",
      note: "0,76% тұщы, 0,93% тұзды",
      color: "emerald",
    },
    {
      label: "Өзендер мен көлдер",
      percent: 0.013,
      displayValue: "≈ 0,013%",
      note: "Көлдер 0,013%, өзендер 0,0002%",
      color: "gold",
    },
  ],
};

export const VERIFIED_WATER_CYCLE: InfographicSpec = {
  type: "water_cycle",
  title: "Табиғаттағы су айналымы",
  caption: "Күн суды буландырады → бұлт түзіледі → жауын жауады → өзен арқылы теңізге қайтады.",
};

export const visualizerTool: SkillToolDefinition = {
  type: "function",
  function: {
    name: "draw_infographic",
    description:
      "Қажет болғанда ғана тақырыпқа сай БІР таза инфографика көрсетеді: 'composition_bars' (құрамы/үлес жолақтары), 'process_steps' (процестің нөмірленген қадамдары), 'comparison_table' (салыстыру кестесі), 'water_cycle' (тек бала СУ АЙНАЛЫМЫН сұрағанда ғана!). Дөңгелек пен сызықтан өздігінен сурет салма; сурет керек болмаса, бұл құралды шақырма!",
    parameters: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: ["composition_bars", "process_steps", "comparison_table", "water_cycle"],
        },
        title: { type: "string", description: "Қысқа тақырып" },
        source: { type: "string", description: "Сенімді дереккөз (сан болса)" },
        items: {
          type: "array",
          description: "composition_bars үшін: үлестер тізімі (label, percent, displayValue, note)",
          items: {
            type: "object",
            properties: {
              label: { type: "string" },
              percent: { type: "number" },
              displayValue: { type: "string" },
              note: { type: "string" },
              color: { type: "string", enum: ["cyan", "sky", "emerald", "gold"] },
            },
            required: ["label", "percent"],
          },
        },
        steps: {
          type: "array",
          description: "process_steps үшін: нөмірленген қадамдар",
          items: {
            type: "object",
            properties: {
              label: { type: "string" },
              detail: { type: "string" },
            },
            required: ["label", "detail"],
          },
        },
        headers: {
          type: "array",
          description: "comparison_table үшін: 2 баған атауы",
          items: { type: "string" },
          minItems: 2,
          maxItems: 2,
        },
        rows: {
          type: "array",
          description: "comparison_table үшін: салыстыру жолдары",
          items: {
            type: "object",
            properties: {
              feature: { type: "string" },
              left: { type: "string" },
              right: { type: "string" },
            },
            required: ["feature", "left", "right"],
          },
        },
        caption: { type: "string", description: "water_cycle үшін қысқа сипаттама" },
      },
      required: ["type", "title"],
    },
  },
};

export function executeVisualizerSkill(rawArgs: Record<string, unknown>): {
  ok: boolean;
  skill: "Сызбашы";
  spec?: InfographicSpec;
  error?: string;
} {
  try {
    const spec = InfographicSpecSchema.parse(rawArgs);
    return { ok: true, skill: "Сызбашы", spec };
  } catch (err) {
    return {
      ok: false,
      skill: "Сызбашы",
      error: err instanceof Error ? err.message : "Инфографика дерегі жарамсыз.",
    };
  }
}
