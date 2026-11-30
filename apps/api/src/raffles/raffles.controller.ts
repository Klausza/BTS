import { BadRequestException, Controller, Get, Header, NotFoundException, Param, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { firstName, maskCpf } from '../common/validation';
import { pad } from '../orders/orders.service';
import { PrismaService } from '../prisma.service';
import { SettingsService } from '../settings/settings.service';
import { DRAW_ALGORITHM } from '../draws/draw-algorithm';
import { priceOrder, readTiers } from './pricing';

export const publicRaffleSelect = {
  id: true,
  slug: true,
  title: true,
  subtitle: true,
  description: true,
  prize: true,
  images: true,
  totalNumbers: true,
  priceCents: true,
  minPerOrder: true,
  maxPerOrder: true,
  reservationMinutes: true,
  discountTiers: true,
  quickBuyOptions: true,
  status: true,
  salesStartAt: true,
  salesEndAt: true,
  drawAt: true,
  legalAuthorization: true,
  drawRules: true,
  soldCount: true,
  featured: true,
  drawSeedHash: true,
  createdAt: true,
} satisfies Prisma.RaffleSelect;

const MAX_RANGE = 1000;

@Controller()
export class RafflesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  @Get('settings')
  async site() {
    return this.settings.site();
  }

  @Get('raffles')
  async list() {
    return this.prisma.raffle.findMany({
      where: { status: { in: ['ACTIVE', 'CLOSED', 'DRAWN'] } },
      orderBy: [{ featured: 'desc' }, { status: 'asc' }, { createdAt: 'desc' }],
      take: 60,
      select: { ...publicRaffleSelect, description: false, draw: { select: { winningNumber: true } } },
    });
  }

  @Get('raffles/:slug')
  async one(@Param('slug') slug: string) {
    const raffle = await this.prisma.raffle.findFirst({
      where: { OR: [{ slug }, { id: slug }], status: { in: ['ACTIVE', 'CLOSED', 'DRAWN'] } },
      select: { ...publicRaffleSelect, draw: { select: { winningNumber: true, performedAt: true } } },
    });
    if (!raffle) throw new NotFoundException('Rifa não encontrada');
    const reserved = await this.prisma.ticket.count({
      where: { raffleId: raffle.id, status: 'RESERVED', reservedUntil: { gte: new Date() } },
    });
    return { ...raffle, reservedCount: reserved };
  }

  /** Mapa de ocupação de uma faixa de números: R = reservado, S = vendido. */
  @Get('raffles/:id/numbers')
  @Header('Cache-Control', 'no-store')
  async numbers(@Param('id') id: string, @Query('from') fromQ: string, @Query('to') toQ: string) {
    const raffle = await this.prisma.raffle.findUnique({ where: { id }, select: { totalNumbers: true } });
    if (!raffle) throw new NotFoundException('Rifa não encontrada');
    const from = Math.max(0, Number(fromQ) || 0);
    const to = Math.min(raffle.totalNumbers - 1, Number(toQ ?? from + 99));
    if (!Number.isInteger(from) || !Number.isInteger(to) || to < from || to - from >= MAX_RANGE) {
      throw new BadRequestException(`Faixa inválida (máximo ${MAX_RANGE} números por consulta)`);
    }
    const rows = await this.prisma.ticket.findMany({
      where: {
        raffleId: id,
        number: { gte: from, lte: to },
        OR: [{ status: 'SOLD' }, { reservedUntil: { gte: new Date() } }],
      },
      select: { number: true, status: true },
    });
    return { from, to, taken: rows.map((r) => [r.number, r.status === 'SOLD' ? 'S' : 'R']) };
  }

  @Get('raffles/:id/quote')
  async quote(@Param('id') id: string, @Query('qty') qtyQ: string) {
    const raffle = await this.prisma.raffle.findUnique({ where: { id }, select: { priceCents: true, discountTiers: true } });
    if (!raffle) throw new NotFoundException('Rifa não encontrada');
    const qty = Math.max(1, Math.min(10_000, Math.floor(Number(qtyQ) || 1)));
    return { qty, ...priceOrder(raffle.priceCents, qty, readTiers(raffle.discountTiers)) };
  }

  @Get('winners')
  async winners() {
    const draws = await this.prisma.draw.findMany({
      orderBy: { performedAt: 'desc' },
      take: 50,
      include: { raffle: { select: { id: true, slug: true, title: true, prize: true, images: true, totalNumbers: true } } },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: draws.map((d) => d.winnerUserId) } },
      select: { id: true, name: true, cpf: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return draws.map((d) => ({
      raffle: d.raffle,
      winningNumber: pad(d.winningNumber, d.raffle.totalNumbers),
      winnerName: firstName(byId.get(d.winnerUserId)?.name ?? 'Participante'),
      winnerCpf: maskCpf(byId.get(d.winnerUserId)?.cpf),
      performedAt: d.performedAt,
    }));
  }

  @Get('raffles/:id/draw')
  async draw(@Param('id') id: string) {
    const raffle = await this.prisma.raffle.findUnique({
      where: { id },
      select: { id: true, title: true, status: true, totalNumbers: true, drawSeedHash: true, drawAt: true, draw: true },
    });
    if (!raffle) throw new NotFoundException('Rifa não encontrada');
    const d = raffle.draw;
    return {
      raffleId: raffle.id,
      title: raffle.title,
      status: raffle.status,
      seedHash: raffle.drawSeedHash,
      drawAt: raffle.drawAt,
      algorithm: DRAW_ALGORITHM,
      result: d && {
        seed: d.seed,
        externalEntropy: d.externalEntropy,
        soldCount: d.soldCount,
        soldListHash: d.soldListHash,
        digest: d.digest,
        winningNumber: d.winningNumber,
        winningLabel: pad(d.winningNumber, raffle.totalNumbers),
        performedAt: d.performedAt,
      },
    };
  }

  @Get('raffles/:id/draw/sold.txt')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async soldList(@Param('id') id: string) {
    const raffle = await this.prisma.raffle.findUnique({ where: { id }, select: { status: true } });
    if (!raffle || raffle.status !== 'DRAWN') throw new NotFoundException('Lista publicada após o sorteio');
    const rows = await this.prisma.ticket.findMany({ where: { raffleId: id, status: 'SOLD' }, select: { number: true }, orderBy: { number: 'asc' } });
    return rows.map((r) => r.number).join(',');
  }
}
