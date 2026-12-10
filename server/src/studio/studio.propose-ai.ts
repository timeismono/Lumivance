import { validateModuleManifest } from '../modules/module-schema.validate';
import type { ModuleManifest } from '../modules/module-schema.validate';
import { proposeFromRequirement, type ProposalResult } from './studio.propose';

const SYSTEM = `You are Lumivance Personal Studio schema designer.
Return ONLY compact JSON for a personal module candidate (no markdown).
Shape:
{
  "displayName": string,
  "slug": "snake_case_ascii",
  "fields": [{"id":"snake","type":"string|text|number|money|boolean|date|time|attachment|enum|multi_enum|tags|image_ref|file_ref|relation|computed","required":boolean,"unit":string?,"enumValues":string[]?}],
  "views": [{"type":"Dashboard|RecordList|RecordDetail|CreateForm|EditForm|Search|Filter|Statistics|Settings"}],
  "permissions": ["module:read","module:write"]
}
Rules:
- id becomes personal.{slug}
- No script/code/js/eval/shell/sql/http
- Max 40 fields
- Prefer concrete fields from the user requirement, not a generic title/note template
- Do not claim the module is installed or data is written`;

function extractJson(text: string): unknown | null {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fence ? fence[1] : trimmed;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

export type AiProposalMeta = {
  generationSource: 'model' | 'template_fallback' | 'template';
  model?: string;
  rawPreview?: string;
};

export function buildManifestFromModelJson(
  requirement: string,
  parsed: Record<string, unknown>,
): ProposalResult & { meta: AiProposalMeta } {
  const disclaimer =
    'Personal Studio：AI 候选方案须经服务端 Schema 校验 → Test → 用户确认 → 审批发布；artifact/候选 ≠ 已安装执行';

  const slugRaw = String(parsed.slug ?? 'custom_mod')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const slug = slugRaw || `mod_${Buffer.from(requirement).toString('hex').slice(0, 8)}`;
  const displayName = String(parsed.displayName ?? '私人模块').slice(0, 80);
  const fields = Array.isArray(parsed.fields) ? parsed.fields : [];
  const draft = {
    schemaVersion: '0.1.0',
    id: `personal.${slug}`,
    version: '0.0.1',
    displayName,
    coreCompat: '>=0.7.0',
    fields,
    actions: ['record.create', 'record.list', 'record.update', 'record.delete'],
    views: Array.isArray(parsed.views) ? parsed.views : [{ type: 'RecordList' }],
    permissions: Array.isArray(parsed.permissions)
      ? parsed.permissions
      : ['module:read', 'module:write'],
    storageNamespace: `personal.${slug}`,
    testOnly: true,
  };
  const validation = validateModuleManifest(draft);
  return {
    ok: validation.ok,
    reason: validation.ok ? undefined : 'validation_failed',
    requirement,
    candidate: validation.normalized,
    validation,
    disclaimer,
    meta: { generationSource: 'model' },
  };
}

/** Parse model content into a validated candidate; else null. */
export function tryParseModelProposal(
  requirement: string,
  modelContent: string,
  modelId?: string,
): (ProposalResult & { meta: AiProposalMeta }) | null {
  const parsed = extractJson(modelContent);
  if (!parsed || typeof parsed !== 'object') return null;
  const built = buildManifestFromModelJson(
    requirement,
    parsed as Record<string, unknown>,
  );
  if (!built.ok || !built.candidate) return null;
  return {
    ...built,
    meta: {
      generationSource: 'model',
      model: modelId,
      rawPreview: modelContent.slice(0, 400),
    },
  };
}

export function templateFallback(requirement: string): ProposalResult & {
  meta: AiProposalMeta;
} {
  const base = proposeFromRequirement(requirement);
  return {
    ...base,
    meta: { generationSource: 'template_fallback' },
    disclaimer:
      (base.disclaimer ?? '') +
      ' [generationSource=template_fallback — not free-form AI invent]',
  };
}

export function studioProposeSystemPrompt() {
  return SYSTEM;
}

export type { ModuleManifest };
