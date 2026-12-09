import { NotFoundException } from '@nestjs/common';
import { assertDevRoutesEnabled } from './dev-guard';

describe('assertDevRoutesEnabled (P28 T-10)', () => {
  const previousEnv = process.env.NODE_ENV;
  const previousFlag = process.env.ENABLE_DEV_ROUTES;

  afterEach(() => {
    process.env.NODE_ENV = previousEnv;
    if (previousFlag === undefined) delete process.env.ENABLE_DEV_ROUTES;
    else process.env.ENABLE_DEV_ROUTES = previousFlag;
  });

  it('disables routes when NODE_ENV=production', () => {
    process.env.NODE_ENV = 'production';
    process.env.ENABLE_DEV_ROUTES = 'true';
    expect(() => assertDevRoutesEnabled()).toThrow(NotFoundException);
  });

  it('disables routes when ENABLE_DEV_ROUTES=false', () => {
    process.env.NODE_ENV = 'development';
    process.env.ENABLE_DEV_ROUTES = 'false';
    expect(() => assertDevRoutesEnabled()).toThrow(NotFoundException);
  });
});
