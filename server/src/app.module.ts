import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DevModule } from './dev/dev.module';
import { IdentityModule } from './identity/identity.module';

@Module({
  imports: [DevModule, IdentityModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
