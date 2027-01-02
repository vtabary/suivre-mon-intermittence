import type { AddressInfo } from 'node:net';
import { simpleParser } from 'mailparser';
import { SMTPServer } from 'smtp-server';
import type { EmailConfig } from './email/email-config.ts';

export interface ReceivedMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface TestMailServer {
  config: EmailConfig;
  messages: ReceivedMessage[];
  /** Makes the server refuse the next messages, quoting their content as some filters do. */
  refuseMessages: boolean;
  close: () => Promise<void>;
}

/** Token of the link in a message. */
export const tokenIn = (message: ReceivedMessage | undefined) =>
  /#([\w.-]+)$/m.exec(message?.text ?? '')?.[1] ?? '';

/** Starts a mail server that keeps what it receives. */
export async function startTestMailServer(): Promise<TestMailServer> {
  const credentials = { user: 'smi', password: 'password of the mail server' };
  const smtp = new SMTPServer({
    disabledCommands: ['STARTTLS'],
    allowInsecureAuth: true,
    onAuth: ({ username, password }, _session, done) => {
      if (username === credentials.user && password === credentials.password) {
        done(null, { user: username });
      } else {
        done(new Error('Wrong credentials'));
      }
    },
    onData: (stream, { envelope }, done) => {
      const receive = async () => {
        const { subject = '', text = '', html } = await simpleParser(stream);
        if (server.refuseMessages) throw new Error(`Refused: ${text.replaceAll('\n', ' ')}`);
        server.messages.push({
          from: envelope.mailFrom ? envelope.mailFrom.address : '',
          to: envelope.rcptTo.map(({ address }) => address).join(),
          subject,
          text,
          html: html || '',
        });
      };
      receive().then(
        () => {
          done();
        },
        (error: unknown) => {
          done(error as Error);
        },
      );
    },
  });
  await new Promise<void>((resolve) => {
    smtp.listen(0, '127.0.0.1', resolve);
  });
  const server: TestMailServer = {
    config: {
      host: '127.0.0.1',
      port: (smtp.server.address() as AddressInfo).port,
      security: 'none',
      credentials,
      from: 'smi@example.org',
      publicUrl: 'https://smi.example.org',
    },
    messages: [],
    refuseMessages: false,
    close: () =>
      new Promise((resolve) => {
        smtp.close(() => {
          resolve();
        });
      }),
  };
  return server;
}
