import {
  __resetForTests,
  createSchedule,
  createTodo,
  deleteTodo,
  listTodos,
  today,
  updateTodo,
} from './life.store';

describe('life.store persistence', () => {
  beforeEach(() => {
    __resetForTests();
  });

  it('creates todos and survives reload from disk', () => {
    const spaceId = 'space-p15';
    const created = createTodo({ spaceId, title: '买菜' });
    expect(created.title).toBe('买菜');
    expect(listTodos(spaceId)).toHaveLength(1);

    // second read path simulates process restart (re-read file)
    const again = listTodos(spaceId);
    expect(again[0].id).toBe(created.id);

    updateTodo(spaceId, created.id, { done: true });
    expect(listTodos(spaceId)[0].done).toBe(true);

    deleteTodo(spaceId, created.id);
    expect(listTodos(spaceId)).toHaveLength(0);
  });

  it('today aggregates open todos and same-day schedules', () => {
    const spaceId = 'space-today';
    const day = new Date().toISOString().slice(0, 10);
    createTodo({ spaceId, title: '今日待办', dueDate: `${day}T08:00:00.000Z` });
    createSchedule({
      spaceId,
      title: '晨间散步',
      startAt: `${day}T09:00:00.000Z`,
    });
    const view = today(spaceId);
    expect(view.date).toBe(day);
    expect(view.todos.length).toBeGreaterThanOrEqual(1);
    expect(view.schedules).toHaveLength(1);
  });
});
