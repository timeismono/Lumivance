import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DevModule } from './dev/dev.module';
import { ExportModule } from './export/export.module';
import { IdentityModule } from './identity/identity.module';

@Module({
  imports: [DevModule, IdentityModule, ExportModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

