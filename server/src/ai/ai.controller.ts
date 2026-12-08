import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AiService } from './ai.service';

class ChatMessageDto {
  @IsString()
  role!: 'system' | 'user' | 'assistant';

  @IsString()
  content!: string;
}

class ChatDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  messages!: ChatMessageDto[];

  @IsOptional()
  @IsString()
  model?: string;
}

@Controller('v1/ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('status')
  status() {
    return this.aiService.status();
  }

  @Get('models')
  models() {
    return { items: this.aiService.listModels() };
  }

  @Post('ping')
  ping(@Query('model') model?: string) {
    return this.aiService.ping(model);
  }

  @Post('chat')
  chat(@Body() body: ChatDto) {
    return this.aiService.chat(body.messages, body.model);
  }
}
