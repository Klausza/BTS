import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';

@Injectable()
export class AuditService {
  private readonly log = new Logger('Audit');

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: {
    actorId?: string | null;
    action: string;
    entity: string;
    entityId?: string | null;
    data?: Prisma.InputJsonValue;
    ip?: string | null;
  }) {
    try {
      await this.prisma.auditLog.create({ data: entry });
    } catch (e) {
      this.log.error(`falha ao gravar auditoria ${entry.action}: ${(e as Error).message}`);
    }
  }
}
