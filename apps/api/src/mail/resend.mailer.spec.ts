import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { FakeMailer } from './fake.mailer';
import { MailDeliveryError, type MailMessage } from './mailer';
import { ResendMailer } from './resend.mailer';

const EMAILS_URL = 'https://api.resend.com/emails';
const MESSAGE: MailMessage = {
  to: 'kasia@example.com',
  subject: 'Za 1 godzinę ładowanie',
  html: '<p>Cześć</p>',
  text: 'Cześć',
};

const server = setupServer();

describe('ResendMailer', () => {
  const mailer = new ResendMailer({
    apiKey: 're_test_key',
    from: 'EV Charging Planner <reminders@example.com>',
  });

  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('posts the message to Resend with the key and the sender', async () => {
    let received: { authorization: string | null; body: unknown } | undefined;
    server.use(
      http.post(EMAILS_URL, async ({ request }) => {
        received = {
          authorization: request.headers.get('Authorization'),
          body: await request.json(),
        };
        return HttpResponse.json({ id: '49a3999c-0ce1-4ea6-ab68-afcd6dc2e794' });
      }),
    );

    await mailer.send(MESSAGE);

    expect(received).toEqual({
      authorization: 'Bearer re_test_key',
      body: {
        from: 'EV Charging Planner <reminders@example.com>',
        to: ['kasia@example.com'],
        subject: 'Za 1 godzinę ładowanie',
        html: '<p>Cześć</p>',
        text: 'Cześć',
      },
    });
  });

  it('fails with Resend’s reason when the message is refused, without the key', async () => {
    server.use(
      http.post(EMAILS_URL, () =>
        HttpResponse.json(
          { statusCode: 403, name: 'validation_error', message: 'The domain is not verified.' },
          { status: 403 },
        ),
      ),
    );

    const error: unknown = await mailer.send(MESSAGE).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(MailDeliveryError);
    expect(error).toHaveProperty(
      'message',
      'Resend refused the message (HTTP 403): The domain is not verified.',
    );
    expect(String(error)).not.toContain('re_test_key');
  });

  it('fails when Resend cannot be reached', async () => {
    server.use(http.post(EMAILS_URL, () => HttpResponse.error()));

    await expect(mailer.send(MESSAGE)).rejects.toThrow(/^Resend could not be reached/);
  });
});

describe('FakeMailer', () => {
  it('keeps what it sends and fails when told to', async () => {
    const mailer = new FakeMailer();
    mailer.failNext();

    await expect(mailer.send(MESSAGE)).rejects.toBeInstanceOf(MailDeliveryError);
    await mailer.send(MESSAGE);

    expect(mailer.sent).toEqual([MESSAGE]);
  });
});
