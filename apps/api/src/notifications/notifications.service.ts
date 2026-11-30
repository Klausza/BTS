import { isGuestEmail } from '../common/auth';
import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config';
import { PrismaService } from '../prisma.service';

type Message = { title: string; body: string; link?: string };

@Injectable()
export class NotificationsService {
  private readonly log = new Logger('Notifications');
  private readonly mailer: Transporter | null = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

  constructor(private readonly prisma: PrismaService) {}

  async notify(userId: string, msg: Message, email = true) {
    await this.prisma.notification.create({ data: { userId, ...msg } });
    if (!email) return;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (user && !isGuestEmail(user.email)) await this.sendMail(user.email, msg.title, this.render(msg));
  }

  async notifyMany(userIds: string[], msg: Message) {
    const unique = [...new Set(userIds)];
    for (let i = 0; i < unique.length; i += 1000) {
      await this.prisma.notification.createMany({ data: unique.slice(i, i + 1000).map((userId) => ({ userId, ...msg })) });
    }
  }

  async sendMail(to: string, subject: string, html: string) {
    if (!this.mailer) {
      this.log.log(`[e-mail simulado] para=${to} assunto="${subject}"`);
      return;
    }
    try {
      await this.mailer.sendMail({ from: env.MAIL_FROM, to, subject, html });
    } catch (e) {
      this.log.error(`falha ao enviar e-mail para ${to}: ${(e as Error).message}`);
    }
  }

  private render(msg: Message) {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const link = msg.link ? `<p><a href="${esc(env.WEB_ORIGIN + msg.link)}" style="color:#A879ED">Abrir no site</a></p>` : '';
    return `<div style="font-family:Arial,sans-serif;background:#10091F;color:#F2E9FF;padding:24px;border-radius:12px">
      <h2 style="color:#D9C3FF;margin-top:0">${esc(msg.title)}</h2><p>${esc(msg.body)}</p>${link}</div>`;
  }
}
