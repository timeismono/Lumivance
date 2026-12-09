import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { validateModuleManifest } from './module-schema.validate';
import * as store from './modules.store';

@Injectable()
export class ModulesService {
  policy() {
    return {
      declarativeOnly: true,
      executableCode: false,
      personalTestIsolated: true,
      notes: [
        'E3 declarative module-schema runtime (ADR-005)',
        'No download/execute arbitrary code; no model Shell/SQL',
        'Uninstall keeps records unless deleteData=true',
        'testOnly modules run in isolated test status without production side effects',
      ],
    };
  }

  validate(body: unknown) {
    return validateModuleManifest(body);
  }

  list(spaceId: string) {
    return { items: store.listModules(spaceId) };
  }

  install(spaceId: string, body: unknown) {
    const result = validateModuleManifest(body);
    if (!result.ok || !result.normalized) {
      throw new BadRequestException({ code: 'INVALID_MANIFEST', issues: result.issues });
    }
    return store.installModule(spaceId, result.normalized);
  }

  setStatus(spaceId: string, moduleId: string, status: 'active' | 'disabled') {
    const row = store.setModuleStatus(spaceId, moduleId, status);
    if (!row) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    return row;
  }

  uninstall(spaceId: string, moduleId: string, deleteData = false) {
    if (!store.uninstallModule(spaceId, moduleId, { deleteData })) {
      throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    }
    return { ok: true, dataDeleted: deleteData };
  }

  listRecords(spaceId: string, moduleId: string) {
    const mod = store.getModule(spaceId, moduleId);
    if (!mod) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    if (mod.status === 'disabled') {
      throw new ForbiddenException({ code: 'MODULE_DISABLED' });
    }
    return { items: store.listRecords(spaceId, moduleId), status: mod.status };
  }

  createRecord(spaceId: string, moduleId: string, values: Record<string, unknown>) {
    const mod = store.getModule(spaceId, moduleId);
    if (!mod) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    if (mod.status === 'disabled') {
      throw new ForbiddenException({ code: 'MODULE_DISABLED' });
    }
    if (!mod.manifest.actions.includes('record.create')) {
      throw new ForbiddenException({ code: 'ACTION_NOT_ALLOWED' });
    }
    const cleaned: Record<string, unknown> = {};
    for (const field of mod.manifest.fields) {
      const v = values[field.id];
      if ((v === undefined || v === null || v === '') && field.required) {
        throw new BadRequestException({ code: 'MISSING_FIELD', field: field.id });
      }
      if (v !== undefined) cleaned[field.id] = v;
    }
    // Reject unknown keys that look like code payloads
    for (const key of Object.keys(values)) {
      if (['script', 'code', 'expression', 'eval'].includes(key)) {
        throw new BadRequestException({ code: 'FORBIDDEN_VALUE_KEY', key });
      }
    }
    return store.createRecord({
      spaceId,
      moduleId,
      namespace: mod.manifest.storageNamespace,
      values: cleaned,
    });
  }

  deleteRecord(spaceId: string, moduleId: string, recordId: string) {
    const mod = store.getModule(spaceId, moduleId);
    if (!mod) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    if (!mod.manifest.actions.includes('record.delete')) {
      throw new ForbiddenException({ code: 'ACTION_NOT_ALLOWED' });
    }
    if (!store.deleteRecord(spaceId, moduleId, recordId)) {
      throw new NotFoundException({ code: 'RECORD_NOT_FOUND' });
    }
    return { ok: true };
  }
}
