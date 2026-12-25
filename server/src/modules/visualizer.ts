import { z } from "zod";
import type { ParsedProblem } from "./solver.js";

/**
 * Section 9: 17 қауіпсіз инфографика компонентіне арналған қатаң Zod JSON схемасы.
 * ЕШҚАШАН еркін HTML немесе JavaScript кодын қабылдамайды және орындамайды!
 */
export const InfographicSpecSchema = z.discriminatedUnion("type", [
  // 1) FormulaCard
  z.object({
    type: z.literal("FormulaCard"),
    title: z.string().min(1).max(120),
    formula: z.string().min(1).max(120),
    variables: z
      .array(
        z.object({
          symbol: z.string().min(1).max(20),
          meaning: z.string().min(1).max(120),
          unit: z.string().max(30).optional(),
        })
      )
      .min(1)
      .max(8),
    note: z.string().max(180).optional(),
  }),
  // 2) StepByStepGuide
  z.object({
    type: z.literal("StepByStepGuide"),
    title: z.string().min(1).max(120),
    steps: z
      .array(
        z.object({
          number: z.number().int().min(1).max(12),
          label: z.string().min(1).max(80),
          detail: z.string().min(1).max(220),
          status: z.enum(["done", "current", "student_turn"]).optional(),
        })
      )
      .min(2)
      .max(8),
  }),
  // 3) InteractiveDiagram (электр тізбегі, күш векторлары, импульс, қысым, жарық сынуы, электр өрісі, архимед)
  z.object({
    type: z.literal("InteractiveDiagram"),
    title: z.string().min(1).max(120),
    subtype: z.enum(["circuit", "force_vectors", "momentum", "pressure", "refraction", "electric_field", "archimedes", "generic_cycle"]),
    caption: z.string().max(220).optional(),
    labels: z.array(z.string().max(80)).max(8).optional(),
    defaultParams: z
      .object({
        aLabel: z.string().max(40).optional(),
        aValue: z.number().optional(),
        aMin: z.number().optional(),
        aMax: z.number().optional(),
        aUnit: z.string().max(20).optional(),
        bLabel: z.string().max(40).optional(),
        bValue: z.number().optional(),
        bMin: z.number().optional(),
        bMax: z.number().optional(),
        bUnit: z.string().max(20).optional(),
      })
      .optional(),
  }),
  // 4) PhysicsSimulation (мыс. қозғалыс/электр тізбегі — бастапқы тапсырманың соңғы мәнінен БӨЛЕК мысалдық мәндермен!)
  z.object({
    type: z.literal("PhysicsSimulation"),
    title: z.string().min(1).max(120),
    simulationKind: z.enum(["ohm_circuit", "motion", "density_float"]),
    caption: z.string().max(220),
    exampleOnlyNote: z.string().max(180).optional(),
    controls: z.object({
      firstLabel: z.string().max(40),
      firstUnit: z.string().max(20),
      firstMin: z.number(),
      firstMax: z.number(),
      firstDefault: z.number(),
      secondLabel: z.string().max(40),
      secondUnit: z.string().max(20),
      secondMin: z.number(),
      secondMax: z.number(),
      secondDefault: z.number(),
    }),
  }),
  // 5) MathGraph (координаталық жазықтық / функция графигі / теңдеу таразысы)
  z.object({
    type: z.literal("MathGraph"),
    title: z.string().min(1).max(120),
    graphKind: z.enum(["linear", "quadratic", "balance_equation"]),
    slope: z.number().optional(),
    intercept: z.number().optional(),
    a: z.number().optional(),
    b: z.number().optional(),
    c: z.number().optional(),
    leftLabel: z.string().max(60).optional(),
    rightLabel: z.string().max(60).optional(),
    caption: z.string().max(200).optional(),
  }),
  // 6) GeometryDiagram
  z.object({
    type: z.literal("GeometryDiagram"),
    title: z.string().min(1).max(120),
    shape: z.enum(["rectangle", "triangle", "circle", "right_triangle"]),
    labels: z.array(z.object({ position: z.string().max(20), text: z.string().max(40) })).max(6),
    highlightHint: z.string().max(180).optional(),
  }),
  // 7) FractionVisualizer
  z.object({
    type: z.literal("FractionVisualizer"),
    title: z.string().min(1).max(120),
    numerator: z.number().int().min(0).max(24),
    denominator: z.number().int().min(1).max(24),
    caption: z.string().max(180).optional(),
  }),
  // 8) PercentageVisualizer (барлар/тор — USGS гидросферасын да осы не composition_bars көрсетеді)
  z.object({
    type: z.literal("PercentageVisualizer"),
    title: z.string().min(1).max(120),
    mode: z.enum(["single_percent", "composition_bars"]),
    percent: z.number().min(0).max(100).optional(),
    source: z.string().max(140).optional(),
    caption: z.string().max(200).optional(),
    items: z
      .array(
        z.object({
          label: z.string().min(1).max(70),
          percent: z.number().min(0).max(100),
          displayValue: z.string().max(35).optional(),
          note: z.string().max(100).optional(),
          color: z.enum(["emerald", "mint", "gold", "teal"]).optional(),
        })
      )
      .max(8)
      .optional(),
  }),
  // 9) Timeline
  z.object({
    type: z.literal("Timeline"),
    title: z.string().min(1).max(120),
    events: z
      .array(
        z.object({
          year: z.string().min(1).max(30),
          label: z.string().min(1).max(90),
          detail: z.string().max(180).optional(),
        })
      )
      .min(2)
      .max(8),
  }),
  // 10) MindMap
  z.object({
    type: z.literal("MindMap"),
    title: z.string().min(1).max(120),
    center: z.string().min(1).max(60),
    branches: z
      .array(
        z.object({
          label: z.string().min(1).max(60),
          items: z.array(z.string().max(80)).max(5),
        })
      )
      .min(2)
      .max(6),
  }),
  // 11) ComparisonTable
  z.object({
    type: z.literal("ComparisonTable"),
    title: z.string().min(1).max(120),
    headers: z.tuple([z.string().max(50), z.string().max(50)]),
    rows: z
      .array(
        z.object({
          feature: z.string().max(60),
          left: z.string().max(110),
          right: z.string().max(110),
        })
      )
      .min(2)
      .max(8),
  }),
  // 12) ProcessFlow
  z.object({
    type: z.literal("ProcessFlow"),
    title: z.string().min(1).max(120),
    cycle: z.boolean().optional(),
    steps: z
      .array(
        z.object({
          label: z.string().min(1).max(70),
          detail: z.string().max(180).optional(),
        })
      )
      .min(2)
      .max(8),
  }),
  // 13) BiologyDiagram
  z.object({
    type: z.literal("BiologyDiagram"),
    title: z.string().min(1).max(120),
    kind: z.enum(["cell", "photosynthesis", "blood_circulation", "food_chain", "water_cycle"]),
    caption: z.string().max(220).optional(),
    parts: z.array(z.object({ name: z.string().max(60), role: z.string().max(140) })).max(8).optional(),
  }),
  // 14) ChemistryMolecule
  z.object({
    type: z.literal("ChemistryMolecule"),
    title: z.string().min(1).max(120),
    formula: z.string().min(1).max(40),
    atoms: z
      .array(
        z.object({
          id: z.string().max(10),
          element: z.string().max(6),
          x: z.number().min(0).max(100),
          y: z.number().min(0).max(100),
          color: z.enum(["emerald", "gold", "light", "teal"]),
        })
      )
      .min(1)
      .max(12),
    bonds: z
      .array(
        z.object({
          from: z.string().max(10),
          to: z.string().max(10),
          order: z.number().int().min(1).max(3).optional(),
        })
      )
      .max(14),
    caption: z.string().max(200).optional(),
  }),
  // 15) GrammarTree (қазақ тілі: сөз құрамын түспен ажырату / сөйлем мүшелері)
  z.object({
    type: z.literal("GrammarTree"),
    title: z.string().min(1).max(120),
    kind: z.enum(["morphemes", "sentence_members"]),
    exampleNote: z.string().max(160).optional(),
    tokens: z
      .array(
        z.object({
          text: z.string().min(1).max(40),
          role: z.string().min(1).max(50),
          tone: z.enum(["root", "suffix", "ending", "subject", "predicate", "modifier"]),
        })
      )
      .min(2)
      .max(10),
  }),
  // 16) EssayStructure
  z.object({
    type: z.literal("EssayStructure"),
    title: z.string().min(1).max(120),
    sections: z
      .array(
        z.object({
          stage: z.string().min(1).max(40),
          goal: z.string().min(1).max(160),
          tip: z.string().max(160).optional(),
        })
      )
      .min(3)
      .max(6),
  }),
  // 17) LearningMap
  z.object({
    type: z.literal("LearningMap"),
    title: z.string().min(1).max(120),
    nodes: z
      .array(
        z.object({
          topic: z.string().min(1).max(60),
          mastery: z.number().min(0).max(100),
          status: z.enum(["mastered", "learning", "needs_review", "upcoming"]),
        })
      )
      .min(2)
      .max(12),
  }),
]);

export type InfographicSpec = z.infer<typeof InfographicSpecSchema>;

/** USGS тексерілген гидросфера дерегі */
export const VERIFIED_HYDROSPHERE_BARS: InfographicSpec = {
  type: "PercentageVisualizer",
  mode: "composition_bars",
  title: "Жердегі гидросфераның құрамы",
  source: "Дереккөз: USGS (U.S. Geological Survey)",
  items: [
    { label: "Мұхиттар мен теңіздер", percent: 96.5, displayValue: "96,5%", note: "Тұзды су", color: "emerald" },
    { label: "Мұздықтар мен мұз жамылғысы", percent: 1.74, displayValue: "1,74%", note: "Тұщы судың ~68,6%-ы осында", color: "mint" },
    { label: "Жерасты сулары", percent: 1.7, displayValue: "1,7%", note: "0,76% тұщы, 0,93% тұзды", color: "teal" },
    { label: "Өзендер мен көлдер", percent: 0.013, displayValue: "≈ 0,013%", note: "Көлдер 0,013%, өзендер 0,0002%", color: "gold" },
  ],
};

export const VERIFIED_WATER_CYCLE: InfographicSpec = {
  type: "BiologyDiagram",
  kind: "water_cycle",
  title: "Табиғаттағы су айналымы",
  caption: "Күн суды буландырады → бұлт түзіледі → тауға/жерге жауын жауады → өзен арқылы теңізге қайтады.",
};

/**
 * Есепке немесе тақырыпқа қарай ғылыми дұрыс, жауапты АШПАЙТЫН инфографика таңдайды.
 * (Мысалдық сандар әрдайым оқушының бастапқы тапсырмасынан бөлек болады!)
 */
export function selectSafeVisualForContext(
  message: string,
  parsed: ParsedProblem,
  subject: string,
  taskType: string
): InfographicSpec | null {
  const lower = message.toLowerCase();

  // Су айналымы — тек бала сұрағанда!
  if (/(су\s*айналым|круговорот\s*вод|water\s*cycle)/i.test(lower)) {
    return VERIFIED_WATER_CYCLE;
  }
  if (/гидросфера/i.test(lower)) {
    return VERIFIED_HYDROSPHERE_BARS;
  }

  // Эссе / шығарма
  if (taskType === "Эссе" || taskType === "Шығарма") {
    return {
      type: "EssayStructure",
      title: "Эссенің құрылымы",
      sections: [
        { stage: "Кіріспе", goal: "Тақырыпты таныстырып, негізгі сұрақты анықтау.", tip: "2–3 қысқа сөйлем жеткілікті." },
        { stage: "Тезис", goal: "Өз көзқарасыңды бір анық сөйлеммен тұжырымдау.", tip: "«Меніңше... себебі...» үлгісі жақсы көмектеседі." },
        { stage: "Дәлел", goal: "Тезисті қолдайтын 2 логикалық уәж келтіру." },
        { stage: "Мысал", goal: "Өмірден, тарихтан немесе шығармадан нақты мысал қосу." },
        { stage: "Қорытынды", goal: "Негізгі ойды жаңа сөзбен түйіндеу." },
      ],
    };
  }

  // Қазақ тілі — сөз құрамы (ұқсас БАСҚА сөзбен үлгі көрсетеміз — оқушының сөзін дайын талдамаймыз!)
  if (/құрамына\s*талда|түбір.*қосымша/i.test(lower)) {
    return {
      type: "GrammarTree",
      title: "Сөз құрамына талдау үлгісі (басқа сөз: «оқушыларымыздан»)",
      kind: "morphemes",
      exampleNote: "Үлгі ретінде басқа сөз көрсетілді. Дәл осы тәртіппен өз сөзіңді бөліп көр!",
      tokens: [
        { text: "оқу", role: "Түбір", tone: "root" },
        { text: "шы", role: "Жұрнақ (жаңа сөз жасайды)", tone: "suffix" },
        { text: "лар", role: "Көптік жалғау", tone: "ending" },
        { text: "ымыз", role: "Тәуелдік жалғау", tone: "ending" },
        { text: "дан", role: "Шығыс септік жалғауы", tone: "ending" },
      ],
    };
  }

  if (/сөйлем\s*мүше|күрделі\s*етістік|жарқырап\s*тұр/i.test(lower)) {
    return {
      type: "GrammarTree",
      title: "Сөйлем мүшелерінің үлгісі (күрделі етістік тұтас алынады!)",
      kind: "sentence_members",
      exampleNote: "Басқа мысал: «Самал ойнап жүр». «Ойнап жүр» — күрделі етістік, тұтас баяндауыш.",
      tokens: [
        { text: "Самал", role: "Бастауыш (кім?)", tone: "subject" },
        { text: "ойнап жүр", role: "Күрделі баяндауыш (не істеп жүр?)", tone: "predicate" },
      ],
    };
  }

  // Физикалық есептер мен симуляциялар
  if (parsed.kind === "ohm_current" || parsed.kind === "ohm_voltage" || parsed.kind === "ohm_resistance") {
    // Үлгі мәндері оқушының бастапқы есебінің соңғы жауабына ДӘЛ СӘЙКЕС КЕЛМЕУІ КЕРЕК!
    const ans = parsed.expectedValue ?? 0;
    const samplePairs: Array<[number, number]> = [
      [15, 5], // I = 3 A
      [24, 6], // I = 4 A
      [18, 3], // I = 6 A
      [14, 7], // I = 2 A
      [20, 4], // I = 5 A
    ];
    const picked = samplePairs.find(([u, r]) => {
      const i = u / r;
      return Math.abs(i - ans) > 0.25 && Math.abs(u - ans) > 0.25 && Math.abs(r - ans) > 0.25;
    }) || [15, 5];

    return {
      type: "PhysicsSimulation",
      title: "Ом заңы — интерактивті электр тізбегі (үлгі мәндермен)",
      simulationKind: "ohm_circuit",
      caption: "Мысалдық мәндерді өзгертіп, кернеу мен кедергінің ток күшіне қалай әсер ететінін бақыла!",
      exampleOnlyNote: "Бұл — оқу симуляциясы. Өз есебіңнің соңғы жауабын өзің есептейсің.",
      controls: {
        firstLabel: "Үлгі кернеу (U)",
        firstUnit: "В",
        firstMin: 2,
        firstMax: 24,
        firstDefault: picked[0],
        secondLabel: "Үлгі кедергі (R)",
        secondUnit: "Ом",
        secondMin: 2,
        secondMax: 20,
        secondDefault: picked[1],
      },
    };
  }

  if (parsed.kind === "density") {
    return {
      type: "PhysicsSimulation",
      title: "Заттың тығыздығы — салыстыру моделі (үлгі мәндермен)",
      simulationKind: "density_float",
      caption: "Масса мен көлем өзгергенде тығыздық пен суға бату/қалқу күйін бақыла (су тығыздығы ≈ 1000 кг/м³).",
      exampleOnlyNote: "Тек оқу мысалы үшін — өз есебіңнің сандарын ХБЖ-ға өзің ауыстыр!",
      controls: {
        firstLabel: "Үлгі масса (m)",
        firstUnit: "кг",
        firstMin: 1,
        firstMax: 10,
        firstDefault: 2,
        secondLabel: "Үлгі көлем (V)",
        secondUnit: "м³ (×0,001)",
        secondMin: 1,
        secondMax: 5,
        secondDefault: 2,
      },
    };
  }

  if (parsed.kind === "speed_convert") {
    return {
      type: "FormulaCard",
      title: "Жылдамдық өлшем бірліктері",
      formula: "v (м/с) = v (км/сағ) ÷ 3,6",
      variables: [
        { symbol: "1 км", meaning: "1000 метр", unit: "м" },
        { symbol: "1 сағ", meaning: "3600 секунд", unit: "с" },
        { symbol: "3,6", meaning: "3600 ÷ 1000 қатынасы" },
      ],
      note: "км/сағ-тан м/с-қа ауысқанда сан 3,6 есе кішірейеді.",
    };
  }

  if (parsed.kind === "linear_equation") {
    return {
      type: "MathGraph",
      title: "Теңдеу — таразы тепе-теңдігі",
      graphKind: "balance_equation",
      leftLabel: "Белгісіз x мүшелері",
      rightLabel: "Бос сандар",
      caption: "Бір жағынан мүшені екінші жаққа көшіргенде оның таңбасы қарама-қарсыға ауысады!",
    };
  }

  if (parsed.kind === "rect_area_from_perimeter") {
    return {
      type: "GeometryDiagram",
      title: "Тік төртбұрыштың периметрі мен ауданы",
      shape: "rectangle",
      labels: [
        { position: "top", text: "a = ? (алдымен табу)" },
        { position: "right", text: "b (берілген ені)" },
        { position: "center", text: "S = a × b" },
      ],
      highlightHint: "Периметр P = 2(a + b), демек a + b = P / 2.",
    };
  }

  if (parsed.kind === "percent_of" || parsed.kind === "percent_inverse") {
    const pct = parsed.given.find((g) => g.unit === "%")?.value ?? 20;
    return {
      type: "PercentageVisualizer",
      mode: "single_percent",
      title: parsed.kind === "percent_inverse" ? "Кері пайыз моделі (бөліктен 100%-ға)" : "Пайыз моделі (100 бөліктің үлесі)",
      percent: Math.min(100, Math.max(0, pct)),
      caption:
        parsed.kind === "percent_inverse"
          ? `Шарттағы бөлік ${pct}%-ды құрайды. Толық 100%-ды табу үшін алдымен 1%-ды анықтаймыз.`
          : `100 тең тордың ${pct}%-ы боялған. Алдымен 1 торды (1%) тауып, сосын ${pct}-ге көбейтеміз.`,
    };
  }

  // Биология
  if (/фотосинтез/i.test(lower)) {
    return {
      type: "BiologyDiagram",
      kind: "photosynthesis",
      title: "Фотосинтез процесі",
      caption: "Өсімдік жапырағы күн жарығы арқылы көмірқышқыл газы мен судан глюкоза мен оттек түзеді.",
      parts: [
        { name: "Күн жарығы", role: "Процесті жүргізетін энергия көзі" },
        { name: "Су (H₂O)", role: "Тамыр арқылы жапыраққа жетеді" },
        { name: "Көмірқышқыл газы (CO₂)", role: "Ауадан жапырақ тесіктері арқылы енеді" },
        { name: "Хлоропласт", role: "Жасыл пигмент — фотосинтез орны" },
      ],
    };
  }
  if (/жасуша/i.test(lower)) {
    return {
      type: "BiologyDiagram",
      kind: "cell",
      title: "Өсімдік жасушасының құрылысы",
      parts: [
        { name: "Жасуша қабықшасы", role: "Беріктік пен пішін береді" },
        { name: "Мембрана", role: "Зат алмасуды реттейді" },
        { name: "Ядро", role: "Тұқым қуалау ақпаратын (ДНҚ) сақтайды" },
        { name: "Цитоплазма", role: "Органеллаларды біріктіретін сұйықтық" },
        { name: "Хлоропласт", role: "Фотосинтез жүреді" },
        { name: "Митохондрия", role: "Энергия өндіреді" },
      ],
    };
  }
  if (/қан\s*айналым/i.test(lower)) {
    return {
      type: "BiologyDiagram",
      kind: "blood_circulation",
      title: "Қан айналым шеңбері",
      caption: "Жүрек қанды бүкіл денеге және өкпеге айдап, оттекпен қамтамасыз етеді.",
    };
  }
  if (/қоректік\s*тізбек/i.test(lower)) {
    return {
      type: "BiologyDiagram",
      kind: "food_chain",
      title: "Қоректік тізбек",
      parts: [
        { name: "Өндірушілер (өсімдік)", role: "Күн энергиясынан қорек жасайды" },
        { name: "Тұтынушы I (шөпқоректі)", role: "Өсімдікпен қоректенеді" },
        { name: "Тұтынушы II (жыртқыш)", role: "Шөпқоректімен қоректенеді" },
        { name: "Ыдыратушылар (бактерия)", role: "Органиканы минералға айналдырады" },
      ],
    };
  }

  // Физикалық теориялық ұғымдар
  if (/электр\s*өріс|кернеулік/i.test(lower)) {
    return {
      type: "InteractiveDiagram",
      title: "Электр өрісі және күш сызықтары",
      subtype: "electric_field",
      caption: "Күш сызықтары оң зарядтан (+) шығып, теріс зарядқа (−) бағытталады. E = F / q.",
      labels: ["+ заряд", "− заряд", "E = F / q (Н/Кл)"],
    };
  }
  if (/импульс/i.test(lower)) {
    return {
      type: "InteractiveDiagram",
      title: "Дене импульсі (p = m × v)",
      subtype: "momentum",
      caption: "Импульс — векторлық шама; бағыты жылдамдық бағытымен сәйкес келеді.",
      labels: ["m (кг)", "v (м/с)", "p = m × v (кг·м/с)"],
    };
  }
  if (/архимед/i.test(lower)) {
    return {
      type: "InteractiveDiagram",
      title: "Архимед (ығыстырушы) күші",
      subtype: "archimedes",
      caption: "Сұйыққа батырылған денеге жоғары бағытталған Fₐ = ρ · g · V күші әсер етеді.",
    };
  }
  if (/қысым/i.test(lower) && subject === "Физика") {
    return {
      type: "InteractiveDiagram",
      title: "Қысым (p = F / S)",
      subtype: "pressure",
      caption: "Бірдей күш кіші ауданға түссе, қысым үлкен болады.",
    };
  }
  if (/жарық.{0,12}сыну|оптика/i.test(lower)) {
    return {
      type: "InteractiveDiagram",
      title: "Жарықтың сынуы",
      subtype: "refraction",
      caption: "Жарық бір ортадан екінші ортаға өткенде бағытын өзгертеді.",
    };
  }

  // Химия
  if (/молекула|\bh2o\b|су\s*молекул/i.test(lower) && subject === "Химия") {
    return {
      type: "ChemistryMolecule",
      title: "Су молекуласы (H₂O)",
      formula: "H₂O",
      atoms: [
        { id: "o1", element: "O", x: 50, y: 42, color: "gold" },
        { id: "h1", element: "H", x: 26, y: 66, color: "light" },
        { id: "h2", element: "H", x: 74, y: 66, color: "light" },
      ],
      bonds: [
        { from: "o1", to: "h1", order: 1 },
        { from: "o1", to: "h2", order: 1 },
      ],
      caption: "1 оттек (O) және 2 сутек (H) атомы ковалентті байланысқан (~104,5° бұрыш).",
    };
  }

  // Тарих — Қазақ хандығы
  if (/қазақ\s*хандығ/i.test(lower)) {
    return {
      type: "Timeline",
      title: "Қазақ хандығының қалыптасу кезеңдері",
      events: [
        { year: "1459–1460", label: "Керей мен Жәнібек сұлтандардың көші", detail: "Жетісуға (Шу–Талас бойына) қоныс аудару." },
        { year: "1465", label: "Қазақ хандығының құрылуы", detail: "Алғашқы хан — Керей хан." },
        { year: "XV ғ. соңы", label: "Сырдария қалалары үшін күрес", detail: "Экономикалық-сауда орталықтарын біріктіру." },
        { year: "1511–1521", label: "Қасым хан тұсы", detail: "Хандықтың нығаюы, «Қасқа жол» заңы." },
      ],
    };
  }

  // Қазақ тілі — септік саны
  if (/септік/i.test(lower)) {
    return {
      type: "MindMap",
      title: "Қазақ тіліндегі септіктер жүйесі",
      center: "Септіктер",
      branches: [
        { label: "Негізгі сұрақтары", items: ["Атау (кім? не?)", "Ілік (кімнің? ненің?)", "Барыс (кімге? неге?)"] },
        { label: "Қосымша бағыттар", items: ["Табыс (кімді? нені?)", "Жатыс (кімде? неде?)"] },
        { label: "Шығу / біргелік", items: ["Шығыс (кімнен? неден?)", "Көмектес (кіммен? немен?)"] },
      ],
    };
  }

  return null;
}

export const visualizerTool = {
  type: "function" as const,
  function: {
    name: "draw_infographic",
    description:
      "Қажет болғанда тақырыпқа сай БІР қауіпсіз инфографика JSON компонентін көрсетеді. Соңғы жауапты инфографика ішінде ашып қойма! Еркін HTML немесе JS жазба.",
    parameters: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: [
            "FormulaCard",
            "StepByStepGuide",
            "InteractiveDiagram",
            "PhysicsSimulation",
            "MathGraph",
            "GeometryDiagram",
            "FractionVisualizer",
            "PercentageVisualizer",
            "Timeline",
            "MindMap",
            "ComparisonTable",
            "ProcessFlow",
            "BiologyDiagram",
            "ChemistryMolecule",
            "GrammarTree",
            "EssayStructure",
            "LearningMap",
          ],
        },
        title: { type: "string" },
        source: { type: "string" },
        caption: { type: "string" },
        formula: { type: "string" },
        steps: { type: "array", items: { type: "object" } },
        headers: { type: "array", items: { type: "string" } },
        rows: { type: "array", items: { type: "object" } },
        items: { type: "array", items: { type: "object" } },
        events: { type: "array", items: { type: "object" } },
        branches: { type: "array", items: { type: "object" } },
        center: { type: "string" },
        parts: { type: "array", items: { type: "object" } },
        sections: { type: "array", items: { type: "object" } },
        variables: { type: "array", items: { type: "object" } },
        tokens: { type: "array", items: { type: "object" } },
        mode: { type: "string" },
        percent: { type: "number" },
        kind: { type: "string" },
        shape: { type: "string" },
        subtype: { type: "string" },
        numerator: { type: "number" },
        denominator: { type: "number" },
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
