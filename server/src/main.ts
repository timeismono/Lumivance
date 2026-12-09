import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import { AppModule } from './app.module';
import { RequestIdInterceptor } from './common/request-id.interceptor';
import { assertIdentityProductionSafe } from './identity/release-guard';

loadEnv({ path: resolve(__dirname, '../.env') });

async function bootstrap() {
  // Fail closed before accepting traffic when release mode is production.
  assertIdentityProductionSafe();

  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new RequestIdInterceptor());
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
