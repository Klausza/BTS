import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { env } from '../config';

export const UPLOAD_DIR = join(process.cwd(), 'uploads');

const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const MAX_BYTES = 5 * 1024 * 1024;

function sniff(buf: Buffer): string | null {
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 4).toString() === 'GIF8') return 'image/gif';
  return null;
}

@Injectable()
export class StorageService {
  private readonly s3 =
    env.STORAGE_DRIVER === 's3'
      ? new S3Client({
          region: env.S3_REGION,
          endpoint: env.S3_ENDPOINT || undefined,
          forcePathStyle: !!env.S3_ENDPOINT,
          credentials: { accessKeyId: env.S3_ACCESS_KEY!, secretAccessKey: env.S3_SECRET_KEY! },
        })
      : null;

  async saveImage(file: { buffer: Buffer; size: number } | undefined): Promise<{ url: string }> {
    if (!file) throw new BadRequestException('Envie um arquivo de imagem');
    if (file.size > MAX_BYTES) throw new BadRequestException('Imagem maior que 5 MB');
    const type = sniff(file.buffer);
    if (!type) throw new BadRequestException('Formato aceito: PNG, JPG, WEBP ou GIF');
    const name = `${Date.now()}-${randomBytes(6).toString('hex')}.${TYPES[type]}`;

    if (this.s3) {
      await this.s3.send(
        new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: `uploads/${name}`, Body: file.buffer, ContentType: type, CacheControl: 'public, max-age=31536000, immutable' }),
      );
      return { url: `${env.S3_PUBLIC_URL!.replace(/\/$/, '')}/uploads/${name}` };
    }
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(join(UPLOAD_DIR, name), file.buffer);
    return { url: `/api/uploads/${name}` };
  }
}
