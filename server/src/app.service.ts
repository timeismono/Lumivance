import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';

@Injectable()
export class AppService {
  getHealth(requestId?: string) {
    return {
      status: 'ok',
      service: 'lumivance-server',
      timestamp: new Date().toISOString(),
      requestId: requestId && requestId.trim().length > 0 ? requestId : randomUUID(),
    };
  }
}
