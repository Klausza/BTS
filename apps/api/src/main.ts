import 'reflect-metadata';
import { ForbiddenException, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { env, isProd } from './config';
import { UPLOAD_DIR } from './storage/storage.service';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Bloqueia CSRF: escrita só vale vinda do próprio site (o webhook é autenticado por assinatura). */
function sameOrigin(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method) || req.path.startsWith('/api/payments/webhook/')) return next();
  const origin = req.header('origin') ?? req.header('referer');
  let ok = false;
  try {
    ok = !!origin && new URL(origin).origin === new URL(env.WEB_ORIGIN).origin;
  } catch {
    ok = false;
  }
  next(ok ? undefined : new ForbiddenException('Origem não permitida'));
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: isProd ? ['error', 'warn', 'log'] : undefined });
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cookieParser());
  app.use(sameOrigin);
  app.useStaticAssets(UPLOAD_DIR, { prefix: '/api/uploads/', maxAge: '365d', immutable: true, dotfiles: 'deny', index: false });
  app.enableShutdownHooks();
  await app.listen(env.PORT);
  new Logger('Bootstrap').log(`API em http://localhost:${env.PORT}/api (PIX: ${env.PAYMENT_PROVIDER})`);
}

void bootstrap();
