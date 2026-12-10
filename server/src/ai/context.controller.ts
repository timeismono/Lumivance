import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { MemoryService } from '../memory/memory.service';
import {
  buildContext,
  type ContextAuthorization,
} from './context-engine';

@Controller('v1/ai/context')
export class ContextController {
  constructor(
    private readonly identity: IdentityService,
    private readonly memory: MemoryService,
  ) {}

  private async me(authorization?: string) {
    const session = await this.identity.me(authorization);
    if (!session) throw new UnauthorizedException({ code: 'UNAUTHENTICATED' });
    return session;
  }

  @Get('policy')
  policy() {
    return {
      version: 'u04.1',
      layers: [
        'Conversation History',
        'User Records',
        'Personal Memory (opt-in)',
        'Retrieved Context',
        'External Sources (explicit auth)',
      ],
      rules: [
        'History is not automatic permanent memory',
        'Inferred preferences ≠ user-stated facts',
        'Authorization enforced in business layer',
        'Budget truncates lowest-priority context first',
      ],
    };
  }

  @Post('preview')
  async preview(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      messages?: Array<{ role: string; content: string }>;
      auth?: Partial<ContextAuthorization>;
      attachments?: Array<{ id: string; name: string; summary?: string }>;
      maxTokens?: number;
    },
  ) {
    const me = await this.me(authorization);
    const mem = this.memory.context(me.spaceId);
    const auth: ContextAuthorization = {
      memoryEnabled: body.auth?.memoryEnabled ?? mem.enabled,
      allowAttachments: body.auth?.allowAttachments ?? false,
      allowLifeModules: body.auth?.allowLifeModules ?? false,
      allowExternal: body.auth?.allowExternal ?? false,
    };
    const built = buildContext({
      spaceId: me.spaceId,
      conversationMessages: body.messages ?? [],
      auth,
      attachments: body.attachments,
      budget: body.maxTokens ? { maxTokens: body.maxTokens } : undefined,
    });
    return {
      sourcesView: built.sourcesView,
      usedCount: built.used.length,
      omittedCount: built.omitted.length,
      budget: built.budget,
      used: built.used.map((u) => ({
        id: u.id,
        kind: u.kind,
        tokensEstimate: u.tokensEstimate,
        preview: u.content.slice(0, 120),
      })),
      omitted: built.omitted.map((o) => ({
        id: o.id,
        kind: o.kind,
        reason: o.meta?.reason ?? 'unauthorized_or_budget',
      })),
    };
  }
}
