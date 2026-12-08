jest.mock('./db/client', () => ({
  checkDatabase: jest.fn(async () => ({ ok: false, detail: 'DATABASE_URL unset' })),
  isDatabaseConfigured: jest.fn(() => false),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health', () => {
    it('should return ok status without requiring database', async () => {
      const result = await appController.getHealth('test-request-id');
      expect(result.status).toBe('ok');
      expect(result.service).toBe('lumivance-server');
      expect(result.requestId).toBe('test-request-id');
      expect(result.database.configured).toBe(false);
    });
  });
});
