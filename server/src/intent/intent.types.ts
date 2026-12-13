export const INTENT_TYPES = [
  'CHAT','QUESTION','ADVICE','DATA_QUERY','DATA_ANALYSIS','RECORD_CREATE',
  'RECORD_UPDATE','PLANNING','MODULE_CREATE','MODULE_MODIFY','UI_CUSTOMIZE',
  'AGENT_TASK','AUTOMATION_CREATE','MEMORY_QUERY','MEMORY_UPDATE','TROUBLESHOOTING',
] as const;
export type IntentType = (typeof INTENT_TYPES)[number];
export type ProactivityMode = 'concise' | 'balanced' | 'cocreate' | 'professional';
export type RequirementState =
  | 'DRAFT' | 'DISCOVERING' | 'CLARIFYING' | 'DESIGNING' | 'REVIEWING'
  | 'REVISING' | 'READY' | 'CONFIRMED' | 'HANDOFF' | 'CANCELLED' | 'FAILED';
export type QuestionKind =
  | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'FREE_TEXT' | 'NUMBER_INPUT'
  | 'DATE_SELECTION' | 'OPTIONAL_SELECTION' | 'PROPOSAL_REVIEW' | 'APPROVAL_REQUEST';
export interface IntentQuestion {
  questionId: string; conversationId: string; taskId: string; kind: QuestionKind;
  title: string; description?: string;
  options?: { id: string; label: string; description?: string; recommended?: boolean }[];
  required: boolean; allowSkip: boolean; allowCustom: boolean;
  status: 'pending' | 'answered' | 'skipped' | 'expired';
  answer?: string; expiresAt: string;
}
export interface RequirementTask {
  taskId: string; userId: string; spaceId: string; conversationId: string;
  originalGoal: string; intents: IntentType[]; state: RequirementState;
  explicit: string[]; inferred: string[]; suggestions: string[]; confirmed: string[];
  rejected: string[]; openQuestions: IntentQuestion[]; answered: Record<string, string>;
  proposal?: SolutionProposal; version: number; history: { at: string; event: string }[];
  createdAt: string; updatedAt: string;
}
export interface SolutionProposal {
  title: string; positioning: string; scenarios: string[];
  features: { id: string; label: string; support: 'supported' | 'composable' | 'future' | 'unsupported'; selected: boolean; note?: string }[];
  pages: string[]; flow: string[]; permissions: string[]; limitations: string[];
  purpose?: string; coreOps?: string[]; dataModel?: string[]; logic?: string[]; visual?: string;
}
export type ResponseBlockType =
  | 'TEXT' | 'CLARIFICATION' | 'OPTIONS' | 'RECOMMENDATION' | 'PLAN'
  | 'MODULE_PROPOSAL' | 'ACTION_PROPOSAL' | 'APPROVAL_REQUEST' | 'TOOL_RESULT' | 'ERROR';
export interface ResponseBlock {
  type: ResponseBlockType; text?: string; question?: IntentQuestion;
  proposal?: SolutionProposal; taskId?: string; state?: RequirementState;
  genui?: unknown;
}
export interface IntentAnalysis {
  intents: IntentType[]; complexity: 'simple' | 'explicit' | 'complex';
  needsClarification: boolean; reason: string; explicit: string[];
  inferred: string[]; missing: string[]; domain: string;
}
