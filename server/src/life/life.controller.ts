import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { LifeService } from './life.service';

@Controller('v1/life')
export class LifeController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly lifeService: LifeService,
  ) {}

  @Get('today')
  today(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.lifeService.today(me.spaceId);
  }

  @Get('todos')
  listTodos(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.lifeService.listTodos(me.spaceId);
  }

  @Post('todos')
  createTodo(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { title: string; dueDate?: string | null },
  ) {
    const me = this.identityService.me(authorization);
    return this.lifeService.createTodo(me.spaceId, {
      title: body.title,
      dueDate: body.dueDate,
      source: 'user',
    });
  }

  @Patch('todos/:id')
  updateTodo(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: Partial<{ title: string; done: boolean; dueDate: string | null }>,
  ) {
    const me = this.identityService.me(authorization);
    return this.lifeService.updateTodo(me.spaceId, id, body);
  }

  @Delete('todos/:id')
  deleteTodo(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.lifeService.deleteTodo(me.spaceId, id);
  }

  @Get('schedules')
  listSchedules(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.lifeService.listSchedules(me.spaceId);
  }

  @Post('schedules')
  createSchedule(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      title: string;
      startAt: string;
      endAt?: string | null;
      note?: string | null;
    },
  ) {
    const me = this.identityService.me(authorization);
    return this.lifeService.createSchedule(me.spaceId, body);
  }

  @Patch('schedules/:id')
  updateSchedule(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body()
    body: Partial<{
      title: string;
      startAt: string;
      endAt: string | null;
      note: string | null;
    }>,
  ) {
    const me = this.identityService.me(authorization);
    return this.lifeService.updateSchedule(me.spaceId, id, body);
  }

  @Delete('schedules/:id')
  deleteSchedule(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.lifeService.deleteSchedule(me.spaceId, id);
  }
}
