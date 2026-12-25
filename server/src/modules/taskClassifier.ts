export type TaskType =
  | "Есеп шығару"
  | "Теориялық сұрақ"
  | "Эссе"
  | "Шығарма"
  | "Мәтін талдау"
  | "Өлең талдау"
  | "Грамматикалық талдау"
  | "Зерттеу жобасы"
  | "Презентация"
  | "Баяндама"
  | "Кесте"
  | "Салыстыру"
  | "Тәжірибе"
  | "Зертханалық жұмыс"
  | "Бағдарламалау"
  | "Дәлелдеу"
  | "Тест"
  | "Аударма"
  | "Шығармашылық тапсырма";

export interface TaskClassification {
  taskType: TaskType;
  isGradedTask: boolean; // true = дайын жауап беруге ҚАТАҢ ТЫЙЫМ!
  isGeneralKnowledge: boolean; // true = нақты анықтама беруге болады
  pedagogyFocus: string;
}

export function classifyTask(text: string, modeHint?: string): TaskClassification {
  const lower = text.toLowerCase().trim();

  // Тест / нұсқа таңдау — бағаланатын тапсырма (дайын нұсқа әрпін бермейміз!)
  if (/(тест|дұрыс\s*нұсқа|қай\s*нұсқа|белгіле|\ba\)|\bb\)|\bc\)|\bd\))/i.test(lower)) {
    return {
      taskType: "Тест",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Дұрыс нұсқаны не әріпті айтпай, әр нұсқаны немен салыстырып тексеруді түсіндір.",
    };
  }

  // Эссе / шығарма / мазмұндама
  if (/эссе|essay/i.test(lower)) {
    return {
      taskType: "Эссе",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Толық эссе жазба! Тақырып мағынасы, тезис, дәлел, құрылым және оқушы мәтінін талдау жолын бер.",
    };
  }
  if (/шығарма|сочинение/i.test(lower)) {
    return {
      taskType: "Шығарма",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Толық шығарма жазба! Негізгі идея, жоспар және дәлел таңдауға бағытта.",
    };
  }
  if (/өлең.*талда|кейіптеу|метафора.*тап|теңеу.*тап/i.test(lower)) {
    return {
      taskType: "Өлең талдау",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Дәл сұралған өлеңге сүйен (басқа өлеңді ауыстырма!). Көркемдегіш құралды анықтау әдісін көрсет.",
    };
  }
  if (/құрамына\s*талда|морфологиялық|синтаксистік|сөйлем\s*мүше|түбір.*қосымша|грамматикалық/i.test(lower)) {
    return {
      taskType: "Грамматикалық талдау",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Басқа ұқсас сөз арқылы түбір мен қосымшаларды/сөйлем мүшелерін ажыратуды үйрет; күрделі етістікті тұтас қарастыр.",
    };
  }
  if (/мәтін.*талда|мәтіннің\s*негізгі\s*ойы/i.test(lower)) {
    return {
      taskType: "Мәтін талдау",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Дайын қорытынды бермей, тірек сөздер мен абзац ойын бөлу әдісін көрсет.",
    };
  }
  if (/аудар|перевед|translate/i.test(lower)) {
    return {
      taskType: "Аударма",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Толық дайын аударманы бермей, сөздік мағына мен сөйлем құрылысын түсіндір.",
    };
  }
  if (/дәлелде|докаж|prove/i.test(lower)) {
    return {
      taskType: "Дәлелдеу",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Қажетті теорема/аксиомалар мен дәлелдеу тізбегін көрсет, соңғы қорытындыны оқушы жасасын.",
    };
  }
  if (/бағдарлама|код\s*жаз|python|javascript|алгоритм\s*құр|функция\s*жаз/i.test(lower)) {
    return {
      taskType: "Бағдарламалау",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Толық дайын шешім кодын берме! Алгоритм, блок-схема және басқа мысал арқылы үйрет.",
    };
  }
  if (/зертханалық/i.test(lower)) {
    return {
      taskType: "Зертханалық жұмыс",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Мақсат, құралдар, қауіпсіздік және өлшеу кестесінің құрылымын түсіндір.",
    };
  }
  if (/тәжірибе|эксперимент/i.test(lower)) {
    return {
      taskType: "Тәжірибе",
      isGradedTask: false,
      isGeneralKnowledge: true,
      pedagogyFocus: "Қауіпсіз тәжірибе барысын және бақылау сұрақтарын көрсет.",
    };
  }
  if (/зерттеу\s*жоба/i.test(lower)) {
    return {
      taskType: "Зерттеу жобасы",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Гипотеза, мақсат, әдіс және дереккөз жинау жоспарын ұсын.",
    };
  }
  if (/презентация|слайд/i.test(lower)) {
    return {
      taskType: "Презентация",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Дайын мәтін емес, слайд құрылымы мен негізгі тезис бағыттарын бер.",
    };
  }
  if (/баяндама|реферат/i.test(lower)) {
    return {
      taskType: "Баяндама",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Баяндама жоспарын және сенімді дереккөздер іздеу әдісін ұсын.",
    };
  }
  if (/салыстыр|айырмашылығ|ұқсастығ|сравн/i.test(lower)) {
    return {
      taskType: "Салыстыру",
      isGradedTask: false,
      isGeneralKnowledge: true,
      pedagogyFocus: "Белгілер бойынша салыстыру кестесін жасап, маңызды айырмашылығын түсіндір.",
    };
  }
  if (/кесте\s*(құр|толтыр|жаса)/i.test(lower)) {
    return {
      taskType: "Кесте",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Кесте бағандары мен толтыру ережесін көрсет.",
    };
  }
  if (/шығармашылық/i.test(lower)) {
    return {
      taskType: "Шығармашылық тапсырма",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Идеялар тізімі мен критерийлерді бер, туындыны баланың өзі жасасын.",
    };
  }

  // Есеп шығару белгілері (сан + сұрау/амал/өрнек/бірлік)
  const hasMathStructure =
    modeHint === "solve_problem" ||
    /(тап|есепте|шеш|айналдыр|қанша\s*болады|неге\s*тең|пайызы|қай\s*санның|теңдеу|ауданын|периметрі|көлемін)/i.test(lower) &&
      (/\d/.test(lower) || /[=+\-*/xх]/i.test(lower));

  const pureKnowledgeQuestion =
    modeHint === "explain_topic" ||
    /(деген\s*не|неге\s+|неліктен|қалай\s*жүреді|неше\s+септік|анықтамасы|құрамы\s*қандай|что\s*такое|почему)/i.test(lower);

  if (hasMathStructure && !/неше\s+септік/i.test(lower)) {
    return {
      taskType: "Есеп шығару",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Алдымен ұғымды, өмірлік мысалды, формуланы, инфографиканы, қадамдық алгоритмді бер. Соңғы амалға дейін жеткізіп ТОҚТА — соңғы жауапты ешқашан көрсетпе!",
    };
  }

  if (pureKnowledgeQuestion) {
    return {
      taskType: "Теориялық сұрақ",
      isGradedTask: false,
      isGeneralKnowledge: true,
      pedagogyFocus: "Нақты, қарапайым анықтама + өмірлік мысал + сәйкес инфографика бер.",
    };
  }

  // Егер сан + теңдік не көбейту/бөлу (× ÷) болса, есеп ретінде қорға
  if (/\d+\s*[+\-*/=^×÷·]\s*\d+|[xх]\s*=/i.test(lower)) {
    return {
      taskType: "Есеп шығару",
      isGradedTask: true,
      isGeneralKnowledge: false,
      pedagogyFocus: "Формула/ереже мен алгоритм көрсет, соңғы амалды оқушыға қалдыр.",
    };
  }

  return {
    taskType: "Теориялық сұрақ",
    isGradedTask: false,
    isGeneralKnowledge: true,
    pedagogyFocus: "Қарапайым түсінікті анықтама, өмірлік мысал және оқушыны ойландыратын бағыт бер.",
  };
}
