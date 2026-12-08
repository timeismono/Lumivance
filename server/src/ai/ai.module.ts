import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { GatewayController } from './gateway.controller';
import { GatewayService } from './gateway.service';
import { MultimodalController } from './multimodal.controller';

@Module({
  imports: [IdentityModule],
  controllers: [AiController, GatewayController, MultimodalController],
  providers: [AiService, GatewayService],
  exports: [AiService, GatewayService],
})
export class AiModule {}

