import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { apiHeaders, CredentialRateGuard, PrivateQueryErrors } from './http-security';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.enableShutdownHooks();
  app.use(apiHeaders);
  app.useGlobalFilters(new PrivateQueryErrors());
  app.useGlobalGuards(new CredentialRateGuard(app.get(DataSource), process.env.JWT_SECRET!.trim()));

  // Cấu hình CORS cho Frontend BrewLite
  app.enableCors({
    origin: [
      process.env.FRONTEND_URL ?? 'http://localhost:23000',
    ],
    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'idempotency-key',
    ],
    credentials: false,
  });

  // Kiểm tra và xác thực dữ liệu đầu vào
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Khởi chạy Backend
  await app.listen(process.env.PORT ?? 3001, '0.0.0.0');

  console.log('BrewLite API đang chạy');
}

void bootstrap();