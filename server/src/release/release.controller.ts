import { Controller, Get } from '@nestjs/common';
import { releasePolicy } from './release.policy';

@Controller('v1/release')
export class ReleaseController {
  @Get('policy')
  policy() {
    return releasePolicy();
  }

  @Get('status')
  status() {
    const policy = releasePolicy();
    return {
      ...policy,
      publicLaunch: 'NO_GO_PUBLIC',
      engineeringGate: 'see scripts/release-gate.mjs',
      at: new Date().toISOString(),
    };
  }
}
