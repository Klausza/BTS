import { isGuestEmail } from '../common/auth';
import { env } from '../config';
import {
  BadGatewayException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Order, Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../common/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PAYMENT_PROVIDER, PaymentProvider, PaymentState } from '../payments/providers';
import { PrismaService } from '../prisma.service';
import { priceOrder, readTiers } from '../raffles/pricing';
import { claimNumbers, pickRandom, takenNumbers } from './tickets';

const MAX_PENDING_PER_RAFFLE = 3;
const CHECK_INTERVAL_MS = 10_000;
const SWEEP_INTERVAL_MS = 30_000;

type Tx = Prisma.TransactionClient;

/** Exibição começa em 1: o número interno 0 aparece como 01 (ou 001...). */
export const pad = (n: number, total: number) => String(n + 1).padStart(String(total).length, '0');

function orderCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...randomBytes(8)].map((b) => alphabet[b % alphabet.length]).join('');
}

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Orders');
  private sweepTimer?: NodeJS.Timeout;
  private sweeping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  onModuleInit() {
    this.sweepTimer = setInterval(() => void this.sweep(), SWEEP_INTERVAL_MS);
  }

  onModuleDestroy() {
    clearInterval(this.sweepTimer);
  }

  async create(userId: string, input: { raffleId: string; numbers?: number[]; quantity?: number }) {
    const raffle = await this.prisma.raffle.findUnique({ where: { id: input.raffleId } });
    if (!raffle || raffle.status !== 'ACTIVE') throw new ConflictException('Esta rifa não está com vendas abertas');
    if (raffle.salesStartAt && raffle.salesStartAt > new Date()) {
      throw new ConflictException(`As vendas abrem em ${raffle.salesStartAt.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}`);
    }
    if (raffle.salesEndAt && raffle.salesEndAt < new Date()) throw new ConflictException('As vendas desta rifa foram encerradas');

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });

    const chosen = input.numbers ? [...new Set(input.numbers)] : null;
    const qty = chosen ? chosen.length : input.quantity ?? 0;
    if (qty < raffle.minPerOrder || qty > raffle.maxPerOrder) {
      throw new ConflictException(`Escolha entre ${raffle.minPerOrder} e ${raffle.maxPerOrder} números por pedido`);
    }
    if (chosen?.some((n) => n < 0 || n >= raffle.totalNumbers)) throw new ConflictException('Número fora da faixa desta rifa');

    const pending = await this.prisma.order.count({
      where: { userId, raffleId: raffle.id, status: 'PENDING', expiresAt: { gt: new Date() } },
    });
    if (pending >= MAX_PENDING_PER_RAFFLE) {
      throw new HttpException('Você já tem pedidos aguardando pagamento nesta rifa. Pague ou cancele um deles.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const price = priceOrder(raffle.priceCents, qty, readTiers(raffle.discountTiers));
    const expiresAt = new Date(Date.now() + raffle.reservationMinutes * 60_000);

    const order = await this.prisma.$transaction(
      async (tx) => {
        const created = await tx.order.create({
          data: {
            code: orderCode(),
            userId,
            raffleId: raffle.id,
            quantity: qty,
            requestedNumbers: chosen ?? [],
            unitPriceCents: raffle.priceCents,
            discountCents: price.discountCents,
            totalCents: price.totalCents,
            expiresAt,
            provider: this.provider.name,
          },
        });
        const base = { raffleId: raffle.id, orderId: created.id, userId, sold: false, reservedUntil: expiresAt };
        if (chosen) {
          const got = await claimNumbers(tx, { ...base, numbers: chosen });
          if (got.length < chosen.length) {
            const gotSet = new Set(got);
            throw new ConflictException({
              message: 'Alguns números acabaram de ser reservados por outra pessoa. Escolha outros.',
              unavailable: chosen.filter((n) => !gotSet.has(n)),
            });
          }
        } else {
          const missing = await this.claimRandom(tx, raffle.totalNumbers, qty, base);
          if (missing > 0) throw new ConflictException('Não há números livres suficientes nesta rifa');
        }
        return created;
      },
      { timeout: 20_000 },
    );

    try {
      const charge = await this.provider.createPix({
        orderId: order.id,
        amountCents: order.totalCents,
        description: `${raffle.title} - ${qty} número(s) - pedido ${order.code}`,
        expiresAt,
        payer: { email: isGuestEmail(user.email) ? env.PIX_PAYER_EMAIL ?? user.email : user.email, name: user.name, cpf: user.cpf },
      });
      await this.prisma.order.update({ where: { id: order.id }, data: { paymentId: charge.paymentId, pixCode: charge.pixCode } });
    } catch (e) {
      this.log.error(`PIX do pedido ${order.code} falhou: ${(e as Error).message}`);
      await this.release(order.id, 'CANCELLED');
      throw new BadGatewayException('Não foi possível gerar o PIX agora. Tente novamente em instantes.');
    }

    await this.notifications.notify(
      userId,
      {
        title: `Pedido ${order.code} reservado`,
        body: `Seus ${qty} número(s) em "${raffle.title}" estão reservados até ${expiresAt.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}. Pague o PIX para confirmar.`,
        link: `/pedido/${order.id}`,
      },
      false,
    );
    return this.view(order.id, userId);
  }

  /** Reserva números aleatórios; devolve quantos faltaram. */
  private async claimRandom(
    tx: Tx,
    total: number,
    qty: number,
    base: { raffleId: string; orderId: string; userId: string; sold: boolean; reservedUntil: Date | null },
  ) {
    let missing = qty;
    for (let attempt = 0; attempt < 6 && missing > 0; attempt++) {
      const picks = pickRandom(total, await takenNumbers(tx, base.raffleId), missing);
      if (picks.length === 0) break;
      missing -= (await claimNumbers(tx, { ...base, numbers: picks })).length;
    }
    return missing;
  }

  async view(orderId: string, userId?: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        raffle: { select: { id: true, title: true, slug: true, totalNumbers: true, images: true, status: true } },
        tickets: { select: { number: true, status: true }, orderBy: { number: 'asc' } },
      },
    });
    if (!order || (userId && order.userId !== userId)) throw new NotFoundException('Pedido não encontrado');
    return {
      id: order.id,
      code: order.code,
      status: order.status,
      quantity: order.quantity,
      unitPriceCents: order.unitPriceCents,
      discountCents: order.discountCents,
      totalCents: order.totalCents,
      expiresAt: order.expiresAt,
      paidAt: order.paidAt,
      createdAt: order.createdAt,
      provider: order.provider,
      pixCode: order.status === 'PENDING' ? order.pixCode : null,
      note: order.note,
      raffle: order.raffle,
      numbers: order.tickets.map((t) => t.number),
      numbersLabel: order.tickets.map((t) => pad(t.number, order.raffle.totalNumbers)),
    };
  }

  /** Consulta o gateway quando o pedido ainda está pendente (cobre webhook perdido). */
  async refresh(order: Pick<Order, 'id' | 'status' | 'paymentId' | 'lastCheckedAt'>, force = false) {
    if (!order.paymentId || !['PENDING', 'EXPIRED', 'CANCELLED'].includes(order.status)) return;
    if (!force && order.lastCheckedAt && Date.now() - order.lastCheckedAt.getTime() < CHECK_INTERVAL_MS) return;
    await this.prisma.order.update({ where: { id: order.id }, data: { lastCheckedAt: new Date() } });
    let state: PaymentState;
    try {
      state = await this.provider.getPayment(order.paymentId);
    } catch (e) {
      this.log.warn(`consulta do pagamento ${order.paymentId} falhou: ${(e as Error).message}`);
      return;
    }
    if (state.status === 'approved') await this.confirmPaid(order.id, state);
  }

  async confirmPaid(orderId: string, state: PaymentState) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { raffle: true } });
    if (!order) return;
    if (state.externalReference !== order.id) {
      await this.audit.record({ action: 'payment.reference_mismatch', entity: 'Order', entityId: order.id, data: { ref: state.externalReference } });
      return;
    }
    if (state.amountCents !== order.totalCents) {
      await this.audit.record({
        action: 'payment.amount_mismatch',
        entity: 'Order',
        entityId: order.id,
        data: { paid: state.amountCents, expected: order.totalCents },
      });
      await this.prisma.order.update({ where: { id: order.id }, data: { note: 'Valor pago diferente do pedido: revisar' } });
      return;
    }

    const result: { outcome: 'paid' | 'refund' | 'noop' } = { outcome: 'noop' };
    await this.prisma.$transaction(
      async (tx) => {
        const [raffle] = await tx.$queryRaw<{ status: string }[]>`SELECT "status" FROM "Raffle" WHERE "id" = ${order.raffleId} FOR UPDATE`;
        const moved = await tx.order.updateMany({
          where: { id: order.id, status: { in: ['PENDING', 'EXPIRED', 'CANCELLED'] } },
          data: { status: 'PAID', paidAt: new Date() },
        });
        if (moved.count === 0) return;

        const markRefund = async (note: string) => {
          await tx.ticket.deleteMany({ where: { orderId: order.id } });
          await tx.order.update({ where: { id: order.id }, data: { status: 'REFUND_REQUIRED', note } });
          result.outcome = 'refund';
        };

        if (raffle.status === 'DRAWN' || raffle.status === 'CANCELLED') {
          await markRefund('Pagamento recebido depois do sorteio/cancelamento da rifa');
          return;
        }

        const sold = await tx.$executeRaw`
          UPDATE "Ticket" SET "status" = 'SOLD', "reservedUntil" = NULL
          WHERE "orderId" = ${order.id} AND "status" = 'RESERVED'`;
        let missing = order.quantity - sold;
        if (missing > 0) {
          // Pagamento depois da reserva vencer: tenta os números pedidos e completa com aleatórios.
          const owned = new Set((await tx.ticket.findMany({ where: { orderId: order.id }, select: { number: true } })).map((t) => t.number));
          const preferred = order.requestedNumbers.filter((n) => !owned.has(n)).slice(0, missing);
          const base = { raffleId: order.raffleId, orderId: order.id, userId: order.userId, sold: true, reservedUntil: null };
          missing -= (await claimNumbers(tx, { ...base, numbers: preferred })).length;
          if (missing > 0) missing = await this.claimRandom(tx, order.raffle.totalNumbers, missing, base);
          if (missing > 0) {
            await markRefund('Pagamento após a reserva vencer e não há números livres suficientes');
            return;
          }
        }

        const r = await tx.raffle.update({ where: { id: order.raffleId }, data: { soldCount: { increment: order.quantity } } });
        if (r.soldCount >= r.totalNumbers && r.status === 'ACTIVE') {
          await tx.raffle.update({ where: { id: r.id }, data: { status: 'CLOSED' } });
        }
        result.outcome = 'paid';
      },
      { timeout: 20_000 },
    );

    const { outcome } = result;
    if (outcome === 'noop') return;
    await this.audit.record({ action: `payment.${outcome}`, entity: 'Order', entityId: order.id, data: { amount: state.amountCents } });
    if (outcome === 'paid') {
      const v = await this.view(order.id);
      const list = v.numbersLabel.length > 30 ? `${v.numbersLabel.slice(0, 30).join(', ')}…` : v.numbersLabel.join(', ');
      await this.notifications.notify(order.userId, {
        title: `Pagamento confirmado - pedido ${order.code}`,
        body: `Seus números em "${order.raffle.title}": ${list}. Boa sorte!`,
        link: `/pedido/${order.id}`,
      });
    } else {
      await this.notifications.notify(order.userId, {
        title: `Pedido ${order.code}: reembolso em andamento`,
        body: 'Recebemos seu pagamento depois que a reserva venceu e não havia números disponíveis. O valor será devolvido integralmente.',
        link: `/pedido/${order.id}`,
      });
    }
  }

  async release(orderId: string, status: 'EXPIRED' | 'CANCELLED') {
    await this.prisma.$transaction(async (tx) => {
      const moved = await tx.order.updateMany({ where: { id: orderId, status: 'PENDING' }, data: { status } });
      if (moved.count === 0) return;
      await tx.ticket.deleteMany({ where: { orderId, status: 'RESERVED' } });
    });
  }

  async cancelByUser(orderId: string, userId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.userId !== userId) throw new NotFoundException('Pedido não encontrado');
    if (order.status !== 'PENDING') throw new ConflictException('Só é possível cancelar pedidos aguardando pagamento');
    await this.refresh(order, true);
    await this.release(orderId, 'CANCELLED');
    return this.view(orderId, userId);
  }

  private async sweep() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      const due = await this.prisma.order.findMany({ where: { status: 'PENDING', expiresAt: { lt: new Date() } }, take: 200 });
      for (const o of due) {
        await this.refresh(o, true);
        await this.release(o.id, 'EXPIRED');
      }
      const stale = await this.prisma.order.findMany({
        where: {
          status: 'PENDING',
          paymentId: { not: null },
          OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: new Date(Date.now() - 120_000) } }],
        },
        take: 50,
      });
      for (const o of stale) await this.refresh(o);
    } catch (e) {
      this.log.error(`varredura de pedidos falhou: ${(e as Error).message}`);
    } finally {
      this.sweeping = false;
    }
  }
}
