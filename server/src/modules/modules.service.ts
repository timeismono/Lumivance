import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  applyLogicalMigration,
  planMigration,
} from './module-migration';
import { validateModuleManifest } from './module-schema.validate';
import * as store from './modules.store';

@Injectable()
export class ModulesService {
  policy() {
    return {
      declarativeOnly: true,
      executableCode: false,
      personalTestIsolated: true,
      publishAvailable: true,
      versioning: true,
      migration: true,
      notes: [
        'E3 declarative module-schema runtime (ADR-005)',
        'Test records (env=test) never mix into prod listings by default',
        'Publish/rollback require capability approval (P24)',
        'Upgrade requires explicit confirm; permissions cannot silently expand',
        'Uninstall without deleteData retains records',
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

  listRecords(spaceId: string, moduleId: string, env?: 'test' | 'prod') {
    const mod = store.getModule(spaceId, moduleId);
    if (!mod) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    if (mod.status === 'disabled') {
      throw new ForbiddenException({ code: 'MODULE_DISABLED' });
    }
    const resolvedEnv =
      env ?? (mod.status === 'test' || mod.manifest.testOnly ? 'test' : 'prod');
    return {
      items: store.listRecords(spaceId, moduleId, resolvedEnv),
      status: mod.status,
      env: resolvedEnv,
    };
  }

  private checkTool(mod: ReturnType<typeof store.getModule>, values: Record<string,unknown>, partial=false) {
    if (!mod?.manifest.views?.some((v:any)=>v?.type==='PrivateLedger')) return;
    if (!values || typeof values!=='object' || Array.isArray(values)) throw new BadRequestException('INVALID_VALUES');
    for (const f of mod.manifest.fields) {
      if(partial && !Object.prototype.hasOwnProperty.call(values,f.id)) continue;
      const v=values[f.id];
      if((v==null||v==='')&&!f.required) continue;
      const valid = f.type==='boolean'?typeof v==='boolean':
        ['number','money'].includes(f.type)?typeof v==='number'&&Number.isFinite(v):
        typeof v==='string' && v.trim() && v.length<=500 &&
        (f.type!=='enum'||f.enumValues?.includes(v)) &&
        (f.type!=='date'||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().startsWith(v))) &&
        (f.type!=='time'||/^([01]\d|2[0-3]):[0-5]\d$/.test(v));
      if(!valid) throw new BadRequestException({code:'INVALID_FIELD',field:f.id});
    }
  }

  createRecord(spaceId: string, moduleId: string, values: Record<string, unknown>) {
    const mod = store.getModule(spaceId, moduleId);
    if (!mod) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    if (mod.status === 'disabled') {
      throw new ForbiddenException({ code: 'MODULE_DISABLED' });
    }
    this.checkTool(mod,values,false);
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
    for (const key of Object.keys(values)) {
      if (['script', 'code', 'expression', 'eval'].includes(key)) {
        throw new BadRequestException({ code: 'FORBIDDEN_VALUE_KEY', key });
      }
    }
    const env: store.RecordEnv =
      mod.status === 'test' || mod.manifest.testOnly ? 'test' : 'prod';
    return store.createRecord({
      spaceId,
      moduleId,
      namespace: mod.manifest.storageNamespace,
      env,
      values: cleaned,
    });
  }

  updateRecord(
    spaceId: string,
    moduleId: string,
    recordId: string,
    values: Record<string, unknown>,
  ) {
    const mod = store.getModule(spaceId, moduleId);
    if (!mod) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    if (mod.status === 'disabled') {
      throw new ForbiddenException({ code: 'MODULE_DISABLED' });
    }
    this.checkTool(mod,values,true);
    if (!mod.manifest.actions.includes('record.update')) {
      throw new ForbiddenException({ code: 'ACTION_NOT_ALLOWED' });
    }
    const cleaned: Record<string, unknown> = {};
    for (const field of mod.manifest.fields) {
      if (values[field.id] !== undefined) cleaned[field.id] = values[field.id];
    }
    const row = store.updateRecord(spaceId, moduleId, recordId, cleaned);
    if (!row) throw new NotFoundException({ code: 'RECORD_NOT_FOUND' });
    return row;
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

  publish(spaceId: string, moduleId: string) {
    const mod = store.getModule(spaceId, moduleId);
    if (!mod) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    if (mod.status !== 'test' && !mod.manifest.testOnly) {
      throw new BadRequestException({
        code: 'NOT_IN_TEST',
        message: 'Only test modules can be published to production',
      });
    }
    const published = store.publishModule(spaceId, moduleId);
    if (!published) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    return {
      module: published,
      testRecordsRemainIsolated: true,
      prodRecordCount: store.listRecords(spaceId, moduleId, 'prod').length,
      testRecordCount: store.listRecords(spaceId, moduleId, 'test').length,
    };
  }

  rollback(spaceId: string, moduleId: string) {
    const rolled = store.rollbackModule(spaceId, moduleId);
    if (!rolled) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    return {
      module: rolled,
      prodRecordCount: store.listRecords(spaceId, moduleId, 'prod').length,
      note: 'Prod records retained; module restored to previousManifest or disabled',
    };
  }

  previewUpgrade(spaceId: string, moduleId: string, nextManifest: unknown) {
    const mod = store.getModule(spaceId, moduleId);
    if (!mod) throw new NotFoundException({ code: 'MODULE_NOT_FOUND' });
    const validated = validateModuleManifest(nextManifest);
    if (!validated.ok || !validated.normalized) {
      throw new BadRequestException({
        code: 'INVALID_MANIFEST',
        issues: validated.issues,
      });
    }
    if (validated.normalized.id !== moduleId) {
      throw new BadRequestException({ code: 'MODULE_ID_MISMATCH' });
    }
    const plan = planMigration(mod.manifest, validated.normalized);
    const oldPerms = new Set(
      (mod.manifest.permissions ?? []).map((p) => JSON.stringify(p)),
    );
    const newPerms = (validated.normalized.permissions ?? []).filter(
      (p) => !oldPerms.has(JSON.stringify(p)),
    );
    return {
      plan,
      permissionExpansion: newPerms,
      requiresPermissionReconfirm: newPerms.length > 0,
      recordCounts: {
        prod: store.listRecords(spaceId, moduleId, 'prod').length,
        test: store.listRecords(spaceId, moduleId, 'test').length,
      },
      nextManifest: validated.normalized,
    };
  }

  confirmUpgrade(
    spaceId: string,
    moduleId: string,
    nextManifest: unknown,
    opts?: { confirmDestructive?: boolean; confirmPermissionExpansion?: boolean },
  ) {
    const preview = this.previewUpgrade(spaceId, moduleId, nextManifest);
    if (preview.plan.destructive && !opts?.confirmDestructive) {
      throw new BadRequestException({
        code: 'DESTRUCTIVE_MIGRATION_NEEDS_CONFIRM',
        plan: preview.plan,
      });
    }
    if (
      preview.requiresPermissionReconfirm &&
      !opts?.confirmPermissionExpansion
    ) {
      throw new BadRequestException({
        code: 'PERMISSION_EXPANSION_NEEDS_CONFIRM',
        permissionExpansion: preview.permissionExpansion,
      });
    }
    const mod = store.getModule(spaceId, moduleId)!;
    store.installModule(
      spaceId,
      {
        ...preview.nextManifest,
        testOnly: mod.manifest.testOnly,
      },
      mod.status === 'test' ? 'test' : 'active',
      { snapshotPrevious: true },
    );
    const prod = store.listRecords(spaceId, moduleId, 'prod');
    const applied = applyLogicalMigration(
      prod.map((r) => ({ values: r.values })),
      preview.plan,
    );
    return {
      module: store.getModule(spaceId, moduleId),
      plan: preview.plan,
      migration: applied,
      note: 'Logical schema upgrade; orphaned values retained on remove',
    };
  }
}
