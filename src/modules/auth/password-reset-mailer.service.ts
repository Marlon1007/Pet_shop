import { Injectable } from '@nestjs/common';
import { AuthSettings } from './auth-settings.service';

@Injectable()
export class PasswordResetMailer {
  constructor(private readonly settings: AuthSettings) {}

  async send(email: string, token: string): Promise<void> {
    const link = new URL('/auth/reset-password', this.settings.frontendUrl);
    link.hash = token;
    const response = await fetch(new URL('/api/v1/send', this.settings.mailpitUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
      body: JSON.stringify({
        From: { Email: this.settings.mailFrom },
        To: [{ Email: email }],
        Subject: 'Reset your Pet Shop password',
        Text: `Open this link within 15 minutes to reset your password:\n${link.href}`,
      }),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error(`Mailpit rejected the message (HTTP ${response.status}).`);
  }
}
