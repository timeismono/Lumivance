import { Controller, Get } from '@nestjs/common';
import { securityPolicy } from './security.policy';
import { SPACE_STORE_RELATIVE_PATHS } from '../privacy/space-wipe';

@Controller('v1/security')
export class SecurityController {
  @Get('policy')
  policy() {
    return securityPolicy();
  }

  @Get('inventory')
  inventory() {
    return {
      spaceStores: SPACE_STORE_RELATIVE_PATHS,
      notes: [
        'Inventory is path metadata only — no secret values',
        'API keys live in local .env (gitignored)',
      ],
    };
  }
}
