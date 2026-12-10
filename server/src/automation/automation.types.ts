export type AutomationTriggerKind =
  | 'manual'
  | 'once_at'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'business_event';

export type AutomationDefinition = {
  id: string;
  spaceId: string;
  userId: string;
  title: string;
  description: string;
  scenarioId?: string;
  trigger: {
    kind: AutomationTriggerKind;
    /** ISO time or HH:mm for daily */
    at?: string;
    /** 0-6 for weekly (Sun=0) */
    dayOfWeek?: number;
    /** 1-28 for monthly */
    dayOfMonth?: number;
    timezone: string;
    eventName?: string;
  };
  /** Workflow definition id OR built-in scenario */
  workflowId?: string | null;
  builtin?: 'daily_life_brief' | 'weekly_todo_summary' | 'weekly_grocery_draft';
  status: 'active' | 'paused' | 'deleted';
  lastRunAt?: string | null;
  nextRunAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AutomationRun = {
  id: string;
  automationId: string;
  spaceId: string;
  userId: string;
  status: 'SUCCEEDED' | 'FAILED' | 'SKIPPED' | 'AWAITING_APPROVAL';
  output?: unknown;
  error?: string;
  createdAt: string;
};

export const AUTOMATION_RUNTIME_NOTE =
  'Automations run on this local Lumivance server process. If the PC is off, the service stopped, or the network is down, schedules will not fire. This is not a permanent cloud always-on service.';
