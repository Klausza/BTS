import { CheckoutController } from './orders/checkout.controller';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminController } from './admin/admin.controller';
import { AuthController } from './auth/auth.controller';
import { AuditService } from './common/audit.service';
import { AdminGuard, AuthGuard } from './common/auth';
import { DrawsService } from './draws/draws.service';
import { NotificationsService } from './notifications/notifications.service';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { PaymentsController } from './payments/payments.controller';
import { createProvider, PAYMENT_PROVIDER } from './payments/providers';
import { PrismaService } from './prisma.service';
import { RafflesController } from './raffles/raffles.controller';
import { SettingsService } from './settings/settings.service';
import { StorageService } from './storage/storage.service';

@Module({
  imports: [ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }])],
  controllers: [AuthController, RafflesController, OrdersController, CheckoutController, PaymentsController, AdminController],
  providers: [
    PrismaService,
    AuditService,
    NotificationsService,
    SettingsService,
    StorageService,
    OrdersService,
    DrawsService,
    AuthGuard,
    AdminGuard,
    { provide: PAYMENT_PROVIDER, useFactory: createProvider, inject: [SettingsService] },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
