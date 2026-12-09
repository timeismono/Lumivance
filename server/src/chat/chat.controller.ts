import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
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
  @MaxLength(4000)
  content!: string;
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
    });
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
        signal: ac.signal,
      })) {
        res.write(`event: ${event.event}\n`);
        res.write(`data: ${JSON.stringify(event.data)}\n\n`);
      }
    } catch (error) {
      res.write(
        `event: error\ndata: ${JSON.stringify({
          message: error instanceof Error ? error.message : 'unknown',
        })}\n\n`,
      );
    } finally {
      res.end();
    }
  }
}
