/**
 * Conversation State Machine — 12 оқыту кезеңі (Section 12).
 * Модель емес, СЕРВЕР келесі педагогикалық кезеңді детерминистік түрде анықтайды.
 */
export type TutoringState =
  | "IDLE"
  | "UNDERSTANDING_PROBLEM"
  | "CHECKING_PRIOR_KNOWLEDGE"
  | "HINT_LEVEL_1"
  | "HINT_LEVEL_2"
  | "HINT_LEVEL_3"
  | "WAITING_FOR_ATTEMPT"
  | "CHECKING_ANSWER"
  | "CORRECTING_MISTAKE"
  | "COMPLETED"
  | "PRACTICE"
  | "REVIEW";

export type TurnEvent =
  | "NEW_PROBLEM"
  | "THEORY_QUESTION"
  | "FORMULA_MENTIONED"
  | "ANSWER_SUBMITTED"
  | "ANSWER_CORRECT"
  | "ANSWER_MISSING_UNIT"
  | "ANSWER_INTERMEDIATE"
  | "ANSWER_WRONG"
  | "REQUEST_HINT"
  | "STUCK_CONFUSED"
  | "ASKED_FOR_FINAL_ANSWER"
  | "START_PRACTICE"
  | "START_REVIEW";

export interface LessonStateSnapshot {
  state: TutoringState;
  hintLevel: 0 | 1 | 2 | 3;
  attempts: number;
  hintsGiven: number;
  previousHintTexts: string[];
  sameMistakeCount: number;
  lastErrorCode?: string;
  formulaConfirmed: boolean;
  awaitingUnitOnly: boolean;
}

export function createInitialLessonState(): LessonStateSnapshot {
  return {
    state: "IDLE",
    hintLevel: 0,
    attempts: 0,
    hintsGiven: 0,
    previousHintTexts: [],
    sameMistakeCount: 0,
    formulaConfirmed: false,
    awaitingUnitOnly: false,
  };
}

export interface StateTransitionResult {
  next: LessonStateSnapshot;
  rationale: string;
  /** Автоматты түрде дайын жауап ашу OYLAN AI-да ҚАТАҢ ӨШІРУЛІ! */
  allowFinalAnswerReveal: false;
}

export function transitionTutorState(
  prev: LessonStateSnapshot,
  event: TurnEvent,
  options?: { errorCode?: string }
): StateTransitionResult {
  const next: LessonStateSnapshot = {
    ...prev,
    previousHintTexts: [...prev.previousHintTexts],
  };

  switch (event) {
    case "NEW_PROBLEM":
      return {
        next: {
          ...createInitialLessonState(),
          state: "UNDERSTANDING_PROBLEM",
        },
        rationale: "Жаңа тапсырма — алдымен шартын талдап, негізгі ұғымға бағыттаймыз.",
        allowFinalAnswerReveal: false,
      };

    case "THEORY_QUESTION":
      next.state = "IDLE";
      return {
        next,
        rationale: "Теориялық сұрақ — қарапайым анықтама және өмірлік мысал беріледі.",
        allowFinalAnswerReveal: false,
      };

    case "FORMULA_MENTIONED":
      next.formulaConfirmed = true;
      next.state = "WAITING_FOR_ATTEMPT";
      return {
        next,
        rationale: "Оқушы формуланы дұрыс атады — енді осы формуладан ізделетін шаманы шығаруды сұраймыз.",
        allowFinalAnswerReveal: false,
      };

    case "ANSWER_MISSING_UNIT":
      next.awaitingUnitOnly = true;
      next.state = "WAITING_FOR_ATTEMPT";
      return {
        next,
        rationale: "Сандық мәні дұрыс — тек өлшем бірлігін сұраймыз.",
        allowFinalAnswerReveal: false,
      };

    case "ANSWER_INTERMEDIATE":
      next.state = "WAITING_FOR_ATTEMPT";
      return {
        next,
        rationale: "Аралық дұрыс қадам — келесі соңғы амалға бағыттаймыз.",
        allowFinalAnswerReveal: false,
      };

    case "ANSWER_CORRECT":
      next.state = "COMPLETED";
      next.awaitingUnitOnly = false;
      next.sameMistakeCount = 0;
      next.lastErrorCode = undefined;
      return {
        next,
        rationale: "Оқушы дұрыс жауапты өзі тапты — әдісін сұрап, бекітуге өтеміз.",
        allowFinalAnswerReveal: false,
      };

    case "ANSWER_WRONG": {
      next.attempts += 1;
      const errCode = options?.errorCode || "UNKNOWN_ERROR";
      if (prev.lastErrorCode === errCode) {
        next.sameMistakeCount += 1;
      } else {
        next.sameMistakeCount = 1;
        next.lastErrorCode = errCode;
      }
      next.state = "CORRECTING_MISTAKE";
      return {
        next,
        rationale: `Қате анықталды (${errCode}) — дұрыс жауапты ашпай, нақты қадамды түзетеміз.`,
        allowFinalAnswerReveal: false,
      };
    }

    case "ASKED_FOR_FINAL_ANSWER":
    case "REQUEST_HINT":
    case "STUCK_CONFUSED": {
      // 3-деңгейден аспайды және ЕШҚАШАН соңғы жауапты автоматты ашпайды!
      const nextLevel = Math.min(3, Math.max(1, prev.hintLevel + 1)) as 1 | 2 | 3;
      next.hintLevel = nextLevel;
      next.hintsGiven += 1;
      next.state =
        nextLevel === 1
          ? "HINT_LEVEL_1"
          : nextLevel === 2
          ? "HINT_LEVEL_2"
          : "HINT_LEVEL_3";
      return {
        next,
        rationale: `${nextLevel}-деңгейлі ишара (автоматты жауап ашу өшірулі).`,
        allowFinalAnswerReveal: false,
      };
    }

    case "START_PRACTICE":
      next.state = "PRACTICE";
      return {
        next,
        rationale: "Бекіту жаттығулары басталды.",
        allowFinalAnswerReveal: false,
      };

    case "START_REVIEW":
      next.state = "REVIEW";
      return {
        next,
        rationale: "Бұрынғы тақырыпты аралық қайталау.",
        allowFinalAnswerReveal: false,
      };

    case "ANSWER_SUBMITTED":
    default:
      next.state = "CHECKING_ANSWER";
      return {
        next,
        rationale: "Оқушының жауабы тексеріліп жатыр.",
        allowFinalAnswerReveal: false,
      };
  }
}
