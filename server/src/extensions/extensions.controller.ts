import { Body, Controller, Get, Post } from '@nestjs/common';
import { policy, validateExtension } from './e4-boundary';

@Controller('v1/extensions')
export class ExtensionsController {
  @Get('policy')
  getPolicy() {
    return policy();
  }

  @Post('validate')
  validate(
    @Body()
    body: {
      kind?: string;
      requirement?: string;
      payload?: Record<string, unknown>;
    },
  ) {
    return validateExtension(body ?? {});
  }
}
