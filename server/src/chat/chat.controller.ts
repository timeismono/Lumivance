import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Res,
} from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { Response } from 'express';
import { IdentityService } from '../identity/identity.service';
import { ChatService } from './chat.service';

class CreateSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  title?: string;
}

class SendMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  content!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  model?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  requestId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  mode?: string;
}

class RenameDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  title!: string;
}

class ModelDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  model?: string;
}

@Controller('v1/chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly identityService: IdentityService,
  ) {}

  @Post('sessions')
  async create(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: CreateSessionDto,
  ) {
    const me = await this.identityService.me(authorization);
    return this.chatService.create(me.userId, me.spaceId, body.title);
  }

  @Get('sessions')
  async list(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return { items: this.chatService.list(me.userId, me.spaceId) };
  }

  @Get('sessions/:id')
  async get(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.chatService.get(id, me.userId, me.spaceId);
  }

  @Patch('sessions/:id')
  async rename(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: RenameDto,
  ) {
    const me = await this.identityService.me(authorization);
    return this.chatService.rename(id, me.userId, me.spaceId, body.title);
  }

  @Post('sessions/:id/model')
  async setModel(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: ModelDto,
  ) {
    const me = await this.identityService.me(authorization);
    return this.chatService.setModel(id, me.userId, me.spaceId, body.model);
  }

  @Delete('sessions/:id')
  async remove(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.chatService.remove(id, me.userId, me.spaceId);
  }

  @Post('sessions/:id/clear')
  async clear(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.chatService.clear(id, me.userId, me.spaceId);
  }

  @Post('sessions/:id/messages')
  async send(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: SendMessageDto,
  ) {
    const me = await this.identityService.me(authorization);
    return this.chatService.send({
      sessionId: id,
      userId: me.userId,
      spaceId: me.spaceId,
      content: body.content,
      model: body.model,
      mode: body.mode as any,
    });
  }

  @Post('requests/:requestId/cancel')
  async cancel(
    @Headers('authorization') authorization: string | undefined,
    @Param('requestId') requestId: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.chatService.cancel(requestId, me.userId);
  }

  @Post('sessions/:id/messages/stream')
  async stream(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: SendMessageDto,
    @Res() res: Response,
  ) {
    const me = await this.identityService.me(authorization);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const ac = new AbortController();
    res.on('close', () => ac.abort());

    try {
      for await (const event of this.chatService.streamSend({
        sessionId: id,
        userId: me.userId,
        spaceId: me.spaceId,
        content: body.content,
        model: body.model,
        requestId: body.requestId,
        mode: body.mode as any,
        signal: ac.signal,
      })) {
        const payload = {
          conversationId: event.conversationId,
          requestId: event.requestId,
          sequence: event.sequence,
          timestamp: event.timestamp,
          ...event.data,
        };
        res.write(`event: ${event.event}\n`);
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    } catch {
      res.write(`event: response.failed\ndata: ${JSON.stringify({
        requestId: body.requestId,
        mode: body.mode as any, code: 'CHAT_PROCESSING_FAILED',
        message: '本次对话未能完成，请检查历史记录后再重试。',
      })}\n\n`);
    } finally {
      res.end();
    }
  }
}
