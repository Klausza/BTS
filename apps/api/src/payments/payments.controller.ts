import { Body, Controller, ForbiddenException, HttpCode, Inject, NotFoundException, Param, Post, Query, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuditService } from '../common/audit.service';
import { AuthGuard, CurrentUser, SessionUser } from '../common/auth';
import { env, isProd } from '../config';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma.service';
import { MockProvider, PAYMENT_PROVIDER, PaymentProvider, verifyMercadoPagoSignature } from './providers';

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly audit: AuditService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  @Post('webhook/mercadopago')
  @HttpCode(200)
  @SkipThrottle()
  async mercadoPago(@Req() req: Request, @Query() q: Record<string, any>, @Body() body: any) {
    if (env.PAYMENT_PROVIDER !== 'mercadopago') throw new NotFoundException();
    const dataId = String(q['data.id'] ?? q.data?.id ?? body?.data?.id ?? '');
    const valid = verifyMercadoPagoSignature({
      secret: env.MP_WEBHOOK_SECRET!,
      signatureHeader: req.header('x-signature'),
      requestId: req.header('x-request-id'),
      dataId,
      maxAgeMs: 15 * 60_000,
    });
    if (!valid) {
      await this.audit.record({ action: 'webhook.invalid_signature', entity: 'Payment', entityId: dataId || null, ip: req.ip });
      throw new UnauthorizedException();
    }
    if ((body?.type ?? q.type) !== 'payment') return { ok: true };
    const order = await this.prisma.order.findUnique({ where: { paymentId: dataId } });
    if (order) await this.orders.refresh(order, true);
    return { ok: true };
  }

  /** Só no PIX simulado: confirma o pagamento como se o banco tivesse avisado. */
  @Post('mock/:orderId/approve')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  async mockApprove(@CurrentUser() user: SessionUser, @Param('orderId') orderId: string) {
    if (isProd || !(this.provider instanceof MockProvider)) throw new NotFoundException();
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order?.paymentId) throw new NotFoundException('Pedido não encontrado');
    if (order.userId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException();
    this.provider.approve(order.paymentId);
    await this.orders.refresh(order, true);
    return this.orders.view(order.id);
  }
}
