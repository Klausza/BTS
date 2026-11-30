import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env, isProd } from '../config';
import { PrismaService } from '../prisma.service';

export const SESSION_COOKIE = 'bg_session';
/** Domínio reservado (RFC 2606): conta de quem comprou sem cadastro, nunca recebe e-mail. */
export const GUEST_EMAIL_DOMAIN = '@convidado.invalid';
export const isGuestEmail = (email: string) => email.endsWith(GUEST_EMAIL_DOMAIN);
const SESSION_DAYS = 7;

export type SessionUser = { id: string; role: 'USER' | 'ADMIN'; name: string; email: string };

export function setSession(res: Response, userId: string) {
  const token = jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: `${SESSION_DAYS}d` });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400_000,
  });
}

export function clearSession(res: Response) {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { user?: SessionUser }>();
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) throw new UnauthorizedException('Faça login para continuar');
    let sub: string;
    try {
      sub = (jwt.verify(token, env.JWT_SECRET) as { sub: string }).sub;
    } catch {
      throw new UnauthorizedException('Sessão expirada, faça login novamente');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: sub },
      select: { id: true, role: true, name: true, email: true },
    });
    if (!user) throw new UnauthorizedException('Sessão inválida');
    req.user = user;
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request & { user?: SessionUser }>();
    if (req.user?.role !== 'ADMIN') throw new ForbiddenException('Acesso restrito à administração');
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Request & { user: SessionUser }>().user,
);

export const ClientIp = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<Request>();
  return req.ip ?? null;
});
