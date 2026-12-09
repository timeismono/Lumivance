import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { IdentityModule } from '../identity/identity.module';
import { MemoryModule } from '../memory/memory.module';
import { StudioModule } from '../studio/studio.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  imports: [IdentityModule, AiModule, MemoryModule, StudioModule],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
