import { ValidationPipe, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
//import morgan from 'morgan';

async function bootstrap() {
  const morgan = require('morgan') as typeof import('morgan');
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.enableCors({
    origin: [
      'http://localhost:5173', // Vite dev
      // add staging/production URLs later
      // 'https://admin.yourdomain.com',
    ],
    credentials: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type, Authorization',
  });

  morgan.token('user', (req: any) => {
    // req.user is set by your JwtAuthGuard if request has valid token
    const id = req.user?.id || 'anonymous';
    return `user:${id}`;
  });

  const httpLogger = new Logger('HTTP');

  app.use(
    morgan(
      ':method :url :status :res[content-length] - :response-time ms :user',
      {
        stream: {
          write: (msg: string) => {
            httpLogger.log(msg.trim());
          },
        },
      },
    ),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.listen(process.env.PORT || 3000);
}
bootstrap();