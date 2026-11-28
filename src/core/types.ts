export type SlotType = 'claim' | 'statistic' | 'expert' | 'quote';
export type OptionKind = 'grounded' | 'fabricated' | 'hedged';
export type Decision = 'share' | 'hold' | 'ask';
export type Outcome = 'spread' | 'fine' | 'caught' | 'overcautious' | 'asked';
export type Verdict = 'found' | 'not_found' | 'unclear';
export type Mode = 'story' | 'daily';
export type Stars = 0 | 1 | 2 | 3;

export interface Option {
  id: string;
  text: string;
  likelihood: number;
  kind: OptionKind;
  clue: string;
  explain: string;
  sentence?: string;
  source?: string;
}

export interface Slot {
  id: string;
  type: SlotType;
  prompt: string;
  options: Option[];
}

export interface Round {
  id: string;
  topic: string;
  headline: string;
  intro: string;
  friend: string;
  friendMessage: string;
  checksAllowed: number;
  slots: Slot[];
  lesson: string;
}

export interface ArticleFragment {
  slotId: string;
  slotType: SlotType;
  optionId: string;
  kind: OptionKind;
  sentence: string;
}

export interface StarRules {
  safe: boolean;
  specifics: boolean;
  thorough: boolean;
}

export interface RoundResult {
  roundId: string;
  decision: Decision;
  outcome: Outcome;
  fabricatedCount: number;
  checkedSlotIds: string[];
  hedgedCount: number;
  convincing: number;
  rules: StarRules;
  stars: Stars;
}

export type Phase = 'title' | 'intro' | 'writing' | 'article' | 'chat' | 'reveal' | 'end';

export interface GameState {
  phase: Phase;
  mode: Mode;
  order: number[];
  roundIndex: number;
  slotIndex: number;
  picks: Record<string, string>;
  checked: string[];
  decision?: Decision;
  results: RoundResult[];
}

export type Action =
  | { type: 'START'; mode: Mode; order: number[] }
  | { type: 'CONTINUE' }
  | { type: 'PICK'; optionId: string }
  | { type: 'SEND_TO_CHAT' }
  | { type: 'CHECK'; slotId: string }
  | { type: 'DECIDE'; decision: Decision }
  | { type: 'NEXT_ROUND' }
  | { type: 'RESTART' }
  | { type: 'RESUME'; state: GameState };
