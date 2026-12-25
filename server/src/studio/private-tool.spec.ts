import { manualTool } from './private-tool';

describe('manualTool manifest', () => {
  it('grants record.delete so record removal is not ACTION_NOT_ALLOWED', () => {
    const { candidate } = manualTool('运动日志\n项目｜文字\n时长 min｜数字');
    expect(candidate.actions).toEqual(
      expect.arrayContaining(['record.create', 'record.update', 'record.list', 'record.delete']),
    );
  });
});
