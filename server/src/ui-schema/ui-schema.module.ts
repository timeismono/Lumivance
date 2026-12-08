import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { IdentityModule } from '../identity/identity.module';
import { UiSchemaController } from './ui-schema.controller';

@Module({
  imports: [IdentityModule, AiModule],
  controllers: [UiSchemaController],
})
export class UiSchemaModule {}
