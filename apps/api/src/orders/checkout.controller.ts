import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AuditService } from '../common/audit.service';
import { ClientIp, GUEST_EMAIL_DOMAIN, isGuestEmail, SESSION_COOKIE, setSession } from '../common/auth';
import { parse, phoneSchema } from '../common/validation';
import { env } from '../config';
import { PrismaService } from '../prisma.service';
import { OrdersService } from './orders.service';

const checkoutSchema = z
  .object({
    raffleId: z.string().min(1).max(40),
    numbers: z.array(z.number().int().min(0)).min(1).max(10_000).optional(),
    quantity: z.number().int().min(1).max(10_000).optional(),
    name: z.string().trim().min(2, 'Informe seu nome').max(80),
    phone: z.union([z.literal('').transform(() => null), phoneSchema]).nullish(),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: 'É preciso aceitar os termos e declarar ter 18 anos ou mais' }) }),
  })
  .refine((v) => !!v.numbers !== !!v.quantity, 'Envie os números escolhidos ou a quantidade (compra rápida), não os dois');

/**
 * Compra sem cadastro: quem não tem sessão vira um "convidado" com só o nome (e WhatsApp, se quiser).
 * O cookie de sessão é o que liga o navegador ao pedido; não há senha nem e-mail real.
 */
@Controller()
export class CheckoutController {
  constructor(
    private readonly orders: OrdersService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post('checkout')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async checkout(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() body: unknown, @ClientIp() ip: string) {
    const data = parse(checkoutSchema, body);

    let sub: string | null = null;
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) {
      try {
        sub = (jwt.verify(token, env.JWT_SECRET) as { sub: string }).sub;
      } catch {
        sub = null;
      }
    }
    const current = sub ? await this.prisma.user.findUnique({ where: { id: sub }, select: { id: true, email: true } }) : null;

    let userId: string;
    if (current) {
      userId = current.id;
      if (isGuestEmail(current.email)) {
        await this.prisma.user.update({ where: { id: userId }, data: { name: data.name, ...(data.phone ? { phone: data.phone } : {}) } });
      }
    } else {
      const guest = await this.prisma.user.create({
        data: {
          name: data.name,
          email: `convidado-${randomUUID()}${GUEST_EMAIL_DOMAIN}`,
          passwordHash: await bcrypt.hash(randomBytes(24).toString('hex'), 10),
          phone: data.phone ?? null,
          acceptedTermsAt: new Date(),
        },
        select: { id: true },
      });
      userId = guest.id;
      setSession(res, userId);
      await this.audit.record({ actorId: userId, action: 'user.guest', entity: 'User', entityId: userId, ip });
    }

    return this.orders.create(userId, { raffleId: data.raffleId, numbers: data.numbers, quantity: data.quantity });
  }
}
