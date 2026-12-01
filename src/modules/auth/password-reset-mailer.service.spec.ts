import { AuthSettings } from './auth-settings.service';
import { PasswordResetMailer } from './password-reset-mailer.service';

describe('PasswordResetMailer', () => {
  const settings = {
    frontendUrl: new URL('http://localhost:4200'),
    mailpitUrl: new URL('http://127.0.0.1:8025'),
    mailFrom: 'no-reply@example.test',
  } as AuthSettings;

  afterEach(() => jest.restoreAllMocks());

  it('sends the recovery link in Mailpit’s message body', async () => {
    const send = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    await new PasswordResetMailer(settings).send('account@example.test', 'test-token');

    const [url, request] = send.mock.calls[0];
    expect(url.toString()).toBe('http://127.0.0.1:8025/api/v1/send');
    expect(request?.method).toBe('POST');
    expect(JSON.parse(String(request?.body))).toMatchObject({
      From: { Email: settings.mailFrom },
      To: [{ Email: 'account@example.test' }],
      Text: expect.stringContaining('http://localhost:4200/auth/reset-password#test-token'),
    });
  });

  it('reports a rejected message', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 503 }));
    await expect(new PasswordResetMailer(settings).send('account@example.test', 'test-token'))
      .rejects.toThrow('HTTP 503');
  });
});
