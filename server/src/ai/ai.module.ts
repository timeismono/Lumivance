import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { MemoryModule } from '../memory/memory.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { ContextController } from './context.controller';
import { GatewayController } from './gateway.controller';
import { GatewayService } from './gateway.service';
import { ModelCenterController } from './model-center.controller';
import { ModelCenterService } from './model-center.service';
import { MultimodalController } from './multimodal.controller';
import { VoiceController } from './voice.controller';

@Module({
  imports: [IdentityModule, MemoryModule],
  controllers: [
    AiController,
    GatewayController,
    MultimodalController,
    ModelCenterController,
    ContextController,
    VoiceController,
  ],
  providers: [AiService, GatewayService, ModelCenterService],
  exports: [AiService, GatewayService, ModelCenterService],
})
export class AiModule {}

