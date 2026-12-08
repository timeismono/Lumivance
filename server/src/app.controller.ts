import { Controller, Get, Headers } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  getHealth(@Headers('x-request-id') requestId?: string) {
    return this.appService.getHealth(requestId);
  }
}
