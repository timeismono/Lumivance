import { NotFoundException } from '@nestjs/common';

export function assertDevRoutesEnabled() {
  if (process.env.ENABLE_DEV_ROUTES === 'false') {
    throw new NotFoundException('Dev routes disabled');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new NotFoundException('Dev routes disabled in production');
  }
}
