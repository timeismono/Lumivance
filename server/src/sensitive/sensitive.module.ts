import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { IdentityModule } from '../identity/identity.module';
import { SensitiveController } from './sensitive.controller';
import { SensitiveService } from './sensitive.service';

@Module({
  imports: [IdentityModule, AiModule],
  controllers: [SensitiveController],
  providers: [SensitiveService],
  exports: [SensitiveService],
})
export class SensitiveModule {}
