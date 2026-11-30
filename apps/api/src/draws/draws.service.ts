import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../common/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { pad } from '../orders/orders.service';
import { PrismaService } from '../prisma.service';
import { computeDraw, DRAW_ALGORITHM } from './draw-algorithm';

@Injectable()
export class DrawsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async perform(raffleId: string, adminId: string, externalEntropy: string, ip: string | null) {
    const result = await this.prisma.$transaction(
      async (tx) => {
        const [raffle] = await tx.$queryRaw<{ id: string; status: string; title: string; drawSeed: string; drawSeedHash: string; totalNumbers: number }[]>`
          SELECT "id", "status", "title", "drawSeed", "drawSeedHash", "totalNumbers" FROM "Raffle" WHERE "id" = ${raffleId} FOR UPDATE`;
        if (!raffle) throw new NotFoundException('Rifa não encontrada');
        if (raffle.status !== 'CLOSED') throw new ConflictException('Encerre as vendas antes de sortear');
        const pending = await tx.order.findFirst({ where: { raffleId, status: 'PENDING' }, orderBy: { expiresAt: 'desc' } });
        if (pending) {
          throw new ConflictException(
            `Ainda há pedidos aguardando pagamento (o último vence às ${pending.expiresAt.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' })}). Aguarde para sortear.`,
          );
        }
        const sold = await tx.ticket.findMany({ where: { raffleId, status: 'SOLD' }, select: { number: true, userId: true, orderId: true } });
        if (sold.length < raffle.totalNumbers) {
          throw new ConflictException(`O sorteio só é liberado com todos os números vendidos (${sold.length} de ${raffle.totalNumbers}).`);
        }

        const r = computeDraw({ seed: raffle.drawSeed, raffleId, soldNumbers: sold.map((t) => t.number), externalEntropy });
        const winner = sold.find((t) => t.number === r.winningNumber)!;
        const draw = await tx.draw.create({
          data: {
            raffleId,
            winningNumber: r.winningNumber,
            winnerUserId: winner.userId,
            winnerOrderId: winner.orderId,
            seed: raffle.drawSeed,
            seedHash: raffle.drawSeedHash,
            externalEntropy,
            soldCount: r.soldCount,
            soldListHash: r.soldListHash,
            digest: r.digest,
            algorithm: DRAW_ALGORITHM,
            performedById: adminId,
          },
        });
        await tx.raffle.update({ where: { id: raffleId }, data: { status: 'DRAWN' } });
        return { draw, raffle, participants: [...new Set(sold.map((t) => t.userId))] };
      },
      { timeout: 60_000 },
    );

    const { draw, raffle, participants } = result;
    const label = pad(draw.winningNumber, raffle.totalNumbers);
    await this.audit.record({
      actorId: adminId,
      action: 'raffle.draw',
      entity: 'Raffle',
      entityId: raffleId,
      data: { winningNumber: draw.winningNumber, externalEntropy, digest: draw.digest },
      ip,
    });
    await this.notifications.notify(draw.winnerUserId, {
      title: `Você ganhou "${raffle.title}"!`,
      body: `O número sorteado foi ${label}, e ele é seu. Nossa equipe vai entrar em contato para a entrega do prêmio.`,
      link: `/sorteio/${raffleId}`,
    });
    await this.notifications.notifyMany(
      participants.filter((id) => id !== draw.winnerUserId),
      { title: `Sorteio realizado: ${raffle.title}`, body: `O número sorteado foi ${label}. Confira a auditoria do sorteio.`, link: `/sorteio/${raffleId}` },
    );
    return draw;
  }
}
