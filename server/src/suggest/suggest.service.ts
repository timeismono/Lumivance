import { Injectable } from '@nestjs/common';
import * as homeStore from '../home/home.store';
import * as lifeStore from '../life/life.store';
import * as memoryStore from '../memory/memory.store';
import * as personalStore from '../personal/personal.store';
import * as sensitiveStore from '../sensitive/sensitive.store';

export type Suggestion = {
  id: string;
  kind: 'todo' | 'shopping' | 'budget' | 'memory' | 'diary';
  title: string;
  reason: string;
  modules: string[];
  actionHint?: {
    capabilityId?: string;
    params?: Record<string, unknown>;
  };
  priority: number;
};

@Injectable()
export class SuggestService {
  policy() {
    return {
      proactive: true,
      autoExecute: false,
      notes: [
        'Suggestions are advisory only — never auto-write',
        'Cross-module signals from life/home/sensitive/personal/memory counts',
      ],
    };
  }

  forToday(spaceId: string): { generatedAt: string; items: Suggestion[] } {
    const items: Suggestion[] = [];
    const today = lifeStore.today(spaceId);
    const shopping = homeStore.listShopping(spaceId).filter((s) => !s.done);
    const expenses = sensitiveStore.listExpenses(spaceId);
    const interests = personalStore.listInterests(spaceId);
    const diaries = personalStore.listDiaries(spaceId);
    const memSettings = memoryStore.getSettings(spaceId);
    const memActive = memoryStore.counts(spaceId).active;

    if (today.counts.todosOpen === 0) {
      items.push({
        id: 's-todo-empty',
        kind: 'todo',
        title: '今天还没有待办',
        reason: '打开「今天」添加一条，或让助手生成候选后审批写入',
        modules: ['life', 'assistant'],
        actionHint: {
          capabilityId: 'todo.create',
          params: { title: '今日事项' },
        },
        priority: 80,
      });
    }

    if (shopping.length >= 3) {
      items.push({
        id: 's-shop-batch',
        kind: 'shopping',
        title: `采购清单有 ${shopping.length} 项未完成`,
        reason: '居家采购与今日行程可合并安排',
        modules: ['home', 'life'],
        priority: 60,
      });
    }

    const daySpend = expenses
      .filter((e) => e.spentAt.slice(0, 10) === today.date)
      .reduce((sum, e) => sum + e.amountCents, 0);
    if (daySpend > 0) {
      items.push({
        id: 's-budget-today',
        kind: 'budget',
        title: `今日已记账 ¥${(daySpend / 100).toFixed(2)}`,
        reason: '财务记录与生活消费可对照，避免重复冲动采购',
        modules: ['sensitive', 'home'],
        priority: 50,
      });
    }

    if (!memSettings.enabled) {
      items.push({
        id: 's-memory-off',
        kind: 'memory',
        title: '长期记忆仍关闭',
        reason: '若希望跨会话偏好延续，可在「记忆」显式开启（默认关）',
        modules: ['memory'],
        priority: 30,
      });
    } else if (memActive === 0) {
      items.push({
        id: 's-memory-empty',
        kind: 'memory',
        title: '记忆已开启但尚无条目',
        reason: '可手动写入偏好，或经审批让助手沉淀',
        modules: ['memory', 'assistant'],
        priority: 40,
      });
    }

    if (interests.length > 0 && diaries.length === 0) {
      items.push({
        id: 's-diary-interest',
        kind: 'diary',
        title: `兴趣「${interests[0].name}」可写成短日记`,
        reason: '兴趣标签与日记同属私人资料，便于日后回顾',
        modules: ['personal'],
        priority: 35,
      });
    }

    items.sort((a, b) => b.priority - a.priority);
    return {
      generatedAt: new Date().toISOString(),
      items,
    };
  }
}
