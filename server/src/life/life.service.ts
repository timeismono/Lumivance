import { Injectable, NotFoundException } from '@nestjs/common';
import * as store from './life.store';

@Injectable()
export class LifeService {
  today(spaceId: string) {
    return store.today(spaceId);
  }

  listTodos(spaceId: string) {
    return { items: store.listTodos(spaceId) };
  }

  createTodo(
    spaceId: string,
    body: { title: string; dueDate?: string | null; source?: 'user' | 'ai_approved' },
  ) {
    return store.createTodo({ spaceId, ...body });
  }

  updateTodo(
    spaceId: string,
    todoId: string,
    body: Partial<{ title: string; done: boolean; dueDate: string | null }>,
  ) {
    const row = store.updateTodo(spaceId, todoId, body);
    if (!row) throw new NotFoundException({ code: 'TODO_NOT_FOUND' });
    return row;
  }

  deleteTodo(spaceId: string, todoId: string) {
    if (!store.deleteTodo(spaceId, todoId)) {
      throw new NotFoundException({ code: 'TODO_NOT_FOUND' });
    }
    return { ok: true };
  }

  listSchedules(spaceId: string) {
    return { items: store.listSchedules(spaceId) };
  }

  createSchedule(
    spaceId: string,
    body: {
      title: string;
      startAt: string;
      endAt?: string | null;
      note?: string | null;
    },
  ) {
    return store.createSchedule({ spaceId, ...body });
  }

  updateSchedule(
    spaceId: string,
    scheduleId: string,
    body: Partial<{
      title: string;
      startAt: string;
      endAt: string | null;
      note: string | null;
    }>,
  ) {
    const row = store.updateSchedule(spaceId, scheduleId, body);
    if (!row) throw new NotFoundException({ code: 'SCHEDULE_NOT_FOUND' });
    return row;
  }

  deleteSchedule(spaceId: string, scheduleId: string) {
    if (!store.deleteSchedule(spaceId, scheduleId)) {
      throw new NotFoundException({ code: 'SCHEDULE_NOT_FOUND' });
    }
    return { ok: true };
  }

  counts(spaceId: string) {
    return store.counts(spaceId);
  }
}
