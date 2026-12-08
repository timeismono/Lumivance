import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { LifeController } from './life.controller';
import { LifeService } from './life.service';

@Module({
  imports: [IdentityModule],
  controllers: [LifeController],
  providers: [LifeService],
  exports: [LifeService],
})
export class LifeModule {}
