import { Body, ConflictException, Controller, Get, HttpCode, Patch, Post, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import type { Response } from 'express';
import { z } from 'zod';
import { env } from '../config';
import { AuditService } from '../common/audit.service';
import { AuthGuard, ClientIp, clearSession, CurrentUser, SessionUser, setSession } from '../common/auth';
import { cpfSchema, emailSchema, parse, passwordSchema, phoneSchema } from '../common/validation';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma.service';

const registerSchema = z.object({
  name: z.string().trim().min(3, 'Informe seu nome completo').max(120),
  email: emailSchema,
  password: passwordSchema,
  cpf: z.union([z.literal('').transform(() => null), cpfSchema]).nullish(),
  phone: phoneSchema,
  birthDate: z.coerce.date(),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: 'É preciso aceitar os termos e a política de privacidade' }) }),
});

const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });

const profileSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  phone: phoneSchema.optional(),
});

const meSelect = { id: true, name: true, email: true, cpf: true, phone: true, role: true, birthDate: true, createdAt: true } as const;

function isAdult(birth: Date) {
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 18);
  return birth <= limit;
}

// Mantém o tempo de resposta igual para e-mail existente e inexistente.
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 11);

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Controller('auth')
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(@Body() body: unknown, @Res({ passthrough: true }) res: Response, @ClientIp() ip: string) {
    const data = parse(registerSchema, body);
    if (!isAdult(data.birthDate)) throw new ConflictException('A participação é permitida apenas para maiores de 18 anos');
    const exists = await this.prisma.user.findFirst({
      where: { OR: [{ email: data.email }, ...(data.cpf ? [{ cpf: data.cpf }] : [])] },
      select: { email: true },
    });
    if (exists) throw new ConflictException(exists.email === data.email ? 'E-mail já cadastrado' : 'CPF já cadastrado');
    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        cpf: data.cpf ?? null,
        phone: data.phone,
        birthDate: data.birthDate,
        passwordHash: await bcrypt.hash(data.password, 11),
        acceptedTermsAt: new Date(),
      },
      select: meSelect,
    });
    setSession(res, user.id);
    await this.audit.record({ actorId: user.id, action: 'user.register', entity: 'User', entityId: user.id, ip });
    return user;
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const data = parse(loginSchema, body);
    const user = await this.prisma.user.findUnique({ where: { email: data.email } });
    const ok = user ? await bcrypt.compare(data.password, user.passwordHash) : await bcrypt.compare(data.password, DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('E-mail ou senha incorretos');
    setSession(res, user.id);
    return this.prisma.user.findUnique({ where: { id: user.id }, select: meSelect });
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    clearSession(res);
    return { ok: true };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: SessionUser) {
    return this.prisma.user.findUnique({ where: { id: user.id }, select: meSelect });
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  updateMe(@CurrentUser() user: SessionUser, @Body() body: unknown) {
    const data = parse(profileSchema, body);
    return this.prisma.user.update({ where: { id: user.id }, data, select: meSelect });
  }

  @Post('password')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async changePassword(@CurrentUser() user: SessionUser, @Body() body: unknown) {
    const data = parse(z.object({ current: z.string().min(1), next: passwordSchema }), body);
    const row = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await bcrypt.compare(data.current, row.passwordHash))) throw new UnauthorizedException('Senha atual incorreta');
    await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(data.next, 11) } });
    return { ok: true };
  }

  @Post('forgot')
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async forgot(@Body() body: unknown) {
    const { email } = parse(z.object({ email: emailSchema }), body);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user) {
      const token = randomBytes(32).toString('hex');
      await this.prisma.passwordReset.create({
        data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) },
      });
      await this.notifications.sendMail(
        user.email,
        'Redefinição de senha',
        `<p>Para criar uma nova senha, acesse o link abaixo (válido por 1 hora):</p>
         <p><a href="${env.WEB_ORIGIN}/redefinir-senha?token=${token}">Redefinir senha</a></p>
         <p>Se não foi você, ignore este e-mail.</p>`,
      );
    }
    return { ok: true };
  }

  @Post('reset')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async reset(@Body() body: unknown) {
    const data = parse(z.object({ token: z.string().length(64), password: passwordSchema }), body);
    const row = await this.prisma.passwordReset.findUnique({ where: { tokenHash: sha256(data.token) } });
    if (!row || row.usedAt || row.expiresAt < new Date()) throw new UnauthorizedException('Link inválido ou expirado');
    const used = await this.prisma.passwordReset.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count === 0) throw new UnauthorizedException('Link inválido ou expirado');
    await this.prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await bcrypt.hash(data.password, 11) } });
    return { ok: true };
  }
}
