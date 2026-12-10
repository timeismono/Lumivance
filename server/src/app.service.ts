import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { checkDatabase, isDatabaseConfigured } from './db/client';

@Injectable()
export class AppService {
  async getHealth(requestId?: string) {
    const db = await checkDatabase();
    return {
      status: 'ok',
      service: 'lumivance-server',
      version: process.env.npm_package_version ?? require('../package.json').version,
      timestamp: new Date().toISOString(),
      requestId:
        requestId && requestId.trim().length > 0 ? requestId : randomUUID(),
      database: {
        configured: isDatabaseConfigured(),
        ok: db.ok,
        detail: db.detail,
      },
    };
  }
}
