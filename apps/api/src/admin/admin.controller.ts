import { randomBytes } from 'node:crypto';
import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AuditService } from '../common/audit.service';
import { AdminGuard, AuthGuard, ClientIp, CurrentUser, SessionUser } from '../common/auth';
import { orderStatusFilter, pageParams, parse } from '../common/validation';
import { DrawsService } from '../draws/draws.service';
import { newSeed } from '../draws/draw-algorithm';
import { NotificationsService } from '../notifications/notifications.service';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma.service';
import { discountTiersSchema } from '../raffles/pricing';
import { SettingsService, siteSchema } from '../settings/settings.service';
import { StorageService } from '../storage/storage.service';
import { env } from '../config';

const imageUrl = z.string().max(500).refine((u) => u.startsWith('/api/uploads/') || /^https:\/\//.test(u), 'Imagem deve ser um upload ou URL https');
const optDate = z.coerce.date().nullable().optional();

const raffleSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    subtitle: z.string().trim().max(160).nullable().optional(),
    description: z.string().trim().min(10).max(20_000),
    prize: z.string().trim().min(3).max(500),
    images: z.array(imageUrl).max(10).default([]),
    totalNumbers: z.number().int().min(10).max(1_000_000),
    priceCents: z.number().int().min(1).max(100_000_000),
    minPerOrder: z.number().int().min(1).max(10_000).default(1),
    maxPerOrder: z.number().int().min(1).max(10_000).default(500),
    reservationMinutes: z.number().int().min(env.PAYMENT_PROVIDER === 'mercadopago' ? 30 : 5).max(1440).default(30),
    discountTiers: discountTiersSchema.default([]),
    quickBuyOptions: z.array(z.number().int().min(1).max(10_000)).max(6).default([5, 10, 25, 50, 100]),
    salesStartAt: optDate,
    salesEndAt: optDate,
    drawAt: optDate,
    legalAuthorization: z.string().trim().max(120).nullable().optional(),
    drawRules: z.string().trim().max(20_000).nullable().optional(),
    featured: z.boolean().default(false),
  })
  .refine((v) => v.minPerOrder <= v.maxPerOrder, 'Mínimo por pedido maior que o máximo')
  .refine((v) => v.maxPerOrder <= v.totalNumbers, 'Máximo por pedido maior que o total de números')
  .refine((v) => !v.salesStartAt || !v.salesEndAt || v.salesStartAt < v.salesEndAt, 'O início das vendas deve ser antes do fim');

const LOCKED_WHEN_LIVE = ['totalNumbers', 'priceCents'] as const;

function slugify(s: string) {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'rifa'
  );
}

@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly draws: DrawsService,
    private readonly orders: OrdersService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    private readonly storage: StorageService,
  ) {}

  @Get('dashboard')
  async dashboard() {
    const since = new Date(Date.now() - 30 * 86400_000);
    const [revenue, byStatus, raffles, users, daily, top] = await Promise.all([
      this.prisma.order.aggregate({ where: { status: 'PAID' }, _sum: { totalCents: true, quantity: true }, _count: true }),
      this.prisma.order.groupBy({ by: ['status'], _count: true }),
      this.prisma.raffle.groupBy({ by: ['status'], _count: true }),
      this.prisma.user.count(),
      this.prisma.$queryRaw<{ day: string; cents: bigint; orders: bigint }[]>`
        SELECT to_char("paidAt" - interval '3 hours', 'YYYY-MM-DD') AS day, SUM("totalCents") AS cents, COUNT(*) AS orders
        FROM "Order" WHERE "status" = 'PAID' AND "paidAt" >= ${since}
        GROUP BY 1 ORDER BY 1`,
      this.prisma.raffle.findMany({
        where: { status: { in: ['ACTIVE', 'CLOSED'] } },
        orderBy: { soldCount: 'desc' },
        take: 5,
        select: { id: true, title: true, soldCount: true, totalNumbers: true, priceCents: true, status: true },
      }),
    ]);
    return {
      revenueCents: revenue._sum.totalCents ?? 0,
      numbersSold: revenue._sum.quantity ?? 0,
      paidOrders: revenue._count,
      users,
      ordersByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
      rafflesByStatus: Object.fromEntries(raffles.map((s) => [s.status, s._count])),
      daily: daily.map((d) => ({ day: d.day, cents: Number(d.cents), orders: Number(d.orders) })),
      top,
    };
  }

  @Get('raffles')
  rafflesList() {
    return this.prisma.raffle.findMany({ orderBy: { createdAt: 'desc' }, omit: { drawSeed: true } });
  }

  @Get('raffles/:id')
  async raffle(@Param('id') id: string) {
    const r = await this.prisma.raffle.findUnique({ where: { id }, omit: { drawSeed: true }, include: { draw: true } });
    if (!r) throw new NotFoundException('Rifa não encontrada');
    const [paid, pending] = await Promise.all([
      this.prisma.order.aggregate({ where: { raffleId: id, status: 'PAID' }, _sum: { totalCents: true }, _count: true }),
      this.prisma.order.count({ where: { raffleId: id, status: 'PENDING' } }),
    ]);
    return { ...r, revenueCents: paid._sum.totalCents ?? 0, paidOrders: paid._count, pendingOrders: pending };
  }

  @Post('raffles')
  async createRaffle(@CurrentUser() admin: SessionUser, @Body() body: unknown, @ClientIp() ip: string) {
    const data = parse(raffleSchema, body);
    let slug = slugify(data.title);
    if (await this.prisma.raffle.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
    const { seed, seedHash } = newSeed();
    const r = await this.prisma.raffle.create({
      data: { ...data, slug, drawSeed: seed, drawSeedHash: seedHash },
      omit: { drawSeed: true },
    });
    await this.audit.record({ actorId: admin.id, action: 'raffle.create', entity: 'Raffle', entityId: r.id, ip });
    return r;
  }

  @Patch('raffles/:id')
  async updateRaffle(@CurrentUser() admin: SessionUser, @Param('id') id: string, @Body() body: unknown, @ClientIp() ip: string) {
    const current = await this.prisma.raffle.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Rifa não encontrada');
    if (current.status === 'DRAWN' || current.status === 'CANCELLED') throw new ConflictException('Rifa finalizada não pode ser editada');
    const data = parse(raffleSchema, body);
    if (current.status !== 'DRAFT') {
      for (const k of LOCKED_WHEN_LIVE) {
        if (data[k] !== current[k]) throw new ConflictException('Total de números e preço só mudam enquanto a rifa é rascunho');
      }
    }
    const r = await this.prisma.raffle.update({ where: { id }, data, omit: { drawSeed: true } });
    await this.audit.record({ actorId: admin.id, action: 'raffle.update', entity: 'Raffle', entityId: id, ip });
    return r;
  }

  @Post('raffles/:id/status')
  async setStatus(@CurrentUser() admin: SessionUser, @Param('id') id: string, @Body() body: unknown, @ClientIp() ip: string) {
    const { status } = parse(z.object({ status: z.enum(['ACTIVE', 'CLOSED', 'CANCELLED']) }), body);
    const r = await this.prisma.raffle.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('Rifa não encontrada');
    const allowed: Record<string, string[]> = {
      DRAFT: ['ACTIVE', 'CANCELLED'],
      ACTIVE: ['CLOSED', 'CANCELLED'],
      CLOSED: ['ACTIVE', 'CANCELLED'],
    };
    if (!allowed[r.status]?.includes(status)) throw new ConflictException(`Não é possível ir de ${r.status} para ${status}`);
    if (status === 'ACTIVE') {
      const site = await this.settings.site();
      if (site.legal.requireAuthorization && !r.legalAuthorization) {
        throw new ConflictException('Informe o número do certificado de autorização antes de abrir as vendas');
      }
      if (r.soldCount >= r.totalNumbers) throw new ConflictException('Todos os números já foram vendidos');
    }

    const refundUsers = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "Raffle" WHERE "id" = ${id} FOR UPDATE`;
      await tx.raffle.update({ where: { id }, data: { status } });
      if (status !== 'CANCELLED') return [];
      const paid = await tx.order.findMany({ where: { raffleId: id, status: 'PAID' }, select: { userId: true } });
      await tx.order.updateMany({ where: { raffleId: id, status: 'PAID' }, data: { status: 'REFUND_REQUIRED', note: 'Rifa cancelada' } });
      await tx.order.updateMany({ where: { raffleId: id, status: 'PENDING' }, data: { status: 'CANCELLED' } });
      await tx.ticket.deleteMany({ where: { raffleId: id } });
      await tx.raffle.update({ where: { id }, data: { soldCount: 0 } });
      return paid.map((o) => o.userId);
    });
    if (refundUsers.length) {
      await this.notifications.notifyMany(refundUsers, {
        title: `Rifa cancelada: ${r.title}`,
        body: 'Esta campanha foi cancelada e o valor dos seus pedidos será devolvido integralmente.',
        link: '/minha-conta',
      });
    }
    await this.audit.record({ actorId: admin.id, action: `raffle.status.${status}`, entity: 'Raffle', entityId: id, ip });
    return this.raffle(id);
  }

  /** PIX manual: o administrador conferiu o valor no extrato e libera os números do pedido. */
  @Post('orders/:id/confirm-payment')
  async confirmPayment(@CurrentUser() admin: SessionUser, @Param('id') id: string, @ClientIp() ip: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    if (!['PENDING', 'EXPIRED', 'CANCELLED'].includes(order.status)) throw new ConflictException('Este pedido não está aguardando pagamento');
    await this.orders.confirmPaid(order.id, { status: 'approved', amountCents: order.totalCents, externalReference: order.id });
    const after = await this.prisma.order.findUniqueOrThrow({ where: { id }, select: { status: true } });
    await this.audit.record({ actorId: admin.id, action: 'payment.manual_confirm', entity: 'Order', entityId: id, data: { amount: order.totalCents, result: after.status }, ip });
    return { status: after.status };
  }

  @Post('raffles/:id/draw')
  async draw(@CurrentUser() admin: SessionUser, @Param('id') id: string, @Body() body: unknown, @ClientIp() ip: string) {
    const { externalEntropy } = parse(z.object({ externalEntropy: z.string().trim().max(200).optional() }), body);
    // Sem valor informado, o servidor gera um aleatório na hora; ele fica público na auditoria junto com a semente.
    const entropy = externalEntropy || `servidor:${randomBytes(16).toString('hex')}`;
    return this.draws.perform(id, admin.id, entropy, ip);
  }

  @Get('orders')
  async ordersList(@Query() q: { page?: string; size?: string; status?: string; raffleId?: string; q?: string }) {
    const { skip, take, page, size } = pageParams(q, 100);
    const where: Prisma.OrderWhereInput = {
      ...orderStatusFilter(q.status),
      ...(q.raffleId ? { raffleId: q.raffleId } : {}),
      ...(q.q
        ? {
            OR: [
              { code: { contains: q.q.toUpperCase() } },
              { user: { email: { contains: q.q.toLowerCase() } } },
              { user: { name: { contains: q.q, mode: 'insensitive' } } },
              { user: { cpf: { contains: q.q.replace(/\D/g, '') || '__' } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: { user: { select: { id: true, name: true, email: true, phone: true, cpf: true } }, raffle: { select: { id: true, title: true } } },
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total, page, size };
  }

  @Get('orders/:id')
  async order(@Param('id') id: string) {
    const view = await this.orders.view(id);
    const user = await this.prisma.order.findUnique({ where: { id }, select: { paymentId: true, user: { select: { id: true, name: true, email: true, phone: true, cpf: true } } } });
    return { ...view, paymentId: user?.paymentId, user: user?.user };
  }

  @Post('orders/:id/cancel')
  async cancelOrder(@CurrentUser() admin: SessionUser, @Param('id') id: string, @ClientIp() ip: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    if (order.status !== 'PENDING') throw new ConflictException('Só pedidos aguardando pagamento podem ser cancelados');
    await this.orders.refresh(order, true);
    await this.orders.release(id, 'CANCELLED');
    await this.audit.record({ actorId: admin.id, action: 'order.cancel', entity: 'Order', entityId: id, ip });
    return this.orders.view(id);
  }

  @Post('orders/:id/refunded')
  async markRefunded(@CurrentUser() admin: SessionUser, @Param('id') id: string, @ClientIp() ip: string) {
    const moved = await this.prisma.order.updateMany({ where: { id, status: 'REFUND_REQUIRED' }, data: { status: 'REFUNDED' } });
    if (moved.count === 0) throw new ConflictException('Pedido não está aguardando reembolso');
    await this.audit.record({ actorId: admin.id, action: 'order.refunded', entity: 'Order', entityId: id, ip });
    return this.orders.view(id);
  }

  @Get('users')
  async users(@Query() q: { page?: string; size?: string; q?: string }) {
    const { skip, take, page, size } = pageParams(q, 100);
    const where: Prisma.UserWhereInput = q.q
      ? {
          OR: [
            { email: { contains: q.q.toLowerCase() } },
            { name: { contains: q.q, mode: 'insensitive' } },
            { cpf: { contains: q.q.replace(/\D/g, '') || '__' } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        select: { id: true, name: true, email: true, cpf: true, phone: true, role: true, createdAt: true, _count: { select: { orders: { where: { status: 'PAID' } } } } },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page, size };
  }

  @Patch('users/:id/role')
  async setRole(@CurrentUser() admin: SessionUser, @Param('id') id: string, @Body() body: unknown, @ClientIp() ip: string) {
    const { role } = parse(z.object({ role: z.enum(['USER', 'ADMIN']) }), body);
    if (id === admin.id) throw new ConflictException('Você não pode alterar o próprio papel');
    const u = await this.prisma.user.update({ where: { id }, data: { role }, select: { id: true, role: true } });
    await this.audit.record({ actorId: admin.id, action: 'user.role', entity: 'User', entityId: id, data: { role }, ip });
    return u;
  }

  @Get('audit')
  async auditLog(@Query() q: { page?: string; size?: string; entity?: string }) {
    const { skip, take, page, size } = pageParams(q, 100);
    const where = q.entity ? { entity: q.entity } : {};
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page, size };
  }

  @Get('settings')
  getSettings() {
    return this.settings.site();
  }

  @Put('settings')
  async saveSettings(@CurrentUser() admin: SessionUser, @Body() body: unknown, @ClientIp() ip: string) {
    const value = await this.settings.saveSite(parse(siteSchema, body));
    await this.audit.record({ actorId: admin.id, action: 'settings.update', entity: 'Setting', entityId: 'site', ip });
    return value;
  }

  @Post('uploads')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  upload(@UploadedFile() file: Express.Multer.File) {
    return this.storage.saveImage(file);
  }
}
