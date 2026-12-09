import { Module } from '@nestjs/common';
import { IdentityController } from './identity.controller';
import { IdentityService } from './identity.service';
import { IdentityCenterService } from './identity-center.service';

@Module({
  controllers: [IdentityController],
  providers: [IdentityService, IdentityCenterService],
  exports: [IdentityService, IdentityCenterService],
})
export class IdentityModule {}
