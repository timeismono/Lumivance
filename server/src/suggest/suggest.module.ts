import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { SuggestController } from './suggest.controller';
import { SuggestService } from './suggest.service';

@Module({
  imports: [IdentityModule],
  controllers: [SuggestController],
  providers: [SuggestService],
})
export class SuggestModule {}
