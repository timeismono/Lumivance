import * as memoryStore from '../memory/memory.store';

export type ContextSourceKind =
  | 'conversation'
  | 'personal_memory'
  | 'attachment'
  | 'life_module'
  | 'model_preference'
  | 'user_profile'
  | 'external';

export type ContextChunk = {
  id: string;
  kind: ContextSourceKind;
  content: string;
  tokensEstimate: number;
  authorized: boolean;
  sensitivity?: string;
  meta?: Record<string, unknown>;
};

export type ContextAuthorization = {
  memoryEnabled: boolean;
  allowAttachments: boolean;
  allowLifeModules: boolean;
  allowExternal: boolean;
};

export type ContextBudget = {
  maxTokens: number;
  reservedSystem: number;
  reservedReply: number;
};

const DEFAULT_BUDGET: ContextBudget = {
  maxTokens: 6000,
  reservedSystem: 400,
  reservedReply: 1024,
};

export function estimateTokens(text: string): number {
  // Rough CJK-aware estimate — not billed usage.
  const s = text || '';
  const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  const rest = s.length - cjk;
  return Math.ceil(cjk * 1.2 + rest / 4);
}

/**
 * Assemble authorized context under a token budget.
 * Permission decisions belong here / business layer — not prompt-only.
 */
export function buildContext(input: {
  spaceId: string;
  conversationMessages: Array<{ role: string; content: string }>;
  auth: ContextAuthorization;
  attachments?: Array<{ id: string; name: string; summary?: string }>;
  lifeSnippets?: Array<{ id: string; content: string }>;
  modelPreference?: string;
  userProfile?: string;
  budget?: Partial<ContextBudget>;
}): {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  used: ContextChunk[];
  omitted: ContextChunk[];
  budget: ContextBudget;
  sourcesView: Array<{ kind: ContextSourceKind; count: number }>;
} {
  const budget = { ...DEFAULT_BUDGET, ...(input.budget ?? {}) };
  const usable =
    budget.maxTokens - budget.reservedSystem - budget.reservedReply;
  const used: ContextChunk[] = [];
  const omitted: ContextChunk[] = [];
  let spent = 0;

  const take = (chunk: ContextChunk) => {
    if (!chunk.authorized) {
      omitted.push(chunk);
      return;
    }
    if (spent + chunk.tokensEstimate > usable) {
      omitted.push({ ...chunk, meta: { ...(chunk.meta ?? {}), reason: 'budget' } });
      return;
    }
    used.push(chunk);
    spent += chunk.tokensEstimate;
  };

  if (input.modelPreference) {
    take({
      id: 'model-pref',
      kind: 'model_preference',
      content: `Preferred model: ${input.modelPreference}`,
      tokensEstimate: estimateTokens(input.modelPreference) + 8,
      authorized: true,
    });
  }

  if (input.userProfile) {
    take({
      id: 'user-profile',
      kind: 'user_profile',
      content: input.userProfile.slice(0, 500),
      tokensEstimate: estimateTokens(input.userProfile.slice(0, 500)),
      authorized: true,
    });
  }

  if (input.auth.memoryEnabled) {
    const mem = memoryStore.contextSnippets(input.spaceId, 8);
    for (const m of mem) {
      take({
        id: m.id,
        kind: 'personal_memory',
        content: `[${m.purpose}] ${m.content}`,
        tokensEstimate: estimateTokens(m.content) + 10,
        authorized: true,
        sensitivity: m.sensitivity,
      });
    }
  }

  if (input.auth.allowAttachments && input.attachments?.length) {
    for (const a of input.attachments) {
      const text = a.summary
        ? `Attachment ${a.name}: ${a.summary}`
        : `Attachment selected: ${a.name} (content not inlined)`;
      take({
        id: a.id,
        kind: 'attachment',
        content: text,
        tokensEstimate: estimateTokens(text),
        authorized: true,
      });
    }
  }

  if (input.auth.allowLifeModules && input.lifeSnippets?.length) {
    for (const l of input.lifeSnippets) {
      take({
        id: l.id,
        kind: 'life_module',
        content: l.content,
        tokensEstimate: estimateTokens(l.content),
        authorized: true,
      });
    }
  }

  // Conversation last — keep recent messages within remaining budget
  const convo = [...input.conversationMessages];
  const convoChunks: ContextChunk[] = convo.map((m, i) => ({
    id: `msg-${i}`,
    kind: 'conversation' as const,
    content: `${m.role}: ${m.content}`,
    tokensEstimate: estimateTokens(m.content) + 4,
    authorized: true,
    meta: { role: m.role },
  }));
  // Prefer newest
  for (const c of [...convoChunks].reverse()) {
    take(c);
  }

  const systemParts = used
    .filter((c) => c.kind !== 'conversation')
    .map((c) => `- (${c.kind}) ${c.content}`);
  const messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }> = [];
  if (systemParts.length) {
    messages.push({
      role: 'system',
      content:
        'Authorized context only. Do not assume access beyond this list.\n' +
        systemParts.join('\n'),
    });
  }
  const convoUsed = used
    .filter((c) => c.kind === 'conversation')
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  for (const c of convoUsed) {
    const role = (c.meta?.role as string) || 'user';
    if (role === 'system' || role === 'user' || role === 'assistant') {
      const content = c.content.replace(/^(system|user|assistant):\s*/i, '');
      messages.push({ role, content });
    }
  }

  const sourcesView = (
    [
      'conversation',
      'personal_memory',
      'attachment',
      'life_module',
      'model_preference',
      'user_profile',
      'external',
    ] as ContextSourceKind[]
  ).map((kind) => ({
    kind,
    count: used.filter((u) => u.kind === kind).length,
  }));

  return { messages, used, omitted, budget, sourcesView };
}
