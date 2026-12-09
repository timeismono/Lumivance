export function securityPolicy() {
  return {
    stage: 'P28 RC security audit',
    releaseBlockers: [
      'cross_user_space_read_write_must_fail',
      'model_output_cannot_bypass_approval',
      'hide_uninstall_must_not_delete_facts',
      'revoked_memory_excluded_from_search',
      'release_must_not_ship_dev_routes_or_secrets',
    ],
    privacy: {
      syncDefault: false,
      memoryDefault: false,
      exportFormats: ['lumivance-export/0.1', 'lumivance-export/0.2'],
      spaceDeleteConfirm: 'DELETE_MY_SPACE',
      sensitiveExport: 'counts_only',
    },
    stability: {
      healthPath: '/health',
      fileBackedStores: true,
      databaseOptional: true,
    },
    disasterRecovery: {
      primary: 'device_local_authoritative',
      serverFileStores: 'server/data/** (gitignored)',
      wipe: 'POST /v1/data/delete-space',
      export: 'GET /v1/data/export',
      runbook: 'docs/security/DR-RUNBOOK.md',
    },
    e4Status: 'DEFERRED',
  };
}
