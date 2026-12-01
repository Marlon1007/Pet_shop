import { Injectable } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';

@Injectable()
export class AuthSettings {
  readonly jwtSecret: string;
  readonly sessionTtl: number;
  readonly frontendUrl: URL;
  readonly mailpitUrl: URL;
  readonly mailFrom: string;

  constructor(config: ConfigService) {
    const read = (key: string) => process.env[key] ?? config.get(key);
    const secret = read('JWT_SECRET');
    const ttl = Number(read('JWT_SESSION_TTL_SECONDS') ?? '28800');
    const development = process.env.NODE_ENV !== 'production';

    if (!secret?.trim()) throw new Error('JWT_SECRET is required.');
    if (!Number.isSafeInteger(ttl) || ttl < 1 || ttl > 2147483647) {
      throw new Error('JWT_SESSION_TTL_SECONDS must be a positive integer within the supported range.');
    }

    this.jwtSecret = secret;
    this.sessionTtl = ttl;
    this.frontendUrl = new URL(read('FRONTEND_URL') ?? (development ? 'http://localhost:4200' : ''));
    this.mailpitUrl = new URL(read('MAILPIT_URL') ?? 'http://127.0.0.1:8025');
    this.mailFrom = read('MAIL_FROM') ?? 'no-reply@pet-shop.test';

    if (!['http:', 'https:'].includes(this.frontendUrl.protocol)
      || (!development && this.frontendUrl.protocol !== 'https:')) {
      throw new Error('FRONTEND_URL must be an HTTP URL and use HTTPS in production.');
    }
    if (!['http:', 'https:'].includes(this.mailpitUrl.protocol) || !this.mailFrom.trim()) {
      throw new Error('MAILPIT_URL must be an HTTP URL and MAIL_FROM must be configured.');
    }
  }
}
