import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AiModule } from './ai/ai.module';
import { ChatModule } from './chat/chat.module';
import { DevModule } from './dev/dev.module';
import { ExportModule } from './export/export.module';
import { IdentityModule } from './identity/identity.module';

@Module({
  imports: [DevModule, IdentityModule, ExportModule, AiModule, ChatModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

