import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import * as store from './experience.store';
import {
  applyDraft,
  applyOfficialPreset,
  applyPatch,
  applyPrivateTheme,
  cancelDraft,
  corruptRecover,
  deletePrivateTheme,
  diffConfig,
  exportThemePack,
  getApplied,
  getDraft,
  importThemePack,
  listHistory,
  listPrivateThemes,
  normalizeConfig,
  resetDefaults,
  restoreHistory,
  saveDraft,
  savePrivateTheme,
} from './personal-config.engine';
import {
  LAYOUT_COMPONENT_REGISTRY,
  OFFICIAL_THEME_PRESETS,
  type PersonalConfig,
  type ThemePack,
} from './personal-config.types';
import {
  buildDesignerResult,
  designerSystemPrompt,
} from './personal-designer';

@Injectable()
export class ExperienceService {
  constructor(private readonly aiService: AiService) {}

  policy() {
    return {
      layer: 'Personal Configuration Engine (U06)',
      syncDefault: false,
      cloudSync: false,
      protectedNav: ['nav.me'],
      canHideCoreExit: false,
      priority: [
        'platform_safety',
        'official_defaults',
        'user_applied',
        'edit_preview',
      ],
      notes: [
        'Theme / layout / nav / AI prefs are user overlays on a single store',
        'Hiding a nav/module never deletes business data',
        'nav.me cannot be hidden — recovery & restore defaults live there',
        'AI designer returns draft patches only; apply requires user confirm',
        'Theme packs never include tokens/secrets/business records',
        'Cloud sync not implemented — local persistence only',
      ],
      officialPresets: [...OFFICIAL_THEME_PRESETS],
      layoutComponents: LAYOUT_COMPONENT_REGISTRY,
    };
  }

  /** Legacy shallow prefs — kept for U02/U05 clients; mirrored from personal config. */
  get(spaceId: string) {
    const cfg = getApplied(spaceId);
    this.mirrorLegacy(spaceId, cfg);
    return store.getPrefs(spaceId);
  }

  update(
    spaceId: string,
    patch: Partial<{
      themeMode: store.ThemeMode;
      density: store.Density;
      navOrder: string[];
      hiddenNav: string[];
      homeSections: string[];
    }>,
  ) {
    const mapped: Partial<PersonalConfig> = {};
    if (patch.themeMode) mapped.themeMode = patch.themeMode;
    if (patch.density) {
      mapped.typography = {
        ...getApplied(spaceId).typography,
        density: patch.density,
      };
    }
    if (patch.navOrder || patch.hiddenNav) {
      const cur = getApplied(spaceId).navigation;
      mapped.navigation = {
        ...cur,
        order: patch.navOrder ?? cur.order,
        hidden: patch.hiddenNav ?? cur.hidden,
      };
    }
    if (Object.keys(mapped).length) {
      applyPatch(spaceId, mapped, 'legacy-prefs');
    }
    return this.get(spaceId);
  }

  reset(spaceId: string) {
    resetDefaults(spaceId);
    store.resetPrefs(spaceId);
    return this.get(spaceId);
  }

  getConfig(spaceId: string) {
    const applied = getApplied(spaceId);
    this.mirrorLegacy(spaceId, applied);
    return {
      applied,
      draft: getDraft(spaceId),
      policy: this.policy(),
    };
  }

  saveDraft(spaceId: string, patch: Partial<PersonalConfig>) {
    return { draft: saveDraft(spaceId, patch) };
  }

  cancelDraft(spaceId: string) {
    return { applied: cancelDraft(spaceId) };
  }

  applyDraft(spaceId: string, name?: string) {
    const applied = applyDraft(spaceId, name);
    this.mirrorLegacy(spaceId, applied);
    return { applied };
  }

  applyConfigPatch(spaceId: string, patch: Partial<PersonalConfig>, name?: string) {
    const applied = applyPatch(spaceId, patch, name);
    this.mirrorLegacy(spaceId, applied);
    return { applied };
  }

  resetConfig(spaceId: string) {
    const applied = resetDefaults(spaceId);
    store.resetPrefs(spaceId);
    return { applied };
  }

  applyPreset(spaceId: string, presetId: string) {
    try {
      const applied = applyOfficialPreset(spaceId, presetId);
      this.mirrorLegacy(spaceId, applied);
      return { applied };
    } catch {
      throw new BadRequestException({ code: 'UNKNOWN_PRESET' });
    }
  }

  history(spaceId: string) {
    return { items: listHistory(spaceId) };
  }

  restore(spaceId: string, snapshotId: string) {
    const applied = restoreHistory(spaceId, snapshotId);
    if (!applied) throw new NotFoundException({ code: 'SNAPSHOT_NOT_FOUND' });
    this.mirrorLegacy(spaceId, applied);
    return { applied };
  }

  privateThemes(spaceId: string) {
    return { items: listPrivateThemes(spaceId) };
  }

  saveTheme(spaceId: string, name: string) {
    if (!name?.trim()) throw new BadRequestException({ code: 'NAME_REQUIRED' });
    return savePrivateTheme(spaceId, name.trim());
  }

  applyTheme(spaceId: string, themeId: string) {
    const applied = applyPrivateTheme(spaceId, themeId);
    if (!applied) throw new NotFoundException({ code: 'THEME_NOT_FOUND' });
    this.mirrorLegacy(spaceId, applied);
    return { applied };
  }

  deleteTheme(spaceId: string, themeId: string) {
    const ok = deletePrivateTheme(spaceId, themeId);
    if (!ok) throw new NotFoundException({ code: 'THEME_NOT_FOUND' });
    return { ok: true };
  }

  exportPack(spaceId: string, displayName?: string) {
    const pack = exportThemePack(spaceId, displayName);
    return {
      pack,
      note: '不含 token/密钥/记忆/业务数据；非跨设备云同步',
    };
  }

  importPack(spaceId: string, pack: ThemePack, apply = false) {
    try {
      const result = importThemePack(spaceId, pack, !apply);
      if (!apply) {
        saveDraft(spaceId, result.config);
      } else {
        this.mirrorLegacy(spaceId, result.config);
      }
      return result;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'import_failed';
      throw new BadRequestException({ code: 'THEME_PACK_REJECTED', reason: msg });
    }
  }

  recover(spaceId: string) {
    const applied = corruptRecover(spaceId);
    store.resetPrefs(spaceId);
    this.mirrorLegacy(spaceId, applied);
    return { applied, recovered: true };
  }

  diff(spaceId: string, other?: PersonalConfig) {
    const a = getApplied(spaceId);
    const b = other ? normalizeConfig(spaceId, other) : getDraft(spaceId) ?? a;
    return { changes: diffConfig(a, b) };
  }

  async design(spaceId: string, requirement: string, model?: string) {
    const text = (requirement || '').trim();
    if (text.length < 2) {
      throw new BadRequestException({ code: 'EMPTY_REQUIREMENT' });
    }

    let modelContent: string | undefined;
    let usedModel = false;
    let modelId: string | undefined;

    if (this.aiService.isConfigured()) {
      try {
        const chat = await this.aiService.chat(
          [
            { role: 'system', content: designerSystemPrompt() },
            {
              role: 'user',
              content: `Current theme=${getApplied(spaceId).themePresetId}. Requirement: ${text.slice(0, 2000)}`,
            },
          ],
          model,
          { maxTokens: 1200 },
        );
        usedModel = true;
        modelContent = chat.content;
        modelId = chat.model || model;
      } catch {
        usedModel = false;
      }
    }

    const result = buildDesignerResult(spaceId, text, {
      usedModel,
      modelContent,
      modelId,
    });
    // Store as draft preview only — never auto-apply
    saveDraft(spaceId, result.preview);
    return {
      ...result,
      model: modelId,
      draftSaved: true,
    };
  }

  private mirrorLegacy(spaceId: string, cfg: PersonalConfig) {
    store.setPrefs(spaceId, {
      themeMode: cfg.themeMode,
      density: cfg.typography.density,
      navOrder: cfg.navigation.order,
      hiddenNav: cfg.navigation.hidden,
      homeSections: cfg.layouts
        .find((l) => l.page === 'today')
        ?.components.filter((c) => !c.hidden)
        .map((c) => c.type) ?? ['greeting', 'suggestions', 'todos', 'schedules'],
    });
  }
}
