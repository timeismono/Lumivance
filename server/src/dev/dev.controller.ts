import {
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CreateDevRecordDto } from './dto/create-dev-record.dto';
import { DevService } from './dev.service';

function assertDevRoutesEnabled() {
  if (process.env.ENABLE_DEV_ROUTES === 'false') {
    throw new NotFoundException('Dev routes disabled');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new NotFoundException('Dev routes disabled in production');
  }
}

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
