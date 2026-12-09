import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CreateDevRecordDto } from './dto/create-dev-record.dto';
import { assertDevRoutesEnabled } from './dev-guard';
import { DevService } from './dev.service';

@Controller('v1/dev')
export class DevController {
  constructor(private readonly devService: DevService) {}

  @Get('echo')
  echo(@Headers('x-request-id') requestId?: string) {
    assertDevRoutesEnabled();
    return {
      ok: true,
      message: 'lumivance-dev-echo',
      requestId:
        requestId && requestId.trim().length > 0 ? requestId : randomUUID(),
      at: new Date().toISOString(),
    };
  }

  @Post('records')
  create(
    @Body() body: CreateDevRecordDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    assertDevRoutesEnabled();
    return this.devService.createRecord(
      body.note,
      requestId && requestId.trim().length > 0 ? requestId : randomUUID(),
    );
  }

  @Get('records')
  list() {
    assertDevRoutesEnabled();
    return this.devService.listRecords();
  }
}
