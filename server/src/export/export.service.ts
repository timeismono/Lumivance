import { Injectable } from '@nestjs/common';

@Injectable()
export class ExportService {
  buildPreview(userId: string, spaceId: string) {
    return {
      format: 'lumivance-export/0.1',
      userId,
      spaceId,
      generatedAt: new Date().toISOString(),
      entities: {
        todos: 0,
        memories: 0,
        modules: 0,
      },
      notes: [
        'Preview only — no personal business tables wired yet',
        'Sync remains opt-in; default export is local-scope metadata',
      ],
    };
  }
}
