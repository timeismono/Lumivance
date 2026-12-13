import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { IdentityModule } from '../identity/identity.module';
import { GenUiController } from './genui.controller';

@Module({ imports: [IdentityModule, AiModule], controllers: [GenUiController] })
export class GenUiModule {}
