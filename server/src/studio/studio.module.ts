import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { ModulesModule } from '../modules/modules.module';
import { StudioController } from './studio.controller';
import { StudioService } from './studio.service';

@Module({
  imports: [IdentityModule, ModulesModule],
  controllers: [StudioController],
  providers: [StudioService],
  exports: [StudioService],
})
export class StudioModule {}
