import { Body, Controller, Get, NotFoundException, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { AuthGuard, CurrentUser, SessionUser } from '../common/auth';
import { orderStatusFilter, pageParams, parse } from '../common/validation';
import { PrismaService } from '../prisma.service';
import { OrdersService, pad } from './orders.service';

const createSchema = z
  .object({
    raffleId: z.string().min(1).max(40),
    numbers: z.array(z.number().int().min(0)).min(1).max(10_000).optional(),
    quantity: z.number().int().min(1).max(10_000).optional(),
  })
  .refine((v) => !!v.numbers !== !!v.quantity, 'Envie os números escolhidos ou a quantidade (compra rápida), não os dois');

@Controller()
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('orders')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  create(@CurrentUser() user: SessionUser, @Body() body: unknown) {
    return this.orders.create(user.id, parse(createSchema, body));
  }

  @Get('orders')
  async mine(@CurrentUser() user: SessionUser, @Query() q: { page?: string; size?: string; status?: string }) {
    const { skip, take, page, size } = pageParams(q, 50);
    const where = { userId: user.id, ...orderStatusFilter(q.status) };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        select: {
          id: true,
          code: true,
          status: true,
          quantity: true,
          totalCents: true,
          createdAt: true,
          expiresAt: true,
          raffle: { select: { title: true, slug: true, images: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total, page, size };
  }

  @Get('orders/:id')
  async one(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order || order.userId !== user.id) throw new NotFoundException('Pedido não encontrado');
    await this.orders.refresh(order);
    return this.orders.view(id, user.id);
  }

  @Post('orders/:id/cancel')
  cancel(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.orders.cancelByUser(id, user.id);
  }

  @Get('me/tickets')
  async tickets(@CurrentUser() user: SessionUser) {
    const rows = await this.prisma.ticket.findMany({
      where: { userId: user.id, status: 'SOLD' },
      orderBy: [{ raffleId: 'asc' }, { number: 'asc' }],
      select: { number: true, raffle: { select: { id: true, title: true, slug: true, status: true, totalNumbers: true, images: true, draw: { select: { winningNumber: true } } } } },
    });
    const byRaffle = new Map<string, { raffle: (typeof rows)[number]['raffle']; numbers: string[]; won: boolean }>();
    for (const r of rows) {
      const g = byRaffle.get(r.raffle.id) ?? { raffle: r.raffle, numbers: [], won: false };
      g.numbers.push(pad(r.number, r.raffle.totalNumbers));
      if (r.raffle.draw?.winningNumber === r.number) g.won = true;
      byRaffle.set(r.raffle.id, g);
    }
    return [...byRaffle.values()];
  }

  @Get('me/notifications')
  async notifications(@CurrentUser() user: SessionUser) {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.notification.count({ where: { userId: user.id, read: false } }),
    ]);
    return { items, unread };
  }

  @Post('me/notifications/read')
  async readAll(@CurrentUser() user: SessionUser) {
    await this.prisma.notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } });
    return { ok: true };
  }
}
