import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { HomeController } from './home.controller';
import { HomeService } from './home.service';

@Module({
  imports: [IdentityModule],
  controllers: [HomeController],
  providers: [HomeService],
  exports: [HomeService],
})
export class HomeModule {}
