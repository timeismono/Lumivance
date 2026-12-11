import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { validateAiBaseUrl } from './url-safety';

export type ProviderKind =
  | 'openai_compatible'
  | 'openai'
  | 'anthropic'
  | 'deepseek'
  | 'minimax'
  | 'gemini_compatible'
  | 'ollama'
  | 'custom_compatible';

export type StoredProvider = {
  id: string;
  userId: string;
  spaceId: string;
  kind: ProviderKind;
  label: string;
  baseUrl: string;
  /** Never returned to clients. */
  apiKeyEnc?: string;
  hasApiKey: boolean;
  enabled: boolean;
  trustedLocal: boolean;
  createdAt: string;
  updatedAt: string;
  lastError?: string | null;
  lastTestAt?: string | null;
  lastTestOk?: boolean | null;
};

export type StoredModel = {
  id: string;
  providerId: string;
  userId: string;
  spaceId: string;
  modelId: string;
  displayName: string;
  capabilities: ModelCapabilityDecl;
  enabled: boolean;
  role?: 'default' | 'fallback' | 'voice' | 'image' | 'embedding' | 'none';
  createdAt: string;
  updatedAt: string;
  status: 'candidate' | 'verified' | 'failed' | 'disabled' | 'blocked';
  notes?: string;
};

export type ModelCapabilityDecl = {
  textChat: boolean;
  streaming: boolean | 'unknown';
  imageInput: boolean;
  fileInput: boolean;
  audioInput: boolean;
  audioOutput: boolean;
  toolCalling: boolean | 'unknown';
  structuredOutput: boolean | 'unknown';
  imageGeneration: boolean;
  embedding: boolean;
  contextLength?: number | null;
  maxOutputTokens?: number | null;
};

export type StoredSelection = {
  userId: string;
  spaceId: string;
  providerId: string;
  modelId: string;
  updatedAt: string;
};

type VaultFile = {
  version: 1;
  providers: StoredProvider[];
  models: StoredModel[];
  selections?: StoredSelection[];
};

const DATA_DIR = join(process.cwd(), 'data', 'ai-vault');
const DB_FILE = join(DATA_DIR, 'providers.json');

function masterKey(): Buffer {
  const raw =
    process.env.LUMIVANCE_AI_VAULT_KEY?.trim() ||
    process.env.LUMIVANCE_AI_API_KEY?.trim();
  if (!raw || raw.length < 24) throw new Error('AI credential vault is not securely configured');
  return createHash('sha256').update(raw).digest();
}

function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', masterKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64');
}

function decryptSecret(payload: string): string {
  const buf = Buffer.from(payload, 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', masterKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    'utf8',
  );
}

function load(): VaultFile {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) {
    const empty: VaultFile = { version: 1, providers: [], models: [] };
    writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  return JSON.parse(readFileSync(DB_FILE, 'utf8')) as VaultFile;
}

function save(db: VaultFile) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function defaultCapabilities(
  kind: ProviderKind,
): ModelCapabilityDecl {
  const base: ModelCapabilityDecl = {
    textChat: true,
    streaming: 'unknown',
    imageInput: false,
    fileInput: false,
    audioInput: false,
    audioOutput: false,
    toolCalling: 'unknown',
    structuredOutput: 'unknown',
    imageGeneration: false,
    embedding: false,
    contextLength: null,
    maxOutputTokens: null,
  };
  if (kind === 'ollama') {
    return { ...base, streaming: true };
  }
  return base;
}

export function listProviders(userId: string, spaceId: string) {
  return load()
    .providers.filter((p) => p.userId === userId && p.spaceId === spaceId)
    .map(publicProvider);
}

export function publicProvider(p: StoredProvider) {
  const { apiKeyEnc: _drop, ...rest } = p;
  return rest;
}

export function getProvider(
  id: string,
  userId: string,
  spaceId: string,
): StoredProvider | null {
  const p = load().providers.find((x) => x.id === id);
  if (!p || p.userId !== userId || p.spaceId !== spaceId) return null;
  return p;
}

export function resolveApiKey(provider: StoredProvider): string | null {
  if (!provider.apiKeyEnc) return null;
  try {
    return decryptSecret(provider.apiKeyEnc);
  } catch {
    return null;
  }
}

export function addProvider(input: {
  userId: string;
  spaceId: string;
  kind: ProviderKind;
  label: string;
  baseUrl: string;
  apiKey?: string;
  trustedLocal?: boolean;
}) {
  const allowLoopback = input.kind === 'ollama' || input.trustedLocal === true;
  const urlCheck = validateAiBaseUrl(input.baseUrl, {
    allowLoopbackHttp: allowLoopback,
  });
  if (!urlCheck.ok) {
    return { ok: false as const, error: urlCheck };
  }
  if (input.kind === 'ollama' && !allowLoopback) {
    return {
      ok: false as const,
      error: {
        ok: false as const,
        code: 'OLLAMA_TRUST_REQUIRED',
        message: 'Ollama requires trustedLocal loopback configuration',
      },
    };
  }

  const now = new Date().toISOString();
  const row: StoredProvider = {
    id: randomUUID(),
    userId: input.userId,
    spaceId: input.spaceId,
    kind: input.kind,
    label: input.label.trim() || input.kind,
    baseUrl: urlCheck.normalized,
    apiKeyEnc: input.apiKey?.trim()
      ? encryptSecret(input.apiKey.trim())
      : undefined,
    hasApiKey: Boolean(input.apiKey?.trim()),
    enabled: true,
    trustedLocal: Boolean(input.trustedLocal) || input.kind === 'ollama',
    createdAt: now,
    updatedAt: now,
  };
  const db = load();
  db.providers.push(row);
  save(db);
  return { ok: true as const, provider: publicProvider(row) };
}

export function updateProvider(
  id: string,
  userId: string,
  spaceId: string,
  patch: {
    label?: string;
    baseUrl?: string;
    apiKey?: string | null;
    enabled?: boolean;
    trustedLocal?: boolean;
    lastError?: string | null;
    lastTestAt?: string | null;
    lastTestOk?: boolean | null;
  },
) {
  const db = load();
  const idx = db.providers.findIndex(
    (p) => p.id === id && p.userId === userId && p.spaceId === spaceId,
  );
  if (idx < 0) return null;
  const cur = db.providers[idx];
  if (patch.baseUrl !== undefined) {
    const urlCheck = validateAiBaseUrl(patch.baseUrl, {
      allowLoopbackHttp: cur.kind === 'ollama' || cur.trustedLocal,
    });
    if (!urlCheck.ok) return { ok: false as const, error: urlCheck };
    cur.baseUrl = urlCheck.normalized;
  }
  if (patch.label !== undefined) cur.label = patch.label.trim() || cur.label;
  if (patch.enabled !== undefined) cur.enabled = patch.enabled;
  if (patch.trustedLocal !== undefined) cur.trustedLocal = patch.trustedLocal;
  if (patch.apiKey === null) {
    cur.apiKeyEnc = undefined;
    cur.hasApiKey = false;
  } else if (typeof patch.apiKey === 'string' && patch.apiKey.trim()) {
    cur.apiKeyEnc = encryptSecret(patch.apiKey.trim());
    cur.hasApiKey = true;
  }
  if (patch.lastError !== undefined) cur.lastError = patch.lastError;
  if (patch.lastTestAt !== undefined) cur.lastTestAt = patch.lastTestAt;
  if (patch.lastTestOk !== undefined) cur.lastTestOk = patch.lastTestOk;
  cur.updatedAt = new Date().toISOString();
  db.providers[idx] = cur;
  save(db);
  return { ok: true as const, provider: publicProvider(cur) };
}

export function deleteProvider(id: string, userId: string, spaceId: string) {
  const db = load();
  const before = db.providers.length;
  db.providers = db.providers.filter(
    (p) => !(p.id === id && p.userId === userId && p.spaceId === spaceId),
  );
  db.models = db.models.filter(
    (m) =>
      !(m.providerId === id && m.userId === userId && m.spaceId === spaceId),
  );
  if (db.providers.length === before) return false;
  save(db);
  return true;
}

export function listModels(userId: string, spaceId: string) {
  return load().models.filter(
    (m) => m.userId === userId && m.spaceId === spaceId,
  );
}

export function upsertModel(input: {
  userId: string;
  spaceId: string;
  providerId: string;
  modelId: string;
  displayName?: string;
  capabilities?: Partial<ModelCapabilityDecl>;
  role?: StoredModel['role'];
  status?: StoredModel['status'];
  notes?: string;
  enabled?: boolean;
}) {
  const db = load();
  const provider = db.providers.find(
    (p) =>
      p.id === input.providerId &&
      p.userId === input.userId &&
      p.spaceId === input.spaceId,
  );
  if (!provider) return null;
  const now = new Date().toISOString();
  const existing = db.models.find(
    (m) =>
      m.providerId === input.providerId &&
      m.modelId === input.modelId &&
      m.userId === input.userId &&
      m.spaceId === input.spaceId,
  );
  const caps = {
    ...defaultCapabilities(provider.kind),
    ...(existing?.capabilities ?? {}),
    ...(input.capabilities ?? {}),
  };
  if (existing) {
    existing.displayName = input.displayName?.trim() || existing.displayName;
    existing.capabilities = caps;
    if (input.role !== undefined) existing.role = input.role;
    if (input.status !== undefined) existing.status = input.status;
    if (input.notes !== undefined) existing.notes = input.notes;
    if (input.enabled !== undefined) existing.enabled = input.enabled;
    existing.updatedAt = now;
    save(db);
    return existing;
  }
  const row: StoredModel = {
    id: randomUUID(),
    providerId: input.providerId,
    userId: input.userId,
    spaceId: input.spaceId,
    modelId: input.modelId,
    displayName: input.displayName?.trim() || input.modelId,
    capabilities: caps,
    enabled: input.enabled ?? true,
    role: input.role ?? 'none',
    createdAt: now,
    updatedAt: now,
    status: input.status ?? 'candidate',
    notes: input.notes,
  };
  db.models.push(row);
  save(db);
  return row;
}

export function deleteModel(id: string, userId: string, spaceId: string) {
  const db = load();
  const before = db.models.length;
  db.models = db.models.filter(
    (m) => !(m.id === id && m.userId === userId && m.spaceId === spaceId),
  );
  if (db.models.length === before) return false;
  save(db);
  return true;
}

export function setModelRole(
  userId: string,
  spaceId: string,
  modelRowId: string,
  role: StoredModel['role'],
) {
  const db = load();
  const target = db.models.find(
    (m) => m.id === modelRowId && m.userId === userId && m.spaceId === spaceId,
  );
  if (!target) return null;
  if (role && role !== 'none') {
    for (const m of db.models) {
      if (
        m.userId === userId &&
        m.spaceId === spaceId &&
        m.role === role &&
        m.id !== modelRowId
      ) {
        m.role = 'none';
        m.updatedAt = new Date().toISOString();
      }
    }
  }
  target.role = role ?? 'none';
  target.updatedAt = new Date().toISOString();
  save(db);
  return target;
}

export function getSelection(userId: string, spaceId: string): StoredSelection | null {
  return (load().selections ?? []).find(
    (x) => x.userId === userId && x.spaceId === spaceId,
  ) ?? null;
}

export function setSelection(
  userId: string,
  spaceId: string,
  providerId: string,
  modelId: string,
): StoredSelection {
  const db = load();
  db.selections = (db.selections ?? []).filter(
    (x) => !(x.userId === userId && x.spaceId === spaceId),
  );
  const row: StoredSelection = {
    userId, spaceId, providerId, modelId,
    updatedAt: new Date().toISOString(),
  };
  db.selections.push(row);
  save(db);
  return row;
}
